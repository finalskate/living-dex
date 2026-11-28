/* ==========================================================================
 * games/lgpe/tips.ts — Astuces d'une zone (au-delà des captures)
 * --------------------------------------------------------------------------
 * Dérivées des données et du plan, rien d'écrit « en dur » par zone :
 *   - échanges internes répétables déjà faits pour le living dex (utile pour
 *     un double : HOME, un ami, une évolution plus tard) ;
 *   - échange encore utile mais rien à donner : où attraper le Pokémon à donner ;
 *   - cadeaux de la zone déjà reçus (pour ne pas repasser pour rien) ;
 *   - pierres évolutives à ramasser ici, et pour qui ;
 *   - liste de courses du Centre Commercial (Céladopole) ;
 *   - combo pour un Pokémon rare croisé ici (« si tu le croises »).
 * ========================================================================== */

import { nameOf, type FormKey } from '../../home/forms';
import * as D from './data';
import { SOURCES } from './engine';
import type { Plan } from './types';
import type { SaveData } from '../../core/save';
import type { TownTrade } from './trades';

import { lg } from '../../core/save';
/** Zone de la boutique de pierres (Centre Commercial). */
export const SHOP_ZONE = 'celadopole';

export interface Tip { icon: string; text: string; trade?: TownTrade }

export function zoneTips(zone: string, plan: Plan, save: SaveData, town: TownTrade[]): Tip[] {
  const tips: Tip[] = [];
  for (const t of town) {
    if (t.need === 0) {
      const evo = Object.entries(D.EVOLUTIONS).find(([, e]) => e.from === t.get)?.[0];
      tips.push({
        icon: 'trade', trade: t,
        text: `Échange répétable, déjà fait pour ton living dex. Refais-le pour un double${evo ? ` (ou un 2e ${nameOf(evo)})` : ''} : à garder dans HOME ou à donner à un ami.`
      });
    }
    // Échange encore utile : la ligne d'échange dit déjà quoi donner et où le trouver.
  }
  // Pierres évolutives : ce que le plan demande, et pour qui.
  const forItem: Record<string, FormKey[]> = {};
  plan.rows.forEach(r => {
    if (r.owned || !r.plan || r.plan.via === 'go') return;
    r.plan.items.forEach(it => { (forItem[it] = forItem[it] || []).push(r.key); });
  });
  const names = (ks: FormKey[]) => {
    const n = ks.map(nameOf);
    return n.length > 4 ? `${n.slice(0, 4).join(', ')}…` : n.join(', ');
  };
  Object.entries(D.STONES).forEach(([item, st]) => {
    const spot = st.spots.find(x => x.zone === zone);
    const who = forItem[item];
    if (!spot || !who?.length) return;
    tips.push({
      icon: 'evolve',
      text: `${item} à ramasser ici, ${spot.note}${spot.daily ? ' — il en réapparaît une chaque jour, repasse !' : ''}. Ton plan en demande ${who.length} : ${names(who)}.`
    });
  });
  // Liste de courses : uniquement dans la zone de la boutique.
  if (zone === SHOP_ZONE) {
    const buy = Object.entries(forItem)
      .filter(([it]) => D.STONES[it]?.price && plan.done.has(D.STONES[it].req))
      .map(([it, who]) => ({ it, n: who.length, cost: who.length * D.STONES[it].price! }));
    if (buy.length) {
      const total = buy.reduce((n, b) => n + b.cost, 0);
      tips.push({
        icon: 'star',
        text: `Courses au Centre Commercial (3e) : ${buy.map(b => `${b.it} ×${b.n}`).join(', ')} = ${total.toLocaleString('fr-FR')} ₽ (moins celles déjà dans ton sac ou ramassées gratuitement).`
      });
    }
    const notSold = Object.keys(forItem).filter(it => D.STONES[it] && !D.STONES[it].price);
    notSold.forEach(it => tips.push({ icon: 'warn', text: `${it} : pas en vente. ${D.STONES[it].free}.` }));
  }
  // Rare croisé ici : le combo augmente SES apparitions.
  const rare = plan.zoneNeeds[zone]?.bonus.filter(b => typeof b.rate === 'number' && b.rate < 5) ?? [];
  if (rare.length) {
    const r = rare[0];
    tips.push({
      icon: 'sparkle',
      text: `${r.name} n'apparaît qu'à ${r.rate} % ici, mais si tu en attrapes un, enchaîne la même espèce : le combo augmente fortement ses apparitions (jusqu'à environ 1 sur 2 au combo 31). Attraper une autre espèce, même sa pré-évolution, ou laisser fuir casse le combo.`
    });
  }
  const got = lg(save).gifts;
  const seen = new Set<string>();
  Object.entries(SOURCES).forEach(([k, srcs]) => srcs.forEach(src => {
    if (src.zone === zone && src.mode === 'cadeau' && src.giftId && got[src.giftId] && !seen.has(src.giftId)) {
      seen.add(src.giftId);
      tips.push({ icon: 'check', text: `Cadeau déjà reçu ici : ${nameOf(k)}${src.group ? ' (un seul possible dans ce groupe)' : ''}.` });
    }
  }));
  return tips;
}
