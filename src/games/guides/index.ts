/* ==========================================================================
 * games/guides — Guides pas à pas : objets rares et Pokémon difficiles
 * --------------------------------------------------------------------------
 * Quand la ligne « Où : … » du sac ne suffit pas (objet caché, dans un
 * donjon, derrière une énigme ; Pokémon à moins de 5 %), un guide donne :
 *   - des étapes numérotées, lieu par lieu ;
 *   - la capture d'écran de l'endroit (Poképédia : affichée depuis son
 *     site, jamais copiée dans l'appli ; crédit + lien vers la page) ;
 *   - un schéma dessiné, SEULEMENT quand le plan est certain ;
 *   - la méthode de chasse (taux, essais moyens, ce qui aide ou pas) ;
 *   - `check` : ce que les sources ne confirment pas (à vérifier en jeu).
 * Les guides sont rattachés à des objets (`items`) et à des Pokémon
 * (`forms`) : le sac, la fiche et le fil de « Ma partie » les proposent.
 * ========================================================================== */

import type { FormKey } from '../../home/forms';
import { G } from '../current';
import type { Guide } from './types';
import { lgpeGuides } from './lgpe';
import { frlgGuides } from './frlg';
import { plaGuides } from './pla';
import { zaGuides } from './za';
import { itemGuides } from './items';

export type { Guide, GuideSpot, GuideImage } from './types';

/** Guides du jeu affiché (selon sa version). */
export function gameGuides(): Guide[] {
  switch (G.game) {
    case 'lgpe': return lgpeGuides();
    case 'frlg': return frlgGuides(G.version === 'vert-feuille' ? 'vert-feuille' : 'rouge-feu');
    case 'pla': return plaGuides();
    case 'za': return zaGuides();
    // Les autres jeux : objets d'évolution, d'après les pages de lieux de Poképédia.
    default: return itemGuides(G.game);
  }
}

/** Guides qui parlent d'un de ces objets, d'un de ces Pokémon ou d'une de ces missions. */
export function guidesFor(q: { items?: string[]; forms?: FormKey[]; missions?: string[] }): Guide[] {
  const items = new Set(q.items || []);
  const forms = new Set(q.forms || []);
  const missions = new Set(q.missions || []);
  return gameGuides().filter(g => g.items?.some(i => items.has(i)) || g.forms?.some(f => forms.has(f)) || g.missions?.some(m => missions.has(m)));
}
