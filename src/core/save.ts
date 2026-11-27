/* ==========================================================================
 * core/save.ts — Modèle de sauvegarde (multi-jeux) et opérations pures
 * --------------------------------------------------------------------------
 * On suit chaque SPÉCIMEN : sa forme, où il est (boîte d'un jeu ou HOME) et
 * s'il est « gardé » (compte pour le living dex) ou en réserve (pour évoluer
 * ou échanger). Tout le reste (gardés, réserves, écarts HOME) est dérivé.
 * Les fonctions ici sont pures : elles reçoivent une sauvegarde et la
 * modifient en place (l'appelant travaille sur une copie).
 * ========================================================================== */

import type { FormKey } from '../home/forms';
import type { Method } from '../games/lgpe/types';
import { IMPORTED_FROM_XLSX } from '../games/lgpe/data';

export type GameId = 'lgpe';
export type Loc = GameId | 'home';

export interface Specimen {
  id: string;
  form: FormKey;
  loc: Loc;
  kept: boolean;      // true = compte pour le living dex ; false = réserve
  shiny?: boolean;    // chromatique ✨
}

export interface LgpeProgress {
  milestones: Record<string, boolean>;
  gifts: Record<string, boolean>;
  choices: Record<string, FormKey>;
  method: Record<FormKey, Method>;
  showAlola: boolean;
  zone: string;       // « Tu es ici »
  importNotice: boolean;
}

export interface SaveData {
  v: 2;
  specimens: Specimen[];
  /** Formes déjà enregistrées dans le Pokédex de HOME (même si reparties). */
  homeSeen: Record<FormKey, boolean>;
  games: { lgpe: LgpeProgress };
  meta: { updatedAt: string; lastExportAt?: string };
}

let seq = 0;
export const newId = () => Date.now().toString(36) + (seq++).toString(36) + Math.random().toString(36).slice(2, 6);

/**
 * État initial : ce qui était coché dans le tableur (sauf Évoli partenaire,
 * qui ne peut pas aller dans HOME) et la progression jusqu'à la Grotte Sombre.
 */
export function defaultSave(): SaveData {
  return {
    v: 2,
    specimens: IMPORTED_FROM_XLSX.map(n => ({ id: newId(), form: String(n), loc: 'lgpe', kept: true })),
    homeSeen: {},
    games: {
      lgpe: {
        milestones: { roche: true, cascade: true, billet: true, tranchage: true, foudre: true, lumiere: true },
        gifts: { 'carmin:59': true }, // Arcanin coché dans le tableur → cadeau déjà reçu
        choices: {}, method: {}, showAlola: true, zone: 'grotte-sombre', importNotice: true
      }
    },
    meta: { updatedAt: new Date().toISOString() }
  };
}

/* ----- Lectures dérivées ---------------------------------------------------- */

export const keptOf = (s: SaveData, form: FormKey) => s.specimens.find(x => x.form === form && x.kept);
export const isKept = (s: SaveData, form: FormKey) => !!keptOf(s, form);
export const spareCount = (s: SaveData, form: FormKey, loc: Loc = 'lgpe') =>
  s.specimens.filter(x => x.form === form && !x.kept && x.loc === loc).length;

export function ownedMap(s: SaveData): Record<FormKey, boolean> {
  const o: Record<FormKey, boolean> = {};
  s.specimens.forEach(x => { if (x.kept) o[x.form] = true; });
  return o;
}
export function spareMap(s: SaveData, loc: Loc = 'lgpe'): Record<FormKey, number> {
  const o: Record<FormKey, number> = {};
  s.specimens.forEach(x => { if (!x.kept && x.loc === loc) o[x.form] = (o[x.form] || 0) + 1; });
  return o;
}

/* ----- Mutations ------------------------------------------------------------ */

function add(s: SaveData, form: FormKey, kept: boolean, loc: Loc = 'lgpe'): Specimen {
  const sp = { id: newId(), form, loc, kept };
  s.specimens.push(sp);
  return sp;
}
const remove = (s: SaveData, id: string) => { s.specimens = s.specimens.filter(x => x.id !== id); };

/** Une capture : gardée si la forme manque, sinon en réserve. */
export function catchOne(s: SaveData, form: FormKey): Specimen {
  return add(s, form, !isKept(s, form));
}

/** Coche / décoche « gardé ». Décocher retire le spécimen gardé. */
export function toggleKept(s: SaveData, form: FormKey): boolean {
  const k = keptOf(s, form);
  if (k) { remove(s, k.id); return false; }
  // Une réserve existe ? On la promeut plutôt que d'en créer une nouvelle.
  const spare = s.specimens.find(x => x.form === form && !x.kept && x.loc === 'lgpe');
  if (spare) spare.kept = true; else add(s, form, true);
  return true;
}

export function changeSpare(s: SaveData, form: FormKey, delta: number) {
  if (delta > 0) for (let i = 0; i < delta; i++) add(s, form, false);
  else for (let i = 0; i < -delta; i++) {
    const sp = s.specimens.find(x => x.form === form && !x.kept && x.loc === 'lgpe');
    if (sp) remove(s, sp.id);
  }
}

