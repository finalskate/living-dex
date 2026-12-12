/* ==========================================================================
 * Guides pas à pas — Légendes Pokémon : Arceus (vérifiés le 12 décembre 2026)
 * --------------------------------------------------------------------------
 * Sources : Poképédia (pages Mission (Légendes Pokémon : Arceus), Pitris,
 * Rusti-Cité, Spiritomb, Zarbi ; texte source lu) ; Pokébip (cartes des
 * Flammes Étranges et des Zarbi : nombre par zone, cas difficiles) — ses
 * cartes sont à lui : on donne le lien, on ne copie pas les images.
 * Images : captures Poképédia (affichées depuis leur site, avec crédit).
 * Objets ramassés : pla-items.gen.json (scripts/fetch-item-spots.mjs).
 * ========================================================================== */

import spots from './pla-items.gen.json';
import { pkp, pkpPage, type Guide, type GuideImage } from './types';

const POKEBIP = 'https://www.pokebip.com/page/jeux-video/legendes-pokemon-arceus';

/** Récompenses de Pitris (Poképédia, page Rusti-Cité). */
const PITRIS: [number, string][] = [
  [5, 'Pierre Ovale'], [10, 'Super Bonbon'], [20, 'Graine Maîtrise'], [30, 'Pierre Nuit'], [40, 'Bonbon Exp. L'],
  [50, 'Fil de Liaison'], [60, 'Pierre Effort ×5'], [70, 'Tissu Fauche'], [80, 'Graine Maîtrise'], [90, 'Bonbon Exp. XL'], [100, 'Rocher Effort']
];

type Spot = { place: string; zone: string; how: string; qty?: string; src?: string; page?: string };
const ITEM_SPOTS = (spots as unknown as { spots: Record<string, Spot[]> }).spots;
const shot = (s: Spot, caption: string): GuideImage[] => s.src && s.page ? [{ src: s.src, page: s.page, caption }] : [];

