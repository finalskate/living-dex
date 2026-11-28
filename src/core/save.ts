/* ==========================================================================
 * core/save.ts — Modèle de sauvegarde (multi-jeux) et opérations pures
 * --------------------------------------------------------------------------
 * On suit chaque SPÉCIMEN : sa forme, où il est (boîte d'un jeu ou HOME) et
 * s'il est « gardé » (compte pour le living dex) ou en réserve (pour évoluer
 * ou échanger). Tout le reste (gardés, réserves, écarts HOME) est dérivé.
 * Chaque mutation écrit aussi une ligne dans le JOURNAL (multi-jeux) : c'est
 * lui qui nourrit la frise. Annuler restaure la sauvegarde entière, journal
 * compris : rien à défaire à la main.
 * Les fonctions ici sont pures : elles reçoivent une sauvegarde et la
 * modifient en place (l'appelant travaille sur une copie).
 * ========================================================================== */

import { nameOf, type FormKey } from '../home/forms';
import type { Method } from '../games/lgpe/types';
import { IMPORTED_FROM_XLSX } from '../games/lgpe/data';
import type { Channel, GameId } from './games';
import type { BallId } from './balls';

export type { GameId } from './games';
/** Identifiant d'une sauvegarde (SaveSlot). La toute première partie de
 *  Let's Go garde l'id historique 'lgpe' : aucune donnée à convertir. */
export type SlotId = string;
/** Où est le Pokémon : la boîte d'une SAUVEGARDE de jeu (son id), HOME, ou le
 *  stockage de Pokémon GO (importé ; jamais « gardé » : c'est une source, pas
 *  une case du living dex). */
export type Loc = SlotId | 'home' | 'go';

/**
 * Une sauvegarde de jeu : jeu + version + étiquette (compte Switch, « 2e
 * partie »…) + DLC possédés. Plusieurs par jeu ; un seul HOME les reçoit
 * toutes. « Recommencer » archive l'ancienne et en ouvre une neuve.
 */
export interface SaveSlot {
  id: SlotId;
  game: GameId;
  version: string;
  label: string;
  dlc: string[];
  started?: string;     // ISO (date de début, si connue)
  archived?: string;    // ISO : partie effacée / recommencée
  /** Pokédex du jeu : formes enregistrées dans CETTE sauvegarde (restent
   *  enregistrées même après un transfert vers HOME). Sert à déduire le
   *  Charme Chroma, jamais demandé. */
  reg: Record<FormKey, true>;
}

export interface Specimen {
  id: string;
  form: FormKey;
  loc: Loc;
  kept: boolean;      // true = compte pour le living dex ; false = réserve
  shiny?: boolean;    // chromatique ✨
  at?: string;        // date de capture / d'obtention (ISO)
  ball?: BallId;      // Ball de capture (suit le Pokémon dans HOME)
  /** Plus tard : IV, si on le garde pour HOME. */
  ivs?: Partial<Record<'pv' | 'att' | 'def' | 'ats' | 'dfs' | 'vit', number>>;
  /** Détails lus dans HOME (import Gemini) : affichés dans la fiche. */
  info?: SpecInfo;
  /** Sauvegarde d'origine (où il a été obtenu) : suit le Pokémon dans HOME. */
  from?: SlotId;
}

export interface SpecInfo {
  gender?: string;    // ♂ / ♀ / —
  lvl?: number;
  lang?: string;
  ot?: string;        // dresseur d'origine
  tid?: string;       // n° ID
  ability?: string;
  nature?: string;
  stats?: string;
  moves?: string;
  origin?: string;    // provenance / date / lieu, tel que lu
  notes?: string;     // spécificités (marques, ruban…)
  gmax?: boolean;     // facteur Gigamax
  fav?: boolean;      // favori dans HOME
  /** Juge de HOME, tel que lu (PV / Atq / Déf / Atq. Spé / Déf. Spé / Vit). */
  judge?: string;
  /** Pokémon GO : obscur (à purifier avant tout transfert), costumé, PC. */
  shadow?: boolean;
  costume?: boolean;
  cp?: number;
  src?: 'gemini';
}

