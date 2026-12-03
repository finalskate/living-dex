/* ==========================================================================
 * core/home.ts — Pokémon HOME : Pokédex national et les 3 écarts
 * --------------------------------------------------------------------------
 * Pour chaque forme, un état HOME dérivé de la sauvegarde :
 *   home     — un spécimen gardé est dans une boîte HOME ;
 *   transfer — gardé dans un jeu, pas encore dans HOME (écart 1) ;
 *   seen     — déjà enregistré au Pokédex de HOME, mais plus en boîte
 *              (évolué, échangé, renvoyé dans un jeu) (écart 2) ;
 *   missing  — jamais vu (écart 3).
 * Fonctions pures, testables.
 * ========================================================================== */

import { FORMS, dexNum, type FormKey } from '../home/forms';
import type { HomeSource, OriginMark, SaveData, Specimen } from './save';
import { CHANNELS, CHANNEL_BY_ID, type GameId } from './games';
import { GAME_BY_ID, versionName } from './catalog';
import { hasKit, kitFor } from '../games/current';
import { ALL_DEXES, DEX_BY_ID, dexProgress, type DexProgress } from './dexes';

import { activeSlot, logoOf, originGame, slotById } from './save';
export type HomeState = 'home' | 'transfer' | 'seen' | 'missing';

export const HOME_STATE_LABEL: Record<HomeState, string> = {
  home: 'Dans HOME', transfer: 'À transférer', seen: 'Enregistré, plus en boîte', missing: 'Il me manque'
};

const byDex = (a: FormKey, b: FormKey) => dexNum(a) - dexNum(b) || a.localeCompare(b);
/** Espèces 1 → 1025, puis les formes régionales (boîtes à part, comme dans Let's Go). */
export const NATIONAL_SPECIES: FormKey[] = Object.keys(FORMS).filter(k => !k.includes('-')).sort(byDex);
export const NATIONAL_FORMS: FormKey[] = Object.keys(FORMS).filter(k => k.includes('-')).sort(byDex);
export const NATIONAL_KEYS: FormKey[] = [...NATIONAL_SPECIES, ...NATIONAL_FORMS];

/** Génération d'une forme (les formes régionales : 'forms'). */
export const genOf = (k: FormKey): number | 'forms' => k.includes('-') ? 'forms' : FORMS[k]?.gen ?? 0;

export function homeStates(s: SaveData): Record<FormKey, HomeState> {
  const st: Record<FormKey, HomeState> = {};
  // Tout spécimen dans HOME compte (même un doublon importé) ; dans un jeu,
  // seul le gardé est « à transférer ».
  for (const x of s.specimens) {
    if (x.loc === 'home') st[x.form] = 'home';
    else if (x.kept && st[x.form] !== 'home') st[x.form] = 'transfer';
  }
  for (const k of NATIONAL_KEYS) {
    if (!st[k]) st[k] = s.homeSeen[k] ? 'seen' : 'missing';
  }
  return st;
}

/* ----- Onglet « Jeux » de HOME ------------------------------------------- */

/** Un Pokédex de l'onglet « Jeux » de HOME. Il se remplit avec les Pokémon
 *  venus de CE jeu (logo du jeu sur leur fiche HOME), pas avec n'importe quel
 *  Pokémon de l'espèce. `species` null : liste pas connue de l'appli. */
