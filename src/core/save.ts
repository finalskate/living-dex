/* ==========================================================================
 * core/save.ts — Modèle de sauvegarde (multi-jeux) et opérations pures
 * --------------------------------------------------------------------------
 * On suit chaque SPÉCIMEN : sa forme et où il est (boîte d'un jeu, HOME,
 * stockage GO). « Je l'ai » (la case du Pokédex est remplie) et « en double »
 * sont DÉDUITS (settle) : par forme et par jeu d'origine, un seul spécimen
 * remplit la case — celui que tu as choisi, sinon celui de HOME, sinon un
 * chromatique, sinon le plus ancien. Rien à cocher à la main.
 * Chaque mutation écrit aussi une ligne dans le JOURNAL (multi-jeux) : c'est
 * lui qui nourrit la frise. Annuler restaure la sauvegarde entière, journal
 * compris : rien à défaire à la main.
 * Les fonctions ici sont pures : elles reçoivent une sauvegarde et la
 * modifient en place (l'appelant travaille sur une copie).
 * ========================================================================== */

import { nameOf, type FormKey } from '../home/forms';
import type { Method } from '../games/lgpe/types';
import { IMPORTED_FROM_XLSX } from '../games/lgpe/data';
import { CHANNEL_BY_ID, type Channel, type GameId } from './games';
import { GAME_BY_ID } from './catalog';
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
  /** DÉDUIT par settle() : true = il remplit la case (« je l'ai ») ;
   *  false = en double (pour évoluer ou échanger). Ne pas le modifier à la main. */
  kept: boolean;
  /** Choisi à la main pour remplir la case (« c'est celui-ci qui compte »). */
  pin?: boolean;
  shiny?: boolean;    // chromatique ✨
  at?: string;        // date de capture / d'obtention (ISO)
  ball?: BallId;      // Ball de capture (suit le Pokémon dans HOME)
  /** Plus tard : IV, si on le garde pour HOME. */
  ivs?: Partial<Record<'pv' | 'att' | 'def' | 'ats' | 'dfs' | 'vit', number>>;
  /** Détails lus dans HOME (import Gemini) : affichés dans la fiche. */
  info?: SpecInfo;
  /** Sauvegarde d'origine (où il a été obtenu) : suit le Pokémon dans HOME. */
  from?: SlotId;
  /** Jeu d'où il est arrivé dans HOME : le logo en haut à droite de sa fiche
   *  HOME (lu par Gemini). C'est lui qui le fait compter dans le Pokédex de ce
   *  jeu dans HOME (onglet « Jeux »). */
  came?: HomeSource;
  /** Version lue avec le logo (« bouclier », « evoli »…), si elle se distingue. */
  cameVer?: string;
  /** Marque d'origine (petit symbole de la fiche HOME) : où il a été ATTRAPÉ.
   *  Les récompenses de HOME (Keldeo, Meloetta…) la demandent. */
  mark?: OriginMark;
  /** Forme à collectionner (onglet « Formes » de HOME) : id PokéAPI
   *  (« vivillon-marine », « unown-b »), lue dans la colonne « Forme » de
   *  l'import. Absente : forme inconnue (jamais devinée). */
  variant?: string;
}

/** Marques d'origine : 6G (pentagone), 7G (trèfle d'Alola), Console virtuelle
 *  (Game Boy), GO, Let's Go, Galar, Sinnoh (DEPS), Hisui, Paldea, Z-A,
 *  Rouge Feu / Vert Feuille, aucune, autre. */
export type OriginMark = '6g' | '7g' | 'vc' | 'go' | 'lgpe' | 'galar' | 'sinnoh' | 'hisui' | 'paldea' | 'za' | 'frlg' | 'none' | 'other';

/** Logo du jeu sur la fiche HOME : un jeu de l'appli, ou GO, HOME (cadeau),
 *  Pokémon Bank (tout ce qui vient de la 3DS), Pokémon Champions, autre. */
export type HomeSource = GameId | 'go' | 'home' | 'bank' | 'champions' | 'other';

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

/** have = noté « déjà là » (rattrapage, sans date) ; gone = parti (échangé,
 *  relâché) ; friend = reçu d'un ami ; event = distribution récupérée. */
export type LogKind = 'catch' | 'gift' | 'egg' | 'trade' | 'go' | 'friend' | 'have' | 'gone' | 'evolve' | 'shiny' | 'milestone' | 'home' | 'import' | 'item' | 'event';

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
  /** Pour annuler : spécimen retiré par cette action (échange, départ). */
  snap?: Specimen;
  /** Évolution notée sans spécimen de départ connu (créé de toutes pièces). */
  made?: boolean;
  /** Transfert HOME / import : spécimens concernés (créés ou déplacés). */
  specs?: string[];
  /** Import : de quoi revenir en arrière. */
  undo?: { removed: Specimen[]; changed: [string, FormKey][]; shiny: string[]; logs: string[];
    /** Spécimens reconnus et mis à jour par l'import, tels qu'ils étaient. */
    before?: Specimen[];
    /** Formes enregistrées au Pokédex de la sauvegarde par l'import. */
    reg?: { slot: SlotId; forms: FormKey[] } };
  /** Évolution : objets pris dans le sac (rendus si on l'annule). Objet ramassé : `text` = son nom. */
  items?: string[];
  /** Évolution : objets utilisés (pierre…), même s'ils n'étaient pas notés dans le sac (affichage). */
  tools?: string[];
  /** Distribution récupérée : son identifiant (Événements). */
  ev?: string;
  /** Formes que CETTE action a enregistrées au Pokédex d'une sauvegarde
   *  (annuler les retire, sauf si un autre de tes Pokémon les y garde). */
  reg?: { slot: SlotId; forms: FormKey[] };
  /** Cadeau du jeu reçu (id) et choix unique fait (groupe) : annuler les défait. */
  gift?: string;
  choice?: string;
  /** Formes que cette action a fait enregistrer au Pokédex de HOME. */
  seen?: FormKey[];
  /** Étapes d'histoire cochées par cette ligne (annulable du journal). */
  ms?: string[];
  /** Étape du sauvetage 3DS cochée par cette ligne. */
  rescue?: string;
  /** Mission secondaire cochée par cette ligne (« s20 »). */
  mission?: string;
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
  /** Sac : objets utiles au plan (pierres, objets d'évolution…) → combien tu en as. */
  bag?: Record<string, number>;
  /** « Pas maintenant » : élément du fil → nombre d'étapes d'histoire faites à ce moment-là
   *  (il revient quand une étape de plus est cochée). */
  later?: Record<string, number>;
  /** Missions secondaires faites (« s20 » → true). Les principales suivent l'histoire. */
  missions?: Record<string, boolean>;
  /** Légendes Arceus : Flammes Étranges trouvées (games/pla/hunts.ts, « w:… » → true). */
  wisps?: Record<string, boolean>;
  /** Légendes Arceus : Zarbi de l'Alphabet Zarbi trouvés (« u:H » → true). */
  unown?: Record<string, boolean>;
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
  /** Sauvetage 3DS (HOME → Sauvetage 3DS) : étape cochée → date (ISO). */
  rescue?: Record<string, string>;
  /** Pokédex de l'onglet « Jeux » de HOME lus par Gemini : id du Pokédex →
   *  date de lecture et, par n° national, enregistré ou non. Sert à vérifier
   *  le classement par logo, jamais à retirer des Pokémon. */
  homeGames?: Record<string, { at: string; entries: Record<string, boolean> }>;
  /** Formes à collectionner cochées à la main (onglet « Formes » de HOME) :
   *  id PokéAPI → true. Les Pokémon de HOME à la forme lue comptent aussi. */
  formsHave?: Record<string, true>;
  /** model 3 = « je l'ai » déduit (settle). */
  meta: { updatedAt: string; lastExportAt?: string; model?: number };
}

