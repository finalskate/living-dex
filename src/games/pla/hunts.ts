/* ==========================================================================
 * games/pla/hunts.ts — Légendes Arceus : ce qu'on cherche un par un, à cocher
 *   - les 107 Flammes Étranges (mission secondaire 22, Spiritomb) ;
 *   - les 28 Zarbi de l'Alphabet Zarbi (A à Z, ! et ?).
 * --------------------------------------------------------------------------
 * Positions : hunts.gen.json (scripts/fetch-hisui-hunts.mjs, cartes de
 * Serebii), dans le repère de la carte (plaToMap). Rusti-Cité n'a pas de
 * carte : 7 flammes et 3 Zarbi (H, W, ?) sans position.
 * Cochés dans la partie : `wisps` et `unown` de la sauvegarde (setHunt).
 * Récompenses de Pitris : Poképédia (page Rusti-Cité).
 * ========================================================================== */

import gen from './hunts.gen.json';
import type { Region } from './data';

export type HuntId = 'wisps' | 'unown';
export type HuntRegion = Region | 'jubilife';

export interface HuntPoint {
  /** Flammes : « w:obsidianfieldlands:691,101 » / « w:jubilife:3 » ; Zarbi : « u:A ». */
  id: string;
  region: HuntRegion;
  /** Ce qui s'affiche sur la carte : numéro de la flamme dans sa zone, lettre du Zarbi. */
  mark: string;
  /** Position Serebii (absente à Rusti-Cité). */
  x?: number;
  z?: number;
  /** Lieu le plus proche. */
  near?: string;
}

export const HUNT_REGIONS: { id: HuntRegion; name: string }[] = [
  { id: 'jubilife', name: 'Rusti-Cité' },
  { id: 'obsidianfieldlands', name: 'Plaines Obsidiennes' },
  { id: 'crimsonmirelands', name: 'Marais Carmin' },
  { id: 'cobaltcoastlands', name: 'Côte Lazuli' },
  { id: 'coronethighlands', name: 'Contrefort Couronné' },
  { id: 'alabastericelands', name: 'Terres Immaculées' }
];

type Gen = { wisps: Record<Region, [number, number, string][]>; unown: Record<Region, [number, number, string, string][]> & { jubilife: string[] } };
const G = gen as unknown as Gen;
const MAP_REGIONS = HUNT_REGIONS.map(r => r.id).filter((r): r is Region => r !== 'jubilife');

const WISPS: HuntPoint[] = [
  ...Array.from({ length: 7 }, (_, i): HuntPoint => ({ id: `w:jubilife:${i + 1}`, region: 'jubilife', mark: String(i + 1) })),
  ...MAP_REGIONS.flatMap(region => G.wisps[region].map(([x, z, near], i): HuntPoint => ({ id: `w:${region}:${x},${z}`, region, mark: String(i + 1), x, z, near })))
];

/** Ordre de l'Alphabet Zarbi : A → Z, puis ! et ?. */
const ALPHA = (m: string) => (m === '!' ? 26 : m === '?' ? 27 : m.charCodeAt(0) - 65);
const UNOWN: HuntPoint[] = [
  ...G.unown.jubilife.map((l): HuntPoint => ({ id: `u:${l}`, region: 'jubilife', mark: l })),
  ...MAP_REGIONS.flatMap(region => G.unown[region].map(([x, z, near, l]): HuntPoint => ({ id: `u:${l}`, region, mark: l, x, z, near })))
].sort((a, b) => ALPHA(a.mark) - ALPHA(b.mark));

/** Récompenses de Pitris (Poképédia, page Rusti-Cité) : nombre de flammes → objet. */
export const PITRIS: [number, string][] = [
  [5, 'Pierre Ovale'], [10, 'Super Bonbon'], [20, 'Graine Maîtrise'], [30, 'Pierre Nuit'], [40, 'Bonbon Exp. L'],
  [50, 'Fil de Liaison'], [60, 'Pierre Effort ×5'], [70, 'Tissu Fauche'], [80, 'Graine Maîtrise ×3'], [90, 'Bonbon Exp. XL ×2'], [100, 'Rocher Effort ×3']
];

export interface Hunt {
  id: HuntId;
  title: string;
  points: HuntPoint[];
  /** « n° 6 », « Zarbi H ». */
  name: (p: HuntPoint) => string;
}

export const HUNTS: Record<HuntId, Hunt> = {
  wisps: { id: 'wisps', title: 'Flammes Étranges', points: WISPS, name: p => `n° ${p.mark}` },
  unown: { id: 'unown', title: 'Zarbi', points: UNOWN, name: p => `Zarbi ${p.mark}` }
};

/** Points cochés dans cette partie. */
export const huntFound = (hunt: HuntId, done: Record<string, boolean> | undefined) => HUNTS[hunt].points.filter(p => done?.[p.id]).length;
/** Prochaine récompense de Pitris (null : toutes reçues). */
export const nextPitris = (found: number) => PITRIS.find(([n]) => n > found) || null;
