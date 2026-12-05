/* ==========================================================================
 * Guides pas à pas — Let's Go Évoli (vérifiés le 5 décembre 2026)
 * --------------------------------------------------------------------------
 * Sources : Poképédia (pages Mont Sélénite, Safrania, Route 10, Route 14,
 * Combo Capture, Apparition rare ; texte source lu) ; Bulbapedia, page
 * « Catch Combo », pour la hausse d'apparition de l'espèce enchaînée.
 * Images : captures Poképédia (affichées depuis leur site).
 * ========================================================================== */

import { meanTries, pkp, pkpPage, type Guide } from './types';

export function lgpeGuides(): Guide[] {
  return [
    {
      id: 'lgpe-pierre-lune',
      title: 'Pierre Lune',
      items: ['Pierre Lune'],
      intro: 'Pas en vente. Trois Pierres Lune cachées : deux dans des cratères du Mont Sélénite, une chez la Copieuse à Safrania. Chacune revient 24 h après l’avoir ramassée.',
      spots: [
        {
          title: 'Mont Sélénite · 2e sous-sol, cratère nord',
          zone: 'mont-selenite',
          steps: [
            'Descends au 2e sous-sol (l’étage des fossiles et des sbires Rocket).',
            'Va au nord, au pied du plateau où une Pépite est posée (Poké Ball visible en haut).',
            'Le cratère est un rond creusé dans le sol, juste devant ce plateau : marche jusqu’en son centre et appuie sur A.'
          ],
          images: [pkp('e/e2', 'Mont_Sélénite_Pierre_Lune_2_LGPE.png', 'Le cratère nord : le plateau de la Pépite au-dessus, l’échelle à gauche.')]
        },
        {
          title: 'Mont Sélénite · 2e sous-sol, cratère sud',
          zone: 'mont-selenite',
          steps: [
            'Toujours au 2e sous-sol, va au sud, près du plateau du Super Bonbon (gardé par un sbire Rocket).',
            'Mets-toi au centre du cratère, en contrebas du plateau, et appuie sur A.'
          ],
          images: [pkp('5/58', 'Mont_Sélénite_Pierre_Lune_LGPE.jpg', 'Le cratère sud, en contrebas du plateau du sbire Rocket.')]
        },
        {
          title: 'Safrania · maison de la Copieuse',
          zone: 'safrania',
          when: 'Safrania ouverte (Thé donné au garde).',
          steps: [
            'Entre dans la maison de la Copieuse et va dans sa chambre (Mélofée, Mélodelfe, une Switch sur la table basse).',
            'La pierre est cachée au pied du lit, côté tête : entre le lit et le bureau à l’ordinateur.',
            'Place-toi là, face au lit, et appuie sur A.'
          ],
          images: [pkp('7/71', 'Safrania_Pierre_Lune_LGPE.png', 'Chambre de la Copieuse : le héros est entre le bureau et la tête du lit.')],
          check: 'Poképédia dit « cachée sur la face nord du lit » : la capture montre bien la tête du lit, côté bureau. L’étage de la chambre n’est pas précisé.'
        }
      ],
      hunt: [
        'Objet caché : rien ne brille au sol. Il faut se tenir pile au bon endroit.',
        'Les deux cratères comptent séparément : deux pierres le même jour au Mont Sélénite, puis encore deux 24 h plus tard.'
      ],
      sources: [pkpPage('Mont_Sélénite'), pkpPage('Safrania')]
    },
    {
      id: 'lgpe-scarabrute',
      title: 'Scarabrute (1 %)',
      forms: ['127'],
      intro: `Dans Let’s Go Évoli, Scarabrute n’apparaît que dans les hautes herbes des Routes 14 et 15, à 1 % (niv. 33 à 38) : environ ${meanTries(1)} apparitions pour en voir un. Insécateur, lui, est dans Let’s Go Pikachu.`,
      spots: [
        {
          title: 'Route 14 ou Route 15 · hautes herbes',
          zone: 'route-14',
          steps: [
            'Les Pokémon sont visibles dans les herbes. Reste au bord et regarde passer les apparitions : elles se renouvellent toutes seules.',
            'N’entre dans l’herbe que pour toucher un Scarabrute : toucher un autre Pokémon lance sa capture.',
            'Une fois le premier attrapé, si tu en veux d’autres : n’attrape plus que des Scarabrute (voir le combo ci-dessous).'
          ]
        }
      ],
      hunt: [
        'Le combo n’aide qu’APRÈS le premier : il augmente les apparitions de l’espèce enchaînée (Bulbapedia : une espèce à 1 % monte à environ 50 % au combo 31).',
        'Scarabrute n’est pas une « apparition rare » de Let’s Go (la liste de Poképédia ne le cite pas) : le multiplicateur des apparitions rares ne joue pas pour lui.',
        'Le combo se casse si tu attrapes une autre espèce ou si le Scarabrute s’enfuit ; fuir un autre Pokémon ou changer de route ne le casse pas.'
      ],
      sources: [pkpPage('Route_14_(Kanto)'), pkpPage('Route_15_(Kanto)'), pkpPage('Apparition_rare'), pkpPage('Combo_Capture'), { label: 'Bulbapedia : Catch Combo', url: 'https://bulbapedia.bulbagarden.net/wiki/Catch_Combo' }]
    },
    {
      id: 'lgpe-minidraco',
      title: 'Minidraco et Draco (Surf, Route 10)',
      forms: ['147', '148'],
      intro: `Route 10, sur l’eau seulement (Surf) : Minidraco à 4 % (environ ${meanTries(4)} apparitions), Draco à 1 %, niv. 18 à 23. Le combo de Minidraco fait monter ses apparitions très vite.`,
      spots: [
        {
          title: 'Route 10 · le canal',
          zone: 'route-10',
          when: 'TS Navigation (Surf).',
          steps: [
            'Va au Centre Pokémon de la Route 10 (à l’entrée de la Grotte Sombre).',
            'Mets-toi à l’eau dans le canal qui longe la route, à droite du Centre : c’est celui qui mène à la Centrale.',
            'Les Pokémon apparaissent à la surface de l’eau : touche seulement les Minidraco.',
            'Attrapes-en un, puis n’attrape que des Minidraco : le combo augmente ses apparitions, et un Draco à 1 % peut passer.'
          ],
          images: [pkp('9/93', 'Route_10_(Kanto)_LGPE.png', 'Route 10 : le Centre Pokémon, et le canal sur la droite.')]
        }
      ],
      hunt: [
        'Il te faut 3 Minidraco (un par case de la lignée, deux à faire évoluer). Chaque Draco attrapé remplace un Minidraco.',
        'Un Draco attrapé pendant un combo de Minidraco casse le combo (autre espèce). Garde-le pour la fin, ou accepte de recommencer le combo.',
        'Dracolosse apparaît aussi dans le ciel après la Ligue (apparition rare).'
      ],
      sources: [pkpPage('Route_10_(Kanto)'), pkpPage('Combo_Capture'), { label: 'Bulbapedia : Catch Combo', url: 'https://bulbapedia.bulbagarden.net/wiki/Catch_Combo' }]
    }
  ];
}
