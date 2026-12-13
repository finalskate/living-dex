/* ==========================================================================
 * MapView — carte illustrée de Kanto + panneau de la zone choisie.
 * « Belle » : mer, côtes, îles, reliefs, forêts, routes en sable, chenaux.
 * « Pratique » : chaque zone est un jeton coloré selon ce qu'il y reste à
 * faire (verrouillé / utile selon le score / terminé), avec le nombre de
 * captures utiles ; zoom + glisser pour se déplacer ; +1 dans le panneau.
 * Les couleurs du décor sont des jetons (--map-*) : thème clair et sombre.
 * ========================================================================== */

import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { RouteResult, RouteStep } from '../games/route';
import { RouteBox, TourPanel, TripOverlay, linkD } from './Trip';
import { rankedZones } from './rankZones';
import { G } from '../games/current';
import { nameOf } from '../home/forms';
import { lg, isKept, isShiny, spareCount, tradeIn } from '../core/save';
import { useApp } from './ctx';
import { loadPref, savePref } from '../core/store';
import { ReportButton } from './Report';
import { Art, Icon, RatePill } from './bits';
import { MODE_LABEL } from './text';
import { smooth } from './smooth';
import { SinnohTerrain, UndergroundTerrain } from './MapSinnoh';
import { MelemeleTerrain, AkalaTerrain, UlaulaTerrain, PoniTerrain, UltraTerrain } from './MapAlola';
import { ArmorTerrain, GalarTerrain, TundraTerrain, WildTerrain } from './MapGalar';
import { KitakamiTerrain, PaldeaTerrain, TerariumTerrain } from './MapSv';
import { AlabasterTerrain, CobaltTerrain, CoronetTerrain, CrimsonTerrain, ObsidianTerrain } from './MapHisui';
import { HyperspaceTerrain, IllumisTerrain } from './MapIllumis';
import { KalosTerrain } from './MapKalos';
import { HoennTerrain } from './MapHoenn';
import { JohtoTerrain } from './MapJohto';
import type { EncMode, Source, Zone } from '../games/types';

const isOpen = (a: Source, b: Set<string>) => G.E.isOpen(a, b);
const milestoneLabel = (id: string) => G.E.milestoneLabel(id);

const MODE_ORDER: EncMode[] = ['sol', 'eau', 'canne', 'super-canne', 'mega-canne', 'eclate-roc', 'ciel', 'rare', 'rare-eau', 'rare-ciel', 'radar', 'essaim', 'miel', 'quotidien', 'souterrain', 'baie', 'raid', 'aventure', 'arbre', 'minerai', 'distorsion', 'apparition', 'mega-apparition', 'alpha', 'dimension', 'sos', 'scan', 'plage', 'breche', 'horde', 'safari', 'dexnav', 'plongee', 'mirage', 'coup-boule', 'concours', 'fixe', 'cadeau', 'echange', 'fossile', 'achat'];
const ZOOMS = [1, 1.4, 1.9, 2.5];
/** Téléphone : le 1er cran = toute la carte dans l'encart (« Tout ») ; 1 = lisible (départ). */
const ZOOMS_MOBILE = [0.5, 1, 1.4, 1.9];

/* ----- Décor ------------------------------------------------------------------ */


/* Côtes de Kanto, dans le repère des zones (data.ts) : la géographie suit la
 * vraie carte. Carmin sur Mer est un port au fond d'une baie ouverte à l'est
 * (le Pont du Silence de la Route 12 l'enjambe) ; Bourg Palette et Parmanie
 * sont sur la côte sud ; Cramois'Île et les Îles Écume sont au large. */