export type LogKind = 'catch' | 'gift' | 'egg' | 'trade' | 'go' | 'evolve' | 'shiny' | 'milestone' | 'home' | 'import';

/** Une ligne du journal. `game` = canal (jeu, HOME, GO) : filtre de la frise. */
export interface LogEntry {
  id: string;
  at: string;          // ISO
  game: Channel;
  /** Sauvegarde concernée (quand il y en a plusieurs pour un jeu). */
  slot?: SlotId;
  kind: LogKind;
  form?: FormKey;
  from?: FormKey;      // évolution / échange : forme de départ
  spec?: string;       // spécimen concerné (pour annuler une capture depuis le journal)
  kept?: boolean;      // la capture a rempli une case du Pokédex
  n?: number;          // transferts HOME : nombre de Pokémon
  text?: string;       // jalon : libellé
}

/** Combo de captures Let's Go (même espèce à la suite → chances de shiny). */
export interface Combo { form: FormKey; n: number }

/** Progression d'une sauvegarde de jeu (jalons, cadeaux, zone « Tu es ici »…).
 *  Combo, Parfum, Charme et Ball en main ne servent qu'à Let's Go. */
export interface LgpeProgress {
  milestones: Record<string, boolean>;
  gifts: Record<string, boolean>;
  choices: Record<string, FormKey>;
  method: Record<FormKey, Method>;
  showAlola: boolean;
  zone: string;       // « Tu es ici »
  importNotice: boolean;
  combo: Combo | null;
  lure: boolean;      // Parfum actif
  charm: boolean;     // Charme Chroma obtenu
  ball: BallId | null; // Ball « en main » appliquée aux prochains +1
}

export type ReportKind = 'absent' | 'missing' | 'rate' | 'access' | 'other';
/** « Signaler une erreur » dans les données d'un jeu (zone, Pokémon). */
export interface Report {
  id: string;
  at: string;
  game: GameId;
  zone: string;
  form?: FormKey;
  kind: ReportKind;
  text: string;
  status: 'open' | 'sent' | 'fixed';
}

export interface SaveData {
  v: 2;
  specimens: Specimen[];
  /** Formes déjà enregistrées dans le Pokédex de HOME (même si reparties). */
  homeSeen: Record<FormKey, boolean>;
  /** Tes sauvegardes de jeu (Réglages → Mes sauvegardes). */
  slots: SaveSlot[];
  /** Sauvegarde jouée en ce moment, par jeu. */
  active: Partial<Record<GameId, SlotId>>;
  /** Progression de chaque sauvegarde (tous jeux), par id de sauvegarde. */
  games: Record<SlotId, LgpeProgress>;
  log: LogEntry[];
  /** Événements / distributions déjà récupérés : id → date (ISO). */
  eventsGot: Record<string, string>;
  /** Erreurs signalées dans les données (Réglages → Erreurs signalées). */
  reports?: Report[];
  meta: { updatedAt: string; lastExportAt?: string };
}

let seq = 0;
export const newId = () => Date.now().toString(36) + (seq++).toString(36) + Math.random().toString(36).slice(2, 6);

/** La partie Let's Go suivie depuis le début (id historique 'lgpe'). */
const FIRST_SLOT: Omit<SaveSlot, 'reg'> = { id: 'lgpe', game: 'lgpe', version: 'evoli', label: 'Sauvegarde 1', dlc: [] };

export const LGPE_DEFAULT: LgpeProgress = {
  milestones: {}, gifts: {}, choices: {}, method: {}, showAlola: true, zone: 'bourg-palette', importNotice: false,
  combo: null, lure: false, charm: false, ball: null
};

/**
 * État initial : ce qui était coché dans le tableur (sauf Évoli partenaire,
 * qui ne peut pas aller dans HOME) et la progression jusqu'à la Grotte Sombre.
 */