export function plaGuides(): Guide[] {
  const guides: Guide[] = [
    {
      id: 'pla-flammes',
      title: 'Spiritomb : les 107 Flammes Étranges',
      forms: ['442'],
      missions: ['s22'],
      items: ['Pierre Nuit', 'Fil de Liaison', 'Tissu Fauche', 'Pierre Ovale'],
      intro: 'Mission secondaire 22. Pitris te donne la Clé de Voûte, seule à rendre les flammes visibles. Les 107 flammes trouvées, la 108e est aux Ruines Brumeuses, la nuit : Spiritomb apparaît. En chemin, Pitris donne une Pierre Nuit (30), un Fil de Liaison (50) et un Tissu Fauche (70).',
      spots: [
        {
          title: 'Rusti-Cité · Pitris et la Clé de Voûte',
          zone: 'jubilifevillage',
          when: 'Après la mission principale 7 (Hachécateur).',
          steps: [
            'Pitris t’arrête quand tu rentres au Logis et te parle d’une entité scellée dont les âmes se sont dispersées dans Hisui. Accepte : elle te donne la Clé de Voûte.',
            'Elle t’attend ensuite près de l’Aire de Pâturage : reviens la voir à chaque palier, elle te récompense selon le nombre de flammes rassemblées.',
            `Paliers : ${PITRIS.map(([n, r]) => `${n} → ${r}`).join(' ; ')}.`
          ],
          images: [
            pkp('a/a9', 'Rusti-Cité_Clé_de_Voûte_LPA.png', 'Rusti-Cité : là où Pitris donne la Clé de Voûte.'),
            pkp('a/a2', 'Pitris-LPA.jpg', 'Pitris.')
          ]
        },
        {
          title: 'Hisui · 107 flammes dans six lieux',
          steps: [
            'Rusti-Cité : 7. Plaines Obsidiennes, Marais Carmin, Côte Lazuli, Contrefort Couronné et Terres Immaculées : 20 chacun.',
            'Approche-toi d’une flamme violette et touche-la : elle entre dans la Clé de Voûte. Le compteur est dans la Clé de Voûte (sac).',
            'Trois flammes sont à l’abri : dans la grotte de l’Ancienne Carrière (Contrefort Couronné), dans le souterrain du Glacier Séracrawl (Terres Immaculées), et au 1er étage du Temple de Frimapic, dans la salle de la 2e énigme des statues.',
            'Pour les 107 positions, la carte de Pokébip met une étoile par flamme, zone par zone (lien ci-dessous).'
          ]
        },
        {
          title: 'Marais Carmin · Ruines Brumeuses, la nuit',
          zone: 'shroudedruins',
          when: 'Les 107 flammes rassemblées (Pitris te donne rendez-vous).',
          steps: [
            'Va aux Ruines Brumeuses à la nuit tombée : Pitris y garde la 108e flamme.',
            'Réponds-lui, ferme les yeux quand elle le demande : elle disparaît en laissant la dernière flamme. Mets-la dans la Clé de Voûte.',
            'Un Spiritomb sauvage apparaît : attrape-le. Il est agressif (il attaque dès qu’il te voit) : sauvegarde avant.'
          ]
        }
      ],
      hunt: [
        'Les flammes se voient de bien plus loin le soir et la nuit : cherche à ces heures-là.',
        'Monture Gueriaigle (vol plané) : beaucoup de flammes sont en hauteur ou sur des îlots.',
        'Spiritomb compte pour le Pokédex et pour ton living dex : la mission est la seule façon de l’avoir dans Arceus.'
      ],
      sources: [
        pkpPage('Mission_(Légendes_Pokémon_:_Arceus)'), pkpPage('Pitris'), pkpPage('Rusti-Cité'),
        { label: 'Pokébip : carte des 107 Flammes Étranges', url: `${POKEBIP}/localisations-flammes-etranges` },
        { label: 'Pokébip : missions secondaires (déblocage)', url: `${POKEBIP}/missions-secondaires` }
      ]
    },
    {
      id: 'pla-zarbi',
      title: 'Zarbi : les 28 lettres',
      forms: ['201'],
      intro: 'Les 28 Zarbi (A à Z, ? et !) sont fixes et immobiles, un par lettre, souvent en hauteur : sommet d’une tente, paroi d’un volcan, haut d’un pilier. Les attraper tous fait apparaître des Zarbi sauvages aux Ruines Bonvivre (Marais Carmin), pour les Barons et les chromatiques.',
      spots: [
        {
          title: 'Hisui · un Zarbi par lettre',
          steps: [
            'La fiche de Zarbi (Où le trouver) donne les zones où il y en a un.',
            'Sur place, cherche en hauteur et derrière les obstacles : un Zarbi ne bouge pas et ne fuit pas.',
            'Le Zarbidex (Pokédex) dit quelles lettres il te manque. Pour la position exacte de chaque lettre, la liste de Pokébip donne le lieu et l’endroit précis (lien ci-dessous).'
          ]
        }
      ],
      hunt: ['Un seul Zarbi suffit pour ton living dex. Les 28 servent au Zarbidex et à faire apparaître les Zarbi sauvages des Ruines Bonvivre.'],
      sources: [pkpPage('Zarbi'), { label: 'Pokébip : localisations des 28 Zarbi', url: `${POKEBIP}/localisations-zarbi` }]
    }
  ];

  // Objets du plan donnés à un endroit précis (photo Poképédia), hors Pitris (déjà dans le guide des flammes).
  for (const [item, list] of Object.entries(ITEM_SPOTS)) {
    const own = list.filter(s => !/Pitris/.test(s.how));
    if (!own.length) continue;
    guides.push({
      id: `pla-objet-${item}`,
      title: item,
      items: [item],
      intro: own.map(s => `${s.place} : ${s.how}`).join(' '),
      spots: own.map(s => ({ title: s.place, zone: s.zone, steps: [s.how], images: shot(s, `${s.place} : ${item}.`) })),
      sources: [...new Set(own.map(s => s.place))].map(p => pkpPage(p.replace(/ /g, '_')))
    });
  }
  return guides;
}
