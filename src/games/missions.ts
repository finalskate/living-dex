/* ==========================================================================
 * games/missions.ts — Missions principales et secondaires d'un jeu
 * --------------------------------------------------------------------------
 * Données : missions.gen.json (scripts/fetch-missions.mjs, depuis Poképédia) :
 * titre, description, qui la confie, objectifs, récompenses.
 *   - Les missions principales se cochent toutes seules avec l'histoire
 *     (STORY_BY_MILESTONE : jalon fait → missions sûrement finies). De même
 *     pour les missions extradimensionnelles du DLC de Z-A (« extra »).
 *   - Les secondaires se cochent à la main (sauvegarde : `missions`).
 *     Z-A : les EX (EX-1…) portent les n° 201, 202… (`tag` : « EX-1 »).
 *   - Missions d'un DLC (`dlc`) : seulement si la partie l'a.
 *   - « Utile » : elle rapporte un objet de ton plan, ou un Pokémon qu'il te
 *     manque (en récompense, ou à attraper pour la faire).
 * ========================================================================== */

import data from './missions.gen.json';
import { keyByName, nameOf, type FormKey } from '../home/forms';

export interface MissionReward { text: string; links: string[] }
export interface Mission {
  n: number; title: string; desc: string; giver: string; objectives: string[]; rewards: MissionReward[];
  /** Secondaires : où trouver la personne qui la confie, et quand elle apparaît (Pokébip). */
  where?: string; unlock?: string;
  /** N° affiché quand ce n'est pas `n` (« EX-1 »). */
  tag?: string;
  /** DLC qui l'ajoute (« megadimension »). */
  dlc?: string;
}
/** Histoire, missions extradimensionnelles (DLC de Z-A), secondaires. */
export type MissionKind = 'main' | 'extra' | 'side';
export interface GameMissions { page: string; where?: string; whereDlc?: string; main: Mission[]; extra: Mission[]; side: Mission[] }

const RAW = (data as unknown as { games: Record<string, Omit<GameMissions, 'extra'> & { extra?: Mission[] }> }).games;
export const MISSION_SOURCE = data.source;

const CACHE: Record<string, GameMissions> = {};
/** Missions du jeu. `dlc` : DLC de la partie (celles des autres DLC sont retirées) ; absent = toutes. */
export function missionsOf(game: string, dlc?: string[]): GameMissions | null {
  const g = RAW[game];
  if (!g) return null;
  const key = `${game}:${dlc ? dlc.join('+') : '*'}`;
  if (!CACHE[key]) {
    const keep = (m: Mission) => !m.dlc || !dlc || dlc.includes(m.dlc);
    CACHE[key] = { ...g, main: g.main.filter(keep), extra: (g.extra || []).filter(keep), side: g.side.filter(keep) };
  }
  return CACHE[key];
}
const PREFIX: Record<MissionKind, string> = { main: 'p', extra: 'e', side: 's' };
export const missionId = (kind: MissionKind, n: number) => `${PREFIX[kind]}${n}`;
/** N° affiché : « 12 », ou « EX-1 ». */
export const missionNo = (m: Mission) => m.tag || String(m.n);
export const whereUrl = (game: string) => RAW[game]?.where || '';
export const whereDlcUrl = (game: string) => RAW[game]?.whereDlc || '';
export const sourceUrl = (game: string) => RAW[game] ? `https://www.pokepedia.fr/${encodeURIComponent(RAW[game].page.replace(/ /g, '_'))}` : '';

/** Jalon de l'appli fait → dernière mission sûrement finie (histoire, et missions extradimensionnelles). */
const STORY_BY_MILESTONE: Record<string, Partial<Record<'main' | 'extra', Record<string, number>>>> = {
  pla: {
    main: {
      depart: 2, kleavor: 7, marais: 7, lilligant: 8, cote: 9, nage: 9, arcanin: 10, montagne: 10,
      escalade: 10, electrode: 11, glace: 11, vol: 11, seracrawl: 12, lacs: 16, fin: 18, mythes: 19, volo: 26
    }
  },
  za: {
    main: {
      m01: 1, m03: 3, m05: 5, m09: 9, m10: 10, m15: 15, m19: 19, m20: 20, m25: 25, m30: 30, m35: 35,
      fin: 38, m39: 39, m40: 40, m41: 41, m42: 42
    },
    extra: { e06: 6, e08: 8, e09: 9, e11: 11, e12: 12, e13: 13, e14: 14 }
  }
};

/** Mission principale (ou extradimensionnelle) cochée à la main, entre deux étapes de l'appli : la plus haute. */
export const mainTicked = (missions: Record<string, boolean> = {}, kind: 'main' | 'extra' = 'main') =>
  Math.max(0, ...Object.keys(missions).filter(k => new RegExp(`^${PREFIX[kind]}\\d+$`).test(k)).map(k => Number(k.slice(1))));

