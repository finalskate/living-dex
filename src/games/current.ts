/* ==========================================================================
 * games/current.ts — Le module de jeu « en cours » (celui qu'on regarde)
 * --------------------------------------------------------------------------
 * Un KIT = les données d'un jeu (pour une version) + son moteur + son
 * itinéraire. L'appli choisit le kit de la sauvegarde jouée (jeu + version)
 * avant chaque rendu (app.tsx → useKit) ; les écrans communs (Session,
 * Carte, Pokédex…) lisent `G` au lieu d'importer Let's Go en dur.
 * `G` est une liaison vivante d'ES module : sa valeur change pour tous.
 * Les kits sont construits une fois, à la demande.
 * ========================================================================== */

import { createEngine, type Engine } from './engine';
import { createRoute, type Router } from './route';
import type { GameData } from './types';
import { LGPE } from './lgpe/engine';
import { LGPE_ROUTE } from './lgpe/route';
import { frlgData } from './frlg/data';
import { bdspData } from './bdsp/data';
import { swshData } from './swsh/data';
import { svData } from './sv/data';
import { plaData } from './pla/data';
import { zaData } from './za/data';
import { usumData } from './usum/data';
import { smData } from './sm/data';
import { xyData } from './xy/data';
import { orasData } from './oras/data';
import { vc1Data } from './vc1/data';
import { vc2Data } from './vc2/data';
import type { GameId } from '../core/catalog';

export interface Kit {
  /** « lgpe », « frlg:rouge-feu »… */
  id: string;
  game: GameId;
  version: string;
  D: GameData;
  E: Engine;
  R: Router;
  /** DLC de la partie (Épée / Bouclier, Écarlate / Violet, Z-A) ; absent = jeu sans DLC. */
  dlc?: string[];
}

const LGPE_KIT: Kit = { id: 'lgpe', game: 'lgpe', version: 'evoli', D: LGPE.D, E: LGPE, R: LGPE_ROUTE };
const CACHE: Record<string, Kit> = { lgpe: LGPE_KIT };

/** Jeux qui ont un module (carte, plan…). */
export const KIT_GAMES: GameId[] = ['lgpe', 'frlg', 'bdsp', 'swsh', 'pla', 'sv', 'za', 'usum', 'sm', 'xy', 'oras', 'vc1', 'vc2'];
export const hasKit = (g: string): g is GameId => (KIT_GAMES as string[]).includes(g);

/** Kit d'un jeu pour une version (Let's Go : tables d'Évoli pour les deux versions, pour l'instant).
 *  `dlc` : DLC cochés dans la sauvegarde (Épée / Bouclier, Écarlate / Violet) ; absent = tous (noms de zones…). */
export function kitFor(game: GameId, version?: string, dlc?: string[]): Kit {
  if (game === 'frlg') {
    const v = version === 'vert-feuille' ? 'vert-feuille' : 'rouge-feu';
    const id = `frlg:${v}`;
    if (!CACHE[id]) {
      const E = createEngine(frlgData(v));
      CACHE[id] = { id, game, version: v, D: E.D, E, R: createRoute(E) };
    }
    return CACHE[id];
  }
  if (game === 'bdsp') {
    const v = version === 'diamant' ? 'diamant' : 'perle';
    const id = `bdsp:${v}`;
    if (!CACHE[id]) {
      const E = createEngine(bdspData(v));
      CACHE[id] = { id, game, version: v, D: E.D, E, R: createRoute(E) };
    }
    return CACHE[id];
  }
  if (game === 'swsh') {
    const v = version === 'bouclier' ? 'bouclier' : 'epee';
    const d = (dlc ?? ['isolarmure', 'couronneige']).filter(x => x === 'isolarmure' || x === 'couronneige').sort();
    const id = `swsh:${v}:${d.join('+')}`;
    if (!CACHE[id]) {
      const E = createEngine(swshData(v, d));
      CACHE[id] = { id, game, version: v, D: E.D, E, R: createRoute(E), dlc: d };
    }
    return CACHE[id];
  }
  if (game === 'pla') {
    if (!CACHE.pla) {
      const E = createEngine(plaData());
      CACHE.pla = { id: 'pla', game, version: 'arceus', D: E.D, E, R: createRoute(E) };
    }
    return CACHE.pla;
  }
  if (game === 'sv') {
    const v = version === 'violet' ? 'violet' : 'ecarlate';
    const d = (dlc ?? ['masque', 'disque']).filter(x => x === 'masque' || x === 'disque').sort();
    const id = `sv:${v}:${d.join('+')}`;
    if (!CACHE[id]) {
      const E = createEngine(svData(v, d));
      CACHE[id] = { id, game, version: v, D: E.D, E, R: createRoute(E), dlc: d };
    }
    return CACHE[id];
  }
  if (game === 'usum') {
    const v = version === 'ultra-lune' ? 'ultra-lune' : 'ultra-soleil';
    const id = `usum:${v}`;
    if (!CACHE[id]) {
      const E = createEngine(usumData(v));
      CACHE[id] = { id, game, version: v, D: E.D, E, R: createRoute(E) };
    }
    return CACHE[id];
  }
  if (game === 'sm') {
    const v = version === 'lune' ? 'lune' : 'soleil';
    const id = `sm:${v}`;
    if (!CACHE[id]) {
      const E = createEngine(smData(v));
      CACHE[id] = { id, game, version: v, D: E.D, E, R: createRoute(E) };
    }
    return CACHE[id];
  }
  if (game === 'xy') {
    const v = version === 'y' ? 'y' : 'x';
    const id = `xy:${v}`;
    if (!CACHE[id]) {
      const E = createEngine(xyData(v));
      CACHE[id] = { id, game, version: v, D: E.D, E, R: createRoute(E) };
    }
    return CACHE[id];
  }
  if (game === 'oras') {
    const v = version === 'saphir' ? 'saphir' : 'rubis';
    const id = `oras:${v}`;
    if (!CACHE[id]) {
      const E = createEngine(orasData(v));
      CACHE[id] = { id, game, version: v, D: E.D, E, R: createRoute(E) };
    }
    return CACHE[id];
  }
  if (game === 'vc2') {
    const v = version === 'argent' ? 'argent' : version === 'cristal' ? 'cristal' : 'or';
    const id = `vc2:${v}`;
    if (!CACHE[id]) {
      const E = createEngine(vc2Data(v));
      CACHE[id] = { id, game, version: v, D: E.D, E, R: createRoute(E) };
    }
    return CACHE[id];
  }
  if (game === 'vc1') {
    const v = version === 'bleu' ? 'bleu' : version === 'jaune' ? 'jaune' : 'rouge';
    const id = `vc1:${v}`;
    if (!CACHE[id]) {
      const E = createEngine(vc1Data(v));
      CACHE[id] = { id, game, version: v, D: E.D, E, R: createRoute(E) };
    }
    return CACHE[id];
  }
  if (game === 'za') {
    const d = (dlc ?? ['megadimension']).filter(x => x === 'megadimension');
    const id = `za:${d.join('+')}`;
    if (!CACHE[id]) {
      const E = createEngine(zaData(d));
      CACHE[id] = { id, game, version: 'za', D: E.D, E, R: createRoute(E), dlc: d };
    }
    return CACHE[id];
  }
  return LGPE_KIT;
}

/** Le kit affiché. */
export let G: Kit = LGPE_KIT;
/** Change le kit affiché (appelé par l'appli avant le rendu). */
export function useKit(k: Kit) { G = k; }
