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
WHISPER_SIZE = os.environ.get("LIVING_DEX_WHISPER", "small")
# Processeur par défaut : la carte graphique reste libre pour Ollama (projet Esquisse, 21 h).
DEVICES = [("cuda", "float16"), ("cpu", "int8")] if os.environ.get("LIVING_DEX_GPU") == "1" else [("cpu", "int8")]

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
class Transcriber:
    def __init__(self):
        self.model = None
        self.device = "?"
        self.ready = threading.Event()
        threading.Thread(target=self._load, daemon=True).start()

    def _load(self):
        from faster_whisper import WhisperModel
        for device, ctype in DEVICES:
            try:
                m = WhisperModel(WHISPER_SIZE, device=device, compute_type=ctype)
                # essai à blanc : vérifie que les bibliothèques GPU sont là
                list(m.transcribe(np.zeros(RATE, np.float32), language="fr")[0])
                self.model, self.device = m, device
                break
            except Exception as e:
                log("Whisper", device, "indisponible :", e)
        log("Whisper prêt :", WHISPER_SIZE, self.device)
        self.ready.set()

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

    def text(self, audio_i16: np.ndarray, prompt: str, names: list[str] | None = None) -> str:
        self.ready.wait()
        if self.model is None:
            return ""
        prompt = self.build_prompt(prompt, names or [])
        audio = audio_i16.astype(np.float32) / 32768.0
        segs, _ = self.model.transcribe(audio, language="fr", initial_prompt=prompt or None, beam_size=1,
                                        vad_filter=False, condition_on_previous_text=False, temperature=0.0)
        return " ".join(s.text.strip() for s in segs).strip()


# --------------------------------------------------------------------------- #
# Service
# --------------------------------------------------------------------------- #
class Service:
    def __init__(self):
        self.cfg = load_config()
        self.feat = Features()
        self.det = Detector()
        self.asr = Transcriber()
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
                "whisper": WHISPER_SIZE, "device": self.asr.device, "asrReady": self.asr.ready.is_set(),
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
        test = os.environ.get("LIVING_DEX_TEST_WAV")   # essais sans micro : un fichier tient lieu de phrase
        audio = read_wav(Path(test)) if test else self.record_until_silence(preroll)
        if audio is None:
            self.emit({"type": "nothing"})
            return
        text = self.asr.text(audio, self.prompt, self.names)
        log("Entendu :", text)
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