const MAINLAND = smooth([
  [25, 60], [300, 42], [560, 40], [700, 36], [790, 40], [835, 70], [832, 120], [870, 150], [945, 180], [978, 250],
  [975, 340], [968, 450], [962, 560], [950, 596],
  // baie de Carmin (ouverte à l'est)
  [880, 600], [790, 603], [700, 606], [628, 607], [604, 628], [616, 654], [700, 664], [800, 662], [880, 658], [955, 664],
  [945, 725], [880, 752], [760, 762], [650, 764], [560, 754], [470, 750], [380, 742], [310, 708], [275, 666],
  [210, 662], [150, 630], [100, 578], [50, 540], [22, 480], [16, 300], [18, 140]
]);
const ISLANDS = [
  smooth([[172, 772], [230, 758], [300, 765], [316, 796], [284, 826], [206, 830], [168, 806]]), // Cramois'Île + Manoir
  smooth([[344, 776], [380, 768], [404, 790], [394, 816], [356, 820], [340, 798]])            // Îles Écume
];
/* Rivières (même eau que la mer). */
const RIVERS = [
  'M612 34C600 80 594 118 602 150S628 188 640 198',   // rivière d'Azuria (Pont Pépite, Caverne Azurée)
  'M982 236C950 242 914 252 912 288S946 334 978 336'  // rivière de la Centrale (Route 10)
];
const MOUNTAINS: [number, number, number][] = [ // x, y (base), demi-largeur
  [408, 182, 20], [448, 156, 26], [488, 178, 18], [428, 128, 15], [362, 118, 16], [520, 108, 15],   // Mont Sélénite
  [846, 326, 18], [898, 304, 20], [892, 346, 14],                                                   // Grotte Sombre
  [52, 250, 22], [138, 262, 18], [58, 170, 18], [140, 160, 22], [56, 336, 15], [138, 345, 14],      // Route Victoire
  [318, 168, 12]
];
const TREES: [number, number, number][] = [ // Forêt de Jade, Parc GO, bois
  [208, 288, 16], [228, 268, 15], [274, 280, 15], [288, 310, 13], [212, 322, 14], [276, 330, 12], [292, 270, 11],
  [505, 630, 14], [525, 612, 15], [566, 614, 14], [586, 630, 13], [520, 648, 12], [574, 650, 12],
  [700, 96, 12], [722, 104, 10], [800, 96, 11], [410, 446, 12], [470, 448, 12], [700, 742, 11], [800, 728, 11],
  [212, 644, 10], [290, 644, 10], [205, 404, 12], [300, 470, 12], [380, 484, 12], [690, 250, 11], [610, 520, 10]
];
/** Décor d'une carte, choisi par `terrain` (GameData.maps). */
function MapTerrain({ terrain }: { terrain: string }) {
  const T = ({ sevii: SeviiTerrain, sinnoh: SinnohTerrain, souterrains: UndergroundTerrain, galar: GalarTerrain, sauvages: WildTerrain,
    isolarmure: ArmorTerrain, couronneige: TundraTerrain,
    paldea: PaldeaTerrain, septentria: KitakamiTerrain, terarium: TerariumTerrain,
    'hisui-obsidianfieldlands': ObsidianTerrain, 'hisui-crimsonmirelands': CrimsonTerrain, 'hisui-cobaltcoastlands': CobaltTerrain,
    'hisui-coronethighlands': CoronetTerrain, 'hisui-alabastericelands': AlabasterTerrain,
    illumis: IllumisTerrain, 'extra-illumis': HyperspaceTerrain,
    melemele: MelemeleTerrain, akala: AkalaTerrain, ulaula: UlaulaTerrain, poni: PoniTerrain, ultra: UltraTerrain, kalos: KalosTerrain, hoenn: HoennTerrain, johto: JohtoTerrain } as Record<string, () => preact.JSX.Element>)[terrain] || Terrain;
  return <T />;
}
const VIA_CLASS = { surf: 'sea', tunnel: 'tunnel', boat: 'sea', descente: 'tunnel', train: 'tunnel' } as const;

