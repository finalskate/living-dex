/* ==========================================================================
 * games/route.ts — « Je suis ici, je veux aller là » et tournée du jour
 * --------------------------------------------------------------------------
 * Graphe = zones + passages (LINKS du jeu) + vols (vers toute ville déjà
 * accessible de la même carte). Plus court chemin (Dijkstra) : un passage
 * pas encore ouvert coûte très cher, donc on ne l'emprunte que s'il n'y a
 * pas d'autre moyen — et l'itinéraire dit alors ce qu'il manque.
 * Aucun réseau, aucune IA : instantané et hors ligne. Commun à tous les jeux.
 * ========================================================================== */

import type { Engine } from './engine';

export type Via = 'walk' | 'surf' | 'tunnel' | 'bridge' | 'fly' | 'boat' | 'descente' | 'train';
export interface Need { id: string; text: string; done: boolean }
export interface RouteStep { from: string; to: string; via: Via; needs: Need[]; note?: string }
export interface RouteResult { steps: RouteStep[]; needs: Need[]; missing: Need[]; ok: boolean; cost: number }

export interface Neighbor { id: string; via: Via; open: boolean; missing: Need[]; note?: string }
export interface Suggestion { id: string; route: RouteResult; value: number; then: string[]; onWay: string[] }
export interface TourStop { zone: string; useful: number; route: RouteResult }

export type Router = ReturnType<typeof createRoute>;

