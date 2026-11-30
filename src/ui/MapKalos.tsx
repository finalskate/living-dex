/* ==========================================================================
 * MapKalos — décor de la carte de X / Y
 * --------------------------------------------------------------------------
 * Dans le repère des zones de games/xy/data.ts (0-1000 × 20-850) : Kalos,
 * un seul continent en étoile autour d'Illumis (au centre, la ville ronde
 * et ses avenues). La côte ouest (Relifac-le-Haut, Roche-sur-Gliffe), la
 * côte nord et la Baie Azur, les montagnes enneigées du nord-est (Caverne
 * Gelée, Flusselles), le sud-est enneigé (Auffrac-les-Congères, Route
 * Victoire), la forêt de Neuvartault au sud, le Bois du Dédale, la Steppe
 * d'Illumis (sable) et les marais de la Route 14.
 * Positions approximatives (dessin, pas un relevé). Couleurs : jetons --map-*.
 * ========================================================================== */

import { smooth } from './smooth';

type Tri = [number, number, number];
function Mountains({ list, snow = true }: { list: Tri[]; snow?: boolean }) {
  return <g class="map-relief">
    {list.map(([x, y, w]) => <>
      <path d={`M${x - w},${y}L${x},${y - w * 1.7}L${x + w},${y}z`} fill="var(--map-mount)" stroke="var(--map-mount-edge)" stroke-width="1.2" stroke-linejoin="round" />
      {snow && <path d={`M${x - w * 0.32},${y - w * 1.15}L${x},${y - w * 1.7}L${x + w * 0.32},${y - w * 1.15}l-${(w * 0.16).toFixed(1)},-3z`} fill="var(--map-snow)" />}
    </>)}
  </g>;
}
const Trees = ({ list }: { list: Tri[] }) =>
  <g fill="var(--map-tree)" stroke="var(--map-tree-edge)" stroke-width="1">{list.map(([x, y, r]) => <circle cx={x} cy={y} r={r} />)}</g>;

const KALOS = smooth([[55, 330], [70, 240], [120, 160], [170, 75], [260, 70], [330, 95], [400, 100], [470, 95], [560, 85],
  [640, 135], [720, 115], [820, 95], [890, 35], [975, 30], [992, 150], [996, 300], [990, 450], [985, 600], [992, 760],
  [965, 850], [820, 852], [700, 775], [600, 790], [520, 852], [410, 852], [330, 805], [250, 805], [160, 775], [70, 725],
  [38, 600], [42, 470]]);
/** Illumis : la ville ronde, son anneau et ses avenues vers les routes. */
const AVENUES: [number, number][] = [[490, 500], [405, 470], [525, 260], [600, 415], [540, 370]];

export function KalosTerrain() {
  return <>
    <rect x="-200" y="-200" width="1400" height="1200" fill="url(#map-sea)" />
    <rect x="-200" y="-200" width="1400" height="1200" fill="url(#map-waves)" />
    <path d={KALOS} fill="none" stroke="var(--map-shallow)" stroke-width="18" stroke-linejoin="round" />
    <path d={KALOS} fill="url(#map-land)" stroke="var(--map-coast)" stroke-width="2.5" filter="url(#map-shadow)" />
    {/* neiges : nord-est (Caverne Gelée, Route 17, Flusselles) et sud-est (Auffrac, Route Victoire) */}
    <path d={smooth([[730, 130], [830, 100], [895, 45], [975, 40], [985, 160], [900, 200], [800, 215], [740, 190]])} fill="var(--map-snow)" opacity=".6" />
    <path d={smooth([[760, 590], [880, 600], [985, 680], [985, 840], [880, 845], [790, 760], [750, 670]])} fill="var(--map-snow)" opacity=".45" />
    {/* Steppe d'Illumis (sable) et marais des Routes 14 et 19 */}
    <ellipse cx="525" cy="255" rx="55" ry="38" fill="var(--map-volcano)" opacity=".2" />
    <ellipse cx="605" cy="420" rx="40" ry="18" fill="var(--map-sea-1)" opacity=".55" />
    <ellipse cx="880" cy="530" rx="38" ry="16" fill="var(--map-sea-1)" opacity=".55" />
    {/* Illumis */}
    <g stroke="var(--map-road-edge)" stroke-width="5" opacity=".55">
      {AVENUES.map(([x, y]) => <line x1="500" y1="420" x2={x} y2={y} />)}
    </g>
    <circle cx="500" cy="420" r="46" fill="var(--map-land-2)" stroke="var(--map-road-edge)" stroke-width="3" />
    <circle cx="500" cy="420" r="24" fill="none" stroke="var(--map-road-edge)" stroke-width="2" stroke-dasharray="6 4" />
    <path d="M500,392L490,420L510,420Z" fill="var(--map-mount-edge)" opacity=".7" />
    <Mountains list={[[790, 175, 30], [830, 165, 24], [760, 160, 20], [870, 120, 22], [960, 340, 26], [985, 320, 18],
      [885, 800, 24], [915, 815, 18], [855, 815, 16]]} />
    <Mountains list={[[285, 765, 26], [255, 775, 18], [225, 195, 22], [200, 205, 16], [80, 290, 20], [150, 400, 14]]} snow={false} />
    <Trees list={[[420, 645, 18], [400, 625, 14], [445, 625, 13], [435, 668, 12], [395, 660, 11],
      [720, 650, 16], [700, 635, 13], [745, 640, 12], [690, 665, 11], [645, 700, 12], [620, 715, 10],
      [300, 400, 10], [320, 420, 9], [235, 520, 10], [255, 555, 9], [690, 380, 10], [710, 400, 9]]} />
  </>;
}