/** Définitions communes du décor (dégradés, vagues, ombres). */
export function MapDefs() {
  return (
    <defs>
      <linearGradient id="map-sea" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" style={{ stopColor: 'var(--map-sea-1)' }} /><stop offset="1" style={{ stopColor: 'var(--map-sea-2)' }} />
      </linearGradient>
      <linearGradient id="map-land" x1="0" y1="0" x2=".4" y2="1">
        <stop offset="0" style={{ stopColor: 'var(--map-land-1)' }} /><stop offset="1" style={{ stopColor: 'var(--map-land-2)' }} />
      </linearGradient>
      <pattern id="map-waves" width="64" height="38" patternUnits="userSpaceOnUse">
        <path d="M6 18q7-4 14 0t14 0M38 33q7-4 14 0t14 0" fill="none" stroke="var(--map-wave)" stroke-width="1.4" stroke-linecap="round" />
      </pattern>
      <filter id="map-shadow" x="-5%" y="-5%" width="110%" height="115%">
        <feDropShadow dx="0" dy="4" stdDeviation="4" flood-color="#0b2a3a" flood-opacity=".35" />
      </filter>
      <filter id="map-token" x="-40%" y="-40%" width="180%" height="190%">
        <feDropShadow dx="0" dy="2" stdDeviation="1.6" flood-color="#000" flood-opacity=".38" />
      </filter>
    </defs>
  );
}

/* Îles Sevii (Rouge Feu / Vert Feuille), dans le repère des zones de frlg/data.ts :
 * Îles 1-3 au nord, 4-5 à l'est, 6-7 au sud-ouest ; Roc Nombri et Île Aurore au large. */
const SEVII_ISLANDS = [
  [[220, 40], [360, 50], [385, 140], [362, 250], [352, 330], [300, 412], [222, 402], [200, 320], [262, 232], [228, 120]], // Île 1
  [[60, 200], [140, 205], [162, 280], [166, 362], [100, 376], [58, 300]],                                                 // Île 2
  [[418, 250], [522, 248], [545, 300], [482, 372], [420, 372], [398, 320]],                                               // Île 3
  [[606, 112], [702, 108], [722, 190], [640, 214], [598, 170]],                                                           // Bois Baies
  [[740, 290], [820, 240], [912, 228], [922, 300], [852, 372], [760, 372]],                                               // Île 4
  [[650, 520], [760, 468], [842, 500], [822, 600], [802, 684], [720, 672], [660, 602]],                                   // Île 5
  [[466, 384], [522, 378], [532, 430], [480, 444]],                                                                       // Grotte Perdue
  [[100, 408], [200, 420], [282, 470], [362, 520], [402, 622], [382, 762], [302, 772], [282, 680], [240, 582], [90, 562], [80, 480]], // Île 6
  [[108, 614], [172, 608], [176, 666], [114, 672]],                                                                       // Île du Lointain
  [[480, 628], [562, 618], [622, 700], [662, 790], [602, 832], [560, 772], [500, 702]],                                   // Île 7
  [[424, 578], [476, 578], [480, 622], [428, 624]],                                                                       // Tour Dresseurs
  [[868, 68], [932, 66], [938, 122], [874, 126]],                                                                         // Roc Nombri
  [[888, 734], [952, 732], [958, 788], [894, 792]]                                                                        // Île Aurore
].map(smooth);
const SEVII_MOUNTAINS: [number, number, number][] = [[322, 118, 26], [290, 86, 16], [612, 812, 16], [640, 800, 14], [900, 115, 14]];
const SEVII_TREES: [number, number, number][] = [[640, 150, 14], [672, 140, 12], [660, 182, 11], [212, 486, 12], [150, 456, 13], [176, 436, 10], [250, 520, 10], [770, 500, 10], [800, 530, 9]];

function SeviiTerrain() {
  return <>
    <rect x="-200" y="-200" width="1400" height="1200" fill="url(#map-sea)" />
    <rect x="-200" y="-200" width="1400" height="1200" fill="url(#map-waves)" />
    <g fill="none" stroke="var(--map-shallow)" stroke-width="16" stroke-linejoin="round">{SEVII_ISLANDS.map(d => <path d={d} />)}</g>
    {SEVII_ISLANDS.map(d => <path d={d} fill="url(#map-land)" stroke="var(--map-coast)" stroke-width="2.2" filter="url(#map-shadow)" />)}
    <path d="M308 112l14-30 14 30z" fill="var(--map-volcano)" opacity=".7" />
    <g class="map-relief">
      {SEVII_MOUNTAINS.map(([x, y, w]) => <path d={`M${x - w},${y}L${x},${y - w * 1.7}L${x + w},${y}z`} fill="var(--map-mount)" stroke="var(--map-mount-edge)" stroke-width="1.2" stroke-linejoin="round" />)}
    </g>
    <g fill="var(--map-tree)" stroke="var(--map-tree-edge)" stroke-width="1">{SEVII_TREES.map(([x, y, r]) => <circle cx={x} cy={y} r={r} />)}</g>
  </>;
}