export function defaultSave(): SaveData {
  const specimens: Specimen[] = IMPORTED_FROM_XLSX.map(n => ({ id: newId(), form: String(n), loc: 'lgpe', kept: true, from: 'lgpe' }));
  return {
    v: 2,
    specimens,
    homeSeen: {},
    slots: [{ ...FIRST_SLOT, reg: Object.fromEntries(specimens.map(x => [x.form, true])) }],
    active: { lgpe: 'lgpe' },
    games: {
      lgpe: {
        ...LGPE_DEFAULT,
        milestones: { roche: true, cascade: true, billet: true, tranchage: true, foudre: true, lumiere: true },
        gifts: { 'carmin:59': true }, // Arcanin coché dans le tableur → cadeau déjà reçu
        zone: 'grotte-sombre', importNotice: true
      }
    },
    log: [],
    eventsGot: {},
    meta: { updatedAt: new Date().toISOString() }
  };
}

/* ----- Sauvegardes ----------------------------------------------------------- */

export type GameProgress = LgpeProgress;
/**
 * Jeu « en cours » : celui dont on regarde les écrans. Les opérations de
 * jeu (capture, évolution, jalon…) s'appliquent à sa sauvegarde jouée.
 * L'appli le règle avant chaque action (app.tsx) ; Let's Go par défaut.
 */
let PLAYING: GameId = 'lgpe';
export const setPlaying = (g: GameId) => { PLAYING = g; };
export const playing = () => PLAYING;

/** Sauvegarde jouée pour ce jeu (Let's Go : toujours une ; '' si aucune). */
export function activeSlot(s: SaveData, game: GameId = PLAYING): SlotId {
  const id = s.active?.[game];
  if (id && s.slots?.some(x => x.id === id && !x.archived)) return id;
  return s.slots?.find(x => x.game === game && !x.archived)?.id || (game === 'lgpe' ? 'lgpe' : '');
}
/** Id de la sauvegarde jouée du jeu en cours (= `loc` de ses Pokémon). */
export const lgId = (s: SaveData) => activeSlot(s, PLAYING);
/** Progression de la sauvegarde jouée du jeu en cours. */
export const lg = (s: SaveData): LgpeProgress => s.games[lgId(s)] || (s.games[lgId(s)] = { ...LGPE_DEFAULT });
/** Formes présentes dans la boîte d'une sauvegarde (parents possibles pour un œuf). */
export function inBoxMap(s: SaveData, slot: SlotId = lgId(s)): Record<FormKey, boolean> {
  const o: Record<FormKey, boolean> = {};
  s.specimens.forEach(x => { if (x.loc === slot) o[x.form] = true; });
  return o;
}
export const slotById = (s: SaveData, id: SlotId) => s.slots.find(x => x.id === id);
export const slotsOf = (s: SaveData, game: GameId) => s.slots.filter(x => x.game === game);
/** La forme est enregistrée dans le Pokédex de cette sauvegarde. */
export function register(s: SaveData, slot: SlotId, form: FormKey) {
  const x = slotById(s, slot);
  if (x) x.reg[form] = true;
}
/** Coche / décoche une forme au Pokédex de la partie jouée (Pokédex du jeu,
 *  quand l'appli n'a pas vu la capture). Renvoie le nouvel état. */
export function toggleReg(s: SaveData, form: FormKey, slot: SlotId = lgId(s)): boolean {
  const x = slotById(s, slot);
  if (!x) return false;
  if (x.reg[form]) { delete x.reg[form]; return false; }
  x.reg[form] = true;
  return true;
}
/** Charme Chroma de Let's Go : les 150 de Kanto enregistrés (sans Mew, Meltan, Melmetal). */
export function lgpeCharm(s: SaveData, slot = lgId(s)): { done: number; total: number; has: boolean } {
  const reg = slotById(s, slot)?.reg || {};
  let done = 0;
  for (let n = 1; n <= 150; n++) if (reg[String(n)]) done++;
  return { done, total: 150, has: done === 150 };
}

