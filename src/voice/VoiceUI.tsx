/* ==========================================================================
 * VoiceUI — tout ce qui touche à la voix dans l'appli (PC uniquement)
 * --------------------------------------------------------------------------
 * - VoiceProvider : connexion au service vocal local (ws://127.0.0.1:5181),
 *   exécution des phrases entendues via le registre de commandes, réponse
 *   dite à voix haute (voix française de Windows, hors ligne).
 * - MicButton (barre du haut), VoiceBubble (« J'écoute… »), VoiceHelp
 *   (aide-mémoire généré depuis le registre), VoiceSettings (entraînement du
 *   mot code, sensibilité, pause).
 * Sans service lancé, l'appli marche normalement : le micro est juste grisé.
 * ========================================================================== */

import type { ComponentChildren } from 'preact';
import { createContext } from 'preact';
import { useContext, useEffect, useRef, useState } from 'preact/hooks';
import { useApp } from '../ui/ctx';
import { Icon } from '../ui/bits';
import { COMMANDS, interpret, whisperPrompt } from './commands';
import { openPalette } from '../ui/Search';

import { lg } from '../core/save';
const URL = 'ws://127.0.0.1:5181';
const RETRY_MS = 10000;
const POS_TARGET = 20;      // « Living Dex » à enregistrer (conseillé)
const NEG_TARGET = 90;      // secondes de bruit de fond (conseillé)

interface SvcState {
  model: boolean; threshold: number; paused: boolean; whisper: string; device: string; asrReady: boolean;
  counts: { pos: number; neg: number };
}
/** `text` = phrase affichée (noms compris corrigés) ; `raw` = ce que Whisper a écrit. */
interface Heard { text: string; raw: string; reply: string; ok: boolean; at: number }
type Phase = 'idle' | 'listening' | 'thinking';

interface VoiceApi {
  conn: 'connecting' | 'on' | 'off';
  svc: SvcState | null;
  phase: Phase;
  heard: Heard[];
  helpOpen: boolean;
  setHelpOpen: (v: boolean) => void;
  send: (m: object) => void;
  train: { busy: null | 'pos' | 'neg' | 'fit'; result: string | null; level: number };
  record: (label: 'pos' | 'neg', seconds: number) => void;
}

const VCtx = createContext<VoiceApi | null>(null);
export const useVoice = () => useContext(VCtx);

/* ----- Sons et voix ----------------------------------------------------------- */
let audio: AudioContext | null = null;
function beep(freq = 880, ms = 120) {
  try {
    audio = audio || new AudioContext();
    const o = audio.createOscillator(), g = audio.createGain();
    o.frequency.value = freq;
    g.gain.setValueAtTime(0.12, audio.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + ms / 1000);
    o.connect(g).connect(audio.destination);
    o.start();
    o.stop(audio.currentTime + ms / 1000);
  } catch { /* pas de son : tant pis */ }
}
function speak(text: string) {
  if (!text || !('speechSynthesis' in window)) return;
  const u = new SpeechSynthesisUtterance(text.replace(/[✨✓]/g, ''));
  const voices = speechSynthesis.getVoices();
  // Voix locale de Windows (marche hors ligne) de préférence.
  u.voice = voices.find(v => v.lang.startsWith('fr') && v.localService) || voices.find(v => v.lang.startsWith('fr')) || null;
  u.lang = 'fr-FR';
  u.rate = 1.1;
  speechSynthesis.cancel();
  speechSynthesis.speak(u);
}

