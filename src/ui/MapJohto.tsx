/* ==========================================================================
 * MapJohto — décor de la carte d'Or / Argent / Cristal (Johto)
 * --------------------------------------------------------------------------
 * Dans le repère des zones de games/vc2/data.ts (0-1000 × 20-850) : Johto
 * continental, la mer à l'ouest (Routes 40-41) avec Irisia et les Tourb'Îles,
 * la côte sud (Ville Griotte, Route 27 vers la Ligue). Relief : Mont Creuset,
 * Route de Glace, montagnes de l'Antre Noir et de la Route 45 ; Lac Colère au
 * nord ; Bois aux Chênes et Parc Naturel. Positions approximatives (dessin,
 * pas un relevé). Couleurs : jetons --map-*.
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

/** Johto : d'Oliville (côte ouest) à Ébènelle (nord-est), Bourg Geon et le Bois aux Chênes au sud. */
const MAINLAND = smooth([[270, 30], [520, 15], [760, 20], [1010, 25], [1015, 300], [1012, 560], [990, 640], [925, 682],
  [850, 690], [770, 690], [735, 720], [720, 805], [640, 830], [520, 828], [400, 830], [365, 760], [362, 660], [345, 590],
  [300, 520], [238, 478], [232, 400], [240, 300], [232, 180], [245, 80]]);
/** Îles : [x, y, rx, ry]. */
const ISLANDS: [number, number, number, number][] = [
  [72, 565, 52, 72],    // Irisia
  [175, 690, 20, 14],   // Tourb'Îles
  [222, 712, 18, 13],
  [262, 690, 15, 11],
  [215, 668, 12, 9]
];

export function JohtoTerrain() {
  return <>
    <rect x="-200" y="-200" width="1400" height="1200" fill="url(#map-sea)" />
    <rect x="-200" y="-200" width="1400" height="1200" fill="url(#map-waves)" />
    <path d={MAINLAND} fill="none" stroke="var(--map-shallow)" stroke-width="18" stroke-linejoin="round" />
    {ISLANDS.map(([x, y, rx, ry]) => <ellipse cx={x} cy={y} rx={rx + 8} ry={ry + 8} fill="var(--map-shallow)" />)}
    <path d={MAINLAND} fill="url(#map-land)" stroke="var(--map-coast)" stroke-width="2.5" filter="url(#map-shadow)" />
    {ISLANDS.map(([x, y, rx, ry]) => <ellipse cx={x} cy={y} rx={rx} ry={ry} fill="url(#map-land)" stroke="var(--map-coast)" stroke-width="2" />)}
    {/* Lac Colère, l'eau de l'Antre du Dragon, la rivière de la Route 42 et celle des Chutes Tohjo */}
    <ellipse cx="645" cy="62" rx="48" ry="30" fill="var(--map-sea-1)" opacity=".85" />
    <ellipse cx="935" cy="112" rx="22" ry="15" fill="var(--map-sea-1)" opacity=".8" />
    <path d="M520,262C545,250 590,262 620,240" stroke="var(--map-sea-1)" stroke-width="8" fill="none" opacity=".7" stroke-linecap="round" />
    <path d="M1005,470C985,520 990,560 970,600" stroke="var(--map-sea-1)" stroke-width="9" fill="none" opacity=".7" stroke-linecap="round" />
    {/* Mont Creuset, montagnes de l'Antre Noir et de la Route 45, Route de Glace (neige) */}
    <Mountains list={[[565, 290, 26], [535, 300, 16], [595, 302, 15], [790, 330, 22], [760, 345, 14], [820, 340, 14],
      [905, 380, 16], [880, 330, 12], [910, 300, 12], [985, 400, 12], [985, 520, 12]]} />
    <Mountains list={[[795, 150, 24], [765, 160, 15], [828, 160, 15], [870, 95, 14]]} snow />
    {/* Bois aux Chênes, Parc Naturel, Route 43 */}
    <Trees list={[[420, 775, 15], [445, 795, 13], [470, 780, 12], [430, 750, 11], [400, 795, 10], [470, 755, 9],
      [430, 395, 12], [470, 390, 11], [450, 420, 10], [425, 420, 9],
      [620, 130, 10], [668, 125, 9], [630, 158, 8], [600, 110, 8]]} />
  </>;
}
