/* ==========================================================================
 * MapAlola — décor des cartes d'Ultra-Soleil / Ultra-Lune
 * --------------------------------------------------------------------------
 * Dans le repère des zones de games/usum/data.ts (0-1000 × 20-850), une
 * carte par île :
 *   - Mele-Mele : Lili’i sur sa colline, la Colline Dicarat à l’est, la Baie
 *     de Kala’e au nord-ouest, Poké Loisir en archipel au large ;
 *   - Akala : le Parc Volcanique au centre, la jungle à l’est, Konikoni au
 *     sud, le Paradis Æther (île artificielle) à l’ouest ;
 *   - Ula-Ula : le Mont Lanakila enneigé au nord, le Mont Hokulani, le Désert
 *     Haina à l’est, les lacs du Halo au sud ;
 *   - Poni : le Grand Canyon et l’Autel au nord, les plaines à l’ouest, l’Île
 *     Noadkoko au large ;
 *   - Ultra-Dimension : l’Ultra-Mégalopole au centre, les brèches colorées.
 * Positions approximatives (dessin, pas un relevé). Couleurs : jetons --map-*.
 * ========================================================================== */

import { smooth } from './smooth';

type Tri = [number, number, number];
const Sea = () => <>
  <rect x="-200" y="-200" width="1400" height="1200" fill="url(#map-sea)" />
  <rect x="-200" y="-200" width="1400" height="1200" fill="url(#map-waves)" />
</>;
function Island({ d, sand }: { d: string; sand?: boolean }) {
  return <>
    <path d={d} fill="none" stroke="var(--map-shallow)" stroke-width="18" stroke-linejoin="round" />
    <path d={d} fill={sand ? 'var(--map-island)' : 'url(#map-land)'} stroke="var(--map-coast)" stroke-width="2.5" filter="url(#map-shadow)" />
  </>;
}
function Mountains({ list, snow = true }: { list: Tri[]; snow?: boolean }) {
  return <g class="map-relief">
    {list.map(([x, y, w]) => <>
      <path d={`M${x - w},${y}L${x},${y - w * 1.7}L${x + w},${y}z`} fill="var(--map-mount)" stroke="var(--map-mount-edge)" stroke-width="1.2" stroke-linejoin="round" />
      {snow && <path d={`M${x - w * 0.32},${y - w * 1.15}L${x},${y - w * 1.7}L${x + w * 0.32},${y - w * 1.15}l-${(w * 0.16).toFixed(1)},-3z`} fill="var(--map-snow)" />}
    </>)}
  </g>;
}
function Volcano({ x, y, w }: { x: number; y: number; w: number }) {
  return <path d={`M${x - w},${y}L${x - 6},${y - w * 1.4}L${x + 6},${y - w * 1.4}L${x + w},${y}z`} fill="var(--map-volcano)" stroke="var(--map-mount-edge)" stroke-width="1.2" opacity=".85" />;
}
const Trees = ({ list }: { list: Tri[] }) =>
  <g fill="var(--map-tree)" stroke="var(--map-tree-edge)" stroke-width="1">{list.map(([x, y, r]) => <circle cx={x} cy={y} r={r} />)}</g>;
const Sand = ({ list }: { list: [number, number, number, number][] }) =>
  <g fill="var(--map-island)" opacity=".9">{list.map(([x, y, rx, ry]) => <ellipse cx={x} cy={y} rx={rx} ry={ry} />)}</g>;

/* ----- Mele-Mele ----------------------------------------------------------- */
const MELEMELE = smooth([[175, 130], [270, 95], [420, 95], [560, 150], [700, 120], [840, 95], [880, 200], [845, 330], [865, 480],
  [790, 590], [700, 640], [560, 650], [440, 640], [300, 610], [175, 545], [135, 420], [165, 300], [135, 250]]);
const PELAGO = [smooth([[860, 680], [900, 660], [935, 690], [905, 720]]), smooth([[925, 735], [955, 725], [965, 755], [935, 762]]),
  smooth([[840, 735], [870, 728], [878, 755], [848, 762]])];
export function MelemeleTerrain() {
  return <>
    <Sea />
    <Island d={MELEMELE} />
    {PELAGO.map(d => <Island d={d} sand />)}
    <Sand list={[[400, 630, 90, 16], [600, 640, 70, 12]]} />
    <Mountains list={[[760, 420, 34], [800, 400, 24], [730, 395, 20], [640, 250, 22], [600, 235, 16], [440, 270, 18]]} snow={false} />
    <Trees list={[[300, 170, 14], [330, 190, 13], [360, 165, 12], [250, 300, 12], [280, 330, 11], [210, 460, 10], [240, 500, 9],
      [700, 230, 11], [740, 200, 10], [520, 470, 10], [560, 500, 9], [660, 480, 11]]} />
  </>;
}

/* ----- Akala --------------------------------------------------------------- */
const AKALA = smooth([[300, 100], [420, 85], [560, 110], [680, 200], [790, 250], [850, 380], [890, 500], [950, 600], [965, 720],
  [900, 805], [760, 805], [640, 795], [500, 805], [420, 700], [330, 620], [190, 560], [135, 470], [200, 380], [255, 260], [290, 170]]);
