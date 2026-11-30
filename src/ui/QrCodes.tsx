/* ==========================================================================
 * QrCodes — codes QR à scanner avec la 3DS (Soleil / Lune, Ultra-Soleil / Ultra-Lune)
 * --------------------------------------------------------------------------
 * Dans le jeu : menu X › Scanner QR, puis viser l'écran du téléphone / PC.
 *  - « Scanner des Îles » : 10 codes à la suite (10 points chacun = 100 points),
 *    d'abord des Pokémon que tu n'as pas encore (le scan les note « vus »),
 *    sans repasser par ceux déjà montrés ; puis ce que le Scanner des Îles
 *    propose aujourd'hui sur chaque île.
 *  - « Magearna » : le code de l'événement (Europe d'abord : ta console).
 *  - « Tous les codes » : 383 codes du Pokédex d'Alola (formes, sexes,
 *    chromatiques), avec recherche.
 * Les codes (grilles 41 × 41) viennent de scripts/fetch-qr.py, chargés à la
 * demande : rien à télécharger, tout marche hors ligne.
 * ========================================================================== */

import { useEffect, useMemo, useState } from 'preact/hooks';
import { nameOf, type FormKey } from '../home/forms';
import { G } from '../games/current';
import { norm } from '../voice/parse';
import { useApp } from './ctx';
import { BoxIcon, Icon } from './bits';

export interface QrCode {
  k: FormKey;
  /** Forme (« Style Hula », « Méga »…). */
  f?: string;
  sh?: 1;
  g?: 'm' | 'f';
  /** Magearna : région de la console. */
  r?: 'eu' | 'us' | 'jp';
  /** Grille de modules, bits en base64 (ligne par ligne). */
  m: string;
  /** Côté de la grille (modules). */
  w: number;
}

/** Jeux qui ont le Scanner QR. */
export const QR_GAMES = ['usum', 'sm'];
export const hasQrScanner = () => QR_GAMES.includes(G.D.game);

let cache: Promise<QrCode[]> | null = null;
export const loadQr = () => (cache ||= import('../games/usum/qr.gen.json').then(j => j.default.codes as QrCode[]));
export function useQr(): QrCode[] | null {
  const [codes, setCodes] = useState<QrCode[] | null>(null);
  useEffect(() => { let live = true; loadQr().then(c => { if (live) setCodes(c); }); return () => { live = false; }; }, []);
  return codes;
}

const REGION: Record<string, string> = { eu: 'Europe', us: 'Amérique', jp: 'Japon' };
const codeId = (c: QrCode) => [c.k, c.f || '', c.g || '', c.sh ? 's' : '', c.r || ''].join('|');
export const qrLabel = (c: QrCode) =>
  (c.f === 'Méga' ? `Méga-${nameOf(c.k)}` : nameOf(c.k))
  + (c.f && c.f !== 'Méga' ? ` · ${c.f}` : '')
  + (c.g === 'm' ? ' ♂' : c.g === 'f' ? ' ♀' : '')
  + (c.sh ? ' ✨' : '')
  + (c.r ? ` · ${REGION[c.r]}` : '');

/** Le code QR, dessiné en SVG (modules noirs sur fond blanc, marge de 4). */
export function QrImage({ c, size }: { c: QrCode; size?: number }) {
  const d = useMemo(() => {
    const bytes = Uint8Array.from(atob(c.m), ch => ch.charCodeAt(0));
    const bit = (i: number) => (bytes[i >> 3] >> (7 - (i & 7))) & 1;
    let p = '';
    for (let y = 0; y < c.w; y++) {
      let x = 0;
      while (x < c.w) {
        if (!bit(y * c.w + x)) { x++; continue; }
        const s = x;
        while (x < c.w && bit(y * c.w + x)) x++;
        p += `M${s + 4} ${y + 4}h${x - s}v1h${s - x}z`;
      }
    }
    return p;
  }, [c.m, c.w]);
  const n = c.w + 8;
  return (
    <svg class="qr-img" viewBox={`0 0 ${n} ${n}`} width={size} height={size} role="img" aria-label={`Code QR : ${qrLabel(c)}`} shape-rendering="crispEdges">
      <rect width={n} height={n} fill="#fff" />
      <path d={d} fill="#000" />
    </svg>
  );
}

