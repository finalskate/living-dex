/* ==========================================================================
 * MapView — carte illustrée de Kanto + panneau de la zone choisie.
 * « Belle » : mer, côtes, îles, reliefs, forêts, routes en sable, chenaux.
 * « Pratique » : chaque zone est un jeton coloré selon ce qu'il y reste à
 * faire (verrouillé / utile selon le score / terminé), avec le nombre de
 * captures utiles ; zoom + glisser pour se déplacer ; +1 dans le panneau.
 * Les couleurs du décor sont des jetons (--map-*) : thème clair et sombre.
 * ========================================================================== */

import { useEffect, useRef, useState } from 'preact/hooks';
import * as D from '../games/lgpe/data';
import { SOURCES, ZONE_BY_ID, blockingMilestone, encounterKey, isOpen, milestoneLabel } from '../games/lgpe/engine';
import { nameOf } from '../home/forms';
import { isKept, isShiny, spareCount } from '../core/save';
import { useApp } from './ctx';
import { Art, Icon, RatePill } from './bits';
import { MODE_LABEL } from './text';
import type { EncMode, Zone } from '../games/lgpe/types';

const MODE_ORDER: EncMode[] = ['sol', 'eau', 'ciel', 'rare', 'rare-eau', 'rare-ciel', 'fixe', 'cadeau', 'echange', 'fossile', 'achat'];
const ZOOMS = [1, 1.4, 1.9, 2.5];

/* ----- Décor ------------------------------------------------------------------ */

/** Courbe fermée lissée (Catmull-Rom → Bézier) passant par les points. */
function smooth(pts: number[][]): string {
  const n = pts.length;
  let d = `M${pts[0][0]},${pts[0][1]}`;
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n], p1 = pts[i], p2 = pts[(i + 1) % n], p3 = pts[(i + 2) % n];
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += ` C${c1[0].toFixed(1)},${c1[1].toFixed(1)} ${c2[0].toFixed(1)},${c2[1].toFixed(1)} ${p2[0]},${p2[1]}`;
  }
  return d + 'Z';
}

/* Côtes dessinées dans le repère des zones (data.ts), pas « à l'échelle » :
 * le but est que chaque zone tombe au bon endroit (terre, mer ou île). */
const MAINLAND = smooth([
  [30, 64], [300, 54], [560, 52], [748, 54], [792, 92], [800, 138], [872, 160], [936, 214], [948, 300],
  [940, 420], [906, 505], [866, 560], [842, 640], [792, 712], [650, 720], [470, 718], [372, 714],
  [306, 702], [290, 646], [266, 614], [192, 612], [152, 576], [128, 506], [62, 472], [30, 420], [22, 250]
]);
const ISLANDS = [
  smooth([[110, 726], [170, 712], [250, 716], [272, 742], [246, 768], [170, 772], [112, 760]]), // Cramois'Île + Manoir
  smooth([[300, 728], [338, 718], [366, 736], [352, 762], [312, 764], [296, 748]])            // Îles Écume
];
const MOUNTAINS: [number, number, number][] = [ // x, y (base), demi-largeur
  [44, 190, 22], [124, 176, 24], [150, 262, 20], [40, 290, 18], [150, 96, 20],
  [364, 158, 22], [452, 150, 24], [478, 100, 18], [540, 92, 16],
  [752, 300, 22], [846, 318, 20], [740, 250, 15]
];
const TREES: [number, number, number][] = [ // Forêt de Jade, bois, parc Safari
  [192, 262, 14], [210, 248, 16], [252, 252, 15], [270, 272, 12], [190, 304, 15], [208, 318, 13], [256, 312, 14], [272, 296, 11],
  [338, 236, 12], [356, 226, 14], [374, 240, 12],
  [660, 118, 12], [680, 110, 14], [700, 124, 11],
  [468, 626, 12], [488, 618, 14], [560, 622, 12], [580, 630, 11],
  [880, 470, 12], [896, 486, 11], [512, 286, 12], [530, 296, 11]
];
const SEA_IDS = new Set(['cramoisile', 'manoir', 'iles-ecume', 'centrale']);
const linkKind = (a: Zone, b: Zone, dash?: string) =>
  !dash ? 'road' : (a.kind === 'mer' || b.kind === 'mer' || SEA_IDS.has(a.id) || SEA_IDS.has(b.id)) ? 'sea' : 'tunnel';