const AETHER = 'M70,690L95,647L145,647L170,690L145,733L95,733Z';
export function AkalaTerrain() {
  return <>
    <Sea />
    <Island d={AKALA} />
    <path d={AETHER} fill="var(--map-snow)" stroke="var(--map-coast)" stroke-width="2.5" filter="url(#map-shadow)" />
    <circle cx="120" cy="690" r="14" fill="var(--map-sea-1)" stroke="var(--map-coast)" stroke-width="1.5" />
    <Sand list={[[360, 125, 50, 14], [735, 270, 60, 14], [560, 590, 50, 12], [880, 770, 50, 12]]} />
    <ellipse cx="195" cy="470" rx="34" ry="20" fill="var(--map-sea-1)" stroke="var(--map-coast)" stroke-width="1.5" />
    <Volcano x={420} y={545} w={46} />
    <Mountains list={[[850, 610, 22], [880, 590, 16], [560, 760, 14]]} snow={false} />
    <Trees list={[[760, 500, 16], [790, 480, 15], [815, 515, 14], [770, 540, 13], [740, 470, 12], [820, 460, 11],
      [300, 330, 10], [350, 320, 9], [230, 440, 10], [660, 440, 9]]} />
  </>;
}

/* ----- Ula-Ula ------------------------------------------------------------- */
const ULAULA = smooth([[120, 400], [150, 250], [210, 110], [330, 75], [480, 120], [560, 40], [740, 35], [805, 140], [880, 250],
  [945, 380], [935, 520], [925, 700], [820, 760], [640, 770], [460, 785], [300, 805], [215, 700], [150, 600], [90, 500]]);
export function UlaulaTerrain() {
  return <>
    <Sea />
    <Island d={ULAULA} />
    <path d={smooth([[560, 60], [740, 55], [760, 160], [700, 230], [600, 220], [550, 140]])} fill="var(--map-snow)" opacity=".6" />
    <Sand list={[[800, 470, 90, 50], [740, 680, 60, 12]]} />
    <ellipse cx="300" cy="745" rx="40" ry="20" fill="var(--map-sea-1)" stroke="var(--map-coast)" stroke-width="1.5" />
    <Mountains list={[[650, 160, 40], [700, 175, 26], [600, 180, 24], [250, 150, 30], [215, 170, 20], [290, 175, 18]]} />
    <Volcano x={470} y={268} w={34} />
    <Trees list={[[250, 560, 13], [275, 580, 11], [360, 640, 12], [390, 660, 10], [335, 660, 10], [400, 540, 10], [560, 690, 10]]} />
  </>;
}

/* ----- Poni ---------------------------------------------------------------- */
const PONI = smooth([[90, 300], [150, 175], [260, 115], [420, 155], [500, 55], [680, 55], [710, 200], [705, 380], [765, 480],
  [825, 600], [805, 720], [650, 725], [520, 625], [400, 665], [300, 605], [180, 545], [100, 445]]);
const EXEGGUTOR = smooth([[840, 290], [915, 285], [935, 350], [880, 385], [835, 360]]);
export function PoniTerrain() {
  return <>
    <Sea />
    <Island d={PONI} />
    <Island d={EXEGGUTOR} sand />
    <Sand list={[[500, 590, 70, 14], [390, 640, 40, 10], [280, 540, 40, 10]]} />
    <Mountains list={[[540, 300, 30], [610, 290, 34], [580, 240, 26], [520, 220, 20], [640, 230, 22], [200, 210, 26], [240, 190, 18]]} snow={false} />
    <path d="M555,140L580,95L605,140Z" fill="var(--map-snow)" stroke="var(--map-mount-edge)" stroke-width="1.2" />
    <Trees list={[[420, 440, 16], [445, 420, 14], [395, 420, 13], [440, 465, 12], [880, 330, 9], [895, 350, 8], [860, 340, 8],
      [330, 300, 10], [370, 340, 9], [230, 340, 10], [210, 360, 9]]} />
  </>;
}

/* ----- Ultra-Dimension ------------------------------------------------------- */
const PORTALS: [number, number, string][] = [[220, 220, '#4a90e2'], [780, 220, '#e0504a'], [220, 640, '#4caf6a'], [780, 640, '#e8c43a']];
const WHITE: [number, number][] = [[400, 120], [600, 120], [920, 420], [80, 420], [400, 760], [600, 760], [500, 620]];
export function UltraTerrain() {
  return <>
    <defs>
      <radialGradient id="usum-void" cx=".5" cy=".5" r=".75">
        <stop offset="0" stop-color="#3a2f6b" /><stop offset="1" stop-color="#0f0b22" />
      </radialGradient>
    </defs>
    <rect x="-200" y="-200" width="1400" height="1200" fill="url(#usum-void)" />
    <g fill="#fff" opacity=".35">
      {Array.from({ length: 60 }, (_, i) => <circle cx={(i * 197) % 1000} cy={20 + ((i * 131) % 830)} r={(i % 3) + 0.8} />)}
    </g>
    {PORTALS.map(([x, y, c]) => <>
      <ellipse cx={x} cy={y} rx="64" ry="40" fill="none" stroke={c} stroke-width="5" opacity=".75" />
      <ellipse cx={x} cy={y} rx="44" ry="26" fill={c} opacity=".25" />
    </>)}
    {WHITE.map(([x, y]) => <ellipse cx={x} cy={y} rx="42" ry="26" fill="#ffffff" opacity=".14" stroke="#ffffff" stroke-width="2" />)}
    <g fill="#e8d36a" stroke="#9c8a3a" stroke-width="2">
      <rect x="470" y="360" width="60" height="70" rx="4" opacity=".85" />
      <path d="M485,360L500,300L515,360Z" />
    </g>
  </>;
}
