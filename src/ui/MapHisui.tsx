/* ==========================================================================
 * MapHisui — décor des cartes de Légendes Arceus, tiré des données
 * --------------------------------------------------------------------------
 * Serebii place des milliers de points sur chaque grande zone (apparitions,
 * arbres, gisements, objets…) : games/pla/encounters.gen.json → shape, une
 * case de 20 × 20 par endroit où il y a quelque chose, marquée « eau » quand
 * il n'y a là que des Pokémon qui nagent. On dessine :
 *   - la terre : un disque par case (les disques se fondent en une côte
 *     arrondie), avec un liseré d'eau peu profonde ;
 *   - l'eau : les cases « eau » (lacs, rivières, mer côtière) ;
 *   - une teinte par grande zone (neige, marais, roche…).
 * Même repère que les zones (plaToMap). Couleurs : jetons --map-*.
 * ========================================================================== */

import { PLA_SHAPE, plaToMap, type Region } from '../games/pla/data';

const CACHE: Partial<Record<Region, { land: [number, number][]; water: [number, number][] }>> = {};
function shapeOf(r: Region) {
  if (CACHE[r]) return CACHE[r]!;
  const land: [number, number][] = [], water: [number, number][] = [];
  for (const [x, z, w] of PLA_SHAPE(r)) (w ? water : land).push(plaToMap(x, z));
  return (CACHE[r] = { land, water });
}

/** Teinte de la grande zone (par-dessus la terre). */
const TINT: Record<Region, { fill: string; opacity: number }> = {
  obsidianfieldlands: { fill: 'var(--map-tree)', opacity: 0.12 },
  crimsonmirelands: { fill: 'var(--map-volcano)', opacity: 0.16 },
  cobaltcoastlands: { fill: 'var(--map-shallow)', opacity: 0.18 },
  coronethighlands: { fill: 'var(--map-mount)', opacity: 0.35 },
  alabastericelands: { fill: 'var(--map-snow)', opacity: 0.7 }
};

export function HisuiTerrain({ region }: { region: Region }) {
  const { land, water } = shapeOf(region);
  const r = 22;
  const t = TINT[region];
  return <>
    <rect x="-200" y="-200" width="1400" height="1200" fill="url(#map-sea)" />
    <rect x="-200" y="-200" width="1400" height="1200" fill="url(#map-waves)" />
    <g fill="var(--map-shallow)">{land.map(([x, y]) => <circle cx={x} cy={y} r={r + 9} />)}</g>
    <g fill="url(#map-land)" filter="url(#map-shadow)">{land.map(([x, y]) => <circle cx={x} cy={y} r={r} />)}</g>
    <g fill={t.fill} opacity={t.opacity}>{land.map(([x, y]) => <circle cx={x} cy={y} r={r} />)}</g>
    <g fill="var(--map-sea-1)" opacity=".8">{water.map(([x, y]) => <circle cx={x} cy={y} r={r * 0.75} />)}</g>
  </>;
}

export const ObsidianTerrain = () => <HisuiTerrain region="obsidianfieldlands" />;
export const CrimsonTerrain = () => <HisuiTerrain region="crimsonmirelands" />;
export const CobaltTerrain = () => <HisuiTerrain region="cobaltcoastlands" />;
export const CoronetTerrain = () => <HisuiTerrain region="coronethighlands" />;
export const AlabasterTerrain = () => <HisuiTerrain region="alabastericelands" />;
