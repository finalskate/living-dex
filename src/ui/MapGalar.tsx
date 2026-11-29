/* ==========================================================================
 * MapGalar — décor des cartes d'Épée / Bouclier
 * --------------------------------------------------------------------------
 * Dans le repère des zones de games/swsh/data.ts (0-1000 × 20-850) :
 *   - Galar : l'île du sud (Paddoxton) au nord (Winscor), la tache des Terres
 *     Sauvages au centre, la côte est (Skifford), le nord enneigé (Ludester,
 *     Route 10), la baie de Ludester ;
 *   - Terres Sauvages : lacs Coupenotte et Milobellus, la rivière de Motorby,
 *     la Fosse des Sables, les ponts, le mur de Kickenham, le Lac Ouragan ;
 *   - Isolarmure : l'île, son lagon, le désert de Kudsac, les mers autour ;
 *   - Couronneige : la toundra, la Mer Banquise, le Lac Poké Ball, le sommet
 *     du Temple Couronne.
 * Positions approximatives (dessin, pas un relevé). Couleurs : jetons --map-*.
 * ========================================================================== */

import { smooth } from './smooth';

const sea = <>
  <rect x="-200" y="-200" width="1400" height="1200" fill="url(#map-sea)" />
  <rect x="-200" y="-200" width="1400" height="1200" fill="url(#map-waves)" />
</>;
type Tri = [number, number, number];
function Mountains({ list }: { list: Tri[] }) {
  return <g class="map-relief">
    {list.map(([x, y, w]) => <>
      <path d={`M${x - w},${y}L${x},${y - w * 1.7}L${x + w},${y}z`} fill="var(--map-mount)" stroke="var(--map-mount-edge)" stroke-width="1.2" stroke-linejoin="round" />
      <path d={`M${x - w * 0.32},${y - w * 1.15}L${x},${y - w * 1.7}L${x + w * 0.32},${y - w * 1.15}l-${(w * 0.16).toFixed(1)},-3z`} fill="var(--map-snow)" />
    </>)}
  </g>;
}
const Trees = ({ list }: { list: Tri[] }) =>
  <g fill="var(--map-tree)" stroke="var(--map-tree-edge)" stroke-width="1">{list.map(([x, y, r]) => <circle cx={x} cy={y} r={r} />)}</g>;
const Land = ({ d, island = false }: { d: string; island?: boolean }) => <>
  <path d={d} fill="none" stroke="var(--map-shallow)" stroke-width="18" stroke-linejoin="round" />
  <path d={d} fill={island ? 'var(--map-island)' : 'url(#map-land)'} stroke="var(--map-coast)" stroke-width="2.5" filter="url(#map-shadow)" />
</>;

/* ----- Galar --------------------------------------------------------------- */
const GALAR = smooth([
  [150, 230], [230, 120], [320, 60], [450, 40], [560, 30], [700, 45], [820, 70], [920, 120], [960, 200], [930, 300],
  [960, 420], [960, 560], [935, 660], [900, 740], [820, 830], [640, 845], [500, 845], [400, 835], [340, 780],
  [380, 700], [330, 620], [260, 560], [200, 470], [150, 380], [130, 300]
]);
/** Baie de Ludester : la mer entre dans le nord. */
const BAY = smooth([[430, 20], [560, 18], [600, 60], [560, 95], [470, 92], [420, 60]]);
const WILD = smooth([[440, 400], [560, 385], [680, 410], [690, 520], [660, 640], [560, 690], [450, 670], [420, 560]]);

export function GalarTerrain() {
  return <>
    {sea}
    <Land d={GALAR} />
    <path d={BAY} fill="var(--map-sea-1)" stroke="var(--map-coast)" stroke-width="2" />
    {/* nord enneigé : Ludester, Route 8 nord, Route 10, Winscor */}
    <path d={smooth([[230, 125], [320, 62], [450, 42], [560, 32], [700, 46], [820, 72], [900, 115], [800, 200], [650, 230], [480, 210], [330, 210], [210, 200]])}
      fill="var(--map-snow)" opacity=".55" />
    {/* Terres Sauvages (carte à part) */}
    <path d={WILD} fill="var(--map-land-2)" stroke="var(--map-road-edge)" stroke-width="2" stroke-dasharray="8 6" opacity=".8" />
    <text x="555" y="545" text-anchor="middle" class="map-area-label" fill="var(--map-label)" font-size="22" font-weight="700" opacity=".55">Terres Sauvages</text>
    {/* désert d'Old Chister */}
    <ellipse cx="330" cy="410" rx="70" ry="40" fill="var(--map-volcano)" opacity=".18" />
    <Mountains list={[[820, 545, 18], [850, 580, 14], [370, 230, 14], [410, 250, 12], [600, 250, 12]]} />
    <Trees list={[[460, 800, 12], [440, 820, 10], [490, 825, 10], [250, 320, 14], [230, 345, 12], [270, 350, 11], [205, 300, 11], [640, 760, 9], [700, 740, 9]]} />
  </>;
}