/** Carte d'une zone (la première du jeu si non précisée). */
export const mapOf = (z: Zone | undefined) => z?.map || G.D.maps[0].id;

function Terrain() {
  return <>
    <rect x="-200" y="-200" width="1400" height="1200" fill="url(#map-sea)" />
    <rect x="-200" y="-200" width="1400" height="1200" fill="url(#map-waves)" />
    {/* hauts-fonds autour des côtes */}
    <g fill="none" stroke="var(--map-shallow)" stroke-width="18" stroke-linejoin="round">
      <path d={MAINLAND} />{ISLANDS.map(d => <path d={d} />)}
    </g>
    <path d={MAINLAND} fill="url(#map-land)" stroke="var(--map-coast)" stroke-width="2.5" filter="url(#map-shadow)" />
    {ISLANDS.map(d => <path d={d} fill="var(--map-island)" stroke="var(--map-coast)" stroke-width="2.2" filter="url(#map-shadow)" />)}
    <path d="M282 818l14-26 14 26z" fill="var(--map-volcano)" opacity=".7" />
    {RIVERS.map(d => <path d={d} fill="none" stroke="var(--map-sea-1)" stroke-width="10" stroke-linecap="round" />)}
    <g class="map-relief">
      {MOUNTAINS.map(([x, y, w]) => <>
        <path d={`M${x - w},${y}L${x},${y - w * 1.7}L${x + w},${y}z`} fill="var(--map-mount)" stroke="var(--map-mount-edge)" stroke-width="1.2" stroke-linejoin="round" />
        <path d={`M${x - w * 0.32},${y - w * 1.15}L${x},${y - w * 1.7}L${x + w * 0.32},${y - w * 1.15}l-${(w * 0.16).toFixed(1)},-3z`} fill="var(--map-snow)" />
      </>)}
    </g>
    <g fill="var(--map-tree)" stroke="var(--map-tree-edge)" stroke-width="1">
      {TREES.map(([x, y, r]) => <circle cx={x} cy={y} r={r} />)}
    </g>
  </>;
}

/** Zoom par boutons + déplacement à la souris / au doigt (glisser). */
function usePanZoom(mobile: boolean, focus?: { x: number; y: number }) {
  const zooms = mobile ? ZOOMS_MOBILE : ZOOMS;
  const box = useRef<HTMLDivElement>(null);
  // Le dernier zoom choisi est retenu (par appareil, et à part PC / téléphone).
  const prefKey = mobile ? 'phone' : 'pc';
  const [zi, setZiRaw] = useState(() => {
    const v = loadPref<Record<string, number>>('map-zoom', {})[prefKey];
    return typeof v === 'number' && v >= 0 && v < zooms.length ? v : (mobile ? 1 : 0);
  });
  const setZi = (v: number) => { setZiRaw(v); savePref('map-zoom', { ...loadPref('map-zoom', {}), [prefKey]: v }); };
  // À l'ouverture : la carte est centrée sur « Tu es ici » (sur téléphone, elle
  // dépasse de l'écran).
  useEffect(() => {
    const el = box.current;
    if (!el || !focus) return;
    requestAnimationFrame(() => {
      el.scrollLeft = (focus.x / 1000) * el.scrollWidth - el.clientWidth / 2;
      el.scrollTop = ((focus.y - 20) / 830) * el.scrollHeight - el.clientHeight / 2;
    });
  }, []);
  const drag = useRef<{ x: number; y: number; l: number; t: number; moved: boolean } | null>(null);
  const moved = useRef(false);
  const zoomTo = (next: number) => {
    const el = box.current;
    if (!el || next === zi) return;
    // garde le centre de la vue au même endroit
    const cx = (el.scrollLeft + el.clientWidth / 2) / el.scrollWidth;
    const cy = (el.scrollTop + el.clientHeight / 2) / el.scrollHeight;
    setZi(next);
    requestAnimationFrame(() => {
      el.scrollLeft = cx * el.scrollWidth - el.clientWidth / 2;
      el.scrollTop = cy * el.scrollHeight - el.clientHeight / 2;
    });
  };
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const down = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse' || e.button !== 0) return; // au doigt : défilement natif
      drag.current = { x: e.clientX, y: e.clientY, l: el.scrollLeft, t: el.scrollTop, moved: false };
      moved.current = false;
    };
    const move = (e: PointerEvent) => {
      const d = drag.current;
      if (!d) return;
      const dx = e.clientX - d.x, dy = e.clientY - d.y;
      if (!d.moved && Math.hypot(dx, dy) > 5) { d.moved = true; moved.current = true; el.classList.add('dragging'); }
      if (d.moved) { el.scrollLeft = d.l - dx; el.scrollTop = d.t - dy; }
    };
    const up = () => { drag.current = null; el.classList.remove('dragging'); };
    // un glisser ne doit pas « cliquer » la zone sous la souris
    const click = (e: MouseEvent) => { if (moved.current) { e.stopPropagation(); e.preventDefault(); moved.current = false; } };
    el.addEventListener('pointerdown', down);
    addEventListener('pointermove', move);
    addEventListener('pointerup', up);
    el.addEventListener('click', click, true);
    return () => {
      el.removeEventListener('pointerdown', down);
      removeEventListener('pointermove', move);
      removeEventListener('pointerup', up);
      el.removeEventListener('click', click, true);
    };
  }, []);
  return { box, zoom: zooms[zi], zi, zoomTo, last: zooms.length - 1 };
}