export interface HomeGameDex { id: string; name: string; source: HomeSource; species: number[] | null }
const part = (dex: string, name: string) => DEX_BY_ID[dex].parts.find(p => p.name === name)!.species;
/** Dans l'ordre de HOME (onglet « Jeux »). */
export const HOME_GAME_DEXES: HomeGameDex[] = [
  { id: 'frlg', name: 'Pokédex de Kanto (GBA)', source: 'frlg', species: part('frlg', 'Kanto') },
  { id: 'za-illumis', name: 'Pokédex d’Illumis', source: 'za', species: part('za', 'Illumis') },
  { id: 'za-extra', name: 'Extra Dex', source: 'za', species: part('za', 'Extra Illumis') },
  { id: 'za-mega', name: 'Méga-Dex', source: 'za', species: null },
  { id: 'sv-paldea', name: 'Pokédex de Paldea', source: 'sv', species: part('sv', 'Paldea') },
  { id: 'sv-septentria', name: 'Pokédex de Septentria', source: 'sv', species: part('sv', 'Septentria') },
  { id: 'sv-myrtille', name: 'Pokédex Myrtille', source: 'sv', species: part('sv', 'Myrtille') },
  { id: 'pla', name: 'Pokédex de Hisui', source: 'pla', species: part('pla', 'Hisui') },
  { id: 'bdsp', name: 'Pokédex de Sinnoh', source: 'bdsp', species: part('bdsp', 'Sinnoh initial') },
  { id: 'swsh-galar', name: 'Pokédex de Galar', source: 'swsh', species: part('swsh', 'Galar') },
  { id: 'swsh-isolarmure', name: 'Pokédex d’Isolarmure', source: 'swsh', species: part('swsh', 'Isolarmure') },
  { id: 'swsh-couronneige', name: 'Pokédex de Couronneige', source: 'swsh', species: part('swsh', 'Couronneige') },
  { id: 'lgpe', name: 'Pokédex de Kanto (Let’s Go)', source: 'lgpe', species: part('lgpe', "Let's Go Kanto") },
  { id: 'go', name: 'Pokédex (Pokémon GO)', source: 'go', species: null }
];

export const HOME_GAME_DEX_BY_ID: Record<string, HomeGameDex> = Object.fromEntries(HOME_GAME_DEXES.map(d => [d.id, d]));
/** Anciens ids (Pokédex de jeu de PokéAPI) → Pokédex de l'onglet « Jeux ». */
const LEGACY_DEX: Record<string, string> = { swsh: 'swsh-galar', sv: 'sv-paldea', za: 'za-illumis' };
export const homeGameDexId = (id: string): string | undefined => HOME_GAME_DEX_BY_ID[id] ? id : LEGACY_DEX[id];

/** Espèces d'un Pokédex de jeu : sa liste, sinon (GO) celles qu'on a vues venir
 *  de ce jeu ou que HOME dit enregistrées. */
export function gameDexSpecies(s: SaveData, dex: HomeGameDex): number[] {
  if (dex.species) return [...new Set(dex.species)];
  const set = new Set<number>();
  for (const x of s.specimens) if (x.loc === 'home' && countsFor(s, x, dex.source) && FORMS[x.form]) set.add(FORMS[x.form].n);
  for (const [n, on] of Object.entries(s.homeGames?.[dex.id]?.entries || {})) if (on) set.add(Number(n));
  return [...set].sort((a, b) => a - b);
}

/**
 * État de chaque espèce DANS un Pokédex de jeu de HOME :
 *   home     — un Pokémon venu de ce jeu (logo) est dans tes boîtes HOME ;
 *   transfer — dans ta partie de ce jeu (même en double), pas encore dans HOME ;
 *   seen     — HOME le dit enregistré (Pokédex lu), sans Pokémon de ce jeu en boîte ;
 *   missing  — rien, même si l'espèce est dans HOME depuis un AUTRE jeu.
 */
export function homeGameStates(s: SaveData, dex: HomeGameDex): Record<number, HomeState> {
  const st: Record<number, HomeState> = {};
  for (const x of s.specimens) {
    const n = FORMS[x.form]?.n;
    if (!n) continue;
    if (x.loc === 'home') { if (countsFor(s, x, dex.source)) st[n] = 'home'; }
    else if (willCountFor(s, x, dex.source) && st[n] !== 'home') st[n] = 'transfer';
  }
  const read = s.homeGames?.[dex.id]?.entries || {};
  for (const n of gameDexSpecies(s, dex)) if (!st[n]) st[n] = read[n] ? 'seen' : 'missing';
  return st;
}

