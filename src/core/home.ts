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
import type { SaveData } from './save';
import { CHANNELS, CHANNEL_BY_ID, type GameId } from './games';
import { hasKit, kitFor } from '../games/current';
import { ALL_DEXES, dexProgress, type DexProgress } from './dexes';

import { activeSlot, originGame, slotById } from './save';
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
    if (!(n >= 1 && n <= 150) || originGame(s, x) !== 'frlg') continue;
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
    if (!keys.has(k) || originGame(s, x) !== game) continue;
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
    if (!(n >= 1 && n <= 150) || originGame(s, x) !== 'frlg') continue;
    if (slotById(s, x.loc)?.game !== 'frlg') done.add(x.form); else wait.add(x.form);
  }
  return [...wait].filter(k => !done.has(k)).length;
}
