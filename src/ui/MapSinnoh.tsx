/* ==========================================================================
 * MapSinnoh — décor des cartes de Diamant Étincelant / Perle Scintillante
 * --------------------------------------------------------------------------
 * Dans le repère des zones de games/bdsp/data.ts (0-1000 × 20-850) :
 * Sinnoh coupée du nord au sud par le Mont Couronné, le nord enneigé
 * (Frimapic), les trois lacs, Joliberges et les îles à l'ouest, l'île de la
 * Ligue à l'est, la Zone de Combat au nord-est. Les Grands Souterrains
 * reprennent la silhouette de Sinnoh en sombre (les cachettes sont dessous).
 * Couleurs : jetons --map-* (thèmes clair et sombre).
 * ========================================================================== */

import { smooth } from './smooth';

const MAINLAND = smooth([
  [230, 60], [330, 35], [470, 30], [560, 45], [600, 120], [600, 235], [680, 250], [780, 250], [900, 262], [905, 320],
  [905, 400], [945, 450], [995, 470], [995, 620], [970, 700], [930, 745], [860, 760], [790, 745], [720, 700], [650, 690],
  [600, 720], [560, 770], [480, 770], [400, 785], [330, 800], [230, 805], [140, 805], [80, 770], [75, 700], [110, 672],
  [235, 668], [248, 600], [205, 540], [190, 460], [215, 390], [200, 300], [205, 200], [210, 120]
]);
const ISLANDS = [
  smooth([[40, 585], [150, 580], [165, 640], [120, 668], [45, 660]]),                    // Joliberges
  smooth([[18, 515], [68, 512], [74, 574], [24, 580]]),                                   // Île de Fer
  smooth([[18, 430], [70, 428], [72, 480], [22, 484]]),                                   // Île Pleine Lune
  smooth([[425, 792], [600, 780], [622, 818], [560, 846], [430, 842]]),                   // Route 221, Parc Rosa Rugosa
  smooth([[920, 245], [995, 238], [1000, 330], [985, 398], [935, 402], [918, 330]]),       // Ligue
  smooth([[660, 40], [780, 30], [900, 45], [995, 60], [995, 180], [930, 205], [820, 205], [720, 215], [660, 170]]) // Zone de Combat
];
/** Lacs : Vérité, Courage, Savoir (ellipses). */
const LAKES: [number, number, number, number][] = [[118, 724, 26, 15], [862, 575, 34, 20], [470, 104, 26, 14]];
const MOUNTAINS: [number, number, number][] = [ // Mont Couronné, du nord au sud ; Mont Abrupt
  [555, 170, 16], [595, 205, 18], [570, 255, 24], [600, 345, 20], [556, 382, 22], [598, 470, 18], [566, 510, 20], [588, 565, 22],
  [520, 120, 14], [420, 60, 13]
];
const VOLCANO: [number, number, number] = [690, 92, 26];
const TREES: [number, number, number][] = [ // Forêt Vestigion, Route 212, Jardin Trophée, Route 229
  [370, 420, 14], [392, 404, 15], [418, 418, 13], [380, 446, 12], [410, 452, 12], [432, 440, 10],
  [668, 612, 11], [708, 624, 12], [652, 640, 10], [742, 616, 10], [890, 180, 10], [940, 160, 9], [300, 700, 10], [210, 720, 9]
];
const MARSH: [number, number, number][] = [[810, 712, 9], [838, 728, 10], [860, 708, 8], [826, 740, 7]];

export function SinnohTerrain() {
  return <>
    <rect x="-200" y="-200" width="1400" height="1200" fill="url(#map-sea)" />
    <rect x="-200" y="-200" width="1400" height="1200" fill="url(#map-waves)" />
    <g fill="none" stroke="var(--map-shallow)" stroke-width="18" stroke-linejoin="round">
      <path d={MAINLAND} />{ISLANDS.map(d => <path d={d} />)}
    </g>
    <path d={MAINLAND} fill="url(#map-land)" stroke="var(--map-coast)" stroke-width="2.5" filter="url(#map-shadow)" />
    {ISLANDS.map(d => <path d={d} fill="var(--map-island)" stroke="var(--map-coast)" stroke-width="2.2" filter="url(#map-shadow)" />)}
    {/* nord enneigé (Frimapic, Lac Savoir, Routes 216-217) */}
    <path d={smooth([[232, 64], [330, 40], [470, 34], [556, 50], [596, 120], [590, 230], [520, 250], [430, 232], [300, 228], [212, 210], [214, 120]])}
      fill="var(--map-snow)" opacity=".55" />
    {LAKES.map(([cx, cy, rx, ry]) => <ellipse cx={cx} cy={cy} rx={rx} ry={ry} fill="var(--map-sea-1)" stroke="var(--map-coast)" stroke-width="1.5" />)}
    <g fill="var(--map-tree)" opacity=".55">{MARSH.map(([x, y, r]) => <ellipse cx={x} cy={y} rx={r * 1.6} ry={r * 0.7} />)}</g>
    <g class="map-relief">
      {MOUNTAINS.map(([x, y, w]) => <>
        <path d={`M${x - w},${y}L${x},${y - w * 1.7}L${x + w},${y}z`} fill="var(--map-mount)" stroke="var(--map-mount-edge)" stroke-width="1.2" stroke-linejoin="round" />
        <path d={`M${x - w * 0.32},${y - w * 1.15}L${x},${y - w * 1.7}L${x + w * 0.32},${y - w * 1.15}l-${(w * 0.16).toFixed(1)},-3z`} fill="var(--map-snow)" />
      </>)}
      <path d={`M${VOLCANO[0] - VOLCANO[2]},${VOLCANO[1]}L${VOLCANO[0] - 5},${VOLCANO[1] - VOLCANO[2] * 1.5}L${VOLCANO[0] + 5},${VOLCANO[1] - VOLCANO[2] * 1.5}L${VOLCANO[0] + VOLCANO[2]},${VOLCANO[1]}z`}
        fill="var(--map-volcano)" opacity=".75" />
    </g>
    <g fill="var(--map-tree)" stroke="var(--map-tree-edge)" stroke-width="1">{TREES.map(([x, y, r]) => <circle cx={x} cy={y} r={r} />)}</g>
  </>;
}

/** Grands Souterrains : Sinnoh en silhouette sombre, comme vue d'en dessous. */
export function UndergroundTerrain() {
  return <>
    <rect x="-200" y="-200" width="1400" height="1200" fill="var(--map-mount-edge)" />
    <path d={MAINLAND} fill="var(--map-mount)" opacity=".55" stroke="var(--map-coast)" stroke-width="2" stroke-dasharray="6 6" />
    {ISLANDS.slice(0, 1).map(d => <path d={d} fill="var(--map-mount)" opacity=".4" />)}
    <g fill="var(--map-mount-edge)" opacity=".5">
      {[[300, 300, 40], [470, 560, 50], [760, 400, 46], [880, 640, 38], [360, 160, 34], [650, 650, 36]].map(([x, y, r]) =>
        <ellipse cx={x} cy={y} rx={r * 1.5} ry={r} />)}
    </g>
  </>;
}