function Terrain() {
  return <>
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
    <rect x="-200" y="-200" width="1400" height="1200" fill="url(#map-sea)" />
    <rect x="-200" y="-200" width="1400" height="1200" fill="url(#map-waves)" />
    {/* hauts-fonds autour des côtes */}
    <g fill="none" stroke="var(--map-shallow)" stroke-width="18" stroke-linejoin="round">
      <path d={MAINLAND} />{ISLANDS.map(d => <path d={d} />)}
    </g>
    <path d={MAINLAND} fill="url(#map-land)" stroke="var(--map-coast)" stroke-width="2.5" filter="url(#map-shadow)" />
    {ISLANDS.map(d => <path d={d} fill="var(--map-island)" stroke="var(--map-coast)" stroke-width="2.2" filter="url(#map-shadow)" />)}
    <path d="M192 760l14-26 14 26z" fill="var(--map-volcano)" opacity=".7" />
    {/* rivière vers la Centrale */}
    <path d="M944 236q-58 4-56 52t52 74" fill="none" stroke="var(--map-sea-1)" stroke-width="9" stroke-linecap="round" />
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
function usePanZoom() {
  const box = useRef<HTMLDivElement>(null);
  const [zi, setZi] = useState(0);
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
  return { box, zoom: ZOOMS[zi], zi, zoomTo };
}

export function MapView() {
  const { plan, ui, setUi, save } = useApp();
  const zoneId = ui.mapZone || save.games.lgpe.zone;
  const hereId = save.games.lgpe.zone;
  const zn = plan.zoneNeeds;
  const isZoneOpen = (id: string) => plan.done.has(ZONE_BY_ID[id].req);
  const visible = (id: string) => ui.mapLocked || isZoneOpen(id);
  const { box, zoom, zi, zoomTo } = usePanZoom();
  const here = ZONE_BY_ID[hereId];

  return (
    <div class="mapview">
      <div class="panel map-panel">
        <div class="map-head">
          <h1 class="h1">Carte de Kanto</h1>
          <div class="map-tools">
            <label class="chk"><input type="checkbox" checked={ui.mapLocked} onChange={e => setUi({ mapLocked: (e.target as HTMLInputElement).checked })} /> Zones pas encore accessibles</label>
            <div class="zoom" role="group" aria-label="Zoom">
              <button type="button" class="icon-btn" onClick={() => zoomTo(zi - 1)} disabled={zi === 0} aria-label="Dézoomer"><Icon name="zoomout" /></button>
              <span class="zoom-val">{Math.round(zoom * 100)} %</span>
              <button type="button" class="icon-btn" onClick={() => zoomTo(zi + 1)} disabled={zi === ZOOMS.length - 1} aria-label="Zoomer"><Icon name="zoomin" /></button>
            </div>
          </div>
        </div>
        <div class="map-scroll" ref={box}>
          <svg class="map" viewBox="0 40 1000 740" style={{ '--zoom': zoom }} role="group" aria-label="Carte des zones">
            <Terrain />
            {D.LINKS.map(([a, b, dash]) => {
              if (!visible(a) || !visible(b)) return null;
              const A = ZONE_BY_ID[a], B = ZONE_BY_ID[b];
              const kind = linkKind(A, B, dash);
              return kind === 'road'
                ? <g class="road"><line class="road-edge" x1={A.x} y1={A.y} x2={B.x} y2={B.y} /><line class="road-in" x1={A.x} y1={A.y} x2={B.x} y2={B.y} /></g>
                : <line class={'link-' + kind} x1={A.x} y1={A.y} x2={B.x} y2={B.y} />;
            })}
            {here && visible(here.id) && <circle class="here-pulse" cx={here.x} cy={here.y} r="16" />}
            {D.ZONES.filter(z => visible(z.id)).map(z => {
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
                  onClick={() => setUi({ mapZone: z.id })} role="button" tabIndex={0}
                  aria-label={`${z.name}${actions ? ` : ${actions} capture${actions > 1 ? 's' : ''} utile${actions > 1 ? 's' : ''}` : ''}`}
                  onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setUi({ mapZone: z.id }); } }}>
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
            {here && visible(here.id) && (
              <g class="here-pin" transform={`translate(${here.x} ${here.y - 18})`} aria-hidden="true">
                <path d="M0 0c-9-11-14-16-14-23a14 14 0 0 1 28 0c0 7-5 12-14 23z" />
                <circle cy="-23" r="5.5" />
              </g>
            )}
          </svg>
        </div>
        <div class="legend">
          <span><i class="heat-hot" /> très rentable</span><span><i class="heat-warm" /> rentable</span>
          <span><i class="heat-mild" /> un peu</span><span><i class="heat-later" /> utile plus tard</span>
          <span><i class="heat-done" /> rien à faire</span><span><i class="heat-lock" /> pas encore accessible</span>
          <span><i class="lg-sea" /> surf</span><span><i class="lg-tunnel" /> souterrain</span>
        </div>
      </div>
      <ZonePanel id={zoneId} />
    </div>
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

function ZonePanel({ id }: { id: string }) {
  const { plan, save, act, openMon, setUi } = useApp();
  const z = ZONE_BY_ID[id] || D.ZONES[0];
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
  const here = save.games.lgpe.zone === z.id;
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
          onClick={() => { act(d => { d.games.lgpe.zone = z.id; }, `Tu es ici : ${z.name}`); setUi({ tab: 'session' }); }}>
          {here ? 'Tu es ici' : 'Je suis ici'}
        </button>
      </div>
      {z.info && <p class="note">{z.info}</p>}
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
                      {isShiny(save, key) && <span class="shiny-mark" title="Chromatique gardé">✨</span>}
                      {src.note && <div class="note">{src.note}</div>}</td>
                    <td><RatePill rate={src.rate} mode={src.mode} /></td>
                    <td>
                      <span class="src-state">
                        {need > 0 ? <span class="badge badge-now">à attraper ×{need}</span>
                          : isKept(save, key) ? <span class="badge badge-own">gardé ✓{spare > 0 ? ` +${spare}` : ''}</span> : null}
                        {so && catchable(src.mode) && <CatchBtn k={key} />}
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
    </div>
  );
}
