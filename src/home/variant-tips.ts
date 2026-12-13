/* ==========================================================================
 * home/variant-tips.ts — Onglet « Formes » : comment avoir chaque forme
 * --------------------------------------------------------------------------
 * Une fiche courte par espèce, rédigée d'après Poképédia (section « Formes »
 * de la page de l'espèce, localisations 8e et 9e générations, pages des objets
 * Miroir Sacré, Vase Scellé, Météorite, Boîte Zygarde, Rouleaux, Nectars),
 * vérifiée le 13/12/2026. On cite d'abord les jeux Switch (ceux qui vont
 * dans HOME), puis Pokémon GO.
 * ========================================================================== */

/** Lien vers la page Poképédia de l'espèce (source de la fiche). */
export const pokepediaUrl = (name: string) => `https://www.pokepedia.fr/${encodeURIComponent(name.replace(/ /g, '_'))}`;

const GENIES = 'Forme Totémique : le Miroir Sacré, à utiliser depuis le sac. Légendes Arceus : quête 94 « Les avatars de Hisui » (Penséa, une fois les pages Pokédex de Boréas, Fulguris, Démétéros et Amovénus complétées) ; Épée/Bouclier : vendeur des Bonnes Affaires à Old Chister (avec le génie dans l’équipe ou en boîte) ; Écarlate/Violet : enchères de Porto Marinada. Une forme par exemplaire : pour les deux, il en faut deux (deux jeux, ou un échange).';

const FLEURS = 'Légendes Z-A : les 5 couleurs à Illumis. Flabébé Rouge un peu partout ; Jaune sur l’Avenue Verte et au Canal des Saisons ; Blanche à Beau-Vert (3e) et au Parc Montprélasse ; Bleue à Beau-Vert (6e) et Maurouge (6e) ; Orange à Rosavilliers (8e) et Valcyan (8e). Floette : les 5 à Beau-Vert (5e) ; Florges Blanche et Bleue en zone sauvage n° 16. La couleur ne change pas en évoluant. Écarlate/Violet : Floette des 5 couleurs en Zone Nord n° 3.';

const CITROUILLES = 'Taille au hasard, fixée à la rencontre. Légendes Z-A : les 4 tailles de Pitrouille en zone sauvage n° 15 (le jeu dit Petite, Moyenne, Grande, Giga) ; Épée/Bouclier : Route 4, Miroir du Géant, Plateau de Kickenham. Banshitrouye garde la taille de son Pitrouille (évolution par échange).';

const DAIMS = 'Écarlate/Violet seulement : la forme suit la zone de Paldea. Printemps au sud (Zone Sud), Été à l’est (Zone Est, Zone Côtière), Automne à l’ouest (Zone Canyon), Hiver au nord (Zone Polaire, Mont Nappé). En équipe, il reprend la forme de la zone où tu lances le jeu : mets-le dans HOME dès qu’il a la bonne.';

