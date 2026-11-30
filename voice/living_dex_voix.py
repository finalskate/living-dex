"""
living_dex_voix.py — Service vocal local de Living Dex (PC uniquement, hors ligne)
==================================================================================

Rôle : écouter le micro, repérer le MOT CODE « Living Dex » (détecteur entraîné
avec ta voix), enregistrer la phrase qui suit, la transcrire avec Whisper (en
local) et envoyer le texte à l'appli. C'est l'APPLI qui comprend la phrase
(registre de commandes) : ce service ne fait que « oreille + transcription ».

Communication : WebSocket sur ws://127.0.0.1:5181, réservé à l'appli
(contrôle de l'origine de la page). Messages JSON, voir PROTOCOLE ci-dessous.

Détecteur de mot code :
  - caractéristiques audio = « speech embeddings » d'openWakeWord (modèle
    générique, 96 valeurs toutes les 80 ms) ;
  - par-dessus, un petit classifieur (régression logistique) entraîné sur TES
    enregistrements : ~20 « Living Dex » + 1 à 2 minutes de bruit de fond (jeu,
    conversation). Entraînement lancé depuis l'appli (Réglages → Voix).
Sans modèle entraîné : seul le bouton micro de l'appli déclenche l'écoute.

Données : %LOCALAPPDATA%\\LivingDex\\voix (enregistrements, modèle, réglages).

PROTOCOLE
  appli → service : hello {prompt} | prompt {prompt} | listen | config {threshold?, paused?}
                    train-record {label: 'pos'|'neg', seconds} | train-fit | train-reset
  service → appli : state {...} | wake {score} | heard {text} | nothing | level {rms}
                    train-progress {...} | train-done {ok, msg, ...} | error {msg}
"""

from __future__ import annotations

import asyncio
import json
import os
import queue
import re
import sys
import threading
import time
import wave
from pathlib import Path

import numpy as np

RATE = 16000
CHUNK = 1280                       # 80 ms : le pas d'openWakeWord
PORT = 5181
ALLOWED_ORIGINS = {"http://localhost:5180", "http://127.0.0.1:5180", "http://localhost:4180", "http://127.0.0.1:4180", "http://localhost:5190", "http://127.0.0.1:5190"}
WINDOW = 16                        # trames d'embedding vues par le détecteur (~2 s)
DATA = Path(os.environ.get("LOCALAPPDATA", Path.home())) / "LivingDex" / "voix"
POS_DIR, NEG_DIR = DATA / "mot-code", DATA / "bruit"
MODEL_FILE, CONFIG_FILE = DATA / "detecteur.npz", DATA / "reglages.json"
WHISPER_SIZE = os.environ.get("LIVING_DEX_WHISPER", "small")          # toujours prêt, sur le processeur
# Carte graphique : Whisper « turbo » (10× plus rapide, plus sûr sur les noms
# imprévus), MAIS priorité à Ollama (projet Esquisse, Gemma) : dès qu'Ollama a
# un modèle chargé, on reste sur le processeur ; sinon on prend la carte le temps
# du besoin et on la rend après GPU_IDLE s sans commande. LIVING_DEX_GPU=0 : jamais.
GPU_SIZE = os.environ.get("LIVING_DEX_WHISPER_GPU", "large-v3-turbo")
GPU_ENABLED = os.environ.get("LIVING_DEX_GPU", "1") != "0"
GPU_IDLE = float(os.environ.get("LIVING_DEX_GPU_IDLE", "300"))
GPU_MIN_FREE_MB = 1600                                                  # turbo int8 ≈ 1,1 Go
OLLAMA = "http://" + os.environ.get("OLLAMA_HOST", "127.0.0.1:11434").removeprefix("http://")

# Bibliothèques CUDA installées par pip (nvidia-cublas-cu12, nvidia-cudnn-cu12).
_nv = Path(sys.prefix) / "Lib" / "site-packages" / "nvidia"
for _b in _nv.glob("*/bin") if _nv.is_dir() else []:
    os.add_dll_directory(str(_b))
    os.environ["PATH"] = str(_b) + os.pathsep + os.environ["PATH"]