export interface HomeGameProgress {
  dex: HomeGameDex;
  /** Espèces du Pokédex dont un Pokémon VENU DE CE JEU est dans HOME. */
  inHome: number;
  /** Espèces encore dans une sauvegarde de ce jeu, pas encore dans HOME. */
  waiting: number;
  total: number | null;
  /** Pokémon de HOME dont l'appli ne connaît pas le jeu (import sans logo). */
  unknown: number;
  /** Lecture du Pokédex de ce jeu dans HOME (Gemini), s'il a été lu. */
  read?: {
    at: string;
    /** Enregistrés d'après HOME. */
    registered: number;
    /** Numéros lus (enregistrés ou non) : la lecture est-elle complète ? */
    covered: number;
    /** HOME le dit enregistré, mais aucun Pokémon venu de ce jeu dans tes boîtes
     *  (parti de HOME depuis, ou logo mal lu). */
    onlyHome: number[];
    /** L'appli le compte (logo), mais HOME ne l'a pas enregistré : logo mal lu,
     *  ou règle à revoir. */
    onlyApp: number[];
  };
}

const SOURCE_NAME: Partial<Record<HomeSource, string>> = { go: 'Pokémon GO', home: 'Pokémon HOME (cadeau)', bank: 'Pokémon Bank (3DS)', champions: 'Pokémon Champions', other: 'autre jeu' };
/** « Bouclier », « Pokémon GO », « Pokémon Bank (3DS) »… */
export function sourceLabel(came: HomeSource, ver?: string): string {
  const g = GAME_BY_ID[came as GameId];
  if (!g) return SOURCE_NAME[came] || came;
  return ver && g.versions.some(v => v.id === ver) ? versionName(g.id, ver) : g.short;
}

/** Jeu où une marque d'origine dit qu'il a été attrapé (6G, 7G, Console
 *  virtuelle : plusieurs jeux possibles, donc aucun). */
const MARK_GAME: Partial<Record<OriginMark, GameId | 'go'>> = {
  go: 'go', lgpe: 'lgpe', galar: 'swsh', sinnoh: 'bdsp', hisui: 'pla', paldea: 'sv', za: 'za', frlg: 'frlg'
};
export const MARK_NAME: Record<OriginMark, string> = {
  '6g': 'pentagone (6e génération)', '7g': 'trèfle (Alola, 7e génération)', vc: 'Game Boy (Console virtuelle)', go: 'GO',
  lgpe: 'Let’s Go', galar: 'Galar', sinnoh: 'Sinnoh (DEPS)', hisui: 'Hisui', paldea: 'Paldea', za: 'Z-A', frlg: 'Rouge Feu / Vert Feuille',
  none: 'aucune', other: 'autre'
};
/** Jeu où il a été ATTRAPÉ (récompenses de HOME) : la marque d'origine si elle
 *  désigne un jeu, sinon sa sauvegarde ou le logo de sa fiche. */
export const caughtIn = (s: SaveData, x: Specimen): GameId | 'go' | null =>
  (x.mark && MARK_GAME[x.mark]) || originGame(s, x) || (x.came && GAME_BY_ID[x.came as GameId] ? x.came as GameId : null);

/** Jeu d'où vient un Pokémon de HOME : le logo lu, sinon sa sauvegarde d'origine. */
export const sourceOf = (s: SaveData, x: SaveData['specimens'][number]): HomeSource | null => x.came ?? originGame(s, x);

/** Compte-t-il dans le Pokédex de ce jeu dans HOME ? Le logo de ce jeu, SAUF si
 *  sa marque d'origine désigne un autre jeu (marque GO avec le logo Évoli :
 *  attrapé dans GO, il ne compte pas dans le Pokédex Let's Go de HOME).
 *  Marques 6G, 7G, Console virtuelle, aucune ou inconnue : le logo seul. */
export const countsFor = (s: SaveData, x: Specimen, source: HomeSource): boolean =>
  sourceOf(s, x) === source && (!x.mark || !MARK_GAME[x.mark] || MARK_GAME[x.mark] === source);

