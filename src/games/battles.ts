/* ==========================================================================
 * games/battles.ts — Grands combats (arènes, Conseil 4, Maître) : aide-mémoire
 * --------------------------------------------------------------------------
 * Données : battles.gen.json (scripts/fetch-battles.mjs, depuis Poképédia).
 * Ici : quels combats pour un jalon ou une zone, et, d'après les TYPES
 * (on ne connaît pas les attaques de tes Pokémon), lesquels de tes Pokémon
 * frappent fort et lesquels risquent gros.
 * ========================================================================== */

import data from './battles.gen.json';
import { FORMS, keyByName, type FormKey, type TypeId } from '../home/forms';
import { bestStab, effect, typesExisting, typesIn, type ChartGen } from '../core/typechart';

export interface BattleMove { name: string; type: TypeId; status?: boolean }
export interface BattleMon { name: string; form?: string; level?: number; types: TypeId[]; moves: BattleMove[] }
export interface Battle {
  id: string; name: string; role: string; milestone: string; zone: string;
  /** Équipe propre à une version (Let's Go Pikachu / Évoli). */
  version?: string;
  /** Revanche, après la Ligue (équipe plus forte). */
  rematch?: boolean;
  team: BattleMon[];
}

const ALL = (data as unknown as { games: Record<string, Battle[]> }).games;
export const BATTLE_SOURCE = data.source;

/** Combats d'un jeu (pour la version de la partie s'il y a une différence). */
export function battlesOf(game: string, version?: string): Battle[] {
  return (ALL[game] || []).filter(b => !b.version || !version || b.version === version);
}

/** Combats d'une zone : l'équipe de la revanche une fois le jalon fait (s'il y en a une). */
export function battlesHere(all: Battle[], zone: string, done: (milestone: string) => boolean): Battle[] {
  const here = all.filter(b => b.zone === zone);
  return here.filter(b => done(b.milestone)
    ? b.rematch || !here.some(x => x.rematch && x.id === b.id)
    : !b.rematch);
}

/** Clé de forme pour l'image (Alola si précisé ; la forme Méga garde l'image de base). */
export function monKey(m: BattleMon): FormKey | undefined {
  const k = keyByName(m.name);
  if (k && m.form && /alola/i.test(m.form) && FORMS[`${k}-alola`]) return `${k}-alola`;
  return k;
}

/** Attaques qui font des dégâts (les attaques de statut ne sont pas une menace de type). */
export const hits = (m: BattleMon) => m.moves.filter(x => !x.status);

/** Types d'attaque les plus utiles contre une liste d'adversaires. */
export function bestAttackTypes(team: BattleMon[], gen: ChartGen) {
  return typesExisting(gen)
    .map(t => ({ type: t, strong: team.filter(m => effect(t, m.types, gen) >= 2).length, weak: team.filter(m => effect(t, m.types, gen) < 1).length }))
    .filter(x => x.strong > 0)
    .sort((a, b) => (b.strong - b.weak) - (a.strong - a.weak) || b.strong - a.strong);
}

export interface Pick { key: FormKey; types: TypeId[]; beats: BattleMon[]; fears: BattleMon[] }

/** Tes Pokémon classés pour ce combat : ceux qui frappent fort, sans trop craindre.
 *  `evoFrom` (pré-évolution) : si tu as aussi son évolution, on propose l'évolution. */
export function picksFor(team: BattleMon[], mine: FormKey[], gen: ChartGen, evoFrom: (k: FormKey) => FormKey | undefined = () => undefined): Pick[] {
  const have = new Set(mine);
  const evolved = new Set([...have].map(evoFrom).filter(Boolean));
  return [...have].filter(k => !evolved.has(k)).map(key => {
    const types = typesIn(key, gen);
    return {
      key, types,
      beats: team.filter(m => bestStab(types, m.types, gen) >= 2),
      fears: team.filter(m => hits(m).some(x => effect(x.type, types, gen) >= 2))
    };
  })
    .filter(p => p.beats.length > 0)
    .sort((a, b) => (b.beats.length - b.fears.length) - (a.beats.length - a.fears.length) || b.beats.length - a.beats.length);
}
