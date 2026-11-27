/* ==========================================================================
 * core/dexes.ts — Les Pokédex de HOME : national, par jeu, par région
 * --------------------------------------------------------------------------
 * Un Pokédex = une liste d'espèces (numéros nationaux) dans son ordre.
 *   - « national » : toutes les formes (living dex complet, formes régionales
 *     comprises) — c'est le Pokédex de core/home.ts ;
 *   - par jeu : les Pokédex que HOME affiche jeu par jeu (Let's Go, Épée /
 *     Bouclier…), générés depuis PokéAPI (src/home/dexes.gen.json) ;
 *   - par région : les espèces de chaque génération (Kanto = 1 à 151…).
 * L'état d'une espèce dans un Pokédex de jeu ou de région se DÉDUIT de l'état
 * national : rien à saisir en plus. Une espèce compte si l'une de ses formes
 * est enregistrée (comme dans HOME).
 * ========================================================================== */

import gen from '../home/dexes.gen.json';
import { FORMS, type FormKey } from '../home/forms';
import type { HomeState } from './home';

export interface DexPart { name: string; species: number[] }
export interface DexDef {
  id: string;
  name: string;
  kind: 'game' | 'region';
  /** Sous-Pokédex (Épée / Bouclier : Galar + Isolarmure + Couronneige). */
  parts: DexPart[];
}

export const GAME_DEXES: DexDef[] = (gen.dexes as Omit<DexDef, 'kind'>[]).map(d => ({ ...d, kind: 'game' }));

const REGIONS: [string, number, number][] = [
  ['Kanto', 1, 151], ['Johto', 152, 251], ['Hoenn', 252, 386], ['Sinnoh', 387, 493], ['Unys', 494, 649],
  ['Kalos', 650, 721], ['Alola', 722, 809], ['Galar', 810, 905], ['Paldea', 906, 1025]
];
const range = (a: number, b: number) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
export const REGION_DEXES: DexDef[] = REGIONS.map(([name, a, b], i) => ({
  id: `gen${i + 1}`, name: `${name} (${i + 1}G)`, kind: 'region', parts: [{ name, species: range(a, b) }]
}));

export const ALL_DEXES = [...GAME_DEXES, ...REGION_DEXES];
export const DEX_BY_ID: Record<string, DexDef> = Object.fromEntries(ALL_DEXES.map(d => [d.id, d]));

/** Espèces distinctes d'un Pokédex (Épée / Bouclier en a qui reviennent dans plusieurs sous-Pokédex). */
export const dexSpecies = (d: DexDef): number[] => [...new Set(d.parts.flatMap(p => p.species))];

/** Formes de chaque espèce (espèce d'abord, puis ses formes régionales). */
const FORMS_OF: Record<number, FormKey[]> = {};
for (const k of Object.keys(FORMS).sort((a, b) => a.length - b.length)) (FORMS_OF[FORMS[k].n] ||= []).push(k);
export const formsOfSpecies = (n: number): FormKey[] => FORMS_OF[n] || [String(n)];

const RANK: Record<HomeState, number> = { home: 3, transfer: 2, seen: 1, missing: 0 };
/** État d'une espèce = le meilleur état de ses formes. */
export function speciesState(n: number, st: Record<FormKey, HomeState>): HomeState {
  let best: HomeState = 'missing';
  for (const k of formsOfSpecies(n)) if (RANK[st[k] || 'missing'] > RANK[best]) best = st[k];
  return best;
}

export interface DexProgress {
  dex: DexDef;
  total: number;
  /** Enregistrées au Pokédex de HOME (en boîte ou non). */
  registered: number;
  /** Dont une forme est dans tes boîtes HOME. */
  inHome: number;
  transfer: number;
}

export function dexProgress(d: DexDef, st: Record<FormKey, HomeState>): DexProgress {
  const sp = dexSpecies(d);
  let registered = 0, inHome = 0, transfer = 0;
  for (const n of sp) {
    const s = speciesState(n, st);
    if (s === 'home' || s === 'seen') registered++;
    if (s === 'home') inHome++;
    if (s === 'transfer') transfer++;
  }
  return { dex: d, total: sp.length, registered, inHome, transfer };
}

/** Clés à afficher pour un Pokédex : l'espèce de base de chaque entrée, dans l'ordre du jeu. */
export const dexKeys = (d: DexDef): FormKey[] => dexSpecies(d).map(String).filter(k => FORMS[k]);
