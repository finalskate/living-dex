/* ==========================================================================
 * games/lgpe/trades.ts — Échanges internes (formes d'Alola) d'une ville
 * --------------------------------------------------------------------------
 * Chaque Centre Pokémon concerné échange, autant de fois qu'on veut, une
 * forme de Kanto contre sa forme d'Alola. Pour le living dex, il en faut
 * parfois PLUSIEURS : une à garder, d'autres à faire évoluer (Taupiqueur
 * d'Alola gardé + un autre pour Triopikeur d'Alola). Ici, on compte combien
 * d'échanges le plan demande encore et ce qu'on a à donner.
 * ========================================================================== */

import type { FormKey } from '../../home/forms';
import { alolaBase, isOpen, SOURCES } from './engine';
import type { Plan, Source } from './types';
import { keptOf, spareCount, type SaveData } from '../../core/save';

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

/** Toutes les formes obtenues par échange interne, et leur source. */
export const TRADE_SOURCES: { get: FormKey; src: Source }[] = Object.entries(SOURCES)
  .flatMap(([k, srcs]) => srcs.filter(s => s.mode === 'echange').map(src => ({ get: k, src })));

export function townTrades(zone: string, plan: Plan, save: SaveData): TownTrade[] {
  return TRADE_SOURCES.filter(t => t.src.zone === zone).map(({ get, src }) => {
    const rows = plan.rows.filter(r => !r.owned && r.plan?.steps.some(s => s.type === 'echange' && s.to === get));
    const give = alolaBase(get);
    return {
      get, give, src, open: isOpen(src, plan.done), need: rows.length, for: rows.map(r => r.key),
      giveSpare: spareCount(save, give), giveKept: !!keptOf(save, give)
    };
  });
}
