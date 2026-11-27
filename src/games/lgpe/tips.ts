/* ==========================================================================
 * games/lgpe/tips.ts — Astuces d'une zone (au-delà des captures)
 * --------------------------------------------------------------------------
 * Dérivées des données et du plan, rien d'écrit « en dur » par zone :
 *   - échanges internes répétables déjà faits pour le living dex (utile pour
 *     un double : HOME, un ami, une évolution plus tard) ;
 *   - échange encore utile mais rien à donner : où attraper le Pokémon à donner ;
 *   - cadeaux de la zone déjà reçus (pour ne pas repasser pour rien).
 * ========================================================================== */

import { nameOf } from '../../home/forms';
import * as D from './data';
import { SOURCES } from './engine';
import type { Plan } from './types';
import type { SaveData } from '../../core/save';
import type { TownTrade } from './trades';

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
  void plan;
  const got = save.games.lgpe.gifts;
  const seen = new Set<string>();
  Object.entries(SOURCES).forEach(([k, srcs]) => srcs.forEach(src => {
    if (src.zone === zone && src.mode === 'cadeau' && src.giftId && got[src.giftId] && !seen.has(src.giftId)) {
      seen.add(src.giftId);
      tips.push({ icon: 'check', text: `Cadeau déjà reçu ici : ${nameOf(k)}${src.group ? ' (un seul possible dans ce groupe)' : ''}.` });
    }
  }));
  return tips;
}
