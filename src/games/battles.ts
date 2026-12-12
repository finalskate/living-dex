/* ==========================================================================
 * games/battles.ts — Grands combats (arènes, Conseil 4, Maître) : aide-mémoire
 * --------------------------------------------------------------------------
 * Données : battles.gen.json (scripts/fetch-battles.mjs, depuis Poképédia),
 * et les Seigneurs de Légendes Arceus (types connus de l'appli, sans attaques).
 * Ici : quels combats pour un jalon ou une zone, et, d'après les TYPES
 * (on ne connaît pas les attaques de tes Pokémon), lesquels de tes Pokémon
 * frappent fort et lesquels risquent gros.
 * ========================================================================== */

import data from './battles.gen.json';
import { FORMS, keyByName, nameOf, typesOf, type FormKey, type TypeId } from '../home/forms';
import { bestStab, effect, typesExisting, typesIn, type ChartGen } from '../core/typechart';
import { milestoneFor } from './missions';

export interface BattleMove { name: string; type: TypeId; status?: boolean }
/** `tera` : Écarlate / Violet, il se Téracristallise et n'a plus que ce type en défense. */
export interface BattleMon { name: string; form?: string; level?: number; types: TypeId[]; tera?: TypeId; moves: BattleMove[] }

/** Ses types quand on le frappe (Téracristal : ce type seul). */
export const defTypes = (m: BattleMon): TypeId[] => m.tera ? [m.tera] : m.types;
export interface Battle {
  id: string; name: string; role: string;
  /** Jalon de l'histoire que ce combat précède (proposé dans « Prochaines étapes »). */
  milestone?: string;
  /** Où il a lieu (proposé dans « Tu es ici »). */
  zone?: string;
  /** Mission où il a lieu (« p7 », « s89 »). */
  mission?: string;
  /** Conseil propre à ce combat. */
  note?: string;
  /** Équipe propre à une version (Let's Go Pikachu / Évoli). */
  version?: string;
  /** Proposé dans sa zone dès qu'on y est, même si son étape est loin (Cristal : arènes de Kanto, dans le désordre). */
  open?: boolean;
  /** Revanche, après la Ligue (équipe plus forte). */
  rematch?: boolean;
  /** Équipe qui dépend du starter du joueur (Z-A : Boro / Cety gardent les deux autres). */
  starter?: FormKey;
  team: BattleMon[];
}

const ALL = (data as unknown as { games: Record<string, Battle[]> }).games;
export const BATTLE_SOURCE = data.source;

/** Seigneurs de Légendes Arceus : la phase de combat, contre lui seul. */
const NOBLE_NOTE = 'Seigneur : esquive ses attaques et lance-lui des Baumes ; quand il est étourdi, envoie un Pokémon pour une phase de combat (il reste étourdi plus longtemps s’il perd des PV).';
/** Pokémon Dominants d'Écarlate / Violet (Titans de la Voie des Légendes). */
const TITAN_NOTE = 'Pokémon Dominant : deux manches, avec Pepper ; à la seconde, il a mangé une Herbe Mystique et frappe plus fort. Le vaincre rend une capacité à Koraidon / Miraidon.';
interface Boss { key: FormKey; milestone: string; zone: string; mission?: string; version?: string; with?: FormKey[] }
const NOBLES: Record<string, Boss[]> = {
  pla: [
    { key: '900', milestone: 'kleavor', zone: 'grandtreearena', mission: 'p7' },
    { key: '549-hisui', milestone: 'lilligant', zone: 'bravaarena', mission: 'p8' },
    { key: '59-hisui', milestone: 'arcanin', zone: 'moltenarena', mission: 'p10' },
    { key: '101-hisui', milestone: 'electrode', zone: 'moonviewarena', mission: 'p11' },
    { key: '713-hisui', milestone: 'seracrawl', zone: 'icepeakarena', mission: 'p12' }
  ],
  sv: [
    { key: '950', milestone: 'sprint', zone: 'southprovinceareathree' },
    { key: '962', milestone: 'nage', zone: 'westprovinceareaone' },
    { key: '968', milestone: 'saut', zone: 'eastprovinceareathree' },
    { key: '984', milestone: 'planer', zone: 'asadodesert', version: 'ecarlate' },
    { key: '990', milestone: 'planer', zone: 'asadodesert', version: 'violet' },
    { key: '977', milestone: 'escalade', zone: 'casseroyalake', with: ['978'] }
  ]
};
const nobles = (game: string): Battle[] => (NOBLES[game] || []).map(n => ({
  id: `${game === 'sv' ? 'titan' : 'seigneur'}-${n.key}`, name: nameOf(n.key), role: game === 'sv' ? 'Pokémon Dominant' : 'Seigneur',
  milestone: n.milestone, zone: n.zone, ...(n.mission ? { mission: n.mission } : {}), ...(n.version ? { version: n.version } : {}),
  note: game === 'sv' ? TITAN_NOTE : NOBLE_NOTE,
  team: [n.key, ...(n.with || [])].map(k => ({ name: nameOf(k), types: typesOf(k), moves: [] }))
}));

