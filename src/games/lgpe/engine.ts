/* ==========================================================================
 * games/lgpe/engine.ts — Le moteur commun (games/engine.ts) branché sur les
 * données de Let's Go Évoli. Les exports gardent leurs noms d'avant.
 * ========================================================================== */

import { createEngine } from '../engine';
import { LGPE_DATA } from './data';

export { isAlola, alolaBase, howText } from '../engine';
export const LGPE = createEngine(LGPE_DATA);
export const {
  SPECIES_KEYS, ALOLA_KEYS, ALL_KEYS, LOAD_ERRORS, ZONE_BY_ID, SOURCES, MILESTONE_INDEX, RULES, METHOD_LABELS,
  encounterKey, milestoneLabel, isOpen, blockingMilestone, catchSources, soloEvolution, methodOptions,
  computePlan, doableNow, familyOf, evolvesTo
} = LGPE;