# Journal lisible quel que soit le terminal (accents, apostrophes).
try:
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    sys.stderr.reconfigure(encoding="utf-8", errors="replace")
except Exception:
    pass

for d in (POS_DIR, NEG_DIR):
    d.mkdir(parents=True, exist_ok=True)


def log(*a):
    print(time.strftime("%H:%M:%S"), *a, flush=True)


# --------------------------------------------------------------------------- #
# Réglages persistants
# --------------------------------------------------------------------------- #
def load_config() -> dict:
    try:
        return {"threshold": 0.85, "paused": False, **json.loads(CONFIG_FILE.read_text("utf-8"))}
    except Exception:
        return {"threshold": 0.85, "paused": False}


def save_config(c: dict):
    CONFIG_FILE.write_text(json.dumps(c), "utf-8")


# --------------------------------------------------------------------------- #
# Caractéristiques audio (openWakeWord) et détecteur
# --------------------------------------------------------------------------- #
class Features:
    """Embeddings openWakeWord, en flux (micro) ou sur des extraits (entraînement)."""

    def __init__(self):
        from openwakeword.utils import AudioFeatures, download_models
        try:
            self.af = AudioFeatures(inference_framework="onnx")
        except Exception:
            download_models()      # une fois, il faut internet
            self.af = AudioFeatures(inference_framework="onnx")

    def push(self, chunk_i16: np.ndarray):
        self.af(chunk_i16)

    def window(self) -> np.ndarray:
        return self.af.get_features(WINDOW).reshape(-1)

    def clips(self, audio_list: list[np.ndarray]) -> np.ndarray:
        """Embeddings (N, trames, 96) d'extraits de même longueur."""
        x = np.stack(audio_list).astype(np.int16)
        return self.af.embed_clips(x, batch_size=32)


class Detector:
    def __init__(self):
        self.w = None
        self.b = 0.0
        self.mu = None
        self.sd = None
        self.load()

    @property
    def ready(self):
        return self.w is not None

    def load(self):
        if MODEL_FILE.exists():
            z = np.load(MODEL_FILE)
            self.w, self.b, self.mu, self.sd = z["w"], float(z["b"]), z["mu"], z["sd"]

    def score(self, feats: np.ndarray) -> float:
        if not self.ready:
            return 0.0
        z = float(((feats - self.mu) / self.sd) @ self.w + self.b)
        return 1.0 / (1.0 + np.exp(-z))


def read_wav(p: Path) -> np.ndarray:
    with wave.open(str(p), "rb") as f:
        return np.frombuffer(f.readframes(f.getnframes()), dtype=np.int16)


def write_wav(p: Path, audio: np.ndarray):
    with wave.open(str(p), "wb") as f:
        f.setnchannels(1)
        f.setsampwidth(2)
        f.setframerate(RATE)
        f.writeframes(audio.astype(np.int16).tobytes())


