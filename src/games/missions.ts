/* ==========================================================================
 * games/missions.ts — Missions principales et secondaires d'un jeu
 * --------------------------------------------------------------------------
 * Données : missions.gen.json (scripts/fetch-missions.mjs, depuis Poképédia) :
 * titre, description, qui la confie, objectifs, récompenses.
 *   - Les missions principales se cochent toutes seules avec l'histoire
 *     (MAIN_BY_MILESTONE : jalon fait → missions sûrement finies).
 *   - Les secondaires se cochent à la main (sauvegarde : `missions`).
 *   - « Utile » : elle rapporte un objet de ton plan, ou un Pokémon qu'il te
 *     manque (en récompense, ou à attraper pour la faire).
 * ========================================================================== */

import data from './missions.gen.json';
import { keyByName, nameOf, type FormKey } from '../home/forms';

export interface MissionReward { text: string; links: string[] }
export interface Mission { n: number; title: string; desc: string; giver: string; objectives: string[]; rewards: MissionReward[] }
export type MissionKind = 'main' | 'side';
interface GameMissions { page: string; main: Mission[]; side: Mission[] }

const ALL = (data as unknown as { games: Record<string, GameMissions> }).games;
export const MISSION_SOURCE = data.source;

export const missionsOf = (game: string): GameMissions | null => ALL[game] || null;
export const missionId = (kind: MissionKind, n: number) => `${kind === 'main' ? 'p' : 's'}${n}`;
export const sourceUrl = (game: string) => ALL[game] ? `https://www.pokepedia.fr/${encodeURIComponent(ALL[game].page.replace(/ /g, '_'))}` : '';

/** Jalon de l'appli fait → dernière mission principale sûrement finie. */
const MAIN_BY_MILESTONE: Record<string, Record<string, number>> = {
  pla: {
    depart: 2, kleavor: 7, marais: 7, lilligant: 8, cote: 9, nage: 9, arcanin: 10, montagne: 10,
    escalade: 10, electrode: 11, glace: 11, vol: 11, seracrawl: 12, lacs: 16, fin: 18, mythes: 19, volo: 26
  }
};

/** Missions principales finies d'après l'histoire cochée. */
export function mainDoneUpTo(game: string, done: Set<string>): number {
  const map = MAIN_BY_MILESTONE[game] || {};
  return Math.max(0, ...Object.entries(map).filter(([m]) => done.has(m)).map(([, n]) => n));
}

/** Pokémon obtenus par une mission sans que les objectifs le nomment (« la plaque de l'Arène de la Lune » = Cresselia). */
const HIDDEN_CATCH: Record<string, Record<string, FormKey[]>> = {
  pla: { s22: ['442'], p23: ['488'], p24: ['486'], p27: ['493'] }
};
export const hiddenCatch = (game: string, id: string): FormKey[] => HIDDEN_CATCH[game]?.[id] || [];

export interface MissionUse { forms: FormKey[]; items: string[] }

/**
 * Ce que la mission apporte à ton living dex : Pokémon qu'il te manque
 * (récompense, ou à attraper pour elle) et objets que ton plan demande.
 * `names` : noms des Pokémon du jeu (le plus long d'abord) pour lire les objectifs.
 * `special` : Pokémon qu'on ne trouve pas à l'état sauvage (légendaire, cadeau) :
 * seul un Pokémon « à attraper » de ce genre rend la mission utile (un Keunotor non).
 */
export function missionUse(m: Mission, ctx: { missing: Set<FormKey>; items: Set<string>; names: [string, FormKey][]; hidden?: FormKey[]; special?: (k: FormKey) => boolean }): MissionUse {
  const forms = new Set<FormKey>((ctx.hidden || []).filter(k => ctx.missing.has(k)));
  const items = new Set<string>();
  for (const r of m.rewards) for (const l of r.links) {
    if (ctx.items.has(l)) items.add(l);
    const k = keyByName(l);
    if (k && ctx.missing.has(k)) forms.add(k);
  }
  for (const o of m.objectives) {
    if (!/^(Attrapez|Capturez)/.test(o)) continue;
    let rest = o;
    for (const [name, k] of ctx.names) {
      if (!new RegExp(`(^|[^\\p{L}])${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}([^\\p{L}]|$)`, 'u').test(rest)) continue;
      if (ctx.missing.has(k) && (!ctx.special || ctx.special(k))) forms.add(k);
      rest = rest.replace(name, ' ');
    }
  }
  return { forms: [...forms], items: [...items] };
}

/** Modes de rencontre qui ne sont pas « à l'état sauvage ». */
const NOT_WILD = new Set(['fixe', 'cadeau', 'echange', 'mega-apparition']);
/** Pokémon sans rencontre sauvage dans ce jeu (d'après ses sources). */
export const onlySpecial = (srcs: { mode: string }[]) => srcs.length > 0 && srcs.every(s => NOT_WILD.has(s.mode));

/** Noms des Pokémon d'un jeu, du plus long au plus court (« Goupix d'Alola » avant « Goupix »). */
export const namesFor = (keys: FormKey[]): [string, FormKey][] =>
  keys.map(k => [nameOf(k), k] as [string, FormKey]).sort((a, b) => b[0].length - a[0].length);
