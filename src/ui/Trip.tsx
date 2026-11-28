/* ==========================================================================
 * Trip — tracé du trajet sur la carte, encadré « Y aller depuis … » et
 * panneau « Tournée du jour ». Les calculs sont dans games/route.ts (commun).
 * ========================================================================== */

import { G } from '../games/current';
import type { RouteResult, RouteStep, TourStop } from '../games/route';
const stepText = (s: RouteStep) => G.R.stepText(s);
import { useApp } from './ctx';
import { Icon } from './bits';

import { lg } from '../core/save';
/** Tracé d'un passage. Les souterrains sont courbés pour ne pas passer « sur »
 *  la ville qu'ils évitent (Safrania) ; même courbe dans les deux sens. */
export function linkD(a: string, b: string, via?: string): string {
  const [p, q] = a < b ? [G.E.ZONE_BY_ID[a], G.E.ZONE_BY_ID[b]] : [G.E.ZONE_BY_ID[b], G.E.ZONE_BY_ID[a]];
  if (via !== 'tunnel') return `M${p.x},${p.y}L${q.x},${q.y}`;
  const dx = q.x - p.x, dy = q.y - p.y, len = Math.hypot(dx, dy) || 1;
  const off = Math.min(34, len * 0.22);
  const cx = (p.x + q.x) / 2 - (dy / len) * off, cy = (p.y + q.y) / 2 + (dx / len) * off;
  return `M${p.x},${p.y}Q${cx.toFixed(1)},${cy.toFixed(1)} ${q.x},${q.y}`;
}

/** Trace le trajet : traits animés, arcs pointillés pour les vols, numéros d'arrêts. */
export function TripOverlay({ steps, stops }: { steps: RouteStep[]; stops: string[] }) {
  if (!steps.length && !stops.length) return null;
  return (
    <g class="trip" aria-hidden="true">
      {steps.map(s => {
        const A = G.E.ZONE_BY_ID[s.from], B = G.E.ZONE_BY_ID[s.to];
        const locked = s.needs.some(n => !n.done);
        if (s.via === 'fly') {
          const mx = (A.x + B.x) / 2, my = (A.y + B.y) / 2 - Math.hypot(B.x - A.x, B.y - A.y) * 0.28;
          return <path class="trip-fly" d={`M${A.x},${A.y}Q${mx},${my} ${B.x},${B.y}`} />;
        }
        return <path class={'trip-line' + (locked ? ' locked' : '')} d={linkD(s.from, s.to, s.via)} />;
      })}
      {stops.map((id, i) => {
        const z = G.E.ZONE_BY_ID[id];
        return <g class="trip-stop" transform={`translate(${z.x + 14} ${z.y - 16})`}><circle r="10" /><text y="4" text-anchor="middle">{i + 1}</text></g>;
      })}
    </g>
  );
}

function NeedChips({ needs }: { needs: RouteResult['needs'] }) {
  return (
    <div class="chips need-chips">
      {needs.map(n => (
        <span class={'chip chip-static ' + (n.done ? 'need-ok' : 'need-miss')}>
          <Icon name={n.done ? 'check' : 'lock'} size={13} stroke={2.6} />{n.text}
        </span>
      ))}
    </div>
  );
}

/** « Y aller depuis … » : étapes, modalités (techniques, objets), ce qui manque. */
export function RouteBox({ route, from }: { route: RouteResult; from: string }) {
  return (
    <div class={'routebox' + (route.ok ? '' : ' blocked')}>
      <span class="eyebrow">Y aller depuis {G.E.ZONE_BY_ID[from].name}</span>
      {!route.ok && <p class="note route-miss"><Icon name="lock" size={14} /> Pas encore possible : il te manque {route.missing.map(n => n.text).join(', ')}.</p>}
      <ol class="route-steps">
        {route.steps.map(s => (
          <li class={'via-' + s.via}>
            <span>{stepText(s)}</span>{s.note && <span class="note"> · {s.note}</span>}
          </li>
        ))}
      </ol>
      {route.needs.length > 0 && <><span class="h4">Il te faut</span><NeedChips needs={route.needs} /></>}
    </div>
  );
}

/** Tournée du jour : les arrêts dans l'ordre et comment passer de l'un à l'autre. */
export function TourPanel({ stops, onClose }: { stops: TourStop[]; onClose: () => void }) {
  const { act, save, setUi } = useApp();
  const total = stops.reduce((n, s) => n + s.useful, 0);
  const first = stops.find(s => s.zone !== lg(save).zone);
  const idx = first ? stops.indexOf(first) : -1;
  return (
    <div class="panel zone-panel tour-panel">
      <div class="zone-panel-head">
        <div>
          <h2 class="h2">Tournée du jour</h2>
          <span class="note">{stops.length} arrêt{stops.length > 1 ? 's' : ''} · {total} capture{total > 1 ? 's' : ''} utile{total > 1 ? 's' : ''}</span>
        </div>
        <button type="button" class="icon-btn" onClick={onClose} aria-label="Fermer la tournée"><Icon name="close" /></button>
      </div>
      <p class="note">Les zones qui rapportent le plus pour le moins de trajet, en partant d’où tu es.</p>
      {!stops.length && <p class="empty">Rien d’utile d’accessible pour l’instant : avance dans l’histoire !</p>}
      <ol class="tour-list">
        {stops.map((s, i) => (
          <li>
            <span class="best-rank">{i + 1}</span>
            <div class="tour-body">
              <button type="button" class="link h3" onClick={() => { onClose(); setUi({ mapZone: s.zone }); }}>{G.E.ZONE_BY_ID[s.zone].name}</button>
              <span class="note">{s.useful} capture{s.useful > 1 ? 's' : ''} utile{s.useful > 1 ? 's' : ''}{!s.route.steps.length ? ' · tu y es' : ''}</span>
              {s.route.steps.length > 0 && <span class="note tour-how">{s.route.steps.map(stepText).join(' → ')}</span>}
            </div>
          </li>
        ))}
      </ol>
      {first && (
        <button type="button" class="btn btn-yellow" onClick={() => act(d => { lg(d).zone = first.zone; }, `Tu es ici : ${G.E.ZONE_BY_ID[first.zone].name}`)}>
          Je suis à l’arrêt {idx + 1} ({G.E.ZONE_BY_ID[first.zone].name})
        </button>
      )}
    </div>
  );
}