export function MapView() {
  const { plan, ui, setUi, save, desktop } = useApp();
  const ZONE_BY_ID = G.E.ZONE_BY_ID;
  const zoneId = ZONE_BY_ID[ui.mapZone || ''] ? ui.mapZone! : lg(save).zone;
  const hereId = lg(save).zone;
  // Carte affichée : celle de la zone choisie (Kanto / Îles Sevii), ou celle choisie à la main.
  const [mapPick, setMapPick] = useState<string | null>(null);
  const mapId = mapPick && G.D.maps.some(m => m.id === mapPick) ? mapPick : mapOf(ZONE_BY_ID[zoneId]);
  const mapDef = G.D.maps.find(m => m.id === mapId) || G.D.maps[0];
  useEffect(() => { setMapPick(null); }, [zoneId]);
  const isZoneOpen = (id: string) => plan.done.has(ZONE_BY_ID[id].req);
  const visible = (id: string) => ui.mapLocked || isZoneOpen(id);
  const here = ZONE_BY_ID[hereId];
  const { box, zoom, zi, zoomTo, last } = usePanZoom(!desktop, ZONE_BY_ID[zoneId] || here);
  const [tour, setTour] = useState(false);
  // « Je suis ici, je veux aller là » : dès qu'on choisit une autre zone.
  const route = useMemo(() => zoneId !== hereId ? G.R.findRoute(hereId, zoneId, plan.done) : null, [zoneId, hereId, plan]);
  const tourStops = useMemo(() => tour ? G.R.dayTour(hereId, rankedZones(plan).map(r => ({ id: r.z.id, useful: r.useful, score: r.score })), plan.done) : [], [tour, hereId, plan]);
  const tripSteps = tour ? tourStops.flatMap(t => t.route.steps) : route?.steps || [];

  return (
    <div class="mapview">
      <div class="panel map-panel">
        <div class="map-head">
          <h1 class="h1">Carte · {mapDef.name}</h1>
          <div class="map-tools">
            {G.D.maps.length > 1 && (
              <div class="seg" role="group" aria-label="Carte">
                {G.D.maps.map(m => <button type="button" class={'chip' + (m.id === mapDef.id ? ' chip-on' : '')} aria-pressed={m.id === mapDef.id}
                  onClick={() => setMapPick(m.id)}>{m.name}</button>)}
              </div>
            )}
            <button type="button" class={'chip' + (tour ? ' chip-on' : '')} aria-pressed={tour} onClick={() => setTour(t => !t)}><Icon name="map" size={16} /> Tournée du jour</button>
            <label class="chk"><input type="checkbox" checked={ui.mapLocked} onChange={e => setUi({ mapLocked: (e.target as HTMLInputElement).checked })} /> Zones pas encore accessibles</label>
            <div class="zoom" role="group" aria-label="Zoom">
              <button type="button" class="icon-btn" onClick={() => zoomTo(zi - 1)} disabled={zi === 0} aria-label="Dézoomer"><Icon name="zoomout" /></button>
              <span class="zoom-val">{!desktop && zi === 0 ? 'Tout' : `${Math.round(zoom * 100)} %`}</span>
              <button type="button" class="icon-btn" onClick={() => zoomTo(zi + 1)} disabled={zi === last} aria-label="Zoomer"><Icon name="zoomin" /></button>
            </div>
          </div>
        </div>
        <div class="map-scroll" ref={box}>
          <MapCanvas class={'map' + (!desktop && zi === 0 ? ' map-fit' : '')} viewBox="0 20 1000 830" style={{ '--zoom': zoom }}
            mapId={mapDef.id} zoneId={zoneId} hereId={hereId} visible={visible} onPick={id => setUi({ mapZone: id })}
            tripSteps={tripSteps} stops={tour ? tourStops.map(t => t.zone) : []} />
        </div>
        <div class="legend">
          <span><i class="heat-hot" /> très rentable</span><span><i class="heat-warm" /> rentable</span>
          <span><i class="heat-mild" /> un peu</span><span><i class="heat-later" /> utile plus tard</span>
          <span><i class="heat-done" /> rien à faire</span><span><i class="heat-lock" /> pas encore accessible</span>
          <span><i class="lg-sea" /> surf</span><span><i class="lg-tunnel" /> souterrain</span><span><i class="lg-trip" /> ton trajet</span>
        </div>
      </div>
      {tour ? <TourPanel stops={tourStops} onClose={() => setTour(false)} /> : <ZonePanel id={zoneId} route={route} />}
    </div>
  );
}

