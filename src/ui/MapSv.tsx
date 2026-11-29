/* ==========================================================================
 * MapSv — décor des cartes d'Écarlate / Violet, tiré des données
 * --------------------------------------------------------------------------
 * Serebii découpe chaque carte en cases de 250 × 250 (games/sv/encounters
 * .gen.json → cells) : terre ou eau seulement, biome dominant. On dessine :
 *   - la terre : un disque par case de terre (les disques se fondent en une
 *     côte arrondie), avec un liseré d'eau peu profonde ;
 *   - les lacs : les cases « eau seulement » entourées de terre ;
 *   - le Grand Cratère : les cases sans apparition au milieu des terres ;
 *   - le relief et la végétation : forêts (arbres), montagnes, neige,
 *     désert, d'après le biome dominant de la case.
 * Paldea, Septentria et la Zone Terarium : même repère que les zones
 * (svToMap). Couleurs : jetons --map-*.
 * ========================================================================== */

import { SV_CELLS, svToMap } from '../games/sv/data';

type Region = 'paldea' | 'kitakami' | 'terarium';
interface Cell { x: number; y: number; land: boolean; biome: string; inland: boolean }

const FOREST = /Forest|Bamboo|Olive/;
const MOUNT = /Mountain|Rock|Cave|Mine/;
const SNOW = /Snow/;
const SAND = /Desert|Sand|Wasteland/;

const CACHE: Partial<Record<Region, { cells: Cell[]; size: number; holes: { x: number; y: number }[] }>> = {};
function cellsOf(r: Region) {
  if (CACHE[r]) return CACHE[r]!;
  const raw = SV_CELLS(r);
  const key = (x: number, z: number) => `${x},${z}`;
  const land = new Set(raw.filter(c => c[2]).map(c => key(c[0], c[1])));
  const cells = raw.map(([x, z, l, biome]) => {
    const [mx, my] = svToMap(r, x, z);
    // Eau entourée de terre (au moins 3 voisines sur 4) : un lac, pas la mer.
    const around = [[250, 0], [-250, 0], [0, 250], [0, -250]].filter(([dx, dz]) => land.has(key(x + dx, z + dz))).length;
    return { x: mx, y: my, land: !!l, biome, inland: !l && around >= 3 };
  });
  const [ax] = svToMap(r, 0, 0), [bx] = svToMap(r, 250, 0);
  // Trous à l'intérieur des terres (cases sans apparition, ex. le Grand Cratère) :
  // ce qu'on n'atteint pas depuis le bord en passant par des cases vides.
  const xs = raw.map(c => c[0]), zs = raw.map(c => c[1]);
  const [x0, x1, z0, z1] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)];
  const present = new Set(raw.map(c => key(c[0], c[1])));
  const outside = new Set<string>();
  const stack: [number, number][] = [];
  for (let x = x0; x <= x1; x += 250) for (let z = z0; z <= z1; z += 250)
    if ((x === x0 || x === x1 || z === z0 || z === z1) && !land.has(key(x, z))) stack.push([x, z]);
  while (stack.length) {
    const [x, z] = stack.pop()!;
    const k = key(x, z);
    if (outside.has(k) || x < x0 || x > x1 || z < z0 || z > z1 || land.has(k)) continue;
    outside.add(k);
    stack.push([x + 250, z], [x - 250, z], [x, z + 250], [x, z - 250]);
  }
  const holes: { x: number; y: number }[] = [];
  for (let x = x0; x <= x1; x += 250) for (let z = z0; z <= z1; z += 250) {
    const k = key(x, z);
    if (!present.has(k) && !outside.has(k)) { const [mx, my] = svToMap(r, x, z); holes.push({ x: mx, y: my }); }
  }
  return (CACHE[r] = { cells, size: Math.abs(bx - ax), holes });
}

/** Petit pseudo-hasard stable (positions des arbres). */
const jitter = (x: number, y: number, i: number) => ((Math.sin(x * 12.9898 + y * 78.233 + i * 37.719) * 43758.5453) % 1 + 1) % 1;

function SvTerrain({ region }: { region: Region }) {
  const { cells, size, holes } = cellsOf(region);
  const r = size * 0.74;
  const land = cells.filter(c => c.land);
  return <>
    <rect x="-200" y="-200" width="1400" height="1200" fill="url(#map-sea)" />
    <rect x="-200" y="-200" width="1400" height="1200" fill="url(#map-waves)" />
    {/* liseré d'eau peu profonde, puis la terre */}
    <g fill="var(--map-shallow)">{land.map(c => <circle cx={c.x} cy={c.y} r={r + size * 0.22} />)}</g>
    <g fill="url(#map-land)" filter="url(#map-shadow)">{land.map(c => <circle cx={c.x} cy={c.y} r={r} />)}</g>
    {/* cratère (cases sans apparition au milieu des terres) */}
    <g fill="var(--map-volcano)" opacity=".55">{holes.map(c => <circle cx={c.x} cy={c.y} r={r} />)}</g>
    <g fill="var(--map-mount-edge)" opacity=".45">{holes.map(c => <circle cx={c.x} cy={c.y} r={r * 0.55} />)}</g>
    {/* lacs */}
    <g fill="var(--map-sea-1)" opacity=".85">{cells.filter(c => c.inland).map(c => <circle cx={c.x} cy={c.y} r={size * 0.5} />)}</g>
    {/* désert, neige */}
    <g fill="var(--map-volcano)" opacity=".2">{land.filter(c => SAND.test(c.biome)).map(c => <circle cx={c.x} cy={c.y} r={r} />)}</g>
    <g fill="var(--map-snow)" opacity=".75">{land.filter(c => SNOW.test(c.biome)).map(c => <circle cx={c.x} cy={c.y} r={r * 0.95} />)}</g>
    {/* montagnes */}
    <g class="map-relief">{land.filter(c => MOUNT.test(c.biome)).map(c => {
      const w = size * 0.32;
      return <path d={`M${c.x - w},${c.y + w * 0.6}L${c.x},${c.y - w * 1.1}L${c.x + w},${c.y + w * 0.6}z`} fill="var(--map-mount)" stroke="var(--map-mount-edge)" stroke-width="1" stroke-linejoin="round" opacity=".8" />;
    })}</g>
    {/* forêts */}
    <g fill="var(--map-tree)" stroke="var(--map-tree-edge)" stroke-width=".8">{land.filter(c => FOREST.test(c.biome)).flatMap(c =>
      [0, 1, 2].map(i => <circle cx={c.x + (jitter(c.x, c.y, i) - 0.5) * size * 0.7} cy={c.y + (jitter(c.y, c.x, i) - 0.5) * size * 0.7} r={size * (0.11 + jitter(c.x, c.y, i + 5) * 0.06)} />))}</g>
  </>;
}

export const PaldeaTerrain = () => <SvTerrain region="paldea" />;
export const KitakamiTerrain = () => <SvTerrain region="kitakami" />;
export const TerariumTerrain = () => <SvTerrain region="terarium" />;