/** Missions principales finies : d'après l'histoire cochée, ou la plus haute cochée à la main. */
export const mainDone = (game: string, done: Set<string>, missions?: Record<string, boolean>, kind: 'main' | 'extra' = 'main') =>
  Math.max(mainDoneUpTo(game, done, kind), mainTicked(missions, kind));

/** Étape de l'appli qui suit (ou contient) la mission principale / extradimensionnelle N. */
export function milestoneFor(game: string, kind: 'main' | 'extra', n: number): string | undefined {
  return Object.entries(STORY_BY_MILESTONE[game]?.[kind] || {}).filter(([, v]) => v >= n).sort((a, b) => a[1] - b[1])[0]?.[0];
}

/** Missions principales finies d'après l'histoire cochée. */
export function mainDoneUpTo(game: string, done: Set<string>, kind: 'main' | 'extra' = 'main'): number {
  const map = STORY_BY_MILESTONE[game]?.[kind] || {};
  return Math.max(0, ...Object.entries(map).filter(([m]) => done.has(m)).map(([, n]) => n));
}

/** Pokémon obtenus par une mission sans que les objectifs le nomment (« la plaque de l'Arène de la Lune » = Cresselia). */
const HIDDEN_CATCH: Record<string, Record<string, FormKey[]>> = {
  pla: { s22: ['442'], p23: ['488'], p24: ['486'], p27: ['493'] }
};
export const hiddenCatch = (game: string, id: string): FormKey[] => HIDDEN_CATCH[game]?.[id] || [];

/** Ce que l'appli sait de ta partie, pour lire une condition de déblocage. */
export interface UnlockCtx {
  mainDone: number; sideDone: (n: number) => boolean; milestone: (id: string) => boolean;
  /** Missions extradimensionnelles finies (Z-A). */
  extraDone?: number;
}

/**
 * Quelque chose à faire PENDANT la mission N (« Battre Rudi durant la mission
 * principale 8 ») : fait si la mission est finie, pas encore si on n'y est pas,
 * on ne sait pas si on est dedans.
 */
const during = (done: number, n: number) => done >= n ? true : done >= n - 1 ? null : false;