/**
 * Le dessin d'une carte (décor, chemins, zones, « tu es ici »). Sert à
 * l'onglet Carte et à l'extrait de « Ma partie » (viewBox recadrée).
 */
export function MapCanvas({ class: cls, viewBox, style, mapId, zoneId, hereId, visible, onPick, tripSteps = [], stops = [], label = 'Carte des zones' }: {
  class: string; viewBox: string; style?: Record<string, string | number>; mapId: string; zoneId: string | null; hereId: string;
  visible: (id: string) => boolean; onPick: (id: string) => void; tripSteps?: RouteStep[]; stops?: string[]; label?: string;
}) {
  const { plan } = useApp();
  const ZONE_BY_ID = G.E.ZONE_BY_ID;
  const zn = plan.zoneNeeds;
  const mapDef = G.D.maps.find(m => m.id === mapId) || G.D.maps[0];
  const onMap = (id: string) => mapOf(ZONE_BY_ID[id]) === mapDef.id;
  const isZoneOpen = (id: string) => plan.done.has(ZONE_BY_ID[id].req);
  const here = ZONE_BY_ID[hereId];
  return (
    <svg class={cls} viewBox={viewBox} style={style} role="group" aria-label={label}>
      <MapDefs />
      <MapTerrain terrain={mapDef.terrain} />
      {G.D.LINKS.map(l => {
        if (!visible(l.a) || !visible(l.b) || !onMap(l.a) || !onMap(l.b)) return null;
        const A = ZONE_BY_ID[l.a], B = ZONE_BY_ID[l.b];
        return !l.via || l.via === 'bridge'
          ? <g class={'road' + (l.via === 'bridge' ? ' bridge' : '')}><line class="road-edge" x1={A.x} y1={A.y} x2={B.x} y2={B.y} /><line class="road-in" x1={A.x} y1={A.y} x2={B.x} y2={B.y} /></g>
          : <path class={'link-' + VIA_CLASS[l.via]} d={linkD(l.a, l.b, l.via)} fill="none" />;
      })}
      <TripOverlay steps={tripSteps.filter(s => onMap(s.from) && onMap(s.to))} stops={stops.filter(onMap)} />
      {here && visible(here.id) && onMap(here.id) && <circle class="here-pulse" cx={here.x} cy={here.y} r="16" />}
      {G.D.ZONES.filter(z => visible(z.id) && onMap(z.id)).map(z => {
        const open = isZoneOpen(z.id);
        const n = zn[z.id];
        const actions = n.open.length + n.gifts.filter(g => g.src && isOpen(g.src, plan.done)).length
          + n.trades.filter(t => isOpen(t.src, plan.done)).length + n.fixed.filter(f => isOpen(f.src, plan.done)).length;
        const heat = !open ? 'lock' : actions ? (n.score > 12 ? 'hot' : n.score > 5 ? 'warm' : 'mild') : n.locked.length ? 'later' : 'done';
        const r = z.kind === 'ville' ? 14 : z.kind === 'grotte' ? 12 : 11;
        const lp = z.lp || 'r';
        const lx = lp === 'l' ? z.x - r - 7 : lp === 'r' ? z.x + r + 7 : z.x;
        const ly = lp === 't' ? z.y - r - 8 : lp === 'b' ? z.y + r + 17 : z.y + 5;
        const anchor = lp === 'l' ? 'end' : lp === 'r' ? 'start' : 'middle';
        return (
          <g class={`node heat-${heat} kind-${z.kind}${zoneId === z.id ? ' sel' : ''}${hereId === z.id ? ' here' : ''}`}
            onClick={() => onPick(z.id)} role="button" tabIndex={0}
            aria-label={`${z.name}${actions ? ` : ${actions} capture${actions > 1 ? 's' : ''} utile${actions > 1 ? 's' : ''}` : ''}`}
            onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onPick(z.id); } }}>
            <g filter="url(#map-token)">
              {z.kind === 'grotte'
                ? <rect class="shape" x={z.x - r} y={z.y - r} width={2 * r} height={2 * r} rx="6" />
                : z.kind === 'ville'
                  ? <rect class="shape" x={z.x - r} y={z.y - r} width={2 * r} height={2 * r} rx="9" />
                  : <circle class={'shape' + (z.kind === 'mer' ? ' sea' : '')} cx={z.x} cy={z.y} r={r} />}
            </g>
            {actions > 0
              ? <text class="count" x={z.x} y={z.y + 5} text-anchor="middle">{actions}</text>
              : open && !n.locked.length && <path class="done-tick" d={`M${z.x - 5},${z.y}l3.5,3.5 6.5,-7`} />}
            <text class="label" x={lx} y={ly} text-anchor={anchor}>{z.name}</text>
            <title>{z.name}{open ? '' : ' — ' + milestoneLabel(z.req)}</title>
          </g>
        );
      })}
      {here && visible(here.id) && onMap(here.id) && (
        <g class="here-pin" transform={`translate(${here.x} ${here.y - 18})`} aria-hidden="true">
          <path d="M0 0c-9-11-14-16-14-23a14 14 0 0 1 28 0c0 7-5 12-14 23z" />
          <circle cy="-23" r="5.5" />
        </g>
      )}
    </svg>
  );
}