def fit_detector(feat: Features) -> dict:
    """Entraîne le détecteur sur les enregistrements. Renvoie un bilan."""
    from sklearn.linear_model import LogisticRegression
    from sklearn.model_selection import cross_val_predict

    pos_files = sorted(POS_DIR.glob("*.wav"))
    neg_files = sorted(NEG_DIR.glob("*.wav"))
    if len(pos_files) < 8:
        return {"ok": False, "msg": f"Il faut au moins 8 « Living Dex » enregistrés (tu en as {len(pos_files)})."}
    if not neg_files:
        return {"ok": False, "msg": "Il faut aussi enregistrer du bruit de fond (jeu + conversation)."}

    clip_len = int(RATE * 2.0)
    rng = np.random.default_rng(7)
    neg_audio = np.concatenate([read_wav(p) for p in neg_files]).astype(np.float32)

    def fit_len(a: np.ndarray, offset: int) -> np.ndarray:
        a = np.concatenate([np.zeros(offset, np.int16), a])
        return a[:clip_len] if len(a) >= clip_len else np.concatenate([a, np.zeros(clip_len - len(a), np.int16)])

    # Positifs : chaque enregistrement, décalé et mélangé à un peu de bruit (×6).
    pos_clips = []
    for p in pos_files:
        a = read_wav(p)
        for k in range(6):
            c = fit_len(a, int(rng.integers(0, RATE // 3))).astype(np.float32)
            if k and len(neg_audio) > clip_len:
                s = int(rng.integers(0, len(neg_audio) - clip_len))
                c = c + neg_audio[s:s + clip_len] * rng.uniform(0.1, 0.5)
            pos_clips.append(np.clip(c, -32768, 32767).astype(np.int16))
    # Négatifs : extraits de 2 s pris tous les 0,4 s dans le bruit de fond.
    neg_clips = [neg_audio[s:s + clip_len].astype(np.int16) for s in range(0, len(neg_audio) - clip_len, RATE * 2 // 5)]
    # + des pièges, pour apprendre le mot ENTIER et TA prononciation exacte :
    #   début seul, fin seule, mot à l'envers (même voix, autres sons), silence.
    for p in pos_files:
        a = read_wav(p)
        half = len(a) // 2
        neg_clips.append(fit_len(a[:half], 0))
        neg_clips.append(fit_len(a[half:], 0))
        neg_clips.append(fit_len(a[::-1].copy(), int(rng.integers(0, RATE // 3))))
    for _ in range(10):
        neg_clips.append((rng.standard_normal(clip_len) * rng.uniform(20, 200)).astype(np.int16))

    ep = feat.clips(pos_clips)[:, -WINDOW:, :].reshape(len(pos_clips), -1)
    en = feat.clips(neg_clips)[:, -WINDOW:, :].reshape(len(neg_clips), -1)
    X = np.concatenate([ep, en])
    y = np.concatenate([np.ones(len(ep)), np.zeros(len(en))])
    mu, sd = X.mean(0), X.std(0) + 1e-6
    Xs = (X - mu) / sd
    clf = LogisticRegression(C=0.05, class_weight="balanced", max_iter=2000)
    # Bilan honnête : validation croisée (groupes non mélangés = approximation).
    proba = cross_val_predict(clf, Xs, y, cv=5, method="predict_proba")[:, 1]
    clf.fit(Xs, y)
    np.savez(MODEL_FILE, w=clf.coef_[0], b=clf.intercept_[0], mu=mu, sd=sd)
    thr = load_config()["threshold"]
    recall = float((proba[y == 1] >= thr).mean())
    false_alarm = float((proba[y == 0] >= thr).mean())
    return {"ok": True, "recall": round(recall, 3), "falseAlarm": round(false_alarm, 4),
            "pos": len(pos_files), "negSeconds": round(len(neg_audio) / RATE),
            "msg": f"Mot code reconnu {round(recall * 100)} % du temps, fausses alertes {round(false_alarm * 100, 1)} % (sur tes enregistrements)."}


# --------------------------------------------------------------------------- #
# Transcription (Whisper local)
# --------------------------------------------------------------------------- #
def ollama_busy() -> bool:
    """Ollama a-t-il un modèle en mémoire (Esquisse travaille ou répond) ?"""
    import urllib.request
    try:
        with urllib.request.urlopen(OLLAMA + "/api/ps", timeout=0.5) as r:
            return bool(json.load(r).get("models"))
    except Exception:
        return False                   # Ollama arrêté : la carte est libre


def gpu_free_mb() -> int:
    import subprocess
    try:
        out = subprocess.run(["nvidia-smi", "--query-gpu=memory.free", "--format=csv,noheader,nounits"],
                             capture_output=True, text=True, timeout=3, creationflags=0x08000000).stdout
        return int(out.split()[0])
    except Exception:
        return 0                       # pas de carte NVIDIA utilisable


def echo_of_prompt(txt: str, prompt: str) -> bool:
    """
    Whisper qui « récite » le prompt au lieu d'écouter : un même mot répété
    3 fois d'affilée, ou une liste d'au moins 4 noms séparés par des virgules
    tous pris dans le prompt. On jette alors le texte (rien entendu).
    """
    words = re.findall(r"[\w'’-]+", txt.lower())
    for i in range(len(words) - 2):
        if words[i] == words[i + 1] == words[i + 2]:
            return True
    parts = [p.strip(" .").lower() for p in txt.split(",")]
    if len(parts) >= 4:
        known = {p.strip(" .").lower() for p in re.split(r"[,:]", prompt)}
        if sum(p in known for p in parts) >= len(parts) - 1:
            return True
    return False


class Transcriber:
    """
    Deux Whisper : « small » sur le processeur (chargé au démarrage, toujours
    là) et « turbo » sur la carte graphique, chargé à la demande (dès le mot
    code, pendant que tu parles) quand Ollama ne s'en sert pas, et rendu dès
    qu'Ollama charge un modèle ou après GPU_IDLE s sans commande.
    """

    def __init__(self):
        self.model = None              # small, processeur
        self.device = "?"
        self.gpu = None                # turbo, carte graphique (ou None)
        self.gpu_loading = threading.Event()
        self.gpu_lock = threading.Lock()
        self.gpu_used = 0.0
        self.gpu_broken = False        # bibliothèques absentes : on n'insiste pas
        self.on_change = lambda: None  # prévient l'appli (état affiché)
        self.ready = threading.Event()
        threading.Thread(target=self._load, daemon=True).start()
        if GPU_ENABLED:
            threading.Thread(target=self._release_loop, daemon=True).start()

    def _load(self):
        from faster_whisper import WhisperModel
        try:
            self.model, self.device = WhisperModel(WHISPER_SIZE, device="cpu", compute_type="int8"), "cpu"
        except Exception as e:
            log("Whisper indisponible :", e)
        log("Whisper prêt :", WHISPER_SIZE, self.device)
        self.ready.set()

    # ----- carte graphique ----------------------------------------------------
    @property
    def active(self) -> tuple[str, str]:
        return (GPU_SIZE, "cuda") if self.gpu is not None else (WHISPER_SIZE, self.device)

    def warm(self):
        """Mot code entendu : charge turbo sur la carte si elle est libre."""
        if not GPU_ENABLED or self.gpu_broken or self.gpu is not None or self.gpu_loading.is_set():
            return
        self.gpu_loading.set()
        threading.Thread(target=self._load_gpu, daemon=True).start()

    def _load_gpu(self):
        try:
            if ollama_busy():
                log("Carte graphique : Ollama l'utilise, Whisper reste sur le processeur.")
                return
            free = gpu_free_mb()
            if free < GPU_MIN_FREE_MB:
                log(f"Carte graphique : {free} Mo libres seulement, Whisper reste sur le processeur.")
                if free == 0:
                    self.gpu_broken = True
                return
            from faster_whisper import WhisperModel
            t0 = time.time()
            m = WhisperModel(GPU_SIZE, device="cuda", compute_type="int8_float16")
            list(m.transcribe(np.zeros(RATE, np.float32), language="fr")[0])   # vérifie CUDA/cuDNN
            with self.gpu_lock:
                self.gpu, self.gpu_used = m, time.time()
            log(f"Whisper {GPU_SIZE} chargé sur la carte graphique ({time.time() - t0:.1f} s).")
            self.on_change()
        except Exception as e:
            self.gpu_broken = True
            log("Carte graphique indisponible pour Whisper :", e)
        finally:
            self.gpu_loading.clear()

    def _unload_gpu(self, why: str):
        with self.gpu_lock:
            if self.gpu is None:
                return
            self.gpu = None
        import gc
        gc.collect()
        log("Carte graphique rendue :", why)
        self.on_change()

    def _release_loop(self):
        while True:
            time.sleep(2)
            if self.gpu is None:
                continue
            if ollama_busy():
                self._unload_gpu("Ollama charge un modèle (priorité à Esquisse).")
            elif time.time() - self.gpu_used > GPU_IDLE:
                self._unload_gpu(f"{GPU_IDLE:.0f} s sans commande.")

    def build_prompt(self, base: str, names: list[str], budget: int = 215) -> str:
        """
        Whisper ne garde que les ~223 DERNIERS jetons du prompt : on y fait
        tenir la phrase type puis le plus de noms possible (les plus probables
        d'abord), écrits du moins probable au plus probable (le plus près de
        l'audio). Compté avec le vrai découpage en jetons du modèle.
        """
        if not names or self.model is None:
            return base
        count = lambda t: len(self.model.hf_tokenizer.encode(t, add_special_tokens=False).ids)
        used = count(" " + base + " Pokémon :")
        kept: list[str] = []
        for n in dict.fromkeys(names):
            c = count(" " + n + ",")
            if used + c > budget:
                break
            kept.append(n)
            used += c
        return base + " Pokémon : " + ", ".join(reversed(kept)) + "." if kept else base

    def text(self, audio_i16: np.ndarray, prompt: str, names: list[str] | None = None) -> tuple[str, str]:
        """Renvoie (texte, « modèle sur appareil, durée ») pour le journal."""
        self.ready.wait()
        # turbo pas encore chargé (4-8 s) : small répond tout de suite, sans l'attendre
        with self.gpu_lock:
            gpu = self.gpu
            if gpu is not None:
                self.gpu_used = time.time()
        model = gpu or self.model
        if model is None:
            return "", "aucun Whisper"
        prompt = self.build_prompt(prompt, names or [])
        audio = audio_i16.astype(np.float32) / 32768.0
        t0 = time.time()
        # max_new_tokens : une commande tient en ~20 jetons ; sans borne, Whisper
        # peut réciter la liste de noms du prompt en boucle (vu le 30/11 : 7,8 s)
        segs, _ = model.transcribe(audio, language="fr", initial_prompt=prompt or None, beam_size=1,
                                   vad_filter=False, condition_on_previous_text=False, temperature=0.0,
                                   max_new_tokens=48, no_repeat_ngram_size=0)
        txt = " ".join(s.text.strip() for s in segs).strip()
        if echo_of_prompt(txt, prompt):
            txt = ""
        where = f"{GPU_SIZE}, carte graphique" if gpu is not None else f"{WHISPER_SIZE}, processeur"
        if gpu is not None:
            self.gpu_used = time.time()
        return txt, f"{where}, {time.time() - t0:.1f} s"


# --------------------------------------------------------------------------- #
# Service
# --------------------------------------------------------------------------- #
class Service:
    def __init__(self):
        self.cfg = load_config()
        self.feat = Features()
        self.det = Detector()
        self.asr = Transcriber()
        self.asr.on_change = lambda: self.emit(self.state())
        self.prompt = "Living Dex, ajoute Rattata en Super Ball. Annule."
        self.names: list[str] = []      # noms probables (envoyés par l'appli), du plus au moins probable
        self.clients: set = set()
        self.loop: asyncio.AbstractEventLoop | None = None
        self.audio_q: "queue.Queue[np.ndarray]" = queue.Queue()
        self.mode = "idle"              # idle | command | train
        self.pending_listen = False
        self.train_req: dict | None = None
        self.noise = 300.0              # plancher de bruit (RMS int16)
        self.cooldown_until = 0.0

    # ----- envoi vers l'appli ------------------------------------------------
    def emit(self, msg: dict):
        if self.loop and self.clients:
            data = json.dumps(msg)
            for ws in list(self.clients):
                asyncio.run_coroutine_threadsafe(self._send(ws, data), self.loop)

    @staticmethod
    async def _send(ws, data):
        try:
            await ws.send(data)
        except Exception:
            pass

    def state(self) -> dict:
        return {"type": "state", "model": self.det.ready, "threshold": self.cfg["threshold"], "paused": self.cfg["paused"],
                "whisper": self.asr.active[0], "device": self.asr.active[1], "asrReady": self.asr.ready.is_set(),
                "counts": {"pos": len(list(POS_DIR.glob("*.wav"))), "neg": round(sum(len(read_wav(p)) for p in NEG_DIR.glob("*.wav")) / RATE)}}

    # ----- micro ---------------------------------------------------------------
    def mic_thread(self):
        import sounddevice as sd

        def cb(indata, frames, t, status):
            self.audio_q.put(indata[:, 0].copy())

        while True:
            try:
                with sd.InputStream(samplerate=RATE, channels=1, dtype="int16", blocksize=CHUNK, callback=cb):
                    log("Micro ouvert")
                    while True:
                        time.sleep(1)
            except Exception as e:
                log("Micro indisponible :", e)
                self.emit({"type": "error", "msg": f"Micro indisponible : {e}"})
                time.sleep(5)

    def next_chunk(self) -> np.ndarray:
        return self.audio_q.get()

    def record_until_silence(self, preroll: list[np.ndarray], max_s=7.0, start_s=2.0, end_s=0.8) -> np.ndarray | None:
        """Enregistre la commande : s'arrête après `end_s` de silence."""
        out = list(preroll)
        started = False
        silent = 0.0
        t0 = time.time()
        while time.time() - t0 < max_s:
            c = self.next_chunk()
            self.feat.push(c)              # garde le flux d'embeddings à jour
            out.append(c)
            rms = float(np.sqrt(np.mean(c.astype(np.float32) ** 2)))
            loud = rms > max(self.noise * 2.5, 250)
            if loud:
                started, silent = True, 0.0
            else:
                silent += CHUNK / RATE
            if not started and time.time() - t0 > start_s:
                return None
            if started and silent >= end_s:
                break
        return np.concatenate(out)

    def handle_command(self, preroll: list[np.ndarray]):
        self.asr.warm()                    # turbo se charge sur la carte pendant que tu parles
        test = os.environ.get("LIVING_DEX_TEST_WAV")   # essais sans micro : un fichier tient lieu de phrase
        audio = read_wav(Path(test)) if test else self.record_until_silence(preroll)
        if audio is None:
            self.emit({"type": "nothing"})
            return
        text, how = self.asr.text(audio, self.prompt, self.names)
        log(f"Entendu ({how}) :", text)
        self.emit({"type": "heard", "text": text} if text else {"type": "nothing"})

    def handle_train(self, req: dict):
        label, secs = req["label"], float(req.get("seconds", 2.0))
        n = int(secs * RATE / CHUNK)
        chunks = []
        for _ in range(n):
            c = self.next_chunk()
            chunks.append(c)
            if len(chunks) % 3 == 0:
                self.emit({"type": "level", "rms": float(np.sqrt(np.mean(c.astype(np.float32) ** 2)))})
        audio = np.concatenate(chunks)
        folder = POS_DIR if label == "pos" else NEG_DIR
        write_wav(folder / f"{label}-{int(time.time() * 1000)}.wav", audio)
        st = self.state()
        self.emit({"type": "train-progress", "label": label, "counts": st["counts"]})

    def audio_loop(self):
        recent: list[np.ndarray] = []      # ~0,5 s gardées avant le déclenchement
        hits = 0
        while True:
            if self.train_req:
                req, self.train_req = self.train_req, None
                self.handle_train(req)
                continue
            c = self.next_chunk()
            recent = (recent + [c])[-6:]
            rms = float(np.sqrt(np.mean(c.astype(np.float32) ** 2)))
            self.noise = 0.995 * self.noise + 0.005 * min(rms, self.noise * 3)
            self.feat.push(c)
            if self.pending_listen:
                self.pending_listen = False
                self.emit({"type": "wake", "score": 1.0, "manual": True})
                self.handle_command([])
                continue
            if self.cfg["paused"] or not self.det.ready or time.time() < self.cooldown_until:
                continue
            s = self.det.score(self.feat.window())
            hits = hits + 1 if s >= self.cfg["threshold"] else 0
            if hits >= 2:                  # 2 trames de suite : moins de fausses alertes
                hits = 0
                self.emit({"type": "wake", "score": round(s, 3)})
                self.handle_command(recent[-4:])
                self.cooldown_until = time.time() + 1.5

    # ----- WebSocket -----------------------------------------------------------
    async def handler(self, ws):
        self.clients.add(ws)
        try:
            await ws.send(json.dumps(self.state()))
            async for raw in ws:
                try:
                    m = json.loads(raw)
                except ValueError:
                    continue
                t = m.get("type")
                if t in ("hello", "prompt"):
                    self.prompt = str(m.get("prompt", self.prompt))[:900]
                    if isinstance(m.get("names"), list):
                        self.names = [str(n)[:40] for n in m["names"][:400]]
                elif t == "listen":
                    self.pending_listen = True
                elif t == "config":
                    if "threshold" in m:
                        self.cfg["threshold"] = float(min(0.99, max(0.3, m["threshold"])))
                    if "paused" in m:
                        self.cfg["paused"] = bool(m["paused"])
                    save_config(self.cfg)
                    await ws.send(json.dumps(self.state()))
                elif t == "train-record" and m.get("label") in ("pos", "neg"):
                    self.train_req = {"label": m["label"], "seconds": min(120.0, float(m.get("seconds", 2)))}
                elif t == "train-fit":
                    res = await asyncio.to_thread(fit_detector, Features())
                    self.det.load()
                    await ws.send(json.dumps({"type": "train-done", **res}))
                    await ws.send(json.dumps(self.state()))
                elif t == "train-reset":
                    for p in list(POS_DIR.glob("*.wav")) + list(NEG_DIR.glob("*.wav")):
                        p.unlink()
                    if MODEL_FILE.exists():
                        MODEL_FILE.unlink()
                    self.det = Detector()
                    await ws.send(json.dumps(self.state()))
                elif t == "state":
                    await ws.send(json.dumps(self.state()))
        finally:
            self.clients.discard(ws)

    async def quit_when_unused(self):
        """
        Appli fermée = plus aucune fenêtre connectée : on libère le micro et le
        processeur. Délai (LIVING_DEX_VOICE_IDLE, 90 s par défaut) pour un simple
        rechargement de page ; 3 min de grâce au démarrage (chargement de Whisper).
        Le raccourci relance le service à la prochaine ouverture.
        """
        idle = float(os.environ.get("LIVING_DEX_VOICE_IDLE", "90"))
        last_seen = time.time() + 180 - idle
        while True:
            await asyncio.sleep(5)
            if self.clients:
                last_seen = time.time()
            elif time.time() - last_seen > idle:
                log("Plus aucune fenêtre Living Dex ouverte : arrêt du service vocal.")
                os._exit(0)

    async def main(self):
        import websockets
        self.loop = asyncio.get_running_loop()
        threading.Thread(target=self.mic_thread, daemon=True).start()
        threading.Thread(target=self.audio_loop, daemon=True).start()

        async def announce_ready():
            await asyncio.to_thread(self.asr.ready.wait)
            self.emit(self.state())

        asyncio.create_task(announce_ready())
        asyncio.create_task(self.quit_when_unused())
        # Seule l'appli Living Dex (pages locales) peut se connecter.
        async with websockets.serve(self.handler, "127.0.0.1", PORT, origins=list(ALLOWED_ORIGINS), max_size=2 ** 16):
            log(f"Service vocal prêt sur ws://127.0.0.1:{PORT}")
            await asyncio.Future()


if __name__ == "__main__":
    # Une seule instance : si le port est pris, on s'arrête sans bruit.
    import socket
    s = socket.socket()
    try:
        s.bind(("127.0.0.1", PORT))
    except OSError:
        log("Déjà lancé.")
        sys.exit(0)
    finally:
        s.close()
    asyncio.run(Service().main())