/* ----- Fournisseur ------------------------------------------------------------- */
export function VoiceProvider({ children, undoLast, openSearch }: { children: ComponentChildren; undoLast: () => boolean; openSearch: (q: string) => void }) {
  const api = useApp();
  const apiRef = useRef(api);
  apiRef.current = api;
  const [conn, setConn] = useState<VoiceApi['conn']>('off');
  const [svc, setSvc] = useState<SvcState | null>(null);
  const [phase, setPhase] = useState<Phase>('idle');
  const [heard, setHeard] = useState<Heard[]>([]);
  const [helpOpen, setHelpOpen] = useState(false);
  const [train, setTrain] = useState<VoiceApi['train']>({ busy: null, result: null, level: 0 });
  const ws = useRef<WebSocket | null>(null);
  const enabled = api.desktop;

  useEffect(() => {
    if (!enabled) return;
    let stop = false;
    let timer: ReturnType<typeof setTimeout>;
    const connect = () => {
      if (stop) return;
      setConn(c => (c === 'on' ? c : 'connecting'));
      const s = new WebSocket(URL);
      ws.current = s;
      s.onopen = () => { setConn('on'); s.send(JSON.stringify({ type: 'hello', ...whisperPrompt(apiRef.current) })); };
      s.onclose = () => { setConn('off'); setSvc(null); setPhase('idle'); ws.current = null; if (!stop) timer = setTimeout(connect, RETRY_MS); };
      s.onerror = () => s.close();
      s.onmessage = ev => {
        let m: any;
        try { m = JSON.parse(ev.data); } catch { return; }
        switch (m.type) {
          case 'state': setSvc(m); break;
          case 'wake': beep(880); setPhase('listening'); break;
          case 'nothing': beep(330, 160); setPhase('idle'); break;
          case 'heard': {
            setPhase('idle');
            const r = interpret(m.text, { api: apiRef.current, undoLast, openHelp: () => setHelpOpen(true), openSearch, pick: openPalette.pick });
            speak(r.reply);
            if (!r.id) apiRef.current.toast(r.reply);
            setHeard(h => [{ text: r.text, raw: m.text, reply: r.reply, ok: !!r.id, at: Date.now() }, ...h].slice(0, 8));
            break;
          }
          case 'level': setTrain(t => ({ ...t, level: m.rms })); break;
          case 'train-progress': setTrain(t => ({ ...t, busy: null, level: 0 })); setSvc(v => v && { ...v, counts: m.counts }); beep(660, 90); break;
          case 'train-done': setTrain({ busy: null, result: m.msg, level: 0 }); break;
          case 'error': apiRef.current.toast(m.msg); break;
        }
      };
    };
    connect();
    return () => { stop = true; clearTimeout(timer); ws.current?.close(); };
  }, [enabled]);

  // Whisper reconnaît mieux les noms qu'on lui annonce : zone, évolutions prêtes, derniers notés, cibles.
  useEffect(() => {
    if (conn === 'on') ws.current?.send(JSON.stringify({ type: 'prompt', ...whisperPrompt(api) }));
  }, [conn, lg(api.save).zone, api.plan, api.save.log.length]);

  // Pendant la transcription : « Je réfléchis » (le service n'envoie rien entre les deux).
  useEffect(() => {
    if (phase !== 'listening') return;
    const t = setTimeout(() => setPhase(p => (p === 'listening' ? 'thinking' : p)), 2500);
    return () => clearTimeout(t);
  }, [phase]);

  const send = (m: object) => { if (ws.current?.readyState === WebSocket.OPEN) ws.current.send(JSON.stringify(m)); };
  const record = (label: 'pos' | 'neg', seconds: number) => {
    setTrain(t => ({ ...t, busy: label, result: null }));
    beep(990, 140);
    // petit délai : le bip ne doit pas être enregistré
    setTimeout(() => send({ type: 'train-record', label, seconds }), 250);
  };
  const value: VoiceApi = { conn, svc, phase, heard, helpOpen, setHelpOpen, send, train: { ...train, busy: train.busy }, record };
  return <VCtx.Provider value={value}>{children}{enabled && <><VoiceBubble />{helpOpen && <VoiceHelp />}</>}</VCtx.Provider>;
}