/* ----- Panneau de la zone ---------------------------------------------------- */

function CatchBtn({ k, label }: { k: string; label?: string }) {
  const { catchMon } = useApp();
  return (
    <button type="button" class="btn-plus" onClick={() => catchMon(k)} aria-label={`+1 ${nameOf(k)} capturé`} title="+1 capturé">
      <Icon name="plus" size={16} stroke={3} />{label ?? '1'}
    </button>
  );
}

function ZonePanel({ id, route }: { id: string; route: RouteResult | null }) {
  const { plan, save, act, openMon, setUi, desktop } = useApp();
  const { SOURCES, encounterKey, blockingMilestone } = G.E;
  const z = G.E.ZONE_BY_ID[id] || G.D.ZONES[0];
  const open = plan.done.has(z.req);
  const n = plan.zoneNeeds[z.id];
  const countOf = (k: string) => plan.captureList.find(c => c.key === k)?.count || 0;
  const groups: Partial<Record<EncMode, { key: string; src: (typeof SOURCES)[string][number] }[]>> = {};
  z.enc.forEach(e => {
    const key = encounterKey(e[0]);
    if (!key) return;
    const src = SOURCES[key].find(s => s.zone === z.id && s.mode === e[1]);
    if (src) (groups[e[1]] = groups[e[1]] || []).push({ key, src });
  });
  const here = lg(save).zone === z.id;
  // les captures s'enregistrent seulement pour les modes « attrapables »
  const catchable = (m: EncMode) => !['cadeau', 'echange', 'achat'].includes(m);

  return (
    <div class="panel zone-panel">
      <div class="zone-panel-head">
        <div>
          <h2 class="h2">{z.name}</h2>
          {open ? <span class="badge badge-now">accessible</span> : <span class="lock"><Icon name="lock" size={14} /> {milestoneLabel(z.req)}</span>}
        </div>
        <button type="button" class={here ? 'btn btn-ok btn-sm' : 'btn btn-yellow btn-sm'} disabled={here}
          onClick={() => { act(d => { lg(d).zone = z.id; }, `Tu es ici : ${z.name}`); setUi({ tab: 'session' }); }}>
          {here ? 'Tu es ici' : 'Je suis ici'}
        </button>
      </div>
      {z.info && <p class="note">{z.info}</p>}
      {route && <RouteBox route={route} from={lg(save).zone} />}
      <span class="eyebrow">À attraper ici</span>
      {n.open.length
        ? <ul class="mini-targets">
            {n.open.map(x => (
              <li>
                <button type="button" class="mini-mon" onClick={() => openMon(x.key)}>
                  <Art k={x.key} size={36} alt="" /><span>{x.name}{x.count > 1 && <b> ×{x.count}</b>}</span>
                </button>
                <RatePill rate={x.rate} mode={x.mode} />
                <CatchBtn k={x.key} />
              </li>
            ))}
          </ul>
        : <p class="empty">{open ? 'Rien à attraper ici pour l’instant.' : 'Zone pas encore accessible.'}</p>}
      <details class="zone-all" open={desktop}>
      <summary class="eyebrow">Toutes les rencontres de la zone ({MODE_ORDER.reduce((n, m) => n + (groups[m]?.length || 0), 0)})</summary>
      {MODE_ORDER.filter(m => groups[m]).map(m => (
        <div class="zone-group">
          <span class="h4">{MODE_LABEL[m]}</span>
          <table class="srcs">
            <tbody>
              {groups[m]!.sort((a, b) => (b.src.rate ?? 0) - (a.src.rate ?? 0)).map(({ key, src }) => {
                const need = countOf(key);
                const so = isOpen(src, plan.done);
                const spare = spareCount(save, key);
                return (
                  <tr class={so ? '' : 'closed'}>
                    <td><button type="button" class="link" onClick={() => openMon(key)}>{nameOf(key)}</button>
                      {isShiny(save, key) && <span class="shiny-mark" title="Chromatique">✨</span>}
                      {src.note && <div class="note">{src.note}</div>}</td>
                    <td><RatePill rate={src.rate} mode={src.mode} /></td>
                    <td>
                      <span class="src-state">
                        {need > 0 ? <span class="badge badge-now">à attraper ×{need}</span>
                          : G.D.goal === 'dex'
                            ? (plan.rows.find(r => r.key === key)?.owned ? <span class="badge badge-own">au Pokédex ✓</span> : null)
                            : isKept(save, key) ? <span class="badge badge-own">je l’ai ✓{spare > 0 ? ` +${spare}` : ''}</span> : null}
                        {so && catchable(src.mode) && <CatchBtn k={key} />}
                        {so && src.mode === 'echange' && src.give && <button type="button" class="btn btn-yellow btn-sm" title={`Tu donnes un ${nameOf(src.give)}, tu reçois ${nameOf(key)}`}
                          onClick={() => act(d => tradeIn(d, src.give!, key))}><Icon name="trade" size={14} /> Échangé</button>}
                      </span>
                      {!so && <span class="lock"><Icon name="lock" size={13} /> {milestoneLabel(blockingMilestone(src, plan.done)!)}</span>}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ))}
      </details>
      <div class="zone-foot"><ReportButton zone={z.id} /></div>
    </div>
  );
}