/**
 * Combats d'un jeu, pour la version de la partie et le starter choisi (s'il y a
 * une différence). Starter pas encore noté : toutes les variantes, nommées.
 * Combat d'une mission principale sans étape donnée : l'étape de l'appli qui la suit.
 */
export function battlesOf(game: string, version?: string, starter?: FormKey): Battle[] {
  return [...nobles(game), ...(ALL[game] || [])]
    .filter(b => (!b.version || !version || b.version === version) && (!b.starter || !starter || b.starter === starter))
    .map(b => {
      const m = !b.milestone && b.mission?.match(/^([pe])(\d+)$/);
      const milestone = m ? milestoneFor(game, m[1] === 'p' ? 'main' : 'extra', Number(m[2])) : undefined;
      const name = b.starter && !starter ? `${b.name} · si ton starter est ${nameOf(b.starter)}` : b.name;
      return milestone || name !== b.name ? { ...b, name, ...(milestone ? { milestone } : {}) } : b;
    });
}

/** Combats d'une zone : ceux pas encore gagnés (`soon` : de l'étape en cours), puis la revanche. */
export function battlesHere(all: Battle[], zone: string, done: (b: Battle) => boolean, soon: (b: Battle) => boolean = () => true): Battle[] {
  const here = all.filter(b => b.zone === zone);
  return here.filter(b => done(b) ? !!b.rematch : !b.rematch && soon(b));
}

/** Clé de forme pour l'image (forme régionale si précisée ; la forme Méga garde l'image de base). */
export function monKey(m: BattleMon): FormKey | undefined {
  const k = keyByName(m.name);
  const region = m.form?.match(/alola|galar|hisui|paldea/i)?.[0].toLowerCase();
  if (k && region && FORMS[`${k}-${region}`]) return `${k}-${region}`;
  return k;
}

/** Attaques qui font des dégâts (les attaques de statut ne sont pas une menace de type). */
export const hits = (m: BattleMon) => m.moves.filter(x => !x.status);

/** Types d'attaque les plus utiles contre une liste d'adversaires. */
export function bestAttackTypes(team: BattleMon[], gen: ChartGen) {
  return typesExisting(gen)
    .map(t => ({ type: t, strong: team.filter(m => effect(t, defTypes(m), gen) >= 2).length, weak: team.filter(m => effect(t, defTypes(m), gen) < 1).length }))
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
      beats: team.filter(m => bestStab(types, defTypes(m), gen) >= 2),
      fears: team.filter(m => hits(m).some(x => effect(x.type, types, gen) >= 2))
    };
  })
    .filter(p => p.beats.length > 0)
    .sort((a, b) => (b.beats.length - b.fears.length) - (a.beats.length - a.fears.length) || b.beats.length - a.beats.length);
}