/* ----- Terres Sauvages ------------------------------------------------------- */
const WILD_LAND = smooth([[60, 60], [380, 40], [700, 50], [950, 90], [960, 400], [900, 640], [760, 800], [480, 830], [200, 820], [60, 700], [40, 380]]);
export function WildTerrain() {
  return <>
    {sea}
    <Land d={WILD_LAND} />
    {/* lacs Coupenotte (sud) et Milobellus (centre), Lac Ouragan (nord-ouest) */}
    <ellipse cx="480" cy="690" rx="170" ry="58" fill="var(--map-sea-1)" stroke="var(--map-coast)" stroke-width="2" />
    <ellipse cx="480" cy="645" rx="26" ry="16" fill="var(--map-island)" stroke="var(--map-coast)" stroke-width="1.5" />
    <ellipse cx="480" cy="495" rx="70" ry="85" fill="var(--map-sea-1)" stroke="var(--map-coast)" stroke-width="2" />
    <ellipse cx="165" cy="140" rx="85" ry="55" fill="var(--map-sea-1)" stroke="var(--map-coast)" stroke-width="2" />
    {/* rivière de Motorby, vers le nord (Prairie Entre-Ponts) */}
    <path d="M560,640 C640,600 700,560 690,480 C680,420 640,380 620,330" fill="none" stroke="var(--map-sea-1)" stroke-width="22" stroke-linecap="round" />
    {/* Fosse des Sables */}
    <ellipse cx="520" cy="270" rx="80" ry="45" fill="var(--map-volcano)" opacity=".22" />
    {/* mur de Kickenham (nord) et ville de Motorby (est) */}
    <path d="M560,60 L700,60 L700,95 L560,95 Z" fill="var(--map-mount-edge)" opacity=".45" />
    <path d="M880,520 L955,520 L955,620 L880,620 Z" fill="var(--map-mount-edge)" opacity=".35" />
    <Mountains list={[[300, 200, 20], [360, 240, 16], [270, 330, 18], [380, 340, 14], [820, 230, 16], [880, 270, 14], [770, 330, 12]]} />
    <Trees list={[[180, 560, 16], [210, 600, 13], [150, 610, 12], [220, 530, 11], [240, 470, 9], [290, 760, 10], [330, 780, 9]]} />
  </>;
}

/* ----- Isolarmure ------------------------------------------------------------- */
const ARMOR = smooth([[200, 170], [360, 110], [560, 120], [760, 120], [820, 220], [800, 380], [830, 520], [780, 650], [640, 730], [480, 740], [340, 690], [260, 560], [200, 420], [180, 290]]);
export function ArmorTerrain() {
  return <>
    {sea}
    <Land d={ARMOR} island />
    <ellipse cx="450" cy="200" rx="80" ry="42" fill="var(--map-sea-1)" stroke="var(--map-coast)" stroke-width="2" />
    <ellipse cx="710" cy="170" rx="80" ry="38" fill="var(--map-volcano)" opacity=".22" />
    <path d={smooth([[240, 760], [310, 745], [330, 790], [280, 815], [230, 800]])} fill="var(--map-island)" stroke="var(--map-coast)" stroke-width="2" filter="url(#map-shadow)" />
    {[[860, 80, 18], [900, 120, 12], [120, 280, 14], [90, 360, 12]].map(([x, y, r]) =>
      <circle cx={x} cy={y} r={r} fill="var(--map-island)" stroke="var(--map-coast)" stroke-width="1.5" />)}
    <Mountains list={[[290, 250, 18], [330, 380, 16], [610, 270, 14]]} />
    <Trees list={[[370, 600, 16], [400, 630, 13], [340, 620, 12], [420, 590, 11], [560, 690, 9], [600, 700, 8]]} />
  </>;
}

/* ----- Couronneige ---------------------------------------------------------------- */
const TUNDRA = smooth([[230, 120], [420, 60], [620, 80], [820, 130], [930, 250], [950, 430], [900, 560], [760, 700], [600, 800], [420, 810], [300, 760], [240, 640], [200, 520], [230, 400], [210, 260]]);
export function TundraTerrain() {
  return <>
    {sea}
    <Land d={TUNDRA} />
    <path d={TUNDRA} fill="var(--map-snow)" opacity=".6" />
    <ellipse cx="805" cy="470" rx="70" ry="48" fill="var(--map-sea-1)" stroke="var(--map-coast)" stroke-width="2" />
    <circle cx="805" cy="470" r="14" fill="var(--map-island)" stroke="var(--map-coast)" stroke-width="1.5" />
    <Mountains list={[[430, 150, 30], [380, 175, 20], [480, 180, 22], [300, 300, 18], [340, 270, 14], [700, 200, 16]]} />
    <Trees list={[[540, 500, 12], [570, 470, 10], [510, 450, 10], [600, 520, 9], [420, 640, 9], [460, 610, 8]]} />
  </>;
}