/**
 * Un spécimen de `from` a évolué en `to`. On prend d'abord une réserve
 * (`fromSpare`), sinon le gardé. Le résultat est gardé si `to` manque,
 * sinon il part en réserve.
 */
export function evolve(s: SaveData, from: FormKey, to: FormKey, fromSpare: boolean) {
  const sp = fromSpare
    ? s.specimens.find(x => x.form === from && !x.kept && x.loc === 'lgpe')
    : keptOf(s, from);
  if (!sp) return;
  const toKept = isKept(s, to);
  sp.form = to;
  sp.kept = !toKept;
}

/**
 * Chaîne complète depuis une réserve (évolutions et/ou échange interne) :
 * la réserve de `raw` devient `target`.
 */
export function evolveSpareTo(s: SaveData, raw: FormKey, target: FormKey) {
  const sp = s.specimens.find(x => x.form === raw && !x.kept && x.loc === 'lgpe');
  if (!sp) return;
  const toKept = isKept(s, target);
  sp.form = target;
  sp.kept = !toKept;
}

/** Échange interne (forme d'Alola) : on donne `give`, on reçoit `get`. */
export function tradeIn(s: SaveData, give: FormKey, get: FormKey) {
  const sp = s.specimens.find(x => x.form === give && !x.kept && x.loc === 'lgpe') || keptOf(s, give);
  if (sp) remove(s, sp.id);
  catchOne(s, get);
}

/** Envoie les spécimens gardés de ces formes dans HOME (Let's Go ↔ HOME est réversible). */
export function sendToHome(s: SaveData, forms: FormKey[]) {
  const set = new Set(forms);
  s.specimens.forEach(x => {
    if (x.kept && x.loc === 'lgpe' && set.has(x.form)) { x.loc = 'home'; s.homeSeen[x.form] = true; }
  });
}
export function bringBack(s: SaveData, form: FormKey) {
  const k = s.specimens.find(x => x.form === form && x.kept && x.loc === 'home');
  if (k) k.loc = 'lgpe';
}

/**
 * Marque une capture comme chromatique. Si elle était partie en réserve et que
 * le spécimen gardé n'est pas chromatique, on échange : le chromatique devient
 * le gardé, l'ancien passe en réserve. Renvoie le message du toast.
 */
export function markShiny(s: SaveData, id: string, on = true): string {
  const sp = s.specimens.find(x => x.id === id);
  if (!sp) return '';
  sp.shiny = on;
  if (!on) return 'Plus chromatique';
  if (sp.kept) return '✨ Chromatique gardé !';
  const k = keptOf(s, sp.form);
  if (k?.shiny) return '✨ Chromatique en réserve (tu en gardes déjà un)';
  if (k) k.kept = false;
  sp.kept = true;
  return k ? '✨ Chromatique gardé — l’ancien passe en réserve' : '✨ Chromatique gardé !';
}
export const isShiny = (s: SaveData, form: FormKey) => !!keptOf(s, form)?.shiny;
export const shinyCount = (s: SaveData) => s.specimens.filter(x => x.kept && x.shiny).length;

export function undoSpecimen(s: SaveData, id: string) { remove(s, id); }

/* ----- Import / migration --------------------------------------------------- */

/** Convertit un export JSON de l'appli v1 (localStorage, clés « a26 »). */
export function fromV1(v1: any): SaveData {
  const conv = (k: string) => k.startsWith('a') ? k.slice(1) + '-alola' : k;
  const s = defaultSave();
  s.specimens = [];
  Object.entries(v1.owned || {}).forEach(([k, v]) => { if (v) add(s, conv(k), true); });
  Object.entries(v1.spare || {}).forEach(([k, n]) => { for (let i = 0; i < Number(n); i++) add(s, conv(k), false); });
  const g = s.games.lgpe;
  g.milestones = { ...(v1.milestones || {}) };
  g.gifts = Object.fromEntries(Object.entries(v1.gifts || {}).map(([id, v]) => [id.replace(/:a(\d+)$/, ':$1-alola'), !!v]));
  g.choices = { ...(v1.choices || {}) };
  g.method = Object.fromEntries(Object.entries(v1.method || {}).map(([k, m]) => [conv(k), m as Method]));
  g.showAlola = v1.showAlola !== false;
  if (v1.ui?.zone) g.zone = v1.ui.zone;
  g.importNotice = false;
  return s;
}

/** Lit un JSON importé : sauvegarde v2, ou export v1 à convertir. */
export function parseImport(json: any): SaveData {
  if (json && json.v === 2 && Array.isArray(json.specimens)) return migrate(json);
  if (json && typeof json.owned === 'object') return fromV1(json);
  throw new Error('Format de fichier inconnu');
}

/** Complète une sauvegarde d'une version antérieure avec les champs récents. */
export function migrate(s: SaveData): SaveData {
  const d = defaultSave();
  return {
    ...d, ...s,
    homeSeen: s.homeSeen || {},
    games: { lgpe: { ...d.games.lgpe, ...(s.games?.lgpe || {}) } },
    meta: { ...d.meta, ...(s.meta || {}) }
  };
}