/** Fiche par n° national. */
export const VARIANT_TIPS: Record<number, string> = {
  25: '« Sans casquette » : n’importe quel Pikachu. Les casquettes de Sacha ne viennent que de distributions terminées (Soleil/Lune et Ultra-Soleil/Ultra-Lune fin 2017, Épée/Bouclier en 2020 avec la Casquette Monde) : il ne reste que l’échange.',
  201: 'Légendes Arceus : les 28 sont cachés dans Hisui, et ils sont sur la carte de l’appli (Ma partie → Zarbi). Diamant Étincelant/Perle Scintillante : Ruines de Bonville.',
  386: 'Un Deoxys n’a qu’une forme à la fois, et HOME la garde. Écarlate/Violet : la Météorite s’achète aux enchères de Porto Marinada si un Deoxys est dans tes boîtes ; utilise-la jusqu’à la forme voulue. Pour avoir les 4 formes en même temps, il faut 4 Deoxys.',
  412: 'Légendes Arceus : les 3 capes à l’état sauvage. Plante dans les Plaines Obsidiennes ; Sable au Marais Carmin et au Contrefort Couronné ; Déchet sur la Côte Lazuli et aux Terres Immaculées. Ailleurs, Cheniti prend la cape du terrain de son dernier combat : herbe = Plante, grotte, sable ou eau = Sable, bâtiment = Déchet.',
  413: 'Légendes Arceus : les 3 capes à l’état sauvage, aux mêmes endroits que Cheniti (Plante : Plaines Obsidiennes ; Sable : Marais Carmin, Contrefort Couronné ; Déchet : Côte Lazuli, Terres Immaculées). Sinon, fais évoluer un Cheniti femelle : Cheniselle garde sa cape pour toujours.',
  422: 'La mer dépend du lieu de rencontre. Légendes Arceus : Orient sur la Côte Lazuli, Occident dans les Plaines Obsidiennes. Diamant Étincelant/Perle Scintillante : Occident à l’ouest (Route 205), Orient à l’est (Route 213). Écarlate/Violet : Occident au Lac Asrol et en Zone Ouest n° 2, Orient en Zone Sud n° 5. Épée/Bouclier : Orient seulement.',
  423: 'Fais évoluer un Sancoki de la bonne mer (il la garde). Sauvages : Légendes Arceus (Orient sur la Côte Lazuli, Occident dans les Plaines Obsidiennes) ; Écarlate/Violet (Orient en Zone Nord n° 1, Occident en Zone Nord n° 3) ; Diamant Étincelant/Perle Scintillante (Occident Routes 218 et 221, Orient Routes 222 et 224).',
  479: 'Un Motisma n’a qu’une forme à la fois, et HOME la garde : il en faut un par forme. Épée/Bouclier : les 5 formes vadrouillent sur la Mer Eau-Hisse (Terres Sauvages). Légendes Z-A, Extra Illumis : faille Motisma (5 étoiles, type Électrik), toutes les formes. Sinon, fais-le entrer dans un appareil (four, machine à laver, frigo, ventilateur, tondeuse) dans le jeu.',
  550: 'Rouge et Bleu : Épée/Bouclier (pêche, lacs des Terres Sauvages) ou Écarlate/Violet (Zone Ouest n° 1, près de la rivière). Blanc : Légendes Arceus (Côte Lazuli, Contrefort Couronné, Terres Immaculées) ou Écarlate/Violet, Le Masque Turquoise (lac de la Forêt Ternelle).',
  585: DAIMS,
  586: DAIMS,
  641: `Forme Avatar : Légendes Arceus (Terres Immaculées) ou Épée/Bouclier, Couronneige (Grand Antre Dynamax). ${GENIES}`,
  642: `Forme Avatar : Légendes Arceus (Côte Lazuli) ou Épée/Bouclier, Couronneige (Grand Antre Dynamax). ${GENIES}`,
  645: `Forme Avatar : Légendes Arceus (Plaines Obsidiennes, Île Rosa Rugosa) ou Épée/Bouclier, Couronneige (Grand Antre Dynamax). ${GENIES}`,
  666: 'Le motif ne change jamais. Légendes Z-A : Floraison à Illumis, Rivage avec le Pérégrain du Musée (mission secondaire 021), Verdure à Extra Illumis. Écarlate/Violet : Fantaisie ; un autre motif pendant 24 h avec une Carte postale envoyée depuis Pokémon GO (selon le pays d’origine). Pokémon GO : motifs selon la région du monde, transférables vers HOME. Poké Ball : seulement par HOME (anciennes distributions).',
  669: FLEURS,
  670: FLEURS,
  671: FLEURS,
  676: 'Légendes Z-A : Onraz, 6e arrondissement de Jaunemont (au nord de la zone sauvage n° 11), 500 ₽ la coupe. Cœur, Étoile et Diamant tout de suite ; les autres après les missions secondaires 047, 062 et 087. Depuis Z-A la coupe ne repousse plus et HOME la garde : un Couafarel par coupe (sauvages en zones 11, 19 et 20). Pokémon GO aussi (10 000 Poussières, 25 Bonbons ; coupes selon la région du monde).',
  710: CITROUILLES,
  711: CITROUILLES,
  718: 'Légendes Z-A : Zygarde Forme 10 % à la mission principale 042, puis Lysandre donne la Boîte Zygarde, qui change sa forme. Épée/Bouclier : Forme 50 % au Grand Antre Dynamax (Couronneige), Boîte Zygarde chez le vendeur des Bonnes Affaires d’Old Chister. Une forme par exemplaire : il en faut deux.',
  720: 'Légendes Z-A, Extra Illumis : Hoopa à la mission secondaire 196 « Le Djinn Déchaîné », qui donne aussi le Vase Scellé (à utiliser depuis le sac). Hoopa redevient Enchaîné au bout de 3 jours, ou quand on le ressort d’une boîte : dépose-le dans HOME juste après. Une forme par exemplaire : il en faut deux.',
  741: 'Écarlate/Violet : Pom-Pom en Zone Sud n° 1, Flamenco en Zone Sud n° 3, Hula en Zone Côtière (Institut Myrtille), Buyō à la Plaine des Glycines (Septentria). Ou change son style avec un Nectar (Rézo Cadoizo, après 3 badges).',
  745: 'Rocabot évolue au niveau 25 : Diurne de jour, Nocturne de nuit. Crépusculaire : un Rocabot au talent Tempo Perso, entre 19 h et 20 h (heure du jeu dans Écarlate/Violet, heure réelle dans Épée/Bouclier). Écarlate/Violet : les trois sauvages en Zone Nord n° 1. Épée/Bouclier : Route de l’Épreuve (Isolarmure).',
  774: 'La couleur du noyau est tirée au hasard et ne change pas. Écarlate/Violet, Institut Myrtille (Terra-Dôme : Zone Côtière, Zone Canyon, Zone Polaire…) : attrapes-en jusqu’à avoir les 7.',
  801: 'Forme normale : Légendes Z-A (Société Quazar). Couleur du Passé : cadeau de HOME quand tout le Pokédex national est enregistré, de Bulbizarre à Éthernatos, fabuleux compris.',
  849: 'Selon la nature de Toxizap quand il évolue. Aigüe : Bizarre, Brave, Docile, Foufou, Hardi, Jovial, Lâche, Malin, Malpoli, Mauvais, Naïf, Pressé, Rigide. Grave : Assuré, Calme, Discret, Doux, Gentil, Modeste, Prudent, Pudique, Relax, Sérieux, Solo, Timide. Toxizap : Épée/Bouclier (Routes 5 et 7), Écarlate/Violet (Zone Sud n° 4).',
  869: 'Fais évoluer Crèmy en lui donnant une sucrerie, puis tourne sur toi-même. De jour : horaire = Vanille, antihoraire = Ruby, horaire plus de 5 s = Caramel, antihoraire plus de 5 s = Mélange Ruby. De nuit : horaire = Matcha, antihoraire = Salé, horaire plus de 5 s = Citron, antihoraire plus de 5 s = Menthe. Entre 19 h et 20 h, antihoraire plus de 10 s = Tricolore. Crèmy : Épée/Bouclier (Route 4) ou Écarlate/Violet (Institut Myrtille). L’appli ne compte que les crèmes : n’importe quelle sucrerie.',
  892: 'Forme définitive, choisie à l’évolution de Wushours. Poing Final : Tour des Ténèbres, ou Rouleau des Ténèbres ; Mille Poings : Tour de l’Eau, ou Rouleau de l’Eau. Épée/Bouclier, Isolarmure : un seul Wushours (Dojo de la Maîtrise). Écarlate/Violet : Wushours en Zone Nord n° 2, rouleaux aux enchères de Porto Marinada.',
  893: 'Les deux formes viennent de distributions terminées (Épée/Bouclier, film « Les Secrets de la Jungle ») : il ne reste que l’échange.',
  901: 'Forme normale : Légendes Arceus, fais évoluer Ursaring avec un Bloc de Tourbe une nuit de pleine lune. Lune Vermeille : Écarlate/Violet, Le Masque Turquoise (Forêt Ternelle, nuits de brouillard), un seul par sauvegarde.',
  905: `Forme Avatar : Légendes Arceus (Marais Carmin). ${GENIES}`,
  925: 'Au hasard quand Compagnol évolue (niveau 25, en combat) : presque toujours Famille de Quatre, Famille de Trois 1 fois sur 100. Écarlate/Violet ; raids Téracristal aussi (Famille de Trois en 4 étoiles, de Quatre en 6 étoiles).',
  931: 'Le plumage est fixé. Écarlate/Violet : surtout Vert (dans les villes). Légendes Z-A, Extra Illumis : les 4 plumages dans les failles Tapatoès (type Normal, 1 étoile) ; le Blanc est le plus rare.',
  978: 'Écarlate/Violet : Lac Asrol, et les trois formes en raids Téracristal 5 étoiles. Légendes Z-A, Extra Illumis : les trois dans les failles de type Eau 4 étoiles (faille d’Oyacata).',
  982: 'Au hasard quand Insolourdo évolue (gagner un niveau en connaissant Hyperceuse) : presque toujours Double, Triple 1 fois sur 100. Écarlate/Violet (Insolourdo partout en Paldea).',
  999: 'Forme Coffre : Écarlate/Violet (Lac Asrol, Désert Rôtissable, Zone Sud n° 1…) ou Légendes Z-A (mission secondaire 122). Forme Marche : seulement dans Pokémon GO (un Sac de pièces, reçu en envoyant une Carte postale de GO vers Écarlate/Violet), puis transfert vers HOME.'
};