/* ----- Bouton micro (barre du haut) ------------------------------------------- */
export function MicButton() {
  const v = useVoice();
  if (!v) return null;
  const st = v.conn !== 'on' ? 'off' : v.phase !== 'idle' ? v.phase : v.svc?.paused ? 'paused' : v.svc?.model ? 'ready' : 'nomodel';
  const title = {
    off: 'Service vocal non lancé (il démarre avec le raccourci Living Dex)',
    paused: 'Écoute du mot code en pause',
    ready: 'Dis « Living Dex » puis ta commande',
    nomodel: 'Mot code pas encore entraîné : clique pour parler, ou entraîne-le dans Réglages',
    listening: 'J’écoute…', thinking: 'Je transcris…'
  }[st];
  return (
    <button type="button" class={'mic-btn mic-' + st} title={title} aria-label={title} onClick={() => v.setHelpOpen(!v.helpOpen)}>
      <Icon name="mic" size={20} />
    </button>
  );
}

/** Bulle flottante : ce que la voix est en train de faire, puis ce qui a été compris. */
function VoiceBubble() {
  const v = useVoice()!;
  const [recent, setRecent] = useState(false);
  const last = v.heard[0];
  useEffect(() => {
    if (!last) return;
    setRecent(true);
    const t = setTimeout(() => setRecent(false), 5000);
    return () => clearTimeout(t);
  }, [last?.at]);
  if (v.phase === 'idle' && !recent) return null;
  return (
    <div class={'voice-bubble phase-' + v.phase} role="status">
      <span class="vb-dot" aria-hidden="true" />
      {v.phase === 'listening' ? 'J’écoute…' : v.phase === 'thinking' ? 'Je transcris…' : <span title={last.raw !== last.text ? `Whisper a écrit : « ${last.raw} »` : undefined}>« {last.text} » <b>{last.ok ? '✓' : '?'}</b></span>}
    </div>
  );
}

/** Aide-mémoire : généré à partir du registre de commandes. */
function VoiceHelp() {
  const v = useVoice()!;
  return (
    <div class="sheet-backdrop" onClick={e => { if (e.target === e.currentTarget) v.setHelpOpen(false); }}>
      <div class="sheet voice-help" role="dialog" aria-label="Commandes vocales">
        <div class="sheet-head">
          <span class="h2">Ce que tu peux dire</span>
          <button type="button" class="icon-btn" onClick={() => v.setHelpOpen(false)} aria-label="Fermer"><Icon name="close" /></button>
        </div>
        <p class="note">
          {v.conn !== 'on' ? 'Le service vocal n’est pas lancé : il démarre avec le raccourci « Living Dex » du Bureau.'
            : v.svc?.model ? <>Dis <b>« Living Dex »</b>, attends le bip, puis :</> : <>Mot code pas encore entraîné (Réglages → Voix). En attendant, clique sur <b>Parler</b>, puis :</>}
        </p>
        <ul class="voice-cmds">
          {COMMANDS.map(c => (
            <li><span class="h4">{c.title}</span><span class="chips">{c.examples.map(e => <span class="chip chip-static">« {e} »</span>)}</span></li>
          ))}
        </ul>
        {v.heard.length > 0 && <>
          <span class="eyebrow">Dernières phrases entendues</span>
          <ul class="plain-list voice-heard">
            {v.heard.map(h => <li class={h.ok ? '' : 'miss'} title={h.raw !== h.text ? `Whisper a écrit : « ${h.raw} »` : undefined}>« {h.text} »{h.raw !== h.text && <span class="note"> (entendu « {h.raw} »)</span>} <span class="note">→ {h.reply}</span></li>)}
          </ul>
        </>}
        <div class="sheet-foot">
          <button type="button" class="btn btn-yellow" disabled={v.conn !== 'on' || v.phase !== 'idle'} onClick={() => v.send({ type: 'listen' })}>
            <Icon name="mic" size={18} /> Parler
          </button>
        </div>
      </div>
    </div>
  );
}