export interface NewSlot { game: GameId; version: string; label: string; dlc?: string[]; started?: string }
/** Ajoute une sauvegarde ; la première d'un jeu devient la sauvegarde jouée. */
export function addSlot(s: SaveData, o: NewSlot): SaveSlot {
  const slot: SaveSlot = { id: `${o.game}-${newId()}`, game: o.game, version: o.version, label: o.label.trim() || 'Sauvegarde', dlc: o.dlc || [], reg: {} };
  if (o.started) slot.started = o.started;
  s.slots.push(slot);
  s.games[slot.id] = { ...LGPE_DEFAULT };
  const cur = s.active[o.game];
  if (!cur || !slotById(s, cur) || slotById(s, cur)!.archived) s.active[o.game] = slot.id;
  return slot;
}
export function setActiveSlot(s: SaveData, id: SlotId) {
  const x = slotById(s, id);
  if (x && !x.archived) s.active[x.game] = id;
}
/** Pokémon encore dans la boîte d'une sauvegarde (perdus si on l'efface). */
export const slotSpecimens = (s: SaveData, id: SlotId) => s.specimens.filter(x => x.loc === id);
/**
 * « Recommencer » : la partie est effacée dans le jeu. L'ancienne sauvegarde
 * est archivée (son Pokédex reste dans l'historique), ce qui restait dans sa
 * boîte disparaît (ce qui est dans HOME y reste), une sauvegarde neuve prend
 * la suite (même jeu, version, étiquette et DLC). Renvoie la nouvelle.
 */
export function restartSlot(s: SaveData, id: SlotId): SaveSlot | undefined {
  const old = slotById(s, id);
  if (!old) return;
  archiveSlot(s, id);
  const fresh = addSlot(s, { game: old.game, version: old.version, label: old.label, dlc: [...old.dlc], started: new Date().toISOString() });
  s.active[old.game] = fresh.id;
  return fresh;
}
/** Archive une sauvegarde (partie effacée) : sa boîte est vidée. */
export function archiveSlot(s: SaveData, id: SlotId) {
  const old = slotById(s, id);
  if (!old) return;
  old.archived = new Date().toISOString();
  s.specimens = s.specimens.filter(x => x.loc !== id);
  if (s.active[old.game] === id) {
    const next = s.slots.find(x => x.game === old.game && !x.archived);
    if (next) s.active[old.game] = next.id; else delete s.active[old.game];
  }
}
/** Supprime une sauvegarde déclarée par erreur (vide, jamais jouée). */
export function deleteSlot(s: SaveData, id: SlotId): boolean {
  const old = slotById(s, id);
  if (!old || slotSpecimens(s, id).length || s.log.some(e => e.slot === id)) return false;
  if (old.game === 'lgpe' && (id === 'lgpe' || !slotsOf(s, 'lgpe').some(x => !x.archived && x.id !== id))) return false;
  s.slots = s.slots.filter(x => x.id !== id);
  delete s.games[id];
  if (s.active[old.game] === id) {
    const next = s.slots.find(x => x.game === old.game && !x.archived);
    if (next) s.active[old.game] = next.id; else delete s.active[old.game];
  }
  return true;
}

/* ----- Lectures dérivées ---------------------------------------------------- */

/**
 * Jeu d'origine d'un spécimen (celui de sa sauvegarde d'origine) : chaque jeu
 * a son PROPRE living dex dans HOME (un Pokémon transféré depuis Let's Go,
 * un autre depuis Rouge Feu…). null = origine inconnue (saisi dans HOME).
 */
export function originGame(s: SaveData, x: Specimen): GameId | null {
  const id = x.from ?? (x.loc !== 'home' && x.loc !== 'go' ? x.loc : undefined);
  return id ? slotById(s, id)?.game ?? null : null;
}
/** Le spécimen « gardé » d'une forme pour le living dex d'un jeu (par défaut
 *  le jeu joué ; null = les gardés d'origine inconnue, saisis dans HOME). */
export const keptOf = (s: SaveData, form: FormKey, game: GameId | null = PLAYING) =>
  s.specimens.find(x => x.form === form && x.kept && originGame(s, x) === game);
