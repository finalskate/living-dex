/* ==========================================================================
 * games/bag.ts — Le sac : objets utiles au plan, tous jeux
 * --------------------------------------------------------------------------
 * Pour chaque objet que le plan demande (pierres, objets d'évolution…) :
 * combien il en faut, combien tu en as (sac de la sauvegarde), à quoi il
 * sert (et si tu as déjà le Pokémon à faire évoluer), où le trouver.
 * Les données de lieu viennent de G.D.STONES (un objet par jeu).
 * ========================================================================== */

import type { FormKey } from '../home/forms';
import type { Plan, Step, Stone } from './types';
import { G } from './current';
import { bagCount, type SaveData } from '../core/save';

export interface ItemUse {
  target: FormKey;
  /** Pokémon de départ de la chaîne. */
  raw: FormKey;
  /** Tu l'as déjà en double : il ne manque que l'objet. */
  ready: boolean;
  /** Un échange interne d'abord (forme régionale) : où. */
  tradeAt?: string;
  /** Évolution par échange en tenant l'objet : avec un ami. */
  friend?: boolean;
}
export interface BagItem {
  item: string;
  need: number;
  have: number;
  uses: ItemUse[];
  info: Stone | null;
  /** Ramassable dans la zone donnée (et la note du lieu). */
  here: { note: string; daily?: boolean } | null;
  /** Achetable maintenant (jalon atteint). */
  buyable: boolean;
}

/** Objets d'une suite d'étapes (évolutions par objet, hors échange). */
export const stepItems = (steps: Step[]) =>
  steps.flatMap(st => (st.type === 'evolution' && st.how.item && !st.how.trade ? [st.how.item] : []));

/** Objets CONSOMMÉS par une suite d'étapes (y compris l'objet tenu pendant un échange). */
export const usedItems = (steps: Step[]) => steps.flatMap(st => (st.type === 'evolution' && st.how.item ? [st.how.item] : []));

/**
 * Objets consommés par une chaîne d'évolution de `from` à `to` (vide si `to`
 * ne descend pas de `from`) : pierres, et objets tenus pendant un échange.
 */
export function evoItems(from: FormKey, to: FormKey): string[] {
  const out: string[] = [];
  let k = to;
  for (let i = 0; i < 6 && k !== from; i++) {
    const e = G.D.EVOLUTIONS[k];
    if (!e) return [];
    if (e.how.item) out.unshift(e.how.item);
    k = e.from;
  }
  return k === from ? out : [];
}

/** Les objets du plan, triés : d'abord ceux qui débloquent une évolution tout de suite. */
export function bagItems(plan: Plan, save: SaveData, zone?: string): BagItem[] {
  const map = new Map<string, BagItem>();
  plan.rows.forEach(r => {
    if (r.owned || !r.plan || r.plan.via === 'go' || r.plan.via === 'special') return;
    // Tous les objets de la chaîne, y compris ceux à tenir pendant un échange (avec un ami).
    r.plan.steps.forEach(st => {
      if (st.type !== 'evolution' || !st.how.item) return;
      const item = st.how.item;
      let b = map.get(item);
      if (!b) {
        const info = G.D.STONES[item] || null;
        const spot = zone ? info?.spots.find(s => s.zone === zone) : undefined;
        b = { item, need: 0, have: bagCount(save, item), uses: [], info, here: spot ? { note: spot.note, daily: spot.daily } : null,
          buyable: !!info?.price && plan.done.has(info.req) };
        map.set(item, b);
      }
      b.need++;
      const trade = r.plan!.steps.find(x => x.type === 'echange');
      b.uses.push({ target: r.key, raw: r.plan!.raw, ready: r.plan!.via === 'reserve',
        ...(trade?.type === 'echange' ? { tradeAt: trade.where } : {}), ...(st.how.trade ? { friend: true } : {}) });
    });
  });
  const ready = (b: BagItem) => b.uses.filter(u => u.ready).length;
  return [...map.values()].sort((a, b) => ready(b) - ready(a) || b.need - a.need || a.item.localeCompare(b.item, 'fr'));
}

/** Il en manque encore (le sac n'en a pas assez pour tout le plan). */
export const stillNeeded = (b: BagItem) => Math.max(0, b.need - b.have);

/**
 * Évolutions faisables maintenant : le double est là, et le sac a les
 * objets (comptés une fois chacun). Les autres restent « en attente d'objet ».
 */
export function readyEvolutions(plan: Plan, save: SaveData) {
  const left: Record<string, number> = {};
  const ready: (Plan['evolveNow'][number] & { items: string[] })[] = [];
  const waiting: (Plan['evolveNow'][number] & { items: string[] })[] = [];
  const noItem: Plan['evolveNow'] = [];
  const viaTrade: Plan['evolveNow'] = [];
  plan.evolveNow.forEach(e => {
    const items = stepItems(e.steps);
    if (e.steps.some(st => st.type === 'echange')) { viaTrade.push(e); return; }
    if (!items.length) { noItem.push(e); return; }
    const ok = items.every(it => {
      if (!(it in left)) left[it] = bagCount(save, it);
      return left[it] > 0;
    });
    if (ok) { items.forEach(it => left[it]--); ready.push({ ...e, items }); }
    else waiting.push({ ...e, items });
  });
  return { ready, waiting, noItem, viaTrade };
}