/** Dans une partie de ce jeu, comptera-t-il une fois transféré ? N'importe
 *  lequel de la partie, pas seulement celui qui remplit la case du living dex
 *  du jeu : un Pokémon déjà dans HOME avec le logo de ce jeu peut tenir cette
 *  case sans compter au Pokédex de HOME (marque GO). Un Pokémon reçu au Parc
 *  GO (marque GO) ne comptera pas. */
export const willCountFor = (s: SaveData, x: Specimen, source: HomeSource): boolean =>
  x.loc !== 'home' && x.loc !== 'go' && originGame(s, x) === source
  && (!x.mark || !MARK_GAME[x.mark] || MARK_GAME[x.mark] === source);

/** Peut-il revenir de HOME dans une partie de ce jeu ? Let's Go : seulement
 *  ses propres Pokémon (logo Let's Go : jamais passés par un autre jeu). Avec
 *  la sauvegarde `s`, un Pokémon transféré par l'appli a le logo de sa partie. */
export function homeReturn(x: Specimen, game: string, s?: SaveData): { ok: boolean; why: string } {
  const g = GAME_BY_ID[game as GameId];
  if (!g) return { ok: false, why: 'jeu inconnu' };
  if (g.home === 'aller-retour') return { ok: true, why: `HOME → ${g.short} : il peut y retourner` };
  if (g.home === 'retour-du-jeu') {
    const came = x.came ?? (s ? logoOf(s, x) ?? undefined : undefined);
    if (came === game) return { ok: true, why: `logo ${g.short} : il peut y retourner` };
    return { ok: false, why: (came ? `venu de ${sourceLabel(came, x.cameVer)}` : 'logo pas lu')
      + ` : seuls les Pokémon au logo ${g.short} retournent dans ${g.short}` };
  }
  return { ok: false, why: `HOME ne renvoie rien vers ${g.short}` };
}

/** Pokémon de HOME d'une forme qui ne comptent pas au living dex de ce jeu
 *  (autre partie, autre jeu, saisis dans HOME) : ceux qui peuvent revenir
 *  dans la partie d'abord. */
export function homeOthers(s: SaveData, form: FormKey, game: string) {
  return s.specimens.filter(x => x.form === form && x.loc === 'home' && originGame(s, x) !== game)
    .map(x => ({ x, ...homeReturn(x, game, s) }))
    .sort((a, b) => +b.ok - +a.ok || +!!b.x.shiny - +!!a.x.shiny);
}
/** Un Pokémon de HOME peut-il remplir cette case manquante du living dex ? */
export const canBringBack = (s: SaveData, form: FormKey, game: string) =>
  homeOthers(s, form, game).some(o => o.ok);

/** Le Pokédex de jeu d'un id d'écran (anciens ids compris), sinon undefined. */
export const gameDexOf = (id: string): HomeGameDex | undefined => HOME_GAME_DEX_BY_ID[homeGameDexId(id) || ''];

/** Pourquoi un Pokémon de HOME ne compte pas dans ce Pokédex de jeu (null : il compte). */
export function notCountingWhy(s: SaveData, x: Specimen, source: HomeSource): string | null {
  if (countsFor(s, x, source)) return null;
  const came = sourceOf(s, x);
  if (!came) return 'jeu inconnu (logo pas lu)';
  if (came !== source) return 'venu de ' + sourceLabel(came, x.cameVer);
  return 'marque ' + MARK_NAME[x.mark!];
}

/** Pour une espèce d'un Pokédex de jeu : ses Pokémon dans HOME, ceux des
 *  parties qui compteront une fois transférés (le meilleur d'abord), et ceux
 *  des parties qui ne compteront pas (reçus au Parc GO…). */