export const isKept = (s: SaveData, form: FormKey, game: GameId | null = PLAYING) => !!keptOf(s, form, game);
/** Un gardé de cette forme, quel que soit son jeu (celui de HOME d'abord). */
export const keptAny = (s: SaveData, form: FormKey) =>
  s.specimens.find(x => x.form === form && x.kept && x.loc === 'home') || s.specimens.find(x => x.form === form && x.kept);
export const spareCount = (s: SaveData, form: FormKey, loc: Loc = lgId(s)) =>
  s.specimens.filter(x => x.form === form && !x.kept && x.loc === loc).length;

export function ownedMap(s: SaveData, game: GameId = PLAYING): Record<FormKey, boolean> {
  const o: Record<FormKey, boolean> = {};
  s.specimens.forEach(x => { if (x.kept && originGame(s, x) === game) o[x.form] = true; });
  return o;
}
export function spareMap(s: SaveData, loc: Loc = lgId(s)): Record<FormKey, number> {
  const o: Record<FormKey, number> = {};
  s.specimens.forEach(x => { if (!x.kept && x.loc === loc) o[x.form] = (o[x.form] || 0) + 1; });
  return o;
}

/* ----- Journal -------------------------------------------------------------- */

export function logEvent(s: SaveData, e: Omit<LogEntry, 'id' | 'at'> & { at?: string }): LogEntry {
  const entry: LogEntry = { id: newId(), at: e.at || new Date().toISOString(), ...e } as LogEntry;
  s.log.push(entry);
  return entry;
}

/* ----- Mutations ------------------------------------------------------------ */

function add(s: SaveData, form: FormKey, kept: boolean, loc: Loc = lgId(s), at?: string): Specimen {
  const sp: Specimen = { id: newId(), form, loc, kept, at: at || new Date().toISOString() };
  if (loc !== 'home' && loc !== 'go') { sp.from = loc; register(s, loc, form); }
  s.specimens.push(sp);
  return sp;
}
/** Ligne de journal d'une action dans la sauvegarde jouée du jeu en cours. */
const lgLog = (s: SaveData): { game: GameId; slot?: SlotId } => (s.slots.length > 1 ? { game: PLAYING, slot: lgId(s) } : { game: PLAYING });
const remove = (s: SaveData, id: string) => { s.specimens = s.specimens.filter(x => x.id !== id); };

export interface CatchOpts {
  /** catch = capture sauvage (compte pour le combo) ; gift/go = reçu ; egg = éclos. */
  kind?: 'catch' | 'gift' | 'go' | 'egg';
  at?: string;        // capture oubliée : date choisie
  ball?: BallId | null;
  shiny?: boolean;
}

/** Une capture : gardée si la forme manque, sinon en réserve. */
export function catchOne(s: SaveData, form: FormKey, o: CatchOpts = {}): Specimen {
  const kind = o.kind || 'catch';
  const g = lg(s);
  const sp = add(s, form, !isKept(s, form), lgId(s), o.at);
  const ball = o.ball === undefined ? (kind === 'catch' ? g.ball : null) : o.ball;
  if (ball) sp.ball = ball;
  logEvent(s, { at: sp.at, ...lgLog(s), ...(kind === 'go' && PLAYING === 'lgpe' ? { game: 'go' as const } : {}), kind, form, spec: sp.id, kept: sp.kept });
  // Combo : seulement les captures sauvages notées « maintenant ».
  if (kind === 'catch' && !o.at && PLAYING === 'lgpe') g.combo = g.combo?.form === form ? { form, n: g.combo.n + 1 } : { form, n: 1 };
  if (o.shiny) markShiny(s, sp.id);
  return sp;
}

/** Coche / décoche « gardé ». Décocher retire le spécimen gardé. */
export function toggleKept(s: SaveData, form: FormKey): boolean {
  const k = keptOf(s, form);
  if (k) { remove(s, k.id); return false; }
  // Une réserve existe ? On la promeut plutôt que d'en créer une nouvelle.
  const spare = s.specimens.find(x => x.form === form && !x.kept && x.loc === lgId(s));
  if (spare) spare.kept = true; else add(s, form, true);
  return true;
}

