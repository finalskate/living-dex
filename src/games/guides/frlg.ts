/* ==========================================================================
 * Guides pas à pas — Rouge Feu / Vert Feuille (vérifiés le 5 décembre 2026)
 * --------------------------------------------------------------------------
 * Sources : Poképédia (Pierre Lune, Mont Sélénite, Repaire Rocket, Manoir
 * Pokémon, Vallée Ruine, Parc Safari, Canyon Sesor ; texte source lu).
 * Taux du Parc Safari par zone : PokéAPI (encounters.gen.json), identiques
 * aux tableaux de Poképédia. Images : captures Poképédia.
 * ========================================================================== */

import { meanTries, pkp, pkpPage, type Guide } from './types';

type V = 'rouge-feu' | 'vert-feuille';

export function frlgGuides(v: V): Guide[] {
  const rf = v === 'rouge-feu';
  /** Insécateur (Rouge Feu) ou Scarabrute (Vert Feuille) : même place au Parc Safari. */
  const bug = rf ? { name: 'Insécateur', key: '123' } : { name: 'Scarabrute', key: '127' };
  return [
    {
      id: 'frlg-pierre-lune',
      title: 'Pierres Lune',
      items: ['Pierre Lune'],
      intro: 'Pas en vente. Cinq Pierres Lune sans compter les Mélofée sauvages : deux au Mont Sélénite, une au Repaire Rocket, une au Manoir Pokémon, une à l’Île 2. Aucune ne revient.',
      spots: [
        {
          title: 'Mont Sélénite · rez-de-chaussée (visible)',
          zone: 'mont-selenite',
          steps: [
            'Au rez-de-chaussée, va dans l’angle le plus au nord-ouest de la grotte.',
            'La Poké Ball est posée au sol, sur la partie sableuse : ramasse-la.'
          ],
          images: [pkp('1/16', 'Mont_Sélénite_Pierre_Lune_(2)_RFVF.png', 'Angle nord-ouest du rez-de-chaussée : la Poké Ball à gauche du héros.')]
        },
        {
          title: 'Mont Sélénite · 2e sous-sol (cachée)',
          zone: 'mont-selenite',
          steps: [
            'Au 2e sous-sol, va à l’est, près des fossiles.',
            'Suis le couloir jusqu’au bout de l’impasse : la pierre est cachée sur le rocher qui la ferme.',
            'Mets-toi face à ce rocher et appuie sur A.'
          ],
          images: [pkp('9/9f', 'Mont_Sélénite_Pierre_Lune_RFVF.png', 'Le bout de l’impasse : le héros face au rocher.')],
          check: 'Poképédia ne dit pas quelle échelle du rez-de-chaussée mène à cette partie du 2e sous-sol.'
        },
        {
          title: 'Repaire Rocket · niveau −2 (visible)',
          zone: 'celadopole',
          when: 'Repaire Rocket, sous le Casino de Céladopole.',
          steps: [
            'Descends au niveau −2 : l’étage aux flèches au sol.',
            'Une flèche te fait glisser jusqu’au premier obstacle ; une case jaune t’arrête.',
            'La Pierre Lune est à l’ouest de ce labyrinthe : aide-toi de la capture pour repérer la Poké Ball.'
          ],
          images: [pkp('3/30', 'Repaire_Rocket_Pierre_Lune_RFVF.png', 'Niveau −2 : flèches au sol, cases jaunes, et les Poké Balls.')],
          check: 'La capture montre l’endroit, pas le trajet complet dans les flèches.'
        },
        {
          title: 'Manoir Pokémon · rez-de-chaussée (cachée)',
          zone: 'manoir',
          steps: [
            'Dans le hall principal du rez-de-chaussée, passe à l’ouest des piliers (à gauche en entrant).',
            'La pierre est cachée dans le tas de rochers : mets-toi face aux rochers et appuie sur A.'
          ],
          images: [pkp('8/8f', 'Manoir_Pokémon_(Kanto)_Pierre_Lune_RFVF.png', 'Le tas de rochers à l’ouest des piliers.')]
        },
        {
          title: 'Île 2 · cadeau',
          zone: 'ile-2',
          when: 'Après avoir retrouvé Lostelle (Bois Baies).',
          steps: ['Le chef de la Salle de Jeux de l’Île 2 te la donne une fois Lostelle retrouvée.'],
          check: 'Une seule source (page Pierre Lune de Poképédia) : à confirmer en jeu.'
        }
      ],
      hunt: [
        'Objet caché : rien ne brille. Il faut être face à la bonne case et appuyer sur A (le Cherch’Objet aide, s’il est dans ton sac).',
        'Les Mélofée sauvages du Mont Sélénite en tiennent parfois une (Larcin la prend).'
      ],
      sources: [pkpPage('Pierre_Lune'), pkpPage('Mont_Sélénite'), pkpPage('Repaire_Rocket'), pkpPage('Manoir_Pokémon_(Kanto)')]
    },
    {
      id: 'frlg-pierre-soleil',
      title: 'Pierre Soleil (la seule du jeu)',
      items: ['Pierre Soleil'],
      intro: 'Une seule Pierre Soleil dans Rouge Feu / Vert Feuille, à la Vallée Ruine (Île 6). Il faut Force pour l’atteindre.',
      spots: [
        {
          title: 'Vallée Ruine · recoin sud-est',
          zone: 'vallee-ruine',
          when: 'Îles 4 à 7 ouvertes (Rubis rapporté) ; Force utilisable.',
          steps: [
            'Depuis l’Île 6, prends l’Agualcanal : la Vallée Ruine s’ouvre à son extrémité sud-ouest.',
            'Traverse la vallée jusqu’au recoin tout au sud-est.',
            'Pousse les rochers ronds avec Force pour dégager le passage : la Poké Ball est au milieu des rochers.'
          ],
          images: [
            pkp('f/f8', 'Vallée_Ruine_Pierresoleil_RFVF.png', 'Le recoin sud-est : la Poké Ball entre les rochers à pousser.'),
            pkp('6/65', 'Vallée_Ruine_RFVF.png', 'Vue d’ensemble de la Vallée Ruine (les rochers ronds se poussent avec Force).')
          ],
          check: 'L’ordre des rochers à pousser n’est pas décrit par Poképédia : regarde la vue d’ensemble avant d’y aller.'
        }
      ],
      hunt: ['Ne l’utilise que sur le Pokémon prévu par ton plan : il n’y en a pas d’autre.'],
      sources: [pkpPage('Pierre_Soleil'), pkpPage('Vallée_Ruine')]
    },
    {
      id: 'frlg-safari',
      title: 'Parc Safari : les rares',
      forms: ['113', '115', '128', bug.key],
      schema: rf ? 'safari-frlg-rf' : 'safari-frlg-vf',
      intro: `Chaque rare a SA zone à 4 % (environ ${meanTries(4)} rencontres) ; ailleurs, il est à 1 % ou absent. Va directement dans la bonne zone.`,
      spots: [
        {
          title: `Centre (en entrant) · ${bug.name} 4 %`,
          zone: 'parc-safari',
          steps: [`${bug.name} (niv. 23) : herbes du Centre, juste après le bâtiment d’entrée. Leveinard y est à 1 % seulement.`],
          images: [pkp('7/72', 'Safari_Entree_3G.png', 'Le Centre : l’entrée en bas, sorties au nord, à l’ouest et à l’est.')]
        },
        {
          title: 'Zone est · Kangourex 4 %',
          zone: 'parc-safari',
          steps: [`Sors du Centre par l’est. Kangourex (niv. 25) dans les herbes.${rf ? ' Insécateur y est à 1 %.' : ' Scarabrute y est à 1 %.'}`],
          images: [pkp('1/1f', 'Safari_Est_3G.png', 'Zone est.')]
        },
        {
          title: 'Zone nord · Leveinard 4 %',
          zone: 'parc-safari',
          steps: ['Sors du Centre par le nord. Leveinard (niv. 26) dans les herbes ; Tauros y est à 1 %.'],
          images: [pkp('9/9b', 'Safari_Nord_3G.png', 'Zone nord.')]
        },
        {
          title: 'Zone ouest · Tauros 4 %',
          zone: 'parc-safari',
          steps: [
            'Sors du Centre par l’ouest. Les hautes herbes sont dans le sud de la zone : Tauros (niv. 25) ; Kangourex y est à 1 %.',
            'C’est aussi là que se trouve la cabane secrète : CS Surf, et la Dent d’Or pour le gardien (CS Force).'
          ],
          images: [pkp('c/c5', 'Safari_Ouest_3G.png', 'Zone ouest, avec la cabane secrète.')]
        }
      ],
      hunt: [
        '500 ₽ l’entrée, 30 Safari Balls, un nombre de pas limité : pas de combat, on lance des Balls.',
        'Caillou : plus facile à attraper, mais il fuit plus. Appât : il fuit moins, mais il est plus dur à attraper (Poképédia).',
        'Tu peux revenir autant de fois que tu veux : à court de Balls ou de pas, ressors et repaie l’entrée.'
      ],
      sources: [pkpPage('Parc_Safari_(Kanto)'), { label: 'PokéAPI : rencontres de Rouge Feu / Vert Feuille', url: 'https://pokeapi.co/api/v2/location/kanto-safari-zone/' }]
    },
    {
      id: 'frlg-canyon-sesor',
      title: `Embrylex${rf ? ' et Airmure' : ''} (Canyon Sesor)`,
      forms: rf ? ['246', '227'] : ['246'],
      intro: `Canyon Sesor (Île 7), hautes herbes : Embrylex à 5 % (niv. 15 à 20)${rf ? ', Airmure à 5 % (niv. 30, Rouge Feu seulement)' : ''}. Environ ${meanTries(5)} rencontres chacun.`,
      spots: [
        {
          title: 'Canyon Sesor · hautes herbes',
          zone: 'canyon-sesor',
          when: 'Îles 4 à 7 ouvertes (Rubis rapporté).',
          steps: [
            'Île 7 → Entrée Canyon → Canyon Sesor.',
            `${rf ? 'Les deux sont' : 'Embrylex est'} dans les hautes herbes du canyon (pas de grotte, pas d’eau ici).`
          ],
          images: [pkp('4/44', 'Canyon_Sesor_RFVF.png', 'Vue d’ensemble du Canyon Sesor.')],
          check: 'Poképédia ne dit pas dans quelle partie du canyon ils sont plus fréquents : toutes les herbes se valent.'
        }
      ],
      hunt: ['Embrylex évolue en Ymphect au niv. 30, puis en Tyranocif au niv. 55.'],
      sources: [pkpPage('Canyon_Sesor')]
    }
  ];
}
