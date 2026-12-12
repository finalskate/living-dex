/* ==========================================================================
 * Guides pas à pas — Légendes Pokémon : Z-A (vérifiés le 12 décembre 2026)
 * --------------------------------------------------------------------------
 * Objets d'évolution ramassés ou donnés à un endroit précis, avec la capture
 * de l'endroit : za-items.gen.json (scripts/fetch-item-spots.mjs), d'après les
 * pages des quartiers, des zones sauvages et des Égouts d'Illumis sur
 * Poképédia (images affichées depuis leur site, avec crédit).
 * Jaunemont n'a pas encore de page sur Poképédia : ses objets restent dans la
 * ligne « Où » du sac (Serebii).
 * ========================================================================== */

import spots from './za-items.gen.json';
import { pkpPage, type Guide, type GuideImage } from './types';

type Spot = { place: string; zone: string; how: string; qty?: string; src?: string; page?: string };
const ITEM_SPOTS = (spots as unknown as { spots: Record<string, Spot[]> }).spots;
const shot = (s: Spot, caption: string): GuideImage[] => s.src && s.page ? [{ src: s.src, page: s.page, caption }] : [];
/** « … la mission secondaire 75 … » → « s75 » (le guide s'affiche aussi dans la mission). */
const missionsIn = (how: string) => [...how.matchAll(/mission secondaire (\d+)/g)].map(m => `s${m[1]}`);
/** Page Poképédia d'un lieu (« Beau-Vert, 9e arrondissement » → Beau-Vert). */
const pageOf = (place: string) => place.split(',')[0];

export function zaGuides(): Guide[] {
  return Object.entries(ITEM_SPOTS).map(([item, list]) => {
    const ground = list.filter(s => !missionsIn(s.how).length || /^Dans|^Sur|^Derrière|^Entre|^À /.test(s.how));
    const given = list.filter(s => !ground.includes(s));
    const ms = [...new Set(list.flatMap(s => missionsIn(s.how)))];
    return {
      id: `za-objet-${item}`,
      title: item,
      items: [item],
      ...(ms.length ? { missions: ms } : {}),
      intro: [
        ground.length ? `${ground.length} endroit${ground.length > 1 ? 's' : ''} où ${ground.length > 1 ? 'en' : 'le'} ramasser dans Illumis${ground.some(s => /Moti-Voltige/.test(s.how)) ? ' (certains demandent le Moti-Voltige)' : ''}.` : '',
        given.length ? `En récompense : ${given.map(s => s.how.replace(/^Obtenu(e|s|es)? une fois la /, '').replace(/ (terminée|achevée)\.?$/, '')).join(' ; ')}.` : '',
        'Les photos montrent l’endroit exact.'
      ].filter(Boolean).join(' '),
      spots: [...ground, ...given].map(s => ({
        title: s.place, zone: s.zone, steps: [s.qty ? `${s.how} (${s.qty})` : s.how],
        images: shot(s, `${s.place} : ${item}.`)
      })),
      sources: [...new Set(list.map(s => pageOf(s.place)))].map(p => pkpPage(p.replace(/ /g, '_')))
    };
  });
}