export function createRoute(E: Engine) {
  const { D, ZONE_BY_ID, MILESTONE_INDEX, milestoneLabel } = E;
  const COST: Record<Via, number> = { walk: 1, bridge: 1, tunnel: 1.3, surf: 1.5, fly: 2.5, boat: 3, descente: 1.5, train: 2.5 };
  const LOCKED = 1000;

  interface Edge { to: string; via: Via; req: string[]; note?: string }

  /** Liste d'adjacence (construite une fois). */
  const ADJ: Record<string, Edge[]> = {};
  for (const z of D.ZONES) ADJ[z.id] = [];
  for (const l of D.LINKS) {
    const via: Via = l.via || 'walk';
    const extra = [...(l.req || []), ...(via === 'surf' ? [D.surfMilestone] : [])];
    ADJ[l.a].push({ to: l.b, via, req: [ZONE_BY_ID[l.b].req, ...extra], note: l.note });
    if (!l.oneway) ADJ[l.b].push({ to: l.a, via, req: [ZONE_BY_ID[l.a].req, ...extra], note: l.note });
  }
  const TOWNS = D.ZONES.filter(z => z.kind === 'ville').map(z => z.id);

  function needText(id: string, zone?: string): string {
    return (zone && D.ZONE_ACCESS_TEXT[zone]?.[id]) || D.ACCESS_TEXT[id] || milestoneLabel(id);
  }

  function edgesOf(id: string, done: Set<string>): Edge[] {
    const list = ADJ[id].slice();
    // Vol : vers une ville déjà accessible (= déjà visitée, en pratique).
    const fly = D.flyMilestone;
    if (fly && done.has(fly)) {
      const map = ZONE_BY_ID[id].map || '';
      for (const t of TOWNS) if (t !== id && (ZONE_BY_ID[t].map || '') === map && done.has(ZONE_BY_ID[t].req)) list.push({ to: t, via: 'fly', req: [fly] });
    }
    return list;
  }

  /** Plus court chemin de `from` à `to`. null si aucun chemin (même fermé). */
  function findRoute(from: string, to: string, done: Set<string>): RouteResult | null {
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
      steps.unshift({ from: p, to: at, via: e.via, note: e.note, needs: ids.map(id => ({ id, text: e.via === 'fly' && id === D.flyMilestone ? `${D.ACCESS_TEXT[id] || milestoneLabel(id)} (vol vers une ville visitée)` : needText(id, at), done: done.has(id) })) });
    }
    // Modalités : tout ce que le trajet exige, dans l'ordre de l'histoire.
    const byId = new Map<string, Need>();
    steps.forEach(s => s.needs.forEach(n => { if (!byId.has(n.id)) byId.set(n.id, n); }));
    const needs = [...byId.values()].sort((a, b) => (MILESTONE_INDEX[a.id] ?? 99) - (MILESTONE_INDEX[b.id] ?? 99));
    const missing = needs.filter(n => !n.done);
    return { steps, needs, missing, ok: !missing.length, cost: dist[to] };
  }

  /** Phrase d'une étape : « Surfe jusqu'au Chenal 19 ». */
  function stepText(s: RouteStep): string {
    const n = ZONE_BY_ID[s.to].name;
    switch (s.via) {
      case 'fly': return `Vole jusqu’à ${n}`;
      case 'surf': return `Surfe jusqu’à ${n}`;
      case 'tunnel': return `Passe sous terre jusqu’à ${n}`;
      case 'bridge': return `Traverse le pont jusqu’à ${n}`;
      case 'boat': return `Prends le bateau jusqu’à ${n}`;
      case 'train': return `Prends le train jusqu’à ${n}`;
      case 'descente': return ZONE_BY_ID[s.to].map ? `Descends dans ${n} (Explorakit)` : `Remonte à la surface à ${n}`;
      default: return ZONE_BY_ID[s.to].kind === 'grotte' ? `Entre dans ${n}` : `Va à ${n}`;
    }
  }

  /* ----- Zones voisines et suite conseillée ------------------------------------ */


  /**
   * Zones directement reliées à `id` (sans le vol), une seule fois chacune :
   * le passage ouvert d'abord. `missing` = ce qu'il faut pour un passage fermé.
   */
  function neighbors(id: string, done: Set<string>): Neighbor[] {
    const best = new Map<string, Neighbor>();
    for (const e of ADJ[id] || []) {
      const ids = [...new Set(e.req.filter(r => r !== 'depart'))];
      const missing = ids.filter(r => !done.has(r)).map(r => ({ id: r, text: needText(r, e.to), done: false }));
      const n: Neighbor = { id: e.to, via: e.via, open: !missing.length, missing, note: e.note };
      const old = best.get(e.to);
      if (!old || (n.open && !old.open) || (n.open === old.open && n.missing.length < old.missing.length)) best.set(e.to, n);
    }
    return [...best.values()];
  }


  /**
   * « Où aller ensuite ? » : les zones utiles classées par intérêt / distance
   * (même calcul que la tournée du jour). Une zone voisine pas très riche peut
   * passer devant une zone riche à l'autre bout de Kanto.
   */
  function suggestNext(from: string, candidates: { id: string; score: number }[], done: Set<string>, max = 3): Suggestion[] {
    const all: Suggestion[] = [];
    for (const c of candidates) {
      if (c.id === from) continue;
      const r = findRoute(from, c.id, done);
      if (!r || !r.ok) continue;
      all.push({ id: c.id, route: r, value: c.score / (1 + r.cost), then: [], onWay: [] });
    }
    all.sort((a, b) => b.value - a.value);
    // Une zone qu'on atteint en passant par une suggestion déjà retenue n'est
    // pas une autre direction : on la range en « puis … » derrière elle.
    const out: Suggestion[] = [];
    for (const s of all) {
      const host = out.find(o => s.route.steps.some(st => st.to === o.id));
      if (host) { if (host.then.length < 2) host.then.push(s.id); continue; }
      // …et une zone utile traversée par une suggestion retenue : « en chemin ».
      const via = out.find(o => o.route.steps.some(st => st.to === s.id));
      if (via) { via.onWay.push(s.id); continue; }
      if (out.length < max) out.push(s);
    }
    return out;
  }

  /** Résumé court d'un trajet : « Route 9 → Route 10 » ou « vol jusqu'à Azuria → … ». */
  function routeSummary(r: RouteResult, max = 3): string {
    if (!r.steps.length) return 'tu y es';
    const n = r.steps.length;
    const head = `à ${n} étape${n > 1 ? 's' : ''}`;
    if (n === 1) return `${head}, juste à côté`;
    const names = r.steps.map(s => (s.via === 'fly' ? '✈ ' : s.via === 'surf' ? '🌊 ' : s.via === 'boat' ? '⛴ ' : s.via === 'train' ? '🚆 ' : s.via === 'descente' ? '⛏ ' : '') + ZONE_BY_ID[s.to].name);
    return `${head} : ` + (names.length > max ? `${names.slice(0, max - 1).join(' → ')} → … → ${names[names.length - 1]}` : names.join(' → '));
  }

  /* ----- Tournée du jour ------------------------------------------------------ */


  /**
   * Enchaîne les zones utiles depuis `from` : à chaque arrêt, la zone qui
   * rapporte le plus pour la distance à parcourir (gloutonne, ≤ maxStops).
   * `candidates` = zones accessibles et utiles, avec leur intérêt.
   */
  function dayTour(from: string, candidates: { id: string; useful: number; score: number }[], done: Set<string>, maxStops = 4): TourStop[] {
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

  return { needText, findRoute, stepText, neighbors, suggestNext, routeSummary, dayTour };
}
