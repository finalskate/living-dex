/* ==========================================================================
 * MapHoenn — décor de la carte de Rubis Oméga / Saphir Alpha
 * --------------------------------------------------------------------------
 * Dans le repère des zones de games/oras/data.ts (0-1000 × 20-850) : le
 * continent de Hoenn à l'ouest et au nord (Mérouville, Lavandia, le désert,
 * le Mont Chimnée, Cimetronelle, Nénucrique), la mer à l'est et au sud avec
 * ses îles : Myokara, Algatia, le cratère d'Atalanopolis, Éternara,
 * Pacifiville, le Pilier Céleste, le Mont Mémoria, l'Île du Sud.
 * Positions approximatives (dessin, pas un relevé). Couleurs : jetons --map-*.
 * ========================================================================== */

import { smooth } from './smooth';

type Tri = [number, number, number];
function Mountains({ list, snow = false }: { list: Tri[]; snow?: boolean }) {
  return <g class="map-relief">
    {list.map(([x, y, w]) => <>
      <path d={`M${x - w},${y}L${x},${y - w * 1.7}L${x + w},${y}z`} fill="var(--map-mount)" stroke="var(--map-mount-edge)" stroke-width="1.2" stroke-linejoin="round" />
      {snow && <path d={`M${x - w * 0.32},${y - w * 1.15}L${x},${y - w * 1.7}L${x + w * 0.32},${y - w * 1.15}l-${(w * 0.16).toFixed(1)},-3z`} fill="var(--map-snow)" />}
    </>)}
  </g>;
}
const Trees = ({ list }: { list: Tri[] }) =>
  <g fill="var(--map-tree)" stroke="var(--map-tree-edge)" stroke-width="1">{list.map(([x, y, r]) => <circle cx={x} cy={y} r={r} />)}</g>;

/** Le continent : de Mérouville (ouest) à Nénucrique (nord-est), Bourg-en-Vol et Poivressel au sud. */
const MAINLAND = smooth([[25, 300], [40, 160], [110, 60], [230, 40], [380, 45], [520, 50], [640, 40], [760, 55], [870, 110], [905, 185],
  [880, 245], [800, 240], [740, 225], [690, 260], [610, 335], [545, 385], [510, 430], [485, 520], [460, 595], [370, 605],
  [345, 690], [255, 690], [205, 610], [130, 590], [100, 580], [40, 560], [30, 440]]);
/** Îles : [x, y, rx, ry]. */
const ISLANDS: [number, number, number, number][] = [
  [80, 775, 55, 32],    // Myokara et la Grotte Granite
  [960, 330, 38, 30],   // Algatia
  [968, 190, 22, 18],   // Grotte Tréfonds
  [968, 560, 30, 75],   // Éternara, Route Victoire, Ligue
  [625, 685, 22, 12],   // Pacifiville (radeaux)
  [705, 758, 18, 16],   // Pilier Céleste
  [520, 822, 20, 14],   // Île du Sud
  [745, 312, 22, 22],   // Mont Mémoria
  [22, 670, 14, 11],    // Grotte de l'Îlot
  [905, 772, 30, 20],   // Atoll de Combat
  [770, 778, 24, 15]    // Plaine Sans Nom
];

export function HoennTerrain() {
  return <>
    <rect x="-200" y="-200" width="1400" height="1200" fill="url(#map-sea)" />
    <rect x="-200" y="-200" width="1400" height="1200" fill="url(#map-waves)" />
    <path d={MAINLAND} fill="none" stroke="var(--map-shallow)" stroke-width="18" stroke-linejoin="round" />
    {ISLANDS.map(([x, y, rx, ry]) => <ellipse cx={x} cy={y} rx={rx + 8} ry={ry + 8} fill="var(--map-shallow)" />)}
    <path d={MAINLAND} fill="url(#map-land)" stroke="var(--map-coast)" stroke-width="2.5" filter="url(#map-shadow)" />
    {ISLANDS.map(([x, y, rx, ry]) => <ellipse cx={x} cy={y} rx={rx} ry={ry} fill="url(#map-land)" stroke="var(--map-coast)" stroke-width="2" />)}
    {/* Atalanopolis : la ville dans un cratère */}
    <circle cx="840" cy="448" r="34" fill="var(--map-mount)" stroke="var(--map-mount-edge)" stroke-width="2" />
    <circle cx="840" cy="448" r="20" fill="var(--map-sea-1)" />
    {/* le désert de la Route 111 et les cendres de la Route 113 */}
    <ellipse cx="455" cy="195" rx="60" ry="40" fill="var(--map-volcano)" opacity=".25" />
    <ellipse cx="320" cy="95" rx="55" ry="18" fill="var(--map-mount-edge)" opacity=".12" />
    {/* lac de la Route 118 et rivière de la Route 119 */}
    <ellipse cx="505" cy="345" rx="22" ry="34" fill="var(--map-sea-1)" opacity=".8" />
    <path d="M555,300C545,240 575,190 560,130" stroke="var(--map-sea-1)" stroke-width="9" fill="none" opacity=".7" stroke-linecap="round" />
    {/* Mont Chimnée (volcan) et chaîne centrale */}
    <Mountains list={[[300, 160, 34], [265, 175, 22], [335, 178, 20], [215, 215, 18], [175, 190, 20], [140, 160, 16]]} />
    <circle cx="300" cy="104" r="7" fill="var(--map-volcano)" opacity=".7" />
    <Mountains list={[[745, 320, 16], [990, 520, 14], [705, 765, 10]]} />
    <Mountains list={[[700, 70, 16], [930, 160, 12]]} snow />
    <Trees list={[[95, 430, 16], [75, 445, 12], [115, 445, 11], [85, 410, 10], [160, 420, 10], [175, 430, 8],
      [560, 240, 11], [585, 250, 10], [600, 120, 10], [620, 105, 9], [570, 95, 8], [660, 140, 10], [690, 150, 9],
      [300, 330, 9], [330, 320, 8], [200, 330, 9]]} />
  </>;
}