let seq = 0;
export const newId = () => Date.now().toString(36) + (seq++).toString(36) + Math.random().toString(36).slice(2, 6);

/** La partie Let's Go suivie depuis le début (id historique 'lgpe'). */
const FIRST_SLOT: Omit<SaveSlot, 'reg'> = { id: 'lgpe', game: 'lgpe', version: 'evoli', label: 'Sauvegarde 1', dlc: [] };

/** Progression vide, en lecture seule (gelée) : pour une partie neuve, `newProgress()`. */
export const LGPE_DEFAULT: Readonly<LgpeProgress> = Object.freeze({
  milestones: Object.freeze({}), gifts: Object.freeze({}), choices: Object.freeze({}), method: Object.freeze({}),
  showAlola: true, zone: 'bourg-palette', importNotice: false, combo: null, lure: false, charm: false, ball: null
}) as LgpeProgress;
/** Progression vide d'une partie, avec ses propres objets (jamais partagés entre sauvegardes). */
export const newProgress = (): LgpeProgress => ({ ...LGPE_DEFAULT, milestones: {}, gifts: {}, choices: {}, method: {} });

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
        ...newProgress(),
        milestones: { roche: true, cascade: true, billet: true, tranchage: true, foudre: true, lumiere: true },
        gifts: { 'carmin:59': true }, // Arcanin coché dans le tableur → cadeau déjà reçu
        zone: 'grotte-sombre', importNotice: true
      }
    },
    log: [],
    eventsGot: {},
    meta: { updatedAt: new Date().toISOString(), model: 3 }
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
export const lg = (s: SaveData): LgpeProgress => s.games[lgId(s)] || (s.games[lgId(s)] = newProgress());
/** Formes présentes dans la boîte d'une sauvegarde (parents possibles pour un œuf). */
export function inBoxMap(s: SaveData, slot: SlotId = lgId(s)): Record<FormKey, boolean> {
  const o: Record<FormKey, boolean> = {};
  s.specimens.forEach(x => { if (x.loc === slot) o[x.form] = true; });
  return o;
}
export const slotById = (s: SaveData, id: SlotId) => s.slots.find(x => x.id === id);
export const slotsOf = (s: SaveData, game: GameId) => s.slots.filter(x => x.game === game);
/** La forme est enregistrée dans le Pokédex de cette sauvegarde. */
export function register(s: SaveData, slot: SlotId, form: FormKey, acc?: FormKey[]): boolean {
  const x = slotById(s, slot);
  if (!x || x.reg[form]) return false;
  x.reg[form] = true;
  if (acc && !acc.includes(form)) acc.push(form);
  return true;
}
/** Annule des enregistrements faits par une action, sauf les formes qu'un
 *  autre Pokémon de cette sauvegarde (en boîte ou transféré) justifie encore. */
export function unregister(s: SaveData, r: { slot: SlotId; forms: FormKey[] } | undefined) {
  const x = r && slotById(s, r.slot);
  if (!x) return;
  r!.forms.forEach(f => { if (!s.specimens.some(y => y.form === f && (y.from ?? y.loc) === r!.slot)) delete x.reg[f]; });
}
const regOf = (slot: SlotId, forms: FormKey[]) => (forms.length ? { reg: { slot, forms } } : {});
/** Sauvegarde qui peut être supprimée : vide, jamais jouée, aucun Pokémon
 *  transféré depuis elle (ils perdraient leur jeu d'origine). */