export function changeSpare(s: SaveData, form: FormKey, delta: number) {
  if (delta > 0) for (let i = 0; i < delta; i++) add(s, form, false);
  else for (let i = 0; i < -delta; i++) {
    const sp = s.specimens.find(x => x.form === form && !x.kept && x.loc === lgId(s));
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
    ? s.specimens.find(x => x.form === from && !x.kept && x.loc === lgId(s)) || s.specimens.find(x => x.form === from && x.loc === lgId(s))
    : keptOf(s, from);
  if (!sp) return;
  const toKept = isKept(s, to);
  sp.form = to;
  sp.kept = !toKept;
  if (sp.loc !== 'home' && sp.loc !== 'go') register(s, sp.loc, to);
  logEvent(s, { ...lgLog(s), kind: 'evolve', form: to, from, spec: sp.id, kept: sp.kept });
}

/**
 * Chaîne complète depuis une réserve (évolutions et/ou échange interne) :
 * la réserve de `raw` devient `target` (à défaut, le gardé de la boîte :
 * Pokédex du jeu). `via` = stades traversés, enregistrés au passage.
 */
export function evolveSpareTo(s: SaveData, raw: FormKey, target: FormKey, via: FormKey[] = []) {
  const sp = s.specimens.find(x => x.form === raw && !x.kept && x.loc === lgId(s))
    || s.specimens.find(x => x.form === raw && x.kept && x.loc === lgId(s));
  if (!sp) return;
  const toKept = isKept(s, target);
  if (sp.kept) sp.kept = false; // le gardé part : la forme reste enregistrée au Pokédex de la partie
  sp.form = target;
  sp.kept = !toKept;
  via.forEach(f => register(s, sp.loc, f));
  register(s, sp.loc, target);
  logEvent(s, { ...lgLog(s), kind: 'evolve', form: target, from: raw, spec: sp.id, kept: sp.kept });
}

/**
 * Échange interne (forme d'Alola) : on donne `give` (une réserve d'abord,
 * sinon le gardé), on reçoit `get` (gardé s'il manque, sinon en réserve).
 * Renvoie le message du toast (dit si le gardé est parti).
 */
export function tradeIn(s: SaveData, give: FormKey, get: FormKey): string {
  const spare = s.specimens.find(x => x.form === give && !x.kept && x.loc === lgId(s));
  const k = keptOf(s, give);
  const sp = spare || (k?.loc === lgId(s) ? k : undefined);
  if (sp) remove(s, sp.id);
  const got = add(s, get, !isKept(s, get));
  logEvent(s, { ...lgLog(s), kind: 'trade', form: get, from: give, spec: got.id, kept: got.kept });
  const what = got.kept ? 'gardé ✓' : 'en réserve (pour évoluer)';
  return sp && !spare ? `${nameOf(get)} reçu, ${what} · ton ${nameOf(give)} gardé est parti : à recapturer`
    : `${nameOf(get)} reçu, ${what}`;
}

/** Envoie les spécimens gardés de ces formes dans HOME (depuis la sauvegarde
 *  Let's Go jouée ; « Remettre » ne sert qu'à corriger une erreur de saisie). */
export function sendToHome(s: SaveData, forms: FormKey[], from: SlotId = lgId(s)) {
  const set = new Set(forms);
  let n = 0;
  s.specimens.forEach(x => {
    if (x.kept && x.loc === from && set.has(x.form)) { x.from ||= x.loc; x.loc = 'home'; s.homeSeen[x.form] = true; n++; }
  });
  if (n) logEvent(s, { game: 'home', kind: 'home', n, form: n === 1 ? forms[0] : undefined });
}
export function bringBack(s: SaveData, form: FormKey) {
  const k = s.specimens.find(x => x.form === form && x.kept && x.loc === 'home');
  if (k) k.loc = k.from && slotById(s, k.from) && !slotById(s, k.from)!.archived ? k.from : lgId(s);
}

/* ----- HOME : saisie de la collection ------------------------------------- */

/**
 * « Il est dans mes boîtes HOME ». S'il est gardé dans un jeu, c'est un
 * transfert ; sinon il vient d'ailleurs (autre jeu, échange) : on crée le
 * spécimen directement dans HOME, sans ligne de journal (c'est un inventaire).
 */
export function homeAdd(s: SaveData, form: FormKey) {
  if (s.specimens.some(x => x.form === form && x.kept && x.loc === 'home')) return;
  // Gardé dans un jeu (le jeu joué d'abord) : c'est un transfert.
  const k = [keptOf(s, form), ...s.specimens.filter(x => x.form === form && x.kept)].find(x => x && x.loc !== 'go' && x.loc !== 'home');
  if (k) { sendToHome(s, [form], k.loc); return; }
  s.specimens.push({ id: newId(), form, loc: 'home', kept: true });
  s.homeSeen[form] = true;
}
/** Retiré des boîtes HOME (il reste enregistré au Pokédex de HOME). */
export function homeRemove(s: SaveData, form: FormKey) {
  s.specimens = s.specimens.filter(x => !(x.form === form && x.kept && x.loc === 'home'));
  s.homeSeen[form] = true;
}
export function homeSetSeen(s: SaveData, form: FormKey, on: boolean) {
  if (on) s.homeSeen[form] = true; else delete s.homeSeen[form];
}
/**
 * Saisie rapide (un appui par case) : manquant → dans HOME → enregistré
 * (plus en boîte) → manquant. À transférer → dans HOME.
 * Renvoie le nouvel état.
 */
export function homeCycle(s: SaveData, form: FormKey): 'home' | 'seen' | 'missing' {
  const k = keptAny(s, form);
  if (!k || k.loc !== 'home') {
    if (!k && s.homeSeen[form]) { homeSetSeen(s, form, false); return 'missing'; }
    homeAdd(s, form);
    return 'home';
  }
  homeRemove(s, form);
  return 'seen';
}

export function setMilestone(s: SaveData, id: string, on: boolean, label: string) {
  lg(s).milestones[id] = on;
  if (on) logEvent(s, { ...lgLog(s), kind: 'milestone', text: label });
  else s.log = s.log.filter(e => !(e.kind === 'milestone' && e.text === label));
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
  // Le journal reflète l'état : une seule ligne « shiny » par spécimen.
  s.log = s.log.filter(e => !(e.kind === 'shiny' && e.spec === id));
  if (!on) return 'Plus chromatique';
  const catchEntry = s.log.find(e => e.spec === id && (e.kind === 'catch' || e.kind === 'gift' || e.kind === 'egg' || e.kind === 'go'));
  logEvent(s, { at: catchEntry?.at, game: catchEntry?.game || 'lgpe', kind: 'shiny', form: sp.form, spec: id });
  if (sp.kept) return '✨ Chromatique gardé !';
  const k = keptOf(s, sp.form, originGame(s, sp));
  if (k?.shiny) return '✨ Chromatique en réserve (tu en gardes déjà un)';
  if (k) k.kept = false;
  sp.kept = true;
  return k ? '✨ Chromatique gardé — l’ancien passe en réserve' : '✨ Chromatique gardé !';
}
export const isShiny = (s: SaveData, form: FormKey) => !!keptOf(s, form)?.shiny;
export const shinyCount = (s: SaveData) => s.specimens.filter(x => x.kept && x.shiny).length;

/** Annule une capture : retire le spécimen et ses lignes de journal. Si c'était
 *  le gardé et qu'une réserve existe, la réserve reprend sa place. */
export function undoSpecimen(s: SaveData, id: string) {
  const sp = s.specimens.find(x => x.id === id);
  remove(s, id);
  s.log = s.log.filter(e => e.spec !== id);
  if (sp?.kept && !isKept(s, sp.form)) {
    const spare = s.specimens.find(x => x.form === sp.form && !x.kept && x.loc === sp.loc);
    if (spare) spare.kept = true;
  }
}

/** Change la date d'une ligne du journal (et de la capture associée). */
export function redate(s: SaveData, entryId: string, at: string) {
  const e = s.log.find(x => x.id === entryId);
  if (!e) return;
  e.at = at;
  if (e.spec && (e.kind === 'catch' || e.kind === 'gift' || e.kind === 'egg' || e.kind === 'go')) {
    const sp = s.specimens.find(x => x.id === e.spec);
    if (sp) sp.at = at;
    s.log.forEach(x => { if (x.kind === 'shiny' && x.spec === e.spec) x.at = at; });
  }
}

export function setBall(s: SaveData, specId: string, ball: BallId | null) {
  const sp = s.specimens.find(x => x.id === specId);
  if (!sp) return;
  if (ball) sp.ball = ball; else delete sp.ball;
}

/* ----- Combo et chances de shiny (Let's Go) ---------------------------------- */

/** Nombre de tirages : 1 + Parfum (1) + Charme Chroma (2) + bonus de combo. */
export function shinyOdds(combo: number, lure: boolean, charm: boolean): number {
  const bonus = combo >= 31 ? 11 : combo >= 21 ? 7 : combo >= 11 ? 3 : 0;
  return Math.round(4096 / (1 + (lure ? 1 : 0) + (charm ? 2 : 0) + bonus));
}

/* ----- Import / migration --------------------------------------------------- */

/** Convertit un export JSON de l'appli v1 (localStorage, clés « a26 »). */
export function fromV1(v1: any): SaveData {
  const conv = (k: string) => k.startsWith('a') ? k.slice(1) + '-alola' : k;
  const s = defaultSave();
  s.specimens = [];
  Object.entries(v1.owned || {}).forEach(([k, v]) => { if (v) add(s, conv(k), true); });
  Object.entries(v1.spare || {}).forEach(([k, n]) => { for (let i = 0; i < Number(n); i++) add(s, conv(k), false); });
  s.specimens.forEach(x => { delete x.at; }); // date inconnue
  s.slots[0].reg = Object.fromEntries(s.specimens.map(x => [x.form, true]));
  const g = lg(s);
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
  const log = Array.isArray(s.log) ? s.log : [];
  const slots: SaveSlot[] = Array.isArray(s.slots) && s.slots.length
    ? s.slots.map(x => ({ ...x, dlc: x.dlc || [], reg: x.reg || {} }))
    : [{ ...FIRST_SLOT, reg: legacyReg(s, log) }];
  const games: Record<SlotId, LgpeProgress> = { ...(s.games || {}) };
  slots.forEach(x => {
    games[x.id] = { ...LGPE_DEFAULT, ...(s.games?.[x.id] || (x.id === 'lgpe' ? d.games.lgpe : {})) };
  });
  // Origine de chaque spécimen encore dans une boîte de jeu (living dex par jeu).
  const specimens = (s.specimens || []).map(x => !x.from && x.loc !== 'home' && x.loc !== 'go' ? { ...x, from: x.loc } : x);
  return {
    ...d, ...s,
    specimens,
    homeSeen: s.homeSeen || {},
    slots,
    active: { lgpe: slots.find(x => x.game === 'lgpe' && !x.archived)?.id || 'lgpe', ...(s.active || {}) },
    games,
    log,
    eventsGot: s.eventsGot || {},
    reports: Array.isArray(s.reports) ? s.reports : [],
    meta: { ...d.meta, ...(s.meta || {}) }
  };
}

/**
 * Pokédex de la 1re partie Let's Go, reconstitué pour une sauvegarde d'avant
 * les sauvegardes multiples : ce qui est dans sa boîte, ce que son journal a
 * vu passer, et les gardés de HOME (ce que l'appli comptait déjà « à toi »).
 */
function legacyReg(s: SaveData, log: LogEntry[]): Record<FormKey, true> {
  const reg: Record<FormKey, true> = {};
  (s.specimens || []).forEach(x => { if (x.loc === 'lgpe' || (x.loc === 'home' && x.kept)) reg[x.form] = true; });
  log.forEach(e => { if (e.game === 'lgpe' && e.form && e.kind !== 'milestone') reg[e.form] = true; });
  return reg;
}