/* ----- Codes déjà montrés (par appareil : simple confort, pas la sauvegarde) ----- */
const SHOWN_KEY = 'living-dex-qr-montres';
function readShown(): string[] {
  try { return JSON.parse(localStorage.getItem(SHOWN_KEY) || '[]'); } catch { return []; }
}
function writeShown(ids: string[]) {
  try { localStorage.setItem(SHOWN_KEY, JSON.stringify(ids.slice(-400))); } catch { /* navigation privée */ }
}

type Mode = 'scan' | 'magearna' | 'all';
/** Ce que l'on ouvre : un mode, ou le code d'un Pokémon. */
export type QrStart = Mode | FormKey;

const DAYS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
const ISLAND: Record<string, string> = { melemele: 'Mele-Mele', akala: 'Akala', ulaula: 'Ula-Ula', poni: 'Poni' };

export function QrSheet({ start, onClose }: { start: QrStart; onClose: () => void }) {
  const codes = useQr();
  const initialMode: Mode = start === 'scan' || start === 'magearna' || start === 'all' ? start : start === '801' ? 'magearna' : 'all';
  const [mode, setMode] = useState<Mode>(initialMode);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div class="sheet-backdrop qr-backdrop" onClick={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div class="sheet sheet-wide qr-sheet" role="dialog" aria-label="Codes QR">
        <div class="sheet-head">
          <div>
            <span class="eyebrow">{G.D.title} · Scanner QR</span>
            <h2 class="h2">Codes QR</h2>
          </div>
          <button type="button" class="icon-btn" onClick={onClose} aria-label="Fermer"><Icon name="close" /></button>
        </div>
        <div class="filters" role="tablist" aria-label="Codes QR">
          {([['scan', 'Scanner des Îles'], ['magearna', 'Magearna'], ['all', 'Tous les codes']] as [Mode, string][]).map(([m, label]) => (
            <button type="button" role="tab" aria-selected={mode === m} class={'pill' + (mode === m ? ' on' : '')} onClick={() => setMode(m)}>{label}</button>
          ))}
        </div>
        {!codes ? <p class="empty">Chargement des codes…</p>
          : mode === 'scan' ? <ScanRun codes={codes} />
          : mode === 'magearna' ? <MagearnaQr codes={codes} />
          : <AllCodes codes={codes} first={initialMode === 'all' && start !== 'all' ? start : null} />}
        <p class="note qr-how">
          Dans le jeu : menu X › <b>Scanner QR</b>, puis vise l’écran. Monte la luminosité, tiens la 3DS à 20-30 cm, sans reflet.
          Un code du Pokédex note le Pokémon « vu » (avec sa forme) et donne 10 points ; Magearna en donne 20.
        </p>
      </div>
    </div>
  );
}