export function canDeleteSlot(s: SaveData, id: SlotId): boolean {
  const old = slotById(s, id);
  if (!old || s.specimens.some(x => x.loc === id || x.from === id) || s.log.some(e => e.slot === id)) return false;
  return !(old.game === 'lgpe' && (id === 'lgpe' || !slotsOf(s, 'lgpe').some(x => !x.archived && x.id !== id)));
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

/** Zone de départ quand « Bourg Palette » (défaut) existe aussi dans le jeu sans être le départ
 *  (Or / Argent / Cristal : Kanto après la Ligue). Les autres jeux retombent sur leur 1re zone. */
const START_ZONE: Partial<Record<GameId, string>> = { vc2: 'bourg-geon' };
export interface NewSlot { game: GameId; version: string; label: string; dlc?: string[]; started?: string }
/** Ajoute une sauvegarde ; la première d'un jeu devient la sauvegarde jouée. */
export function addSlot(s: SaveData, o: NewSlot): SaveSlot {
  const slot: SaveSlot = { id: `${o.game}-${newId()}`, game: o.game, version: o.version, label: o.label.trim() || 'Sauvegarde', dlc: o.dlc || [], reg: {} };
  if (o.started) slot.started = o.started;
  s.slots.push(slot);
  s.games[slot.id] = { ...newProgress(), ...(START_ZONE[o.game] ? { zone: START_ZONE[o.game] } : {}) };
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
  logEvent(s, { game: old.game, ...(s.slots.length > 1 && { slot: fresh.id }), kind: 'milestone', text: `Partie recommencée (${old.label}) : l’ancienne est effacée` });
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
  if (!old || !canDeleteSlot(s, id)) return false;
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
 * Jeu d'origine d'un spécimen : celui de SA sauvegarde (où il est, ou d'où il
 * a été transféré). Chaque jeu a son PROPRE living dex (un Pokémon transféré
 * depuis Let's Go, un autre depuis Rouge Feu…). null = aucune sauvegarde
 * suivie par l'appli : saisi ou importé dans HOME. Le logo de sa fiche HOME
 * (`came`) ne suffit pas : un Pokémon au logo Évoli peut venir d'une ANCIENNE
 * partie, il ne remplit pas la case du living dex de la partie suivie (il
 * compte quand même au Pokédex Let's Go de HOME : voir core/home.ts).
 */
export function originGame(s: SaveData, x: Specimen): GameId | null {
  const id = x.from ?? (x.loc !== 'home' && x.loc !== 'go' ? x.loc : undefined);
  return id ? slotById(s, id)?.game ?? null : null;
}
/** Logo que HOME affiche (ou affichera) sur sa fiche : celui lu, sinon le jeu
 *  de sa sauvegarde — Pokémon Bank pour tout ce qui vient de la 3DS. */
export function logoOf(s: SaveData, x: Specimen): HomeSource | null {
  if (x.came) return x.came;
  const g = originGame(s, x);
  if (!g) return null;
  const h = GAME_BY_ID[g]?.home;
  return h === 'bank' || h === 'transporter' ? 'bank' : g;
}
/** Le spécimen « gardé » d'une forme pour le living dex d'un jeu (par défaut
 *  le jeu joué ; null = les gardés d'origine inconnue, saisis dans HOME). */
export const keptOf = (s: SaveData, form: FormKey, game: GameId | null = PLAYING) =>
  s.specimens.find(x => x.form === form && x.kept && originGame(s, x) === game);
export const isKept = (s: SaveData, form: FormKey, game: GameId | null = PLAYING) => !!keptOf(s, form, game);
/** Un gardé de cette forme, quel que soit son jeu (celui de HOME d'abord). */
export const keptAny = (s: SaveData, form: FormKey) =>
  s.specimens.find(x => x.form === form && x.kept && x.loc === 'home') || s.specimens.find(x => x.form === form && x.kept);
/**
 * Qui remplit la case : choisi à la main, puis dans HOME, puis chromatique,
 * puis celui qui la remplissait déjà (un nouveau venu ne le délogue pas),
 * puis le plus ancien (sans date = noté d'avant). < 0 : `a` passe avant `b`.
 */
function rank(a: Specimen, b: Specimen): number {
  return (+!a.pin - +!b.pin) || (+(a.loc !== 'home') - +(b.loc !== 'home')) || (+!a.shiny - +!b.shiny)
    || (+!a.kept - +!b.kept) || (a.at || '').localeCompare(b.at || '');
}
/** Change la forme d'un spécimen (évolution) : il repart de zéro dans sa nouvelle case. */
export function reform(x: Specimen, to: FormKey) {
  x.form = to;
  x.kept = false;
  delete x.pin;
}
/** Groupe d'un spécimen : forme + jeu d'origine (chaque jeu a son living dex). */
const groupOf = (s: SaveData, x: Specimen) => x.form + '|' + originGame(s, x);

/**
 * Remet « je l'ai / en double » d'aplomb : par forme et par jeu d'origine,
 * exactement un spécimen remplit la case s'il en existe un. GO : jamais.
 * `forms` : ne regarder que ces formes (plus rapide). Appelée après chaque
 * changement : impossible d'avoir un double alors que la case est vide.
 */
export function settle(s: SaveData, forms?: Iterable<FormKey>) {
  const only = forms ? new Set(forms) : null;
  const best = new Map<string, Specimen>();
  const keys = new Map<Specimen, string>();
  for (const x of s.specimens) {
    if (only && !only.has(x.form)) continue;
    if (x.loc === 'go') { x.kept = false; continue; }
    const k = groupOf(s, x);
    keys.set(x, k);
    const cur = best.get(k);
    if (!cur || rank(x, cur) < 0) best.set(k, x);
  }
  keys.forEach((k, x) => { x.kept = best.get(k) === x; });
}

/** « C'est celui-ci qui compte » : ce spécimen remplit la case de sa forme. */
export function pinSpecimen(s: SaveData, id: string) {
  const sp = s.specimens.find(x => x.id === id);
  if (!sp || sp.loc === 'go') return;
  const g = groupOf(s, sp);
  s.specimens.forEach(x => { if (x.form === sp.form && groupOf(s, x) === g) delete x.pin; });
  sp.pin = true;
  settle(s, [sp.form]);
}

/** Tes spécimens d'une forme pour le living dex d'un jeu (celui qui compte d'abord). */
export const specimensOf = (s: SaveData, form: FormKey, game: GameId | null = PLAYING) =>
  s.specimens.filter(x => x.form === form && x.loc !== 'go' && originGame(s, x) === game)
    .sort((a, b) => +b.kept - +a.kept || (a.at || '').localeCompare(b.at || ''));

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

/** Ajoute un spécimen (date = maintenant ; `at: null` = sans date) puis remet
 *  « je l'ai / en double » d'aplomb pour sa forme. */
function add(s: SaveData, form: FormKey, loc: Loc = lgId(s), at?: string | null, regs?: FormKey[]): Specimen {
  const sp: Specimen = { id: newId(), form, loc, kept: false };
  if (at !== null) sp.at = at || new Date().toISOString();
  if (loc !== 'home' && loc !== 'go') { sp.from = loc; register(s, loc, form, regs); }
  s.specimens.push(sp);
  settle(s, [form]);
  return sp;
}
/** Ligne de journal d'une action dans la sauvegarde jouée du jeu en cours. */
const lgLog = (s: SaveData): { game: GameId; slot?: SlotId } => (s.slots.length > 1 ? { game: PLAYING, slot: lgId(s) } : { game: PLAYING });
const remove = (s: SaveData, id: string) => {
  const sp = s.specimens.find(x => x.id === id);
  s.specimens = s.specimens.filter(x => x.id !== id);
  if (sp) settle(s, [sp.form]);
};

export interface CatchOpts {
  /** catch = capture sauvage (compte pour le combo) ; gift/go = reçu ; egg = éclos ;
   *  friend = reçu d'un ami ; have = « déjà là » (rattrapage, sans date). */
  kind?: 'catch' | 'gift' | 'go' | 'egg' | 'friend' | 'have';
  at?: string;        // capture oubliée : date choisie
  ball?: BallId | null;
  shiny?: boolean;
  /** Cadeau du jeu reçu (id de la source) : coché dans l'histoire, décoché si on annule. */
  gift?: string;
  /** Choix unique (starter…) : ce groupe retient ce Pokémon. */
  choice?: string;
}

/** Reçu dans Let's Go depuis le Parc GO : il quitte le stockage GO (le plus
 *  ordinaire de cette forme, s'il y en a un). Renvoie celui retiré. */
export function leaveGo(s: SaveData, k: FormKey): Specimen | undefined {
  const list = s.specimens.filter(x => x.loc === 'go' && x.form === k && !x.info?.shadow && !x.info?.costume);
  if (!list.length) return;
  const pick = list.find(x => !x.shiny) || list[0];
  s.specimens = s.specimens.filter(x => x.id !== pick.id);
  return pick;
}

/** Un Pokémon obtenu : il remplit la case si elle était vide, sinon il est en double. */
export function catchOne(s: SaveData, form: FormKey, o: CatchOpts = {}): Specimen {
  const kind = o.kind || 'catch';
  const g = lg(s);
  const slot = lgId(s);
  const regs: FormKey[] = [];
  const sp = add(s, form, slot, kind === 'have' ? null : o.at, regs);
  const ball = o.ball === undefined ? (kind === 'catch' ? g.ball : null) : o.ball;
  if (ball) sp.ball = ball;
  // Reçu au Parc GO : il porte la marque GO (ne compte pas au Pokédex Let's Go
  // de HOME) et quitte le stockage GO (il y revient si on annule).
  const parc = kind === 'go' && PLAYING === 'lgpe';
  const fromGo = parc ? leaveGo(s, form) : undefined;
  if (parc) sp.mark = 'go';
  const gift = o.gift && !g.gifts[o.gift] ? o.gift : undefined;
  if (o.gift) g.gifts[o.gift] = true;
  const choice = o.choice && g.choices[o.choice] !== form ? o.choice : undefined;
  if (o.choice) g.choices[o.choice] = form;
  logEvent(s, { at: sp.at, ...lgLog(s), ...(parc ? { game: 'go' as const, slot } : {}), kind, form, spec: sp.id, kept: sp.kept,
    ...regOf(slot, regs), ...(gift && { gift }), ...(choice && { choice }), ...(fromGo && { snap: { ...fromGo } }) });
  // Combo : seulement les captures sauvages notées « maintenant ».
  if (kind === 'catch' && !o.at && PLAYING === 'lgpe') g.combo = g.combo?.form === form ? { form, n: g.combo.n + 1 } : { form, n: 1 };
  if (o.shiny) markShiny(s, sp.id);
  return sp;
}

/**
 * Un Pokémon est parti (échangé, relâché). Il reste au Pokédex de la partie.
 * La ligne du journal garde une copie : « Annuler » le fait revenir.
 */
export function goneSpecimen(s: SaveData, id: string): string {
  const sp = s.specimens.find(x => x.id === id);
  if (!sp) return '';
  const wasKept = sp.kept;
  const where = channelOf(s, sp);
  remove(s, id);
  logEvent(s, { ...where, kind: 'gone', form: sp.form, snap: { ...sp } });
  const left = specimensOf(s, sp.form, originGame(s, sp)).length;
  return `${nameOf(sp.form)} parti${wasKept ? left ? ' · un double remplit la case' : ' · il te manque de nouveau' : ''}`;
}

/** Spécimen de `from` dans la boîte jouée qui va évoluer : un double d'abord. */
const pickToEvolve = (s: SaveData, from: FormKey) => {
  const box = s.specimens.filter(x => x.form === from && x.loc === lgId(s));
  return box.find(x => !x.kept && !x.shiny) || box.find(x => !x.kept) || box[0];
};

/**
 * Un de tes `from` a évolué en `to` (sauvegarde jouée). On prend d'abord un
 * double (ou le spécimen `id` choisi dans la fiche) ; si aucun `from` n'est
 * noté, le `to` est créé quand même (évolué avant d'être noté). Le reste (case remplie ou double) est déduit.
 * Renvoie le message du toast.
 */
export function evolve(s: SaveData, from: FormKey, to: FormKey, id?: string, items: string[] = []): string {
  const sp = (id && s.specimens.find(x => x.id === id && x.form === from)) || pickToEvolve(s, from);
  const regs: FormKey[] = [];
  let target: Specimen;
  // La ligne va à la sauvegarde où il est (une autre partie du même jeu, choisie dans la fiche).
  const where = sp ? channelOf(s, sp) : lgLog(s);
  const slot = sp ? sp.loc : lgId(s);
  if (sp) {
    reform(sp, to);
    if (sp.loc !== 'home' && sp.loc !== 'go') register(s, sp.loc, to, regs);
    settle(s, [from, to]);
    target = sp;
  } else target = add(s, to, lgId(s), undefined, regs);
  const used = useItems(s, items);
  logEvent(s, { ...where, kind: 'evolve', form: to, from, spec: target.id, kept: target.kept, ...(sp ? {} : { made: true }), ...(used.length ? { items: used } : {}), ...toolsOf(items), ...regOf(slot, regs) });
  const lost = sp && !isKept(s, from, originGame(s, sp)) ? ` · il te manque de nouveau ${nameOf(from)}` : '';
  return `${nameOf(from)} → ${nameOf(to)}${target.kept ? ' · nouveau ✓' : ' · en double'}${lost}${itemsText(items, used)}`;
}

/**
 * Chaîne complète depuis une réserve (évolutions et/ou échange interne) :
 * la réserve de `raw` devient `target` (à défaut, le gardé de la boîte :
 * Pokédex du jeu). `via` = stades traversés, enregistrés au passage.
 */
export function evolveSpareTo(s: SaveData, raw: FormKey, target: FormKey, via: FormKey[] = [], items: string[] = []) {
  const sp = pickToEvolve(s, raw);
  if (!sp) return;
  const regs: FormKey[] = [];
  reform(sp, target);
  via.forEach(f => register(s, sp.loc, f, regs));
  register(s, sp.loc, target, regs);
  settle(s, [raw, target]);
  const used = useItems(s, items);
  logEvent(s, { ...lgLog(s), kind: 'evolve', form: target, from: raw, spec: sp.id, kept: sp.kept, ...(used.length ? { items: used } : {}), ...toolsOf(items), ...regOf(sp.loc, regs) });
}

/* ----- Sac : objets utiles au plan ------------------------------------------ */

/** Progression d'une sauvegarde précise (la jouée par défaut). */
const progressOf = (s: SaveData, slot: SlotId = lgId(s)): LgpeProgress => s.games[slot] || (s.games[slot] = newProgress());
/** Sauvegarde concernée par une ligne du journal. */
const slotOfEntry = (s: SaveData, e: LogEntry): SlotId => e.slot || activeSlot(s, e.game as GameId);

export const bagCount = (s: SaveData, item: string, slot: SlotId = lgId(s)) => progressOf(s, slot).bag?.[item] || 0;

/** Corrige le nombre d'un objet dans le sac (sans ligne de journal). */
export function setBag(s: SaveData, item: string, n: number, slot: SlotId = lgId(s)) {
  const g = progressOf(s, slot);
  const bag = g.bag || (g.bag = {});
  if (n > 0) bag[item] = Math.floor(n); else delete bag[item];
}

/** « Pas maintenant » (at = nombre d'étapes faites) ou « Remettre » (at = null). */
export function setLater(s: SaveData, id: string, at: number | null) {
  const g = lg(s);
  const m = g.later || (g.later = {});
  if (at === null) delete m[id]; else m[id] = at;
}

/** Objet ramassé (ou acheté) : +n dans le sac, une ligne au journal (annulable). */
export function pickItem(s: SaveData, item: string, n = 1) {
  setBag(s, item, bagCount(s, item) + n);
  logEvent(s, { ...lgLog(s), kind: 'item', text: item, n });
}

/** Objets de l'évolution, pour le journal (sans doublon). */
const toolsOf = (items: string[]) => (items.length ? { tools: [...new Set(items)] } : {});

/** Prend dans le sac les objets utilisés (ceux qu'il a). Renvoie ceux pris. */
function useItems(s: SaveData, items: string[]): string[] {
  const used: string[] = [];
  items.forEach(it => { const n = bagCount(s, it); if (n > 0) { setBag(s, it, n - 1); used.push(it); } });
  return used;
}
/** « · sac : −1 Pierre Lune » (ou « sac : pas de … ») — sans accord : les objets ont les deux genres. */
function itemsText(items: string[], used: string[]): string {
  if (!items.length) return '';
  const missing = items.filter((it, i) => items.indexOf(it) === i && !used.includes(it));
  return (used.length ? ` · sac : ${used.map(it => `−1 ${it}`).join(', ')}` : '')
    + (missing.length ? ` · sac : pas de ${missing.join(', ')}` : '');
}
const giveBack = (s: SaveData, e: LogEntry) => (e.items || []).forEach(it => setBag(s, it, bagCount(s, it, slotOfEntry(s, e)) + 1, slotOfEntry(s, e)));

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
  const regs: FormKey[] = [];
  const got = add(s, get, lgId(s), undefined, regs);
  logEvent(s, { ...lgLog(s), kind: 'trade', form: get, from: give, spec: got.id, kept: got.kept, ...(sp ? { snap: { ...sp } } : {}), ...regOf(lgId(s), regs) });
  const what = got.kept ? 'nouveau ✓' : 'en double (pour évoluer)';
  return sp && !spare ? `${nameOf(get)} reçu, ${what} · ton seul ${nameOf(give)} est parti : il te manque de nouveau`
    : `${nameOf(get)} reçu, ${what}`;
}

/** Envoie les spécimens gardés de ces formes dans HOME (depuis la sauvegarde
 *  Let's Go jouée ; « Remettre » ne sert qu'à corriger une erreur de saisie). */
export function sendToHome(s: SaveData, forms: FormKey[], from: SlotId = lgId(s)) {
  const set = new Set(forms);
  moveToHome(s, s.specimens.filter(x => x.kept && x.loc === from && set.has(x.form)));
}
/** Déplace ces Pokémon dans HOME : une ligne de journal (annulable), qui
 *  retient les formes nouvellement enregistrées au Pokédex de HOME. */
function moveToHome(s: SaveData, list: Specimen[], text?: string): number {
  const moved: string[] = [], seen: FormKey[] = [];
  list.forEach(x => {
    if (x.loc === 'home' || x.loc === 'go') return;
    x.from ||= x.loc; x.loc = 'home';
    if (!s.homeSeen[x.form] && !seen.includes(x.form)) seen.push(x.form);
    s.homeSeen[x.form] = true; moved.push(x.id);
  });
  const n = moved.length;
  if (!n) return 0;
  settle(s, list.map(x => x.form));
  logEvent(s, { game: 'home', kind: 'home', n, form: new Set(list.map(x => x.form)).size === 1 ? list[0].form : undefined, specs: moved, ...(seen.length ? { seen } : {}), ...(text ? { text } : {}) });
  return n;
}
/** Tous les Pokémon d'une sauvegarde (gardés et doubles) sont partis dans HOME
 *  (cartouche 3DS vidée dans Bank puis HOME). Renvoie combien. */
export function sendSlotToHome(s: SaveData, slot: SlotId): number {
  const sl = slotById(s, slot);
  const list = s.specimens.filter(x => x.loc === slot);
  return moveToHome(s, list, sl && `${list.length} Pokémon de ${CHANNEL_BY_ID[sl.game]?.name ?? sl.game} (${sl.label}) passés dans HOME`);
}
/** Transfère CE Pokémon d'une partie vers HOME (même s'il est en double). */
export function sendSpecimenToHome(s: SaveData, id: string) {
  const x = s.specimens.find(y => y.id === id);
  if (x) moveToHome(s, [x]);
}
/** Ramène CE Pokémon de HOME dans une partie : il appartient désormais à
 *  cette sauvegarde (il en remplit la case) et n'a plus de logo HOME. */
export function bringFromHome(s: SaveData, id: string, slot: SlotId): string {
  const x = s.specimens.find(y => y.id === id);
  const sl = slotById(s, slot);
  if (!x || x.loc !== 'home' || !sl) return '';
  const snap = { ...x };
  x.loc = slot; x.from = slot;
  delete x.came; delete x.cameVer;
  const regs: FormKey[] = [];
  register(s, slot, x.form, regs);
  settle(s, [x.form]);
  const where = CHANNEL_BY_ID[sl.game]?.name ?? sl.game;
  logEvent(s, { game: sl.game, ...(s.slots.length > 1 && { slot }), kind: 'home', n: 1, form: x.form, specs: [x.id], snap, kept: x.kept, ...regOf(slot, regs),
    text: `${nameOf(x.form)} ramené de HOME dans ${where}${x.kept ? ' · nouveau ✓' : ' · en double'}` });
  return `${nameOf(x.form)} revenu dans ${where} — ${x.kept ? 'nouveau ✓' : 'en double'}`;
}
/** Sauvegarde où ce Pokémon de HOME reviendrait : celle d'où il est parti
 *  (si elle existe encore), sinon la partie jouée de son jeu (du jeu en cours
 *  s'il a été saisi dans HOME). '' : aucune. */
export function returnSlot(s: SaveData, x: Specimen): SlotId {
  const f = x.from ? slotById(s, x.from) : undefined;
  if (f && !f.archived) return f.id;
  return activeSlot(s, originGame(s, x) ?? PLAYING);
}
/** Le Pokémon de HOME qui remplit la case (ou CE Pokémon : `id`) revient dans
 *  sa partie d'origine (la partie jouée à défaut). Une ligne de journal,
 *  annulable. Renvoie le message du toast. */
export function bringBack(s: SaveData, form: FormKey, id?: string): string {
  const k = s.specimens.find(x => (id ? x.id === id : x.form === form && x.kept) && x.loc === 'home');
  const slot = k ? returnSlot(s, k) : '';
  return k && slot ? bringFromHome(s, k.id, slot) : '';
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
  settle(s, [form]);
}
/** Retiré des boîtes HOME (il reste enregistré au Pokédex de HOME). */
export function homeRemove(s: SaveData, form: FormKey) {
  // Un Pokémon venu d'une de tes parties a une histoire : il « part » (ligne
  // de journal, annulable). Un Pokémon seulement noté dans HOME est effacé.
  s.specimens.filter(x => x.form === form && x.kept && x.loc === 'home').forEach(x => {
    if (originGame(s, x)) { s.specimens = s.specimens.filter(y => y.id !== x.id); logEvent(s, { game: 'home', kind: 'gone', form, snap: { ...x } }); }
    else s.specimens = s.specimens.filter(y => y.id !== x.id);
  });
  s.homeSeen[form] = true;
  settle(s, [form]);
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
  if (on) logEvent(s, { ...lgLog(s), kind: 'milestone', text: label, ms: [id] });
  // Décoché : la ligne de CETTE partie s'en va (pas celle d'un autre jeu au
  // même libellé) ; « Histoire finie (N étapes) » en compte une de moins.
  else {
    const here = lgId(s);
    const mine = (e: LogEntry) => e.kind === 'milestone' && e.game === PLAYING && (!e.slot || e.slot === here);
    s.log = s.log.filter(e => !(mine(e) && (e.ms ? e.ms.length === 1 && e.ms[0] === id : e.text === label)));
    s.log.forEach(e => { if (mine(e) && e.ms && e.ms.length > 1 && e.ms.includes(id)) { e.ms = e.ms.filter(x => x !== id); e.text = storyText(e.ms.length); } });
  }
}
/** Mission secondaire faite (ou non) : une ligne au journal, annulable. */
export function setMission(s: SaveData, id: string, on: boolean, label: string) {
  const g = lg(s);
  const m = g.missions || (g.missions = {});
  if (on) { m[id] = true; logEvent(s, { ...lgLog(s), kind: 'milestone', text: label, mission: id }); return; }
  delete m[id];
  const here = lgId(s);
  s.log = s.log.filter(e => !(e.kind === 'milestone' && e.mission === id && e.game === PLAYING && (!e.slot || e.slot === here)));
}

/** Légendes Arceus : Flamme Étrange ou Zarbi trouvé (ou non) dans la partie
 *  affichée. Pas de ligne au journal : 135 cases, ce serait du bruit (le
 *  compteur suffit). */
export function setHunt(s: SaveData, hunt: 'wisps' | 'unown', id: string, on: boolean) {
  const g = lg(s);
  const w = g[hunt] || (g[hunt] = {});
  if (on) w[id] = true; else delete w[id];
}

/** Libellé de la ligne « l'histoire est finie » (plusieurs étapes d'un coup). */
export const storyText = (n: number) => `Histoire finie (${n} étape${n > 1 ? 's' : ''} cochée${n > 1 ? 's' : ''})`;

/**
 * Marque un spécimen chromatique (ou non). Un chromatique passe devant pour
 * remplir la case (le choix fait à la main est oublié pour cette forme), sauf
 * si un autre chromatique ou celui de HOME la remplit déjà. Renvoie le toast.
 */
export function markShiny(s: SaveData, id: string, on = true): string {
  const sp = s.specimens.find(x => x.id === id);
  if (!sp) return '';
  sp.shiny = on;
  // Le journal reflète l'état : une seule ligne « shiny » par spécimen.
  s.log = s.log.filter(e => !(e.kind === 'shiny' && e.spec === id));
  if (!on) { settle(s, [sp.form]); return 'Plus chromatique'; }
  const catchEntry = s.log.find(e => e.spec === id && (e.kind === 'catch' || e.kind === 'gift' || e.kind === 'egg' || e.kind === 'go' || e.kind === 'friend' || e.kind === 'have'));
  logEvent(s, { at: catchEntry?.at, ...(catchEntry ? { game: catchEntry.game, ...(catchEntry.slot && { slot: catchEntry.slot }) } : channelOf(s, sp)), kind: 'shiny', form: sp.form, spec: id });
  const wasKept = sp.kept;
  const g = groupOf(s, sp);
  s.specimens.forEach(x => { if (x.form === sp.form && groupOf(s, x) === g) delete x.pin; });
  settle(s, [sp.form]);
  if (wasKept) return '✨ Chromatique !';
  if (!sp.kept) return '✨ Chromatique, en double (un autre remplit déjà la case)';
  return specimensOf(s, sp.form, originGame(s, sp)).length > 1 ? '✨ Chromatique : c’est lui qui remplit la case, l’autre passe en double' : '✨ Chromatique !';
}
/** Canal du journal d'un spécimen sans ligne de capture (importé, noté dans HOME…). */
function channelOf(s: SaveData, sp: Specimen): { game: Channel; slot?: SlotId } {
  if (sp.loc === 'go') return { game: 'go' };
  const sl = slotById(s, sp.loc === 'home' ? '' : sp.loc);
  return sl ? { game: sl.game, ...(s.slots.length > 1 && { slot: sl.id }) } : { game: 'home' };
}

/** Distribution récupérée (ou plus) : la date est retenue, une ligne au journal. */
export function setEventGot(s: SaveData, ev: { id: string; title: string; game: Channel; form?: FormKey }, on: boolean) {
  s.log = s.log.filter(e => !(e.kind === 'event' && e.ev === ev.id));
  if (!on) { delete s.eventsGot[ev.id]; return; }
  s.eventsGot[ev.id] = new Date().toISOString();
  logEvent(s, { game: ev.game, kind: 'event', ev: ev.id, text: ev.title, ...(ev.form && { form: ev.form }) });
}
export const isShiny = (s: SaveData, form: FormKey) => !!keptOf(s, form)?.shiny;
export const shinyCount = (s: SaveData) => s.specimens.filter(x => x.kept && x.shiny).length;

/** Efface un spécimen noté par erreur, avec ses lignes de journal. Un double
 *  reprend la case s'il y en a un (déduit). */
export function undoSpecimen(s: SaveData, id: string) {
  const lines = s.log.filter(e => e.spec === id);
  remove(s, id);
  s.log = s.log.filter(e => e.spec !== id);
  // Les transferts qui le citaient l'oublient (et s'en vont s'il était seul).
  s.log = s.log.filter(e => {
    if (e.kind !== 'home' || e.snap || !e.specs?.includes(id)) return true;
    e.specs = e.specs.filter(x => x !== id); e.n = e.specs.length;
    return e.specs.length > 0;
  });
  lines.forEach(e => revertSide(s, e));
}
/** Défait ce qu'une ligne de capture avait changé autour du Pokémon :
 *  Pokédex de la partie, cadeau / choix cochés, stockage GO quitté. */
function revertSide(s: SaveData, e: LogEntry) {
  unregister(s, e.reg);
  const g = s.games[e.reg?.slot || slotOfEntry(s, e)];
  if (g && e.gift) delete g.gifts[e.gift];
  if (g && e.choice && g.choices[e.choice] === e.form) delete g.choices[e.choice];
  // Reçu au Parc GO : il retourne dans le stockage GO. Reçu en échange : celui donné revient.
  if (e.snap && (e.snap.loc === 'go' || e.kind === 'trade') && !s.specimens.some(x => x.id === e.snap!.id)) { s.specimens.push({ ...e.snap }); settle(s, [e.snap.form]); }
}

/** Les lignes du journal qu'on sait défaire une à une. */
export function canUndo(s: SaveData, e: LogEntry): boolean {
  const sp = e.spec ? s.specimens.find(x => x.id === e.spec) : undefined;
  switch (e.kind) {
    case 'catch': case 'gift': case 'egg': case 'go': case 'friend': case 'have': case 'shiny': return !!sp;
    case 'evolve': return !!sp && sp.form === e.form;
    case 'trade': return true;
    case 'gone': return !!e.snap && !s.specimens.some(x => x.id === e.snap!.id);
    case 'home': return e.snap ? !!sp || s.specimens.some(x => x.id === e.snap!.id) : !!e.specs?.length;
    case 'import': return !!e.undo;
    case 'item': return !!e.text;
    case 'event': return !!e.ev;
    case 'milestone': return !!e.ms?.length || !!e.rescue || !!e.mission;
    default: return false;
  }
}

/**
 * Défait UNE ligne du journal (et ce qu'elle a changé). Renvoie le message du
 * toast, ou '' si ce n'est plus possible (le Pokémon a changé depuis).
 * Capture : le Pokémon est effacé (et ce qu'il est devenu). Évolution : il
 * redevient ce qu'il était. Échange / départ : il revient.
 */
export function undoEntry(s: SaveData, id: string): string {
  const e = s.log.find(x => x.id === id);
  if (!e || !canUndo(s, e)) return '';
  const sp = e.spec ? s.specimens.find(x => x.id === e.spec) : undefined;
  const drop = () => { s.log = s.log.filter(x => x.id !== id); };
  switch (e.kind) {
    case 'catch': case 'gift': case 'egg': case 'go': case 'friend': case 'have':
      undoSpecimen(s, sp!.id);
      return `${nameOf(sp!.form)} effacé du journal et de tes Pokémon`;
    case 'shiny':
      sp!.shiny = false; drop(); settle(s, [sp!.form]);
      return `${nameOf(sp!.form)} : plus chromatique`;
    case 'evolve':
      if (e.made) remove(s, sp!.id);
      else { reform(sp!, e.from!); settle(s, [e.form!, e.from!]); }
      unregister(s, e.reg);
      giveBack(s, e);
      drop();
      return e.made ? `${nameOf(e.form!)} effacé` : `Évolution défaite : ${nameOf(e.from!)} est revenu`;
    case 'trade':
      if (sp) remove(s, sp.id);
      if (e.snap) { s.specimens.push({ ...e.snap }); settle(s, [e.snap.form]); }
      unregister(s, e.reg);
      drop();
      return `Échange défait${e.snap ? ` : ${nameOf(e.snap.form)} est revenu` : ''}`;
    case 'gone':
      s.specimens.push({ ...e.snap! }); settle(s, [e.snap!.form]); drop();
      return `${nameOf(e.snap!.form)} est revenu`;
    case 'home':
      if (e.snap) { // ramené de HOME : il y retourne, tel qu'il était
        const i = s.specimens.findIndex(x => x.id === e.snap!.id);
        if (i >= 0) s.specimens[i] = { ...e.snap };
        unregister(s, e.reg);
        settle(s, [e.snap.form]); drop();
        return `${nameOf(e.snap.form)} est retourné dans HOME`;
      }
      e.specs!.forEach(sid => {
        const x = s.specimens.find(y => y.id === sid);
        if (x && x.loc === 'home' && x.from && slotById(s, x.from) && !slotById(s, x.from)!.archived) x.loc = x.from;
      });
      // Jamais vus dans HOME avant ce transfert : plus enregistrés.
      (e.seen || []).forEach(f => { if (!s.specimens.some(x => x.form === f && x.loc === 'home')) delete s.homeSeen[f]; });
      settle(s); drop();
      return 'Transfert défait : de retour dans le jeu';
    case 'import': {
      const u = e.undo!;
      const added = new Set(e.specs || []);
      s.specimens = s.specimens.filter(x => !added.has(x.id));
      u.changed.forEach(([sid, f]) => { const x = s.specimens.find(y => y.id === sid); if (x) reform(x, f); });
      u.shiny.forEach(sid => { const x = s.specimens.find(y => y.id === sid); if (x) delete x.shiny; });
      s.specimens.push(...u.removed.map(x => ({ ...x })));
      (u.before || []).forEach(b => { const i = s.specimens.findIndex(x => x.id === b.id); if (i >= 0) s.specimens[i] = { ...b }; });
      unregister(s, u.reg);
      const logs = new Set(u.logs);
      s.log = s.log.filter(x => !logs.has(x.id));
      settle(s); drop();
      return 'Import défait';
    }
    case 'item':
      setBag(s, e.text!, bagCount(s, e.text!, slotOfEntry(s, e)) - (e.n || 1), slotOfEntry(s, e)); drop();
      return `${e.text} retirée du sac`;
    case 'event':
      delete s.eventsGot[e.ev!]; drop();
      return 'Distribution marquée comme pas récupérée';
    case 'milestone': {
      if (e.rescue) { delete s.rescue?.[e.rescue]; drop(); return 'Étape du sauvetage décochée'; }
      const g = s.games[slotOfEntry(s, e)];
      if (e.mission) { if (g?.missions) delete g.missions[e.mission]; drop(); return `Mission décochée : ${e.text}`; }
      if (g) e.ms!.forEach(m => { g.milestones[m] = false; });
      drop();
      return e.ms!.length > 1 ? `${e.ms!.length} étapes décochées` : `Étape décochée : ${e.text}`;
    }
  }
  return '';
}

/** Change la date d'une ligne du journal (et de la capture associée). */
export function redate(s: SaveData, entryId: string, at: string) {
  const e = s.log.find(x => x.id === entryId);
  if (!e) return;
  e.at = at;
  if (e.spec && (e.kind === 'catch' || e.kind === 'gift' || e.kind === 'egg' || e.kind === 'go' || e.kind === 'friend')) {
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
  Object.entries(v1.owned || {}).forEach(([k, v]) => { if (v) add(s, conv(k), lgId(s), null); });
  Object.entries(v1.spare || {}).forEach(([k, n]) => { for (let i = 0; i < Number(n); i++) add(s, conv(k), lgId(s), null); });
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
    games[x.id] = { ...newProgress(), ...(s.games?.[x.id] || (x.id === 'lgpe' ? d.games.lgpe : {})) };
  });
  // Origine de chaque spécimen encore dans une boîte de jeu (living dex par jeu).
  // Reçu au Parc GO (journal) sans marque lue : marque GO.
  // Seulement le Parc GO de Let's Go : « reçu d'un ami » dans un autre jeu
  // était noté pareil et avait reçu la marque GO à tort (on la retire).
  const parcGo = (e: LogEntry) => e.kind === 'go' && !!e.spec && (e.game === 'go' || e.game === 'lgpe');
  const fromGo = new Set(log.filter(parcGo).map(e => e.spec!));
  const friend = new Set(log.filter(e => e.kind === 'go' && e.spec && !parcGo(e)).map(e => e.spec!));
  const specimens = (s.specimens || []).map(x => {
    const y = !x.from && x.loc !== 'home' && x.loc !== 'go' ? { ...x, from: x.loc } : x;
    if (y.mark === 'go' && friend.has(y.id) && !y.info) { const { mark: _m, ...z } = y; return z as Specimen; }
    return !y.mark && fromGo.has(y.id) ? { ...y, mark: 'go' as const } : y;
  });
  const out: SaveData = {
    ...d, ...s,
    specimens,
    homeSeen: s.homeSeen || {},
    slots,
    active: { lgpe: slots.find(x => x.game === 'lgpe' && !x.archived)?.id || 'lgpe', ...(s.active || {}) },
    games,
    log,
    eventsGot: s.eventsGot || {},
    reports: Array.isArray(s.reports) ? s.reports : [],
    rescue: s.rescue && typeof s.rescue === 'object' ? s.rescue : {},
    homeGames: s.homeGames && typeof s.homeGames === 'object' ? s.homeGames : {},
    formsHave: s.formsHave && typeof s.formsHave === 'object' ? s.formsHave : {},
    meta: { ...d.meta, model: undefined, ...(s.meta || {}) }
  };
  // Modèle 3 : « je l'ai » devient déduit. Un ancien gardé qui ne serait pas
  // choisi d'office (un double plus ancien, par exemple) est épinglé : rien
  // ne bouge sous tes yeux. Les cases vides avec un double se remplissent.
  if (!(out.meta.model! >= 3)) {
    const natural = new Map<string, Specimen>();
    out.specimens.forEach(x => {
      if (x.loc === 'go') return;
      const k = groupOf(out, x);
      const cur = natural.get(k);
      if (!cur || rank({ ...x, pin: false }, { ...cur, pin: false }) < 0) natural.set(k, x);
    });
    out.specimens.forEach(x => { if (x.kept && x.loc !== 'go' && natural.get(groupOf(out, x)) !== x) x.pin = true; });
    out.meta.model = 3;
  }
  settle(out);
  return out;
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
