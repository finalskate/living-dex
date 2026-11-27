/* ==========================================================================
 * core/search.ts — Recherche globale (Ctrl+K) : classement des résultats
 * --------------------------------------------------------------------------
 * Tout ce qui se cherche (Pokémon, écrans, réglages, zones, jalons, lignes du
 * journal, actions) devient un « élément » avec un titre et des mots-clés.
 * Chaque mot tapé doit se retrouver dans l'élément : mot exact > début de mot
 * > morceau de mot > faute de frappe (ressemblance). Sans IA, instantané.
 * ========================================================================== */

import { norm, similar } from '../voice/parse';

export type SearchGroup = 'action' | 'mon' | 'screen' | 'setting' | 'zone' | 'milestone' | 'log';

export const GROUP_LABEL: Record<SearchGroup, string> = {
  action: 'Actions', mon: 'Pokémon', screen: 'Écrans', setting: 'Réglages', zone: 'Zones (Let’s Go)', milestone: 'Jalons', log: 'Journal'
};
/** Résultats affichés au plus, par groupe. */
const GROUP_MAX: Record<SearchGroup, number> = { action: 3, mon: 8, screen: 4, setting: 5, zone: 5, milestone: 4, log: 8 };

export interface SearchItem {
  id: string;
  group: SearchGroup;
  title: string;
  sub?: string;
  /** Mots-clés en plus du titre (noms, synonymes, dates…). */
  keys?: string[];
  /** Petit bonus de classement (ex. écran du jeu affiché). */
  boost?: number;
  /** Icône : nom d'icône, ou forme de Pokémon (icône de boîte). */
  icon?: string;
  mon?: string;
  run: () => void;
}

interface Prepared { item: SearchItem; title: string; words: string[]; hay: string; keys: string[] }

/** Mots vides ignorés dans la requête (« la carte » = « carte »). */
const STOP = new Set(['le', 'la', 'les', 'l', 'de', 'du', 'des', 'd', 'un', 'une', 'a', 'au', 'aux', 'et', 'en', 'pour', 'mon', 'ma', 'mes']);

export function prepare(items: SearchItem[]): Prepared[] {
  return items.map(item => {
    const title = norm(item.title);
    const keys = (item.keys || []).map(norm);
    const hay = [title, ...keys].join(' ');
    return { item, title, hay, keys, words: [...new Set(hay.split(' ').filter(Boolean))] };
  });
}

export function queryTokens(q: string): string[] {
  const all = norm(q).split(' ').filter(Boolean);
  const kept = all.filter(t => !STOP.has(t));
  return kept.length ? kept : all;
}

/** Score d'un élément (0 = ne correspond pas). */
export function scoreOne(p: Prepared, tokens: string[], joined: string): number {
  let score = 0;
  for (const t of tokens) {
    let best = 0;
    for (const w of p.words) {
      if (w === t) { best = 3; break; }
      if (w.startsWith(t)) best = Math.max(best, 2 + t.length / w.length * 0.5);
      else if (t.length >= 3 && w.includes(t)) best = Math.max(best, 1);
    }
    if (!best && t.length >= 4) {
      for (const w of p.words) {
        if (Math.abs(w.length - t.length) > 2) continue;
        const sim = similar(t, w);
        if (sim >= 0.74) best = Math.max(best, sim);
      }
    }
    if (!best) return 0;
    score += best;
  }
  // Le titre, ou un nom exact de l'élément (« home », « réglages »), compte le plus.
  if (p.title === joined || p.keys.includes(joined)) score += 5;
  else if (p.title.startsWith(joined)) score += 3;
  return score + (p.item.boost || 0);
}

export interface Results { groups: { group: SearchGroup; items: SearchItem[] }[]; flat: SearchItem[] }

export function search(prepared: Prepared[], q: string): Results {
  const tokens = queryTokens(q);
  if (!tokens.length) return { groups: [], flat: [] };
  const joined = tokens.join(' ');
  const scored = prepared.map(p => ({ p, s: scoreOne(p, tokens, joined) })).filter(x => x.s > 0).sort((a, b) => b.s - a.s);
  const by = new Map<SearchGroup, { best: number; items: SearchItem[] }>();
  for (const { p, s } of scored) {
    const g = by.get(p.item.group) || by.set(p.item.group, { best: s, items: [] }).get(p.item.group)!;
    if (g.items.length < GROUP_MAX[p.item.group]) g.items.push(p.item);
  }
  // Les actions explicites (« ajoute Rattata ») d'abord, puis les groupes par meilleur score.
  const groups = [...by.entries()].sort((a, b) => Number(b[0] === 'action') - Number(a[0] === 'action') || b[1].best - a[1].best)
    .map(([group, v]) => ({ group, items: v.items }));
  return { groups, flat: groups.flatMap(g => g.items) };
}
