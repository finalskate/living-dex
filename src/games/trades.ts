/* ==========================================================================
 * games/trades.ts — Échanges internes d'une zone (tous jeux)
 * --------------------------------------------------------------------------
 * Let's Go : chaque Centre Pokémon concerné échange, autant de fois qu'on
 * veut, une forme de Kanto contre sa forme d'Alola. Rouge Feu : un PNJ
 * échange une espèce contre une autre (une seule fois). Pour le living dex,
 * il en faut parfois PLUSIEURS : une à garder, d'autres à faire évoluer.
 * Ici, on compte combien d'échanges le plan demande encore et ce qu'on a à
 * donner. Lit le jeu affiché (games/current).
 * ========================================================================== */

import type { FormKey } from '../home/forms';
import type { Plan, Source } from './types';
import { keptOf, spareCount, type SaveData } from '../core/save';
import { G } from './current';

export interface TownTrade {
  get: FormKey;
  give: FormKey;
  src: Source;
  open: boolean;
  /** Échanges encore demandés par le plan (à garder + pour évoluer). */
  need: number;
  /** Cibles qui en ont besoin (la forme elle-même, ses évolutions…). */
  for: FormKey[];
  /** À donner : réserves, et le gardé (en dernier recours). */
  giveSpare: number;
  giveKept: boolean;
}

export function townTrades(zone: string, plan: Plan, save: SaveData): TownTrade[] {
  return G.E.TRADE_SOURCES.filter(t => t.src.zone === zone).map(({ get, src }) => {
    const rows = plan.rows.filter(r => !r.owned && r.plan?.steps.some(s => s.type === 'echange' && s.to === get));
    const give = src.give!;
    return {
      get, give, src, open: G.E.isOpen(src, plan.done), need: rows.length, for: rows.map(r => r.key),
      giveSpare: spareCount(save, give), giveKept: !!keptOf(save, give)
    };
  });
}