/* ----- Réglages → Voix ---------------------------------------------------------- */
export function VoiceSettings() {
  const v = useVoice();
  const [confirm, setConfirm] = useState(false);
  if (!v) return null;
  const s = v.svc;
  const busy = v.train.busy;
  return (
    <div class="panel voice-settings" id="set-voix">
      <h2 class="h2">Voix</h2>
      {v.conn !== 'on' || !s ? (
        <p class="note">Service vocal non lancé. Il démarre tout seul avec le raccourci « Living Dex » du Bureau (journal : <code>%TEMP%\living-dex-voix.log</code>).</p>
      ) : <>
        <p class="note">
          Service lancé · Whisper « {s.whisper} » {s.asrReady ? `prêt (${s.device === 'cuda' ? 'carte graphique' : 'processeur'})` : 'en chargement…'}
          {' · '}mot code {s.model ? 'entraîné ✓' : 'pas encore entraîné'}
        </p>

        <span class="h4">1. Ta voix : dis « Living Dex » après chaque bip</span>
        <div class="train-row">
          <button type="button" class="btn btn-yellow btn-sm" disabled={!!busy} onClick={() => v.record('pos', 2)}>
            {busy === 'pos' ? 'Parle maintenant…' : 'Enregistrer « Living Dex »'}
          </button>
          <span class="note">{s.counts.pos} / {POS_TARGET} conseillés · varie le ton, la distance, avec le jeu allumé</span>
        </div>
        <span class="h4">2. Le bruit de fond : jeu allumé, parle normalement SANS dire le mot code</span>
        <div class="train-row">
          <button type="button" class="btn btn-ghost btn-sm" disabled={!!busy} onClick={() => v.record('neg', 30)}>
            {busy === 'neg' ? 'Enregistrement (30 s)…' : 'Enregistrer 30 s de bruit'}
          </button>
          <span class="note">{s.counts.neg} s / {NEG_TARGET} s conseillées</span>
        </div>
        {busy && <span class="level" aria-hidden="true"><i style={{ width: `${Math.min(100, v.train.level / 40)}%` }} /></span>}
        <span class="h4">3. Entraîner le détecteur</span>
        <div class="train-row">
          <button type="button" class="btn btn-yellow btn-sm" disabled={!!busy || s.counts.pos < 8 || !s.counts.neg}
            onClick={() => { v.send({ type: 'train-fit' }); }}>Entraîner</button>
          {v.train.result && <span class="note">{v.train.result}</span>}
        </div>

        <span class="h4">Sensibilité</span>
        <div class="train-row">
          <input type="range" min="0.5" max="0.98" step="0.01" value={s.threshold} aria-label="Seuil de détection du mot code"
            onChange={e => v.send({ type: 'config', threshold: Number((e.target as HTMLInputElement).value) })} />
          <span class="note">{s.threshold >= 0.9 ? 'stricte (moins de fausses alertes)' : s.threshold <= 0.7 ? 'large (réagit plus facilement)' : 'équilibrée'} · {s.threshold.toFixed(2)}</span>
        </div>
        <div class="chips">
          <button type="button" class="btn btn-ghost btn-sm" onClick={() => v.send({ type: 'config', paused: !s.paused })}>{s.paused ? 'Reprendre l’écoute' : 'Mettre l’écoute en pause'}</button>
          <button type="button" class="btn btn-ghost btn-sm" onClick={() => v.setHelpOpen(true)}>Aide-mémoire</button>
          {!confirm
            ? <button type="button" class="btn btn-ghost btn-sm" onClick={() => setConfirm(true)}>Recommencer l’entraînement…</button>
            : <button type="button" class="btn btn-danger btn-sm" onClick={() => { setConfirm(false); v.send({ type: 'train-reset' }); }}>Effacer les enregistrements</button>}
        </div>
      </>}
    </div>
  );
}