/** Condition propre à un jeu → oui / non / on ne sait pas (null). */
type Word = { re: RegExp; test: (c: UnlockCtx, m: RegExpMatchArray) => boolean | null };
const UNLOCK_WORDS: Record<string, Word[]> = {
  // Montures, Seigneurs apaisés, fin de l'histoire : quel jalon de l'appli.
  pla: [
    { re: /Finir l'histoire principale \(capturer Dialga & Palkia\)/, test: c => c.mainDone >= 18 },
    { re: /Réunir toutes les plaques et terminer les événements du Temple de Sinnoh avec Percupio/, test: c => c.milestone('volo') },
    { re: /Obtenir la [Mm]onture (Cerbyllin|Ursaking|Paragruel|Farfurex|Gueriaigle)/,
      test: (c, m) => c.milestone({ Cerbyllin: 'kleavor', Ursaking: 'marais', Paragruel: 'nage', Farfurex: 'escalade', Gueriaigle: 'vol' }[m[1]]!) },
    { re: /Apaiser (Hachécateur|Fragilady|Arcanin|Électrode|Séracrawl)/,
      test: (c, m) => c.milestone({ Hachécateur: 'kleavor', Fragilady: 'lilligant', Arcanin: 'arcanin', Électrode: 'electrode', Séracrawl: 'seracrawl' }[m[1]]!) },
    { re: /(?:Débloquer le combat contre|être au stade d'affronter) Séracrawl/, test: c => c.mainDone >= 11 }
  ],
  // Moments d'une mission principale nommés sans son n° (Pokébip).
  za: [
    { re: /Après le Nari-Quiz/, test: c => during(c.mainDone, 14) },
    { re: /Après avoir obtenu le ticket défi pour le Rang V et s'être soigné dans un Centre Pokémon/, test: c => during(c.mainDone, 8) },
    { re: /Parler à A\.Z\. après être revenu des Laboratoires Lysandre/, test: c => during(c.mainDone, 35) },
    { re: /Participer au premier Royale Z-A ∞/, test: c => during(c.mainDone, 39) },
    { re: /Remporter \d+ matchs du Royale Z-A ∞/, test: c => c.mainDone >= 38 ? null : false },
    { re: /Télécharger la mission secondaire EX-\d+ via le Cadeau Mystère/, test: () => null },
    { re: /Enregistrer sa date d'anniversaire dans un Centre Pokémon/, test: () => null },
    { re: /Terminer toutes les missions secondaires/, test: c => Array.from({ length: 199 }, (_, i) => i + 1).every(c.sideDone) }
  ]
};

/** Zone (début du lieu donné par Pokébip) → jalon qui l'ouvre. */
const AREA_OPEN: Record<string, Record<string, string>> = {
  pla: { 'Marais Carmin': 'marais', 'Côte Lazuli': 'cote', 'Contrefort Couronné': 'montagne', 'Terres Immaculées': 'glace' }
};

/** Missions secondaires EX : « EX 1 » = n° EX_BASE + 1. */
const EX_BASE: Record<string, number> = { za: 200 };
/** Le DLC (missions extradimensionnelles) s'ouvre après cette mission principale (Z-A : « L'avenir d'Illumis »). */
const EXTRA_AFTER: Record<string, number> = { za: 38 };

const NUMS = String.raw`\d+(?:(?:, | et )\d+)*`;
const STORY = String.raw`(principales?|extradimensionnelles?)`;

/**
 * Une mission secondaire est-elle disponible ? On lit chaque morceau de sa condition :
 * « Recevoir / Commencer la mission principale N » (dès la N commencée), « Finir /
 * Terminer la mission principale N », « … durant la mission principale N », la même
 * chose pour les missions extradimensionnelles, « Finir la mission secondaire N »
 * (cochée ici), « les missions secondaires N à M », « EX 1 et EX 2 », et les
 * conditions propres au jeu (montures, Seigneurs, Nari-Quiz…).
 * true : tout est rempli ; false : un morceau ne l'est pas ; null : le reste dépend
 * d'autre chose que l'appli ne suit pas (une capture, parler à quelqu'un…).
 */
export function unlockState(game: string, unlock: string | undefined, c: UnlockCtx, where?: string): boolean | null {
  if (!unlock) return null;
  // La personne est dans une zone pas encore ouverte : plus tard, quelle que soit la condition.
  const area = where && Object.entries(AREA_OPEN[game] || {}).find(([a]) => where.startsWith(a));
  if (area && !c.milestone(area[1])) return false;
  if (unlock.trim() === '-') return true;
  const parts: (boolean | null)[] = [];
  let rest = unlock;
  const take = (re: RegExp, test: (m: RegExpMatchArray) => boolean | null) => {
    const g = new RegExp(re.source, re.flags.includes('g') ? re.flags : re.flags + 'g');
    for (const m of rest.matchAll(g)) parts.push(test(m));
    rest = rest.replace(g, ' ');
  };
  // Missions extradimensionnelles : rien n'est commencé avant la fin de l'histoire qui ouvre le DLC.
  const story = (kind: string) => !/^extra/i.test(kind) ? c.mainDone : c.mainDone >= (EXTRA_AFTER[game] ?? 0) ? c.extraDone ?? 0 : -1;
  const nums = (s: string) => (s.match(/\d+/g) || []).map(Number);
  for (const w of UNLOCK_WORDS[game] || []) take(w.re, m => w.test(c, m));
  // « Battre Rudi durant la mission principale 8 » ; seul (« Durant la mission principale 5 ») : dès qu'elle est commencée.
  take(new RegExp(String.raw`([^,.;]*?)\s*(?:durant|au cours de) la mission ${STORY} (\d+)`, 'i'),
    m => m[1].trim() ? during(story(m[2]), Number(m[3])) : story(m[2]) >= Number(m[3]) - 1);
  take(new RegExp(String.raw`(?:recevoir|commencer|avoir commencé) (?:la|les) missions? ${STORY} (${NUMS})`, 'i'),
    m => story(m[1]) >= Math.min(...nums(m[2])) - 1);
  take(new RegExp(String.raw`(?:finir|terminer|avoir terminé) (?:la|les) missions? ${STORY} (${NUMS})`, 'i'),
    m => story(m[1]) >= Math.max(...nums(m[2])));
  take(/(?:(?:finir|terminer|avoir terminé) )?(?:la |les )missions? secondaires? ((?:EX ?)?\d+(?:(?:, | et | à )(?:EX ?)?\d+)*)/i, m => {
    const r = m[1].match(/^(\d+) à (\d+)$/);
    const ns = r ? Array.from({ length: Number(r[2]) - Number(r[1]) + 1 }, (_, i) => Number(r[1]) + i)
      : [...m[1].matchAll(/(EX ?)?(\d+)/g)].map(x => (x[1] ? EX_BASE[game] ?? 0 : 0) + Number(x[2]));
    return ns.every(c.sideDone);
  });
  if (parts.includes(false)) return false;
  const unknown = rest.replace(/\b(et|puis)\b|[,.;-]|\([^)]*\)/g, '').trim().length > 0;
  return unknown || !parts.length || parts.includes(null) ? null : true;
}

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
