/* ==========================================================================
 * route.ts — « Je suis ici, je veux aller là » et tournée du jour (Let's Go)
 * --------------------------------------------------------------------------
 * Graphe = zones + passages (data.LINKS) + vols (TS Envol : vers toute ville
 * déjà accessible). Plus court chemin (Dijkstra) : un passage pas encore
 * ouvert coûte très cher, donc on ne l'emprunte que s'il n'y a pas d'autre
 * moyen — et l'itinéraire dit alors ce qu'il manque.
 * Aucun réseau, aucune IA : instantané et hors ligne.
 * ========================================================================== */

import * as D from './data';
import { MILESTONE_INDEX, ZONE_BY_ID, milestoneLabel } from './engine';

export type Via = 'walk' | 'surf' | 'tunnel' | 'bridge' | 'fly';
export interface Need { id: string; text: string; done: boolean }
export interface RouteStep { from: string; to: string; via: Via; needs: Need[]; note?: string }
export interface RouteResult { steps: RouteStep[]; needs: Need[]; missing: Need[]; ok: boolean; cost: number }

const COST: Record<Via, number> = { walk: 1, bridge: 1, tunnel: 1.3, surf: 1.5, fly: 2.5 };
const LOCKED = 1000;

interface Edge { to: string; via: Via; req: string[]; note?: string }

/** Liste d'adjacence (construite une fois). */
const ADJ: Record<string, Edge[]> = {};
for (const z of D.ZONES) ADJ[z.id] = [];
for (const l of D.LINKS) {
  const via: Via = l.via || 'walk';
  const extra = [...(l.req || []), ...(via === 'surf' ? ['navigation'] : [])];
  ADJ[l.a].push({ to: l.b, via, req: [ZONE_BY_ID[l.b].req, ...extra], note: l.note });
  if (!l.oneway) ADJ[l.b].push({ to: l.a, via, req: [ZONE_BY_ID[l.a].req, ...extra], note: l.note });
}
const TOWNS = D.ZONES.filter(z => z.kind === 'ville').map(z => z.id);

export function needText(id: string, zone?: string): string {
  return (zone && D.ZONE_ACCESS_TEXT[zone]?.[id]) || D.ACCESS_TEXT[id] || milestoneLabel(id);
}

function edgesOf(id: string, done: Set<string>): Edge[] {
  const list = ADJ[id].slice();
  // Vol : vers une ville déjà accessible (= déjà visitée, en pratique).
  if (done.has('envol')) {
    for (const t of TOWNS) if (t !== id && done.has(ZONE_BY_ID[t].req)) list.push({ to: t, via: 'fly', req: ['envol'] });
  }
  return list;
}

/** Plus court chemin de `from` à `to`. null si aucun chemin (même fermé). */
export function findRoute(from: string, to: string, done: Set<string>): RouteResult | null {
  if (!ADJ[from] || !ADJ[to]) return null;
  const dist: Record<string, number> = { [from]: 0 };
  const prev: Record<string, { at: string; e: Edge }> = {};
  const seen = new Set<string>();
  while (true) {
    let u: string | null = null;
    for (const k in dist) if (!seen.has(k) && (u === null || dist[k] < dist[u])) u = k;
    if (u === null || u === to) break;
    seen.add(u);
    for (const e of edgesOf(u, done)) {
      const locked = e.req.some(r => r !== 'depart' && !done.has(r));
      const d = dist[u] + COST[e.via] + (locked ? LOCKED : 0);
      if (dist[e.to] === undefined || d < dist[e.to]) { dist[e.to] = d; prev[e.to] = { at: u, e }; }
    }
  }
  if (dist[to] === undefined) return null;
  const steps: RouteStep[] = [];
  for (let at = to; at !== from; at = prev[at].at) {
    const { at: p, e } = prev[at];
    const ids = [...new Set(e.req.filter(r => r !== 'depart'))];
    steps.unshift({ from: p, to: at, via: e.via, note: e.note, needs: ids.map(id => ({ id, text: e.via === 'fly' && id === 'envol' ? 'TS Envol (vol vers une ville visitée)' : needText(id, at), done: done.has(id) })) });
  }
  // Modalités : tout ce que le trajet exige, dans l'ordre de l'histoire.
  const byId = new Map<string, Need>();
  steps.forEach(s => s.needs.forEach(n => { if (!byId.has(n.id)) byId.set(n.id, n); }));
  const needs = [...byId.values()].sort((a, b) => (MILESTONE_INDEX[a.id] ?? 99) - (MILESTONE_INDEX[b.id] ?? 99));
  const missing = needs.filter(n => !n.done);
  return { steps, needs, missing, ok: !missing.length, cost: dist[to] };
}

/** Phrase d'une étape : « Surfe jusqu'au Chenal 19 ». */
export function stepText(s: RouteStep): string {
  const n = ZONE_BY_ID[s.to].name;
  switch (s.via) {
    case 'fly': return `Vole jusqu’à ${n}`;
    case 'surf': return `Surfe jusqu’à ${n}`;
    case 'tunnel': return `Passe sous terre jusqu’à ${n}`;
    case 'bridge': return `Traverse le pont jusqu’à ${n}`;
    default: return ZONE_BY_ID[s.to].kind === 'grotte' ? `Entre dans ${n}` : `Va à ${n}`;
  }
}

/* ----- Tournée du jour ------------------------------------------------------ */

export interface TourStop { zone: string; useful: number; route: RouteResult }

/**
 * Enchaîne les zones utiles depuis `from` : à chaque arrêt, la zone qui
 * rapporte le plus pour la distance à parcourir (gloutonne, ≤ maxStops).
 * `candidates` = zones accessibles et utiles, avec leur intérêt.
 */
export function dayTour(from: string, candidates: { id: string; useful: number; score: number }[], done: Set<string>, maxStops = 4): TourStop[] {
  const left = candidates.slice();
  const out: TourStop[] = [];
  let at = from;
  // La zone où l'on est déjà compte comme premier arrêt si elle est utile.
  const hereIdx = left.findIndex(c => c.id === from);
  if (hereIdx >= 0) {
    const c = left.splice(hereIdx, 1)[0];
    out.push({ zone: from, useful: c.useful, route: { steps: [], needs: [], missing: [], ok: true, cost: 0 } });
  }
  while (out.length < maxStops && left.length) {
    let best = -1, bestVal = -Infinity, bestRoute: RouteResult | null = null;
    left.forEach((c, i) => {
      const r = findRoute(at, c.id, done);
      if (!r || !r.ok) return;
      const val = c.score / (1 + r.cost);
      if (val > bestVal) { bestVal = val; best = i; bestRoute = r; }
    });
    if (best < 0) break;
    const c = left.splice(best, 1)[0];
    out.push({ zone: c.id, useful: c.useful, route: bestRoute! });
    at = c.id;
  }
  return out;
}