/** 10 codes à la suite pour remplir les 100 points du Scanner des Îles. */
function ScanRun({ codes }: { codes: QrCode[] }) {
  const { plan } = useApp();
  const [shown, setShown] = useState(readShown);
  const [i, setI] = useState(0);
  /** Une espèce / forme par code (sans chromatique, Méga ni Magearna),
   *  d'abord celles qui te manquent, puis celles jamais montrées. */
  const run = useMemo(() => {
    const owned = new Set(plan.rows.filter(r => r.owned).map(r => r.key));
    const seen = new Set(shown);
    const pool = codes.filter(c => !c.r && !c.sh && c.f !== 'Méga');
    const one = new Map<string, QrCode>();
    pool.forEach(c => { if (!one.has(c.k)) one.set(c.k, c); });
    const score = (c: QrCode) => (seen.has(codeId(c)) ? 2 : 0) + (owned.has(c.k) ? 1 : 0);
    return [...one.values()].sort((a, b) => score(a) - score(b));
  }, [codes]); // ordre figé à l'ouverture : la liste ne bouge pas pendant le scan
  const c = run[i % run.length];
  const go = (d: number) => {
    const next = Math.max(0, i + d);
    if (d > 0 && !shown.includes(codeId(c))) { const s = [...shown, codeId(c)]; setShown(s); writeShown(s); }
    setI(next);
  };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'ArrowRight' || e.key === ' ') { e.preventDefault(); go(1); } if (e.key === 'ArrowLeft') go(-1); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });
  const pts = Math.min(100, i * 10);
  return (
    <div class="qr-run">
      <div class="qr-stage">
        <button type="button" class="qr-tap" onClick={() => go(1)} aria-label="Code scanné : suivant"><QrImage c={c} /></button>
        <div class="qr-side">
          <span class="eyebrow">Code {i + 1}{i < 10 ? ' / 10' : ''}</span>
          <span class="qr-name"><BoxIcon k={c.k} scale={1} /> {qrLabel(c)}</span>
          <div class="qr-points" aria-label={`${pts} points sur 100`}>
            <div class="qr-bar"><i style={{ width: `${pts}%` }} /></div>
            <span class="note">{pts >= 100 ? '100 points : le Scanner des Îles est prêt ✓' : `${pts} / 100 points (ce code en donne 10)`}</span>
          </div>
          <div class="qr-nav">
            <button type="button" class="btn btn-ghost" disabled={i === 0} onClick={() => go(-1)}>Précédent</button>
            <button type="button" class="btn btn-yellow" onClick={() => go(1)}>Scanné, suivant <Icon name="right" size={18} /></button>
          </div>
          <span class="note">Appuie sur le code (ou Espace / flèche) quand la 3DS l’a lu. Le Scanner QR garde 10 scans d’avance, puis 1 revient toutes les 2 h. Ne change pas l’heure de la 3DS : il se bloquerait jusqu’au lendemain.</span>
        </div>
      </div>
      <IslandScanToday />
    </div>
  );
}

/** Ce que le Scanner des Îles fait apparaître aujourd'hui, île par île. */
function IslandScanToday() {
  const { plan, openMon } = useApp();
  const today = DAYS[new Date().getDay()];
  const list = useMemo(() => {
    const out: { k: FormKey; zone: string; island: string; owned: boolean }[] = [];
    for (const k of G.E.ALL_KEYS) {
      for (const s of G.E.SOURCES[k] || []) {
        if (s.mode !== 'scan' || !s.note.includes(`le ${today} seulement`)) continue;
        const z = G.E.ZONE_BY_ID[s.zone] as { map?: string } | undefined;
        out.push({ k, zone: s.zoneName, island: ISLAND[z?.map || ''] || '', owned: !!plan.rows.find(r => r.key === k)?.owned });
      }
    }
    return out;
  }, [plan, today]);
  if (!list.length) return null;
  return (
    <section class="qr-today" aria-label="Scanner des Îles aujourd’hui">
      <span class="eyebrow">Scanner des Îles · aujourd’hui ({today})</span>
      <p class="note">Lance-le sur l’île du Pokémon voulu : il apparaît 1 h dans la zone indiquée.</p>
      <ul class="plain-list qr-today-list">
        {list.map(x => (
          <li><button type="button" class={'chip' + (x.owned ? ' chip-done' : '')} onClick={() => openMon(x.k)}>
            <BoxIcon k={x.k} scale={1} /> <b>{nameOf(x.k)}</b> {x.island && <span>{x.island}</span>} · {x.zone}{x.owned ? ' ✓' : ''}
          </button></li>
        ))}
      </ul>
    </section>
  );
}

function MagearnaQr({ codes }: { codes: QrCode[] }) {
  const all = codes.filter(c => c.r);
  const [r, setR] = useState<'eu' | 'us' | 'jp'>('eu');
  const c = all.find(x => x.r === r) || all[0];
  if (!c) return <p class="empty">Code introuvable.</p>;
  return (
    <div class="qr-stage">
      <QrImage c={c} />
      <div class="qr-side">
        <span class="qr-name"><BoxIcon k="801" scale={1} /> Magearna · niv. 50 · code {REGION[c.r!]}</span>
        <ol class="qr-steps">
          <li>Deviens <b>Maître de la Ligue</b> d’Alola (Conseil 4 battu).</li>
          <li>Scanne ce code avec le Scanner QR : le code <b>Europe</b> pour une console européenne (les autres sont refusés).</li>
          <li>Va voir le livreur dans la boutique « Antique et Chic » du <b>Centre Commercial d’Ekaeka</b>.</li>
        </ol>
        <p class="note">Le code ne périme jamais et marche sans Internet (Soleil, Lune, Ultra-Soleil, Ultra-Lune). Il vaut 20 points pour le Scanner des Îles. Pour HOME, il passe par la Banque Pokémon.</p>
        <div class="chips" role="group" aria-label="Région de la console">
          {all.map(x => <button type="button" class={'chip' + (x.r === r ? ' chip-on' : '')} aria-pressed={x.r === r} onClick={() => setR(x.r!)}>{REGION[x.r!]}</button>)}
        </div>
      </div>
    </div>
  );
}

