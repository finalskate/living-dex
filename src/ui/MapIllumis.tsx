/* ==========================================================================
 * MapIllumis — décor des cartes de Légendes Z-A
 * --------------------------------------------------------------------------
 * Illumis : une ville ronde (repère du jeu 4096 × 4096 → zaToMap). On dessine
 *   - la campagne autour, puis la ville (disque pavé) ;
 *   - les points de la carte de Serebii (rues, toits, objets, bancs…) en
 *     petits pavés plus clairs : ils dessinent les îlots et les avenues ;
 *   - deux boulevards circulaires et les grandes avenues qui rayonnent de la
 *     Place Centrale, la Tour Prismatique au centre ;
 *   - les 20 zones sauvages en vert (là où Serebii les place).
 * Extra Illumis (DLC) : le vide violet, une plateforme par dimension (grille),
 * les lieux de l'histoire sous le trait.
 * Couleurs : jetons --map-*.
 * ========================================================================== */

import { ZA_SHAPE, ZA_WILD_ZONES, ZA_CENTRE, ZA_RADIUS, ZA_HYPER_SPOTS } from '../games/za/data';

export function IllumisTerrain() {
  const [cx, cy] = ZA_CENTRE;
  const R = ZA_RADIUS;
  const avenues = Array.from({ length: 10 }, (_, i) => (i * Math.PI) / 5 + Math.PI / 10);
  return <>
    <rect x="-200" y="-200" width="1400" height="1200" fill="url(#map-land)" />
    <rect x="-200" y="-200" width="1400" height="1200" fill="var(--map-tree)" opacity=".18" />
    <circle cx={cx} cy={cy} r={R + 14} fill="var(--map-road-edge)" opacity=".5" />
    <circle cx={cx} cy={cy} r={R} fill="var(--map-road)" filter="url(#map-shadow)" />
    <g fill="var(--map-land-1)" opacity=".55">
      {ZA_SHAPE.map(([x, y]) => <rect x={x - 6} y={y - 6} width="12" height="12" rx="3" />)}
    </g>
    <g fill="none" stroke="var(--map-road-edge)" stroke-linecap="round">
      <circle cx={cx} cy={cy} r={R * 0.72} stroke-width="7" />
      <circle cx={cx} cy={cy} r={R * 0.4} stroke-width="6" />
      {avenues.map(a => <line x1={cx + Math.cos(a) * R * 0.12} y1={cy + Math.sin(a) * R * 0.12} x2={cx + Math.cos(a) * R * 0.98} y2={cy + Math.sin(a) * R * 0.98} stroke-width="6" />)}
    </g>
    <g fill="var(--map-tree)" stroke="var(--map-tree-edge)" stroke-width="2" opacity=".85">
      {ZA_WILD_ZONES.map(([x, y]) => <circle cx={x} cy={y} r="26" />)}
    </g>
    <circle cx={cx} cy={cy} r={R * 0.1} fill="var(--map-land-2)" stroke="var(--map-road-edge)" stroke-width="3" />
    <path d={`M ${cx} ${cy - 30} L ${cx + 9} ${cy + 12} L ${cx - 9} ${cy + 12} Z`} fill="var(--map-mount)" stroke="var(--map-mount-edge)" stroke-width="2" />
  </>;
}

export function HyperspaceTerrain() {
  return <>
    <defs>
      <radialGradient id="za-void" cx=".5" cy=".45" r=".7">
        <stop offset="0" stop-color="#5b3c8c" /><stop offset="1" stop-color="#1c1233" />
      </radialGradient>
    </defs>
    <rect x="-200" y="-200" width="1400" height="1200" fill="url(#za-void)" />
    <g fill="none" stroke="#b89cf0" stroke-width="1.2" opacity=".18">
      {Array.from({ length: 12 }, (_, i) => <circle cx="500" cy="430" r={60 + i * 45} />)}
      <line x1="20" y1="640" x2="980" y2="640" stroke-dasharray="6 8" />
    </g>
    <g fill="url(#map-land)" stroke="#b89cf0" stroke-width="2.5" filter="url(#map-shadow)" opacity=".92">
      {ZA_HYPER_SPOTS.map(([x, y]) => <ellipse cx={x} cy={y + 4} rx="30" ry="16" />)}
    </g>
  </>;
}
