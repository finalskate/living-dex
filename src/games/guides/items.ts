/* ==========================================================================
 * Guides pas à pas — objets d'évolution ramassés ou donnés à un endroit
 * précis, pour les jeux sans guide écrit à la main (Jaune, Cristal, X/Y,
 * ROSA, Soleil/Lune, USUL, DEPS, Épée/Bouclier, Écarlate/Violet ; vérifiés le
 * 13 décembre 2026).
 * --------------------------------------------------------------------------
 * Données : <jeu>-items.gen.json (scripts/fetch-item-spots.mjs), d'après la
 * section « Objets » des pages de lieux de Poképédia : où, comment, et la
 * capture de l'endroit (affichée depuis leur site, avec crédit). Les pages
 * d'Alola et de Paldea n'ont presque pas de captures : le guide donne alors le
 * texte seul (Paldea : l'endroit précis, que le sac n'a pas).
 * ========================================================================== */

import { G } from '../current';
import { pkpPage, type Guide, type GuideImage } from './types';
import vc1 from './vc1-items.gen.json';
import vc2 from './vc2-items.gen.json';
import xy from './xy-items.gen.json';
import oras from './oras-items.gen.json';
import sm from './sm-items.gen.json';
import usum from './usum-items.gen.json';
import bdsp from './bdsp-items.gen.json';
import swsh from './swsh-items.gen.json';
import sv from './sv-items.gen.json';

type Spot = { place: string; zone: string; how: string; qty?: string; hidden?: boolean; only?: string; pageTitle?: string; src?: string; page?: string };
type Spots = Record<string, Spot[]>;

const DATA: Record<string, Spots> = Object.fromEntries(
  Object.entries({ vc1, vc2, xy, oras, sm, usum, bdsp, swsh, sv }).map(([g, j]) => [g, (j as unknown as { spots: Spots }).spots])
);

/** Marque de version de Poképédia ({{sup|j}}…) → versions de l'appli. */
const ONLY: Record<string, string[]> = {
  j: ['jaune'], rb: ['rouge', 'bleu'], r: ['rouge'], b: ['bleu', 'bouclier'],
  ro: ['rubis'], sa: ['saphir'], de: ['diamant'], ps: ['perle'], e: ['epee', 'ecarlate'], v: ['violet']
};

/** Comment trouver un objet caché, selon le jeu. */
const HIDDEN: Record<string, string> = {
  swsh: 'Un petit scintillement au sol : approche-toi et appuie sur A.',
  default: 'Rien ne se voit : mets-toi face à l’endroit indiqué et appuie sur A.'
};

/** Donné par quelqu'un (plutôt que posé au sol) : « Donnée par… », « Offert… ». */
const isGift = (how: string) => /^(Donn|Offert|Obtenu|Échang|Parfois|Par |De la part|Tenu)/i.test(how);
/** Écarlate / Violet : objet tiré au hasard dans les points lumineux d'une zone. */
const isRandom = (how: string) => how.startsWith('Dans les points lumineux');

const shot = (s: Spot, caption: string): GuideImage[] => s.src && s.page ? [{ src: s.src, page: s.page, caption }] : [];

export function itemGuides(game: string): Guide[] {
  const spots = DATA[game];
  if (!spots) return [];
  const hidden = HIDDEN[game] || HIDDEN.default;
  const zones = new Set(G.D.ZONES.map(z => z.id));
  return Object.entries(spots).flatMap(([item, all]) => {
    // Zones absentes de la partie (extension pas achetée) : on ne les propose pas.
    const list = all.filter(s => (!s.only || ONLY[s.only]?.includes(G.version)) && zones.has(s.zone));
    if (!list.length) return [];
    const gifts = list.filter(s => isGift(s.how));
    const random = list.filter(s => !gifts.includes(s) && isRandom(s.how));
    const ground = list.filter(s => !gifts.includes(s) && !random.includes(s));
    const nHidden = ground.filter(s => s.hidden).length;
    const nPhotos = list.filter(s => s.src).length;
    const photos = nPhotos > 0;
    return [{
      id: `${game}-objet-${item}`,
      title: item,
      items: [item],
      intro: [
        ground.length ? `${ground.length} endroit${ground.length > 1 ? 's' : ''} où ${ground.length > 1 ? 'en' : 'le'} ramasser${nHidden ? ` (dont ${nHidden} caché${nHidden > 1 ? 's' : ''})` : ''}.` : '',
        gifts.length ? `${gifts.length > 1 ? `${gifts.length} personnes en donnent` : 'Une personne en donne'} : ${[...new Set(gifts.map(s => s.place.split(',')[0]))].join(', ')}.` : '',
        random.length ? `Il peut aussi sortir des points lumineux de ${random.length} zone${random.length > 1 ? 's' : ''} (au hasard).` : '',
        !photos ? '' : list.every(s => s.src) ? 'Les photos montrent l’endroit exact.'
          : `Photo de l’endroit pour ${nPhotos === 1 ? 'un seul' : nPhotos} d’entre eux.`
      ].filter(Boolean).join(' '),
      spots: [...ground, ...gifts, ...random].map(s => ({
        title: s.place,
        zone: s.zone,
        steps: [s.qty ? `${s.how} (${s.qty})` : s.how, ...(s.hidden ? [/cach/i.test(s.how) ? hidden : `Objet caché. ${hidden}`] : [])],
        images: shot(s, `${s.place} : ${item}.`)
      })),
      sources: [...new Set(list.map(s => s.pageTitle || s.place.split(',')[0]))].map(p => pkpPage(p.replace(/ /g, '_')))
    }];
  });
}