type AllFilter = 'all' | 'todo' | 'forms' | 'shiny';
function AllCodes({ codes, first }: { codes: QrCode[]; first: FormKey | null }) {
  const { plan } = useApp();
  const owned = useMemo(() => new Set(plan.rows.filter(r => r.owned).map(r => r.key)), [plan]);
  const [q, setQ] = useState('');
  const [f, setF] = useState<AllFilter>('all');
  const dex = codes.filter(c => !c.r);
  const [sel, setSel] = useState<QrCode | null>(() => (first && (dex.find(c => c.k === first && !c.sh) || dex.find(c => c.k === first))) || null);
  const list = useMemo(() => {
    const n = norm(q);
    return dex.filter(c => {
      if (f === 'todo' && owned.has(c.k)) return false;
      if (f === 'forms' && !c.f && !c.g) return false;
      if (f === 'shiny' && !c.sh) return false;
      return !n || norm(qrLabel(c)).includes(n) || c.k.split('-')[0] === n;
    });
  }, [dex, q, f, owned]);
  const pos = sel ? list.findIndex(c => codeId(c) === codeId(sel)) : -1;
  const step = (d: number) => { if (list.length) setSel(list[(Math.max(pos, 0) + d + list.length) % list.length]); };
  const noCode = first && !dex.some(c => c.k === first);
  return (
    <div class="qr-all">
      {noCode && <p class="note warn-txt">{nameOf(first!)} n’a pas de code QR (légendaires, fabuleux et Ultra-Chimères ne s’échangent pas par QR, et les codes viennent du Pokédex de Soleil / Lune).</p>}
      {sel && (
        <div class="qr-stage">
          <QrImage c={sel} />
          <div class="qr-side">
            <span class="qr-name"><BoxIcon k={sel.k} scale={1} /> {qrLabel(sel)}</span>
            <span class="note">{owned.has(sel.k) ? 'Tu l’as déjà dans cette partie.' : 'Il te manque : le scanner le note « vu » au Pokédex.'}</span>
            <div class="qr-nav">
              <button type="button" class="btn btn-ghost" onClick={() => step(-1)}>Précédent</button>
              <button type="button" class="btn btn-ghost" onClick={() => step(1)}>Suivant <Icon name="right" size={18} /></button>
            </div>
          </div>
        </div>
      )}
      <label class="search search-inline qr-search">
        <Icon name="search" size={18} />
        <input type="search" placeholder="Chercher un Pokémon, une forme…" value={q} onInput={e => setQ((e.target as HTMLInputElement).value)} />
      </label>
      <div class="filters" role="group" aria-label="Filtrer les codes">
        {([['all', 'Tous'], ['todo', 'Il me manque'], ['forms', 'Formes et sexes'], ['shiny', 'Chromatiques']] as [AllFilter, string][]).map(([id, label]) => (
          <button type="button" class={'pill' + (f === id ? ' on' : '')} aria-pressed={f === id} onClick={() => setF(id)}>{label}</button>
        ))}
        <span class="note qr-count">{list.length} code{list.length > 1 ? 's' : ''}</span>
      </div>
      <div class="qr-grid">
        {list.map(c => (
          <button type="button" class={'qr-tile' + (sel && codeId(sel) === codeId(c) ? ' on' : '') + (owned.has(c.k) ? '' : ' missing')} onClick={() => { setSel(c); document.querySelector('.qr-sheet')?.scrollTo({ top: 0, behavior: 'smooth' }); }}>
            <BoxIcon k={c.k} scale={1} />
            <span>{qrLabel(c)}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
