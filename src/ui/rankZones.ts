/* ==========================================================================
 * rankZones — zones accessibles classées par intérêt, prochain jalon (Ma partie, Carte, Bilan).
 * Extrait de Session.tsx (« Ma partie »).
 * ========================================================================== */

import { G } from '../games/current';
import type { Plan } from '../games/types';

/* Le jeu affiché (G) : données, moteur, itinéraire. */
const isOpen: typeof G.E.isOpen = (a, b) => G.E.isOpen(a, b);

/** Zones accessibles classées par intérêt. */
export function rankedZones(plan: Plan) {
  return G.D.ZONES.filter(z => plan.done.has(z.req))
    .map(z => {
      const n = plan.zoneNeeds[z.id];
      const extra = n.gifts.filter(g => g.src && isOpen(g.src, plan.done)).length
        + n.trades.filter(t => isOpen(t.src, plan.done)).length + n.fixed.filter(f => isOpen(f.src, plan.done)).length;
      return { z, n, useful: n.open.length + extra, score: n.score + extra * 3 };
    })
    .filter(x => x.useful > 0)
    .sort((a, b) => b.score - a.score);
}

/** Prochain jalon non coché et ce qu'il débloque. */
export function nextMilestone(plan: Plan) {
  const m = G.D.MILESTONES.find(x => !plan.done.has(x.id));
  if (!m) return null;
  const unlocks = plan.captureList.filter(c => c.nextMilestone === m.id).reduce((n, c) => n + c.count, 0);
  return { m, unlocks };
}