export function gameDexDetail(s: SaveData, dex: HomeGameDex, n: number) {
  const mine = s.specimens.filter(x => FORMS[x.form]?.n === n);
  const inGame = mine.filter(x => x.loc !== 'home' && x.loc !== 'go' && originGame(s, x) === dex.source);
  return {
    home: mine.filter(x => x.loc === 'home'),
    ready: inGame.filter(x => willCountFor(s, x, dex.source))
      .sort((a, b) => +!!b.shiny - +!!a.shiny || +b.kept - +a.kept || (a.at || '').localeCompare(b.at || '')),
    blocked: inGame.filter(x => !willCountFor(s, x, dex.source))
  };
}

export function homeGameProgress(s: SaveData): HomeGameProgress[] {
  const home = s.specimens.filter(x => x.loc === 'home');
  const unknown = home.filter(x => !sourceOf(s, x)).length;
  return HOME_GAME_DEXES.map(dex => {
    const inDex = dex.species ? new Set(dex.species) : null;
    const got = new Set<number>(), wait = new Set<number>();
    for (const x of s.specimens) {
      const n = FORMS[x.form]?.n;
      if (!n || (inDex && !inDex.has(n))) continue;
      if (x.loc === 'home') { if (countsFor(s, x, dex.source)) got.add(n); }
      else if (willCountFor(s, x, dex.source)) wait.add(n);
    }
    const r = s.homeGames?.[dex.id];
    const read = r && (() => {
      const reg = Object.entries(r.entries).filter(([, on]) => on).map(([n]) => Number(n));
      const regSet = new Set(reg);
      return {
        at: r.at, registered: reg.length, covered: Object.keys(r.entries).length,
        onlyHome: reg.filter(n => !got.has(n)).sort((a, b) => a - b),
        onlyApp: [...got].filter(n => n in r.entries && !regSet.has(n)).sort((a, b) => a - b)
      };
    })();
    return { dex, inHome: got.size, waiting: [...wait].filter(n => !got.has(n)).length, total: dex.species ? new Set(dex.species).size : null, unknown, ...(read && { read }) };
  });
}

export interface HomeSummary {
  total: number;
  /** Enregistrés au Pokédex de HOME (en boîte ou non). */
  registered: number;
  counts: Record<HomeState, number>;
  /** Écart 1 par jeu d'origine. */
  transferBy: { game: GameId; slot: string; name: string; n: number }[];
  /** Living dex de chaque jeu DANS HOME : chaque forme du Pokédex du jeu
   *  transférée DEPUIS ce jeu (inHome), gardée dans le jeu en attendant
   *  (waiting), sur le total. */
  perGame: { game: GameId; name: string; inHome: number; waiting: number; total: number }[];
  /** Pokédex de jeu et de région de HOME. */
  dexes: DexProgress[];
}

export function homeSummary(s: SaveData, st = homeStates(s)): HomeSummary {
  const counts: Record<HomeState, number> = { home: 0, transfer: 0, seen: 0, missing: 0 };
  NATIONAL_KEYS.forEach(k => { counts[st[k]]++; });
  const registered = NATIONAL_KEYS.filter(k => st[k] === 'home' || st[k] === 'seen' || s.homeSeen[k]).length;
  const games = CHANNELS.filter(c => c.id !== 'home' && c.id !== 'go' && c.ready) as { id: GameId; name: string }[];
  // Écart 1 par sauvegarde (plusieurs parties d'un même jeu : une ligne chacune).
  const several = (g: GameId) => s.slots.filter(x => x.game === g && !x.archived).length > 1;
  const transferBy = s.slots.filter(x => !x.archived && games.some(g => g.id === x.game)).map(x => ({
    game: x.game, slot: x.id,
    name: several(x.game) ? `${CHANNEL_BY_ID[x.game].name} · ${x.label}` : CHANNEL_BY_ID[x.game].name,
    n: new Set(s.specimens.filter(sp => sp.kept && sp.loc === x.id && st[sp.form] === 'transfer').map(sp => sp.form)).size
  }));
  const perGame = games.map(g => {
    // Pokédex du jeu (sa partie jouée : la version compte pour Rouge Feu / Vert Feuille).
    const slot = slotById(s, activeSlot(s, g.id));
    const k = hasKit(g.id) ? kitFor(g.id, slot?.version, slot?.dlc).E : null;
    const keys = !k ? [] : s.games[slot?.id || '']?.showAlola !== false ? k.ALL_KEYS : k.SPECIES_KEYS;
    const want = new Set(keys);
    const home = new Set<FormKey>(), wait = new Set<FormKey>();
    for (const x of s.specimens) {
      if (!want.has(x.form) || originGame(s, x) !== g.id) continue;
      if (x.loc === 'home') home.add(x.form); else if (x.kept && x.loc !== 'go') wait.add(x.form);
    }
    return { game: g.id, name: g.name, inHome: home.size, waiting: [...wait].filter(k => !home.has(k)).length, total: keys.length };
  });
  return { total: NATIONAL_KEYS.length, registered, counts, transferBy, perGame, dexes: ALL_DEXES.map(d => dexProgress(d, st)) };
}

