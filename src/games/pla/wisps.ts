/* ==========================================================================
 * games/pla/wisps.ts — Les 107 Flammes Étranges (mission secondaire 22,
 * Spiritomb), à cocher une par une
 * --------------------------------------------------------------------------
 * Positions : wisps.gen.json (scripts/fetch-wisps.mjs, cartes de Serebii) :
 * 20 par grande zone, dans le repère de la carte (plaToMap). Les 7 de
 * Rusti-Cité n'ont pas de position (pas de carte du village) : 7 cases.
 * Cochées dans la partie : `wisps` de la sauvegarde (une par partie, gardée
 * par la migration et la synchro, comme les missions).
 * Récompenses de Pitris : Poképédia (page Rusti-Cité).
 * ========================================================================== */

import gen from './wisps.gen.json';
import type { Region } from './data';

export interface Wisp {
  /** « w:obsidianfieldlands:691,101 » ou « w:jubilife:3 ». */
  id: string;
  region: Region | 'jubilife';
  /** Numéro dans sa zone (du nord au sud), à partir de 1. */
  n: number;
  /** Position Serebii (absente à Rusti-Cité). */
  x?: number;
  z?: number;
  /** Lieu le plus proche. */
  near?: string;
}

export const WISP_REGIONS: { id: Region | 'jubilife'; name: string }[] = [
  { id: 'jubilife', name: 'Rusti-Cité' },
  { id: 'obsidianfieldlands', name: 'Plaines Obsidiennes' },
  { id: 'crimsonmirelands', name: 'Marais Carmin' },
  { id: 'cobaltcoastlands', name: 'Côte Lazuli' },
  { id: 'coronethighlands', name: 'Contrefort Couronné' },
  { id: 'alabastericelands', name: 'Terres Immaculées' }
];

const POS = (gen as unknown as { regions: Record<Region, [number, number, string][]> }).regions;

export const WISPS: Wisp[] = [
  ...Array.from({ length: 7 }, (_, i): Wisp => ({ id: `w:jubilife:${i + 1}`, region: 'jubilife', n: i + 1 })),
  ...(Object.entries(POS) as [Region, [number, number, string][]][]).flatMap(([region, pts]) =>
    pts.map(([x, z, near], i): Wisp => ({ id: `w:${region}:${x},${z}`, region, n: i + 1, x, z, near })))
];
export const WISP_TOTAL = WISPS.length;

/** Récompenses de Pitris (Poképédia, page Rusti-Cité) : nombre de flammes → objet. */
export const PITRIS: [number, string][] = [
  [5, 'Pierre Ovale'], [10, 'Super Bonbon'], [20, 'Graine Maîtrise'], [30, 'Pierre Nuit'], [40, 'Bonbon Exp. L'],
  [50, 'Fil de Liaison'], [60, 'Pierre Effort ×5'], [70, 'Tissu Fauche'], [80, 'Graine Maîtrise ×3'], [90, 'Bonbon Exp. XL ×2'], [100, 'Rocher Effort ×3']
];

/** Flammes cochées dans cette partie. */
export const wispsFound = (done: Record<string, boolean> | undefined) => WISPS.filter(w => done?.[w.id]).length;
/** Prochaine récompense de Pitris (null : toutes reçues). */
export const nextPitris = (found: number) => PITRIS.find(([n]) => n > found) || null;