/** Boîtes de 30 du Pokédex national (espèces puis formes régionales). */
export function nationalBoxes(): FormKey[][] {
  const out: FormKey[][] = [];
  for (let i = 0; i < NATIONAL_SPECIES.length; i += 30) out.push(NATIONAL_SPECIES.slice(i, i + 30));
  for (let i = 0; i < NATIONAL_FORMS.length; i += 30) out.push(NATIONAL_FORMS.slice(i, i + 30));
  return out;
}

/**
 * Rouge Feu / Vert Feuille : Celebi est offert dans HOME quand les 150 de
 * Kanto (sans Mew) sont au Pokédex « Rouge Feu / Vert Feuille » de HOME.
 * HOME ne lit PAS le Pokédex de la partie : ce Pokédex se remplit avec les
 * Pokémon TRANSFÉRÉS depuis le jeu (les deux versions comptent). C'est
 * justement la raison d'être du living dex par jeu.
 * `slot` : ne compter que les transferts d'une sauvegarde.
 */
export function celebiCount(s: SaveData, slot?: string) {
  const done = new Set<string>();
  for (const x of s.specimens) {
    const n = Number(x.form);
    if (!(n >= 1 && n <= 150) || caughtIn(s, x) !== 'frlg') continue;
    if (slot && (x.from ?? x.loc) !== slot) continue;
    // Parti du jeu (aller simple) = passé par HOME, donc enregistré à son Pokédex.
    if (slotById(s, x.loc)?.game !== 'frlg') done.add(x.form);
  }
  return done.size;
}
/**
 * Récompense de HOME pour le Pokédex d'un jeu (Celebi, Manaphy chromatique…) :
 * espèces de `keys` venues de ce jeu et déjà passées dans HOME (parties du
 * jeu), et celles gardées dans le jeu, pas encore déposées.
 */
export function homeDexProgress(s: SaveData, game: string, keys: Set<string>, slot?: string, bySpecies = false) {
  const done = new Set<string>(), wait = new Set<string>();
  for (const x of s.specimens) {
    // bySpecies : une forme compte pour son espèce (Miaouss de Galar → Miaouss), comme dans HOME.
    const k = bySpecies ? x.form.split('-')[0] : x.form;
    if (!keys.has(k) || caughtIn(s, x) !== game) continue;
    if (slot && (x.from ?? x.loc) !== slot) continue;
    if (slotById(s, x.loc)?.game !== game) done.add(k); else wait.add(k);
  }
  return { done: done.size, waiting: [...wait].filter(k => !done.has(k)).length, total: keys.size };
}

/** Gardés dans Rouge Feu, pas encore transférés (pour Celebi). */
export function celebiWaiting(s: SaveData) {
  const done = new Set<string>(), wait = new Set<string>();
  for (const x of s.specimens) {
    const n = Number(x.form);
    if (!(n >= 1 && n <= 150) || caughtIn(s, x) !== 'frlg') continue;
    if (slotById(s, x.loc)?.game !== 'frlg') done.add(x.form); else wait.add(x.form);
  }
  return [...wait].filter(k => !done.has(k)).length;
}
