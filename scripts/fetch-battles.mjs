/* ==========================================================================
 * fetch-battles.mjs — Grands combats (arènes, Conseil 4, Maître) → src/games/battles.gen.json
 * --------------------------------------------------------------------------
 * Source : Poképédia (wikitext des pages de personnages, modèle
 * « Tableau Dresseur ») : Pokémon, niveaux, types DU JEU (forme Méga, Alola…)
 * et attaques. Le type de chaque attaque vient de sa page Poképédia.
 * Rien n'est écrit de mémoire : si une page change de forme, le script
 * s'arrête et le dit, plutôt que d'inventer.
 *
 *   node scripts/fetch-battles.mjs
 *
 * Pour ajouter un jeu : une entrée dans BATTLES (page, section, jalon, zone).
 * ========================================================================== */

import { readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'src', 'games', 'battles.gen.json');
const API = 'https://www.pokepedia.fr/api.php';
const UA = { 'User-Agent': 'living-dex-battles (personal offline Pokédex app)' };

/** Code du jeu dans « Tableau Dresseur » (jeu=…) et combats à garder.
 *  `section` : texte du titre de section juste avant le tableau (sinon le 1er
 *  tableau du jeu sur la page, c'est-à-dire avant « Revanche »).
 *  `milestone` : jalon de l'appli que ce combat permet de cocher (ou qu'il précède).
 *  `zone` : où il a lieu (zone de l'appli).
 *  Sans `section`, on prend aussi la « Revanche » (équipe plus forte, après la Ligue).
 *  `cond` : texte du champ « condition » du tableau (« Mission principale 7 ») ;
 *  `all` : garder tous les tableaux trouvés (combat en plusieurs phases) ;
 *  `mission` : mission de l'appli (« p7 », « s89 ») où proposer ce combat ;
 *  `name` : nom affiché (« Aurel / Lucia » : le rival dépend du héros). */
const RIVAL_FRLG = 'Blue/Équipes dans Pokémon Rouge Feu et Vert Feuille';
const RIVAL_J = 'Blue/Équipes dans Pokémon Jaune';
const RIVAL_OAC = 'Silver (jeux vidéo)/Équipes dans Pokémon Or, Argent et Cristal';
const RIVAL_EB = 'Nabil/Équipes dans Pokémon Épée et Bouclier';
const EEVEE_J = 'Son Évoli évolue selon tes deux premiers combats contre lui : deux victoires → Voltali ; victoire au labo puis défaite (ou Route 22 évitée) → Pyroli ; défaite au labo → Aquali.';
const BATTLES = {
  pla: {
    code: 'LPA',
    versions: {},
    list: [
      { id: 'aurel-5', page: 'Aurel', name: 'Aurel / Lucia', cond: 'Mission principale 5', role: 'Rival, Corps des Chercheurs', milestone: 'kleavor', zone: 'jubilifevillage', mission: 'p5' },
      { id: 'nacchara-7', page: 'Nacchara', cond: 'Mission principale 7', role: 'Cheffe du Clan Perle', milestone: 'kleavor', zone: 'grandtreearena', mission: 'p7' },
      { id: 'aurel-8', page: 'Aurel', name: 'Aurel / Lucia', cond: 'Mission principale 8', role: 'Rival, Corps des Chercheurs', milestone: 'lilligant', zone: 'jubilifevillage', mission: 'p8' },
      { id: 'percupio-8', page: 'Percupio', cond: 'Mission principale 8', role: 'Marchand ambulant', milestone: 'lilligant', zone: 'solaceonruins', mission: 'p8' },
      { id: 'nacchara-10', page: 'Nacchara', cond: 'Mission principale 10', role: 'Cheffe du Clan Perle', milestone: 'arcanin', zone: 'beachsidecamp', mission: 'p10' },
      { id: 'adamantin-11', page: 'Adamantin', cond: 'Mission principale 11', role: 'Chef du Clan Diamant', milestone: 'electrode', zone: 'jubilifevillage', mission: 'p11' },
      { id: 'chammal-11', page: 'Chammal', cond: 'Mission principale 11', role: 'Gardien', milestone: 'electrode', mission: 'p11' },
      { id: 'aurel-12', page: 'Aurel', name: 'Aurel / Lucia', cond: 'Mission principale 12', role: 'Rival, Corps des Chercheurs', milestone: 'seracrawl', zone: 'jubilifevillage', mission: 'p12' },
      { id: 'cormier-17', page: 'Cormier', cond: 'Mission principale 17', role: 'Dirigeant du Groupe Galaxie', milestone: 'fin', zone: 'templeofsinnoh', mission: 'p17' },
      { id: 'cormier-25', page: 'Cormier', cond: 'Mission principale 25', role: 'Dirigeant du Groupe Galaxie', milestone: 'volo', mission: 'p25' },
      { id: 'percupio-fin', page: 'Percupio', name: 'Percupio', section: 'Temple de Sinnoh', all: true, role: 'Percupio, puis Giratina', milestone: 'volo', zone: 'templeofsinnoh', mission: 'p26' },
      { id: 'adamantin-89', page: 'Adamantin', cond: 'Mission secondaire 89', role: 'Chef du Clan Diamant', zone: 'lakevalor', mission: 's89' },
      { id: 'nacchara-90', page: 'Nacchara', cond: 'Mission secondaire 90', role: 'Cheffe du Clan Perle', zone: 'pearlsettlement', mission: 's90' },
      { id: 'adamantin-106', page: 'Adamantin', cond: 'Mission secondaire 106', role: 'Chef du Clan Diamant', mission: 's106' },
      { id: 'nacchara-107', page: 'Nacchara', cond: 'Mission secondaire 107', role: 'Cheffe du Clan Perle', zone: 'diamondsettlement', mission: 's107' }
    ]
  },
  // Z-A : pas de champ « condition » ; le titre de section dit où (8e arrondissement
  // de Beau-Vert = cour de l'Hôtel Z). Missions vérifiées dans leurs objectifs
  // (« Affrontez Inno dans la cour de l'Hôtel Z », « … match qualificatif contre Nivis »).
  // `starter` : un tableau par starter du joueur (Boro / Cety gardent les deux autres).
  // Rouge Feu / Vert Feuille : les revanches du Conseil 4 et de Blue ouvrent après le Saphir
  // (Réseau rétabli, Île 1). Rival : un tableau par starter du joueur (« pokémon-départ »).
  frlg: {
    code: 'RFVF',
    gen: 3,
    versions: {},
    starters: [1, 4, 7],
    rematchMilestone: 'saphir',
    rematchNote: 'Revanche : possible une fois le Saphir rapporté (Réseau rétabli sur l’Île 1).',
    list: [
      { id: 'rival-1', page: RIVAL_FRLG, name: 'Blue (rival)', section: 'Premier combat', starter: true, role: 'Rival, Laboratoire du Prof. Chen', milestone: 'depart', zone: 'bourg-palette' },
      { id: 'rival-2', page: RIVAL_FRLG, name: 'Blue (rival)', section: 'Deuxième combat', starter: true, role: 'Rival (facultatif si tu évites la Route 22)', milestone: 'roche', zone: 'route-22' },
      { id: 'pierre', page: 'Pierre (Kanto)', role: 'Champion d’Arène', milestone: 'roche', zone: 'argenta' },
      { id: 'rival-3', page: RIVAL_FRLG, name: 'Blue (rival)', section: 'Troisième combat', starter: true, role: 'Rival, Pont Pépite (nord d’Azuria)', milestone: 'cascade', zone: 'azuria' },
      { id: 'ondine', page: 'Ondine', role: 'Championne d’Arène', milestone: 'cascade', zone: 'azuria' },
      { id: 'rival-4', page: RIVAL_FRLG, name: 'Blue (rival)', section: 'Quatrième combat', starter: true, role: 'Rival, à bord de l’Océane', milestone: 'coupe', zone: 'carmin' },
      { id: 'major-bob', page: 'Major Bob', role: 'Champion d’Arène', milestone: 'foudre', zone: 'carmin' },
      { id: 'erika', page: 'Erika', role: 'Championne d’Arène', milestone: 'prisme', zone: 'celadopole' },
      { id: 'giovanni-repaire', page: 'Giovanni', name: 'Giovanni', section: 'Repaire Rocket', role: 'Chef de la Team Rocket', milestone: 'rocket', zone: 'celadopole' },
      { id: 'rival-5', page: RIVAL_FRLG, name: 'Blue (rival)', section: 'Cinquième combat', starter: true, role: 'Rival, Tour Pokémon', milestone: 'flute', zone: 'tour-pokemon' },
      { id: 'koga', page: 'Koga', role: 'Champion d’Arène', milestone: 'ame', zone: 'parmanie' },
      { id: 'rival-6', page: RIVAL_FRLG, name: 'Blue (rival)', section: 'Sixième combat', starter: true, role: 'Rival, Sylphe SARL', milestone: 'sylphe', zone: 'safrania' },
      { id: 'giovanni-sylphe', page: 'Giovanni', section: 'Safrania', role: 'Chef de la Team Rocket (Sylphe SARL)', milestone: 'sylphe', zone: 'safrania' },
      { id: 'morgane', page: 'Morgane', role: 'Championne d’Arène', milestone: 'marais', zone: 'safrania' },
      { id: 'auguste', page: 'Auguste', role: 'Champion d’Arène', milestone: 'volcan', zone: 'cramoisile' },
      { id: 'giovanni', page: 'Giovanni', section: 'Jadielle', role: 'Champion d’Arène', milestone: 'terre', zone: 'jadielle' },
      { id: 'rival-7', page: RIVAL_FRLG, name: 'Blue (rival)', section: 'Septième combat', starter: true, role: 'Rival, Route 22 (avant la Route Victoire)', milestone: 'ligue', zone: 'route-22' },
      { id: 'olga', page: 'Olga (Conseil 4)', role: 'Conseil 4 (1)', milestone: 'ligue', zone: 'plateau-indigo' },
      { id: 'aldo', page: 'Aldo', again: 'Deuxième combat', role: 'Conseil 4 (2)', milestone: 'ligue', zone: 'plateau-indigo' },
      { id: 'agatha', page: 'Agatha (Conseil 4)', again: 'Deuxième combat', role: 'Conseil 4 (3)', milestone: 'ligue', zone: 'plateau-indigo' },
      { id: 'peter', page: 'Peter', again: 'Deuxième combat', role: 'Conseil 4 (4)', milestone: 'ligue', zone: 'plateau-indigo' },
      { id: 'blue-maitre', page: RIVAL_FRLG, name: 'Blue', section: 'Première confrontation', starter: true, role: 'Maître de la Ligue', milestone: 'ligue', zone: 'plateau-indigo' },
      { id: 'blue-maitre', page: RIVAL_FRLG, name: 'Blue', section: 'Seconde confrontation', starter: true, rematch: true, role: 'Maître de la Ligue', milestone: 'ligue', zone: 'plateau-indigo' }
    ]
  },
  // Jaune : le rival a toujours Évoli ; son évolution (et le reste de l'équipe, dès la
  // Tour Pokémon) dépend des deux premiers combats : un tableau par évolution.
  vc1: {
    code: 'J',
    gen: 1,
    versions: {},
    list: [
      { id: 'rival-1', page: RIVAL_J, name: 'Blue (rival)', section: 'Premier combat', role: 'Rival, Laboratoire du Prof. Chen', note: EEVEE_J, milestone: 'depart', zone: 'bourg-palette' },
      { id: 'rival-2', page: RIVAL_J, name: 'Blue (rival)', section: 'Deuxième combat', role: 'Rival (facultatif si tu évites la Route 22)', note: EEVEE_J, milestone: 'roche', zone: 'route-22' },
      { id: 'pierre', page: 'Pierre (Kanto)', role: 'Champion d’Arène', milestone: 'roche', zone: 'argenta' },
      { id: 'rival-3', page: RIVAL_J, name: 'Blue (rival)', section: 'Troisième combat', role: 'Rival, Pont Pépite (nord d’Azuria)', milestone: 'cascade', zone: 'azuria' },
      { id: 'ondine', page: 'Ondine', role: 'Championne d’Arène', milestone: 'cascade', zone: 'azuria' },
      { id: 'rival-4', page: RIVAL_J, name: 'Blue (rival)', section: 'Quatrième combat', role: 'Rival, à bord de l’Océane', milestone: 'coupe', zone: 'carmin' },
      { id: 'major-bob', page: 'Major Bob', role: 'Champion d’Arène', milestone: 'foudre', zone: 'carmin' },
      { id: 'erika', page: 'Erika', role: 'Championne d’Arène', milestone: 'prisme', zone: 'celadopole' },
      { id: 'giovanni-repaire', page: 'Giovanni', section: 'Repaire Rocket', role: 'Chef de la Team Rocket', milestone: 'rocket', zone: 'celadopole' },
      { id: 'rival-5', page: RIVAL_J, name: 'Blue (rival)', section: 'Cinquième combat', all: true, role: 'Rival, Tour Pokémon', note: EEVEE_J, milestone: 'flute', zone: 'tour-pokemon' },
      { id: 'koga', page: 'Koga', role: 'Champion d’Arène', milestone: 'ame', zone: 'parmanie' },
      { id: 'rival-6', page: RIVAL_J, name: 'Blue (rival)', section: 'Sixième combat', all: true, role: 'Rival, Sylphe SARL', note: EEVEE_J, milestone: 'sylphe', zone: 'safrania' },
      { id: 'giovanni-sylphe', page: 'Giovanni', section: 'Safrania', role: 'Chef de la Team Rocket (Sylphe SARL)', milestone: 'sylphe', zone: 'safrania' },
      { id: 'morgane', page: 'Morgane', role: 'Championne d’Arène', milestone: 'marais', zone: 'safrania' },
      { id: 'auguste', page: 'Auguste', role: 'Champion d’Arène', milestone: 'volcan', zone: 'cramoisile' },
      { id: 'giovanni', page: 'Giovanni', section: 'Jadielle', role: 'Champion d’Arène', milestone: 'terre', zone: 'jadielle' },
      { id: 'rival-7', page: RIVAL_J, name: 'Blue (rival)', section: 'Septième combat', all: true, role: 'Rival, Route 22 (avant la Route Victoire)', note: EEVEE_J, milestone: 'ligue', zone: 'route-22' },
      { id: 'olga', page: 'Olga (Conseil 4)', role: 'Conseil 4 (1)', milestone: 'ligue', zone: 'plateau-indigo' },
      { id: 'aldo', page: 'Aldo', role: 'Conseil 4 (2)', milestone: 'ligue', zone: 'plateau-indigo' },
      { id: 'agatha', page: 'Agatha (Conseil 4)', role: 'Conseil 4 (3)', milestone: 'ligue', zone: 'plateau-indigo' },
      { id: 'peter', page: 'Peter', role: 'Conseil 4 (4)', milestone: 'ligue', zone: 'plateau-indigo' },
      { id: 'blue-maitre', page: RIVAL_J, name: 'Blue', section: 'Maître', all: true, role: 'Maître de la Ligue', note: EEVEE_J, milestone: 'ligue', zone: 'plateau-indigo' }
    ]
  },
  // Or, Argent, Cristal : mêmes équipes (code « O »). Silver a le starter fort contre le tien.
  // Les arènes de Kanto viennent après la Ligue (« Les 16 badges ») ; Red, au Mont Argenté,
  // n'a pas d'étape après lui : il reste proposé là-bas.
  vc2: {
    code: 'O',
    gen: 2,
    versions: {},
    starters: [152, 155, 158],
    list: [
      { id: 'silver-1', page: RIVAL_OAC, name: 'Silver (rival)', section: 'Ville Griotte', starter: true, role: 'Rival, en revenant de chez M. Pokémon', milestone: 'zephyr', zone: 'ville-griotte' },
      { id: 'albert', page: 'Albert (Johto)', role: 'Champion d’Arène', milestone: 'zephyr', zone: 'mauville' },
      { id: 'silver-2', page: RIVAL_OAC, name: 'Silver (rival)', section: 'Écorcia', starter: true, role: 'Rival, sortie d’Écorcia', milestone: 'essaim', zone: 'ecorcia' },
      { id: 'hector', page: 'Hector (Johto)', role: 'Champion d’Arène', milestone: 'essaim', zone: 'ecorcia' },
      { id: 'blanche', page: 'Blanche (Johto)', role: 'Championne d’Arène', milestone: 'plaine', zone: 'doublonville' },
      { id: 'silver-3', page: RIVAL_OAC, name: 'Silver (rival)', section: 'Tour Cendrée', starter: true, role: 'Rival, Tour Cendrée', milestone: 'brume', zone: 'tour-cendree' },
      { id: 'mortimer', page: 'Mortimer', role: 'Champion d’Arène', milestone: 'brume', zone: 'rosalia' },
      { id: 'chuck', page: 'Chuck', role: 'Champion d’Arène', milestone: 'choc', zone: 'irisia' },
      { id: 'jasmine', page: 'Jasmine', role: 'Championne d’Arène', milestone: 'mineral', zone: 'oliville' },
      { id: 'fredo', page: 'Frédo', role: 'Champion d’Arène', milestone: 'glacier', zone: 'acajou' },
      { id: 'silver-4', page: RIVAL_OAC, name: 'Silver (rival)', section: 'Souterrain de Doublonville', starter: true, role: 'Rival, souterrain de Doublonville (Tour Radio)', milestone: 'radio', zone: 'doublonville' },
      { id: 'sandra', page: 'Sandra (Johto)', role: 'Championne d’Arène', milestone: 'lever', zone: 'ebenelle' },
      { id: 'silver-5', page: RIVAL_OAC, name: 'Silver (rival)', section: 'Route Victoire', starter: true, role: 'Rival, Route Victoire', milestone: 'ligue', zone: 'route-victoire' },
      { id: 'clement', page: 'Clément', role: 'Conseil 4 (1)', milestone: 'ligue', zone: 'plateau-indigo' },
      { id: 'koga', page: 'Koga', role: 'Conseil 4 (2)', milestone: 'ligue', zone: 'plateau-indigo' },
      { id: 'aldo', page: 'Aldo', role: 'Conseil 4 (3)', milestone: 'ligue', zone: 'plateau-indigo' },
      { id: 'marion', page: 'Marion', role: 'Conseil 4 (4)', milestone: 'ligue', zone: 'plateau-indigo' },
      { id: 'peter', page: 'Peter', role: 'Maître de la Ligue', milestone: 'ligue', zone: 'plateau-indigo' },
      { id: 'silver-6', page: RIVAL_OAC, name: 'Silver (rival)', section: 'Mont Sélénite', starter: true, role: 'Rival, Mont Sélénite (Kanto)', open: true, milestone: 'kanto8', zone: 'mont-selenite' },
      { id: 'major-bob', page: 'Major Bob', role: 'Champion d’Arène (Kanto)', open: true, milestone: 'kanto8', zone: 'carmin' },
      { id: 'morgane', page: 'Morgane', role: 'Championne d’Arène (Kanto)', open: true, milestone: 'kanto8', zone: 'safrania' },
      { id: 'erika', page: 'Erika', role: 'Championne d’Arène (Kanto)', open: true, milestone: 'kanto8', zone: 'celadopole' },
      { id: 'jeannine', page: 'Jeannine', role: 'Championne d’Arène (Kanto)', open: true, milestone: 'kanto8', zone: 'parmanie' },
      { id: 'ondine', page: 'Ondine', role: 'Championne d’Arène (Kanto)', open: true, milestone: 'kanto8', zone: 'azuria' },
      { id: 'pierre', page: 'Pierre (Kanto)', role: 'Champion d’Arène (Kanto)', open: true, milestone: 'kanto8', zone: 'argenta' },
      { id: 'auguste', page: 'Auguste', role: 'Champion d’Arène (Kanto), dans une grotte des Îles Écume', open: true, milestone: 'kanto8', zone: 'iles-ecume' },
      { id: 'blue', page: 'Blue', role: 'Champion d’Arène (Kanto), le dernier', open: true, milestone: 'kanto8', zone: 'jadielle' },
      { id: 'silver-7', page: RIVAL_OAC, name: 'Silver (rival)', section: 'Plateau Indigo', starter: true, rematch: true, role: 'Rival, Plateau Indigo (lundi et mercredi)', milestone: 'ligue', zone: 'plateau-indigo' },
      { id: 'red', page: 'Red', role: 'Le plus fort : sommet du Mont Argenté', zone: 'mont-argente' }
    ]
  },
  // X / Y : Kalem et Serena ont les mêmes équipes (le rival est celui que tu n'as pas choisi),
  // avec le starter fort contre le tien. Le Conseil 4 se fait dans l'ordre qu'on veut.
  xy: {
    code: 'XY',
    gen: 6,
    versions: {},
    starters: [650, 653, 656],
    list: [
      { id: 'rival-2', page: 'Kalem', name: 'Kalem / Serena', section: 'Route 2', role: 'Rival, combat à deux avec Shauna', milestone: 'violette', zone: 'route-2' },
      { id: 'violette', page: 'Violette (Kalos)', role: 'Championne d’Arène', milestone: 'violette', zone: 'neuvartault' },
      { id: 'tierno-5', page: 'Tierno (jeux vidéo)', name: 'Tierno', section: 'Route 5', role: 'Ami', milestone: 'flute', zone: 'route-5' },
      { id: 'rival-7', page: 'Kalem', name: 'Kalem / Serena', section: 'Route 7', starter: true, role: 'Rival, Route 7', milestone: 'lino', zone: 'route-7' },
      { id: 'rival-grotte', page: 'Kalem', name: 'Kalem / Serena', section: 'Grotte Étincelante', starter: true, role: 'Rival, Grotte Étincelante', milestone: 'lino', zone: 'grotte-etincelante' },
      { id: 'lino', page: 'Lino', role: 'Champion d’Arène', milestone: 'lino', zone: 'relifac' },
      { id: 'cornelia', page: 'Cornélia', section: 'Arène de Yantreizh', role: 'Championne d’Arène', milestone: 'cornelia', zone: 'yantreizh' },
      { id: 'rival-tour', page: 'Kalem', name: 'Kalem / Serena', section: 'Tour Maîtrise', starter: true, role: 'Rival, Tour Maîtrise (avant la Méga-Évolution)', milestone: 'surf', zone: 'tour-maitrise' },
      { id: 'cornelia-tour', page: 'Cornélia', section: 'Tour Maîtrise', role: 'Son Lucario contre le tien, Méga-Évolution', milestone: 'surf', zone: 'tour-maitrise' },
      { id: 'rival-port', page: 'Kalem', name: 'Kalem / Serena', section: 'Port Tempères', starter: true, role: 'Rival, Port Tempères', milestone: 'amaro', zone: 'port-temperes' },
      { id: 'amaro', page: 'Amaro', role: 'Champion d’Arène', milestone: 'amaro', zone: 'port-temperes' },
      { id: 'lem', page: 'Lem', role: 'Champion d’Arène', milestone: 'lem', zone: 'illumis' },
      { id: 'rival-14', page: 'Kalem', name: 'Kalem / Serena', section: 'Route 14', starter: true, role: 'Rival, Route 14', milestone: 'valeriane', zone: 'route-14' },
      { id: 'rival-usine', page: 'Kalem', name: 'Kalem / Serena', section: 'Usine de Poké Balls', starter: true, role: 'Rival, Usine de Poké Balls (Team Flare)', milestone: 'valeriane', zone: 'romant' },
      { id: 'valeriane', page: 'Valériane', role: 'Championne d’Arène', milestone: 'valeriane', zone: 'romant' },
      { id: 'rival-flusselles', page: 'Kalem', name: 'Kalem / Serena', section: 'Flusselles', starter: true, role: 'Rival, Flusselles', milestone: 'astera', zone: 'flusselles' },
      { id: 'astera', page: 'Astera', role: 'Championne d’Arène', milestone: 'astera', zone: 'flusselles' },
      { id: 'lysandre-labos', page: 'Lysandre', section: 'Labos Lysandre', role: 'Chef de la Team Flare', milestone: 'flare', zone: 'labos-lysandre' },
      { id: 'xanthin', page: 'Xanthin', role: 'Scientifique de la Team Flare', milestone: 'flare', zone: 'labos-lysandre' },
      { id: 'rival-flare', page: 'Kalem', name: 'Kalem / Serena', section: 'Repaire Team Flare', starter: true, role: 'Rival, Repaire Team Flare', milestone: 'flare', zone: 'repaire-flare' },
      { id: 'lysandre-1', page: 'Lysandre', section: 'Repaire Team Flare', nth: 0, role: 'Chef de la Team Flare, 1er combat au Repaire', milestone: 'flare', zone: 'repaire-flare' },
      { id: 'lysandre-2', page: 'Lysandre', section: 'Repaire Team Flare', nth: 1, role: 'Chef de la Team Flare, dernier combat (salle de l’arme ultime)', milestone: 'flare', zone: 'repaire-flare' },
      { id: 'tierno-19', page: 'Tierno (jeux vidéo)', name: 'Tierno', section: 'Route 19', role: 'Ami', milestone: 'urup', zone: 'route-19' },
      { id: 'trovato-19', page: 'Trovato (jeux vidéo)', name: 'Trovato', section: 'Route 19', role: 'Ami', milestone: 'urup', zone: 'route-19' },
      { id: 'urup', page: 'Urup', role: 'Champion d’Arène', milestone: 'urup', zone: 'auffrac' },
      { id: 'rival-victoire', page: 'Kalem', name: 'Kalem / Serena', section: 'Route Victoire', starter: true, role: 'Rival, Route Victoire', milestone: 'ligue', zone: 'route-victoire' },
      { id: 'malva', page: 'Malva', section: 'Conseil 4', role: 'Conseil 4 (Feu)', milestone: 'ligue', zone: 'ligue' },
      { id: 'narcisse', page: 'Narcisse', section: 'Conseil 4', role: 'Conseil 4 (Eau)', milestone: 'ligue', zone: 'ligue' },
      { id: 'thymeo', page: 'Thyméo', section: 'Conseil 4', role: 'Conseil 4 (Acier)', milestone: 'ligue', zone: 'ligue' },
      { id: 'dracena', page: 'Dracéna', section: 'Conseil 4', role: 'Conseil 4 (Dragon)', milestone: 'ligue', zone: 'ligue' },
      { id: 'dianthea', page: 'Dianthéa', section: 'Ligue Pokémon', role: 'Maîtresse de la Ligue', milestone: 'ligue', zone: 'ligue' },
      { id: 'rival-batisques', page: 'Kalem', name: 'Kalem / Serena', section: 'Batisques', starter: true, rematch: true, role: 'Rival, Batisques (après la Ligue)', milestone: 'ligue', zone: 'batisques' }
    ]
  },
  // Rubis Oméga / Saphir Alpha : Brice et Flora ont les mêmes équipes (le rival est celui
  // que tu n'as pas choisi), starter fort contre le tien. La Team Magma est l'ennemie dans
  // Rubis Oméga, la Team Aqua dans Saphir Alpha. Conseil 4 et Maître plus forts après l'Épisode Delta.
  oras: {
    code: 'ROSA',
    gen: 6,
    versions: {},
    starters: [252, 255, 258],
    rematchMilestone: 'delta',
    rematchNote: 'Revanche : après l’Épisode Delta, avec des équipes plus fortes.',
    list: [
      { id: 'rival-103', page: 'Brice (Hoenn)', name: 'Brice / Flora', section: 'Route 103', starter: true, nth: 0, role: 'Rival, Route 103', milestone: 'roxanne', zone: 'route-103' },
      { id: 'roxanne', page: 'Roxanne', role: 'Championne d’Arène', milestone: 'roxanne', zone: 'merouville' },
      { id: 'bastien', page: 'Bastien (Champion)', role: 'Champion d’Arène', milestone: 'bastien', zone: 'myokara' },
      { id: 'rival-110', page: 'Brice (Hoenn)', name: 'Brice / Flora', section: 'Route 110', starter: true, role: 'Rival, Route 110', milestone: 'voltere', zone: 'route-110' },
      { id: 'timmy-lavandia', page: 'Timmy', name: 'Timmy', section: 'Lavandia', role: 'Timmy, devant l’Arène de Lavandia', milestone: 'voltere', zone: 'lavandia' },
      { id: 'voltere', page: 'Voltère', role: 'Champion d’Arène', milestone: 'voltere', zone: 'lavandia' },
      { id: 'rival-meteore', page: 'Brice (Hoenn)', name: 'Brice / Flora', section: 'Site Météore', starter: true, role: 'Rival, Site Météore', milestone: 'adriane', zone: 'site-meteore' },
      { id: 'max-chimnee', page: 'Max (Team Magma)', name: 'Max', section: 'Mont Chimnée', version: 'rubis', role: 'Chef de la Team Magma', milestone: 'adriane', zone: 'mont-chimnee' },
      { id: 'arthur-chimnee', page: 'Arthur (Team Aqua)', name: 'Arthur', section: 'Mont Chimnée', version: 'saphir', role: 'Chef de la Team Aqua', milestone: 'adriane', zone: 'mont-chimnee' },
      { id: 'adriane', page: 'Adriane', role: 'Championne d’Arène', milestone: 'adriane', zone: 'vermilava' },
      { id: 'norman', page: 'Norman', role: 'Champion d’Arène (ton père)', milestone: 'norman', zone: 'clementi' },
      { id: 'rival-119', page: 'Brice (Hoenn)', name: 'Brice / Flora', section: 'Route 119', starter: true, role: 'Rival, Route 119 (il te donne Vol)', milestone: 'alizee', zone: 'route-119' },
      { id: 'alizee', page: 'Alizée', role: 'Championne d’Arène', milestone: 'alizee', zone: 'cimetronelle' },
      { id: 'rival-nenucrique', page: 'Brice (Hoenn)', name: 'Brice / Flora', section: 'Nénucrique', starter: true, role: 'Rival, Nénucrique', milestone: 'levy', zone: 'nenucrique' },
      { id: 'courtney-memoria', page: 'Courtney', section: 'Mont Mémoria', version: 'rubis', role: 'Admin de la Team Magma', milestone: 'levy', zone: 'mont-memoria' },
      { id: 'matthieu-memoria', page: 'Matthieu', name: 'Matthieu', section: 'Mont Mémoria', version: 'saphir', role: 'Admin de la Team Aqua', milestone: 'levy', zone: 'mont-memoria' },
      { id: 'courtney-planque', page: 'Courtney', section: 'Planque Magma', version: 'rubis', role: 'Admin de la Team Magma', milestone: 'levy', zone: 'planque-magma' },
      { id: 'matthieu-planque', page: 'Matthieu', name: 'Matthieu', section: 'Planque Aqua', version: 'saphir', role: 'Admin de la Team Aqua', milestone: 'levy', zone: 'planque-aqua' },
      { id: 'levy-tatia', page: 'Lévy & Tatia', name: 'Lévy & Tatia', role: 'Champions d’Arène (combat à deux)', milestone: 'levy', zone: 'algatia' },
      { id: 'max-fondmer', page: 'Max (Team Magma)', name: 'Max', section: 'Caverne Fondmer', version: 'rubis', role: 'Chef de la Team Magma', milestone: 'primal', zone: 'caverne-fondmer' },
      { id: 'arthur-fondmer', page: 'Arthur (Team Aqua)', name: 'Arthur', section: 'Caverne Fondmer', version: 'saphir', role: 'Chef de la Team Aqua', milestone: 'primal', zone: 'caverne-fondmer' },
      { id: 'marc', page: 'Marc (Hoenn)', role: 'Champion d’Arène', milestone: 'marc', zone: 'atalanopolis' },
      { id: 'timmy-victoire', page: 'Timmy', name: 'Timmy', section: 'Route Victoire', role: 'Timmy, au bout de la Route Victoire', milestone: 'ligue', zone: 'route-victoire' },
      { id: 'damien', page: 'Damien (Conseil 4)', again: 'Après l', role: 'Conseil 4 (1)', milestone: 'ligue', zone: 'ligue' },
      { id: 'spectra', page: 'Spectra', again: 'Après l', role: 'Conseil 4 (2)', milestone: 'ligue', zone: 'ligue' },
      { id: 'glacia', page: 'Glacia', again: 'Après l', role: 'Conseil 4 (3)', milestone: 'ligue', zone: 'ligue' },
      { id: 'aragon', page: 'Aragon', again: 'Après l', role: 'Conseil 4 (4)', milestone: 'ligue', zone: 'ligue' },
      { id: 'pierre-rochard', page: 'Pierre Rochard (jeux vidéo)', name: 'Pierre Rochard', cond: 'Premier combat', role: 'Maître de la Ligue', milestone: 'ligue', zone: 'ligue' },
      { id: 'pierre-rochard', page: 'Pierre Rochard (jeux vidéo)', name: 'Pierre Rochard', cond: 'Après l\'Épisode Delta', rematch: true, role: 'Maître de la Ligue', milestone: 'ligue', zone: 'ligue' },
      { id: 'rival-103-fin', page: 'Brice (Hoenn)', name: 'Brice / Flora', section: 'Route 103', starter: true, nth: 1, rematch: true, rematchMilestone: 'ligue', note: 'Après la Ligue : un dernier duel là où tout a commencé (ni argent ni expérience).', role: 'Rival, Route 103', milestone: 'ligue', zone: 'route-103' }
    ]
  },
  // Soleil / Lune : Tili et le Prof. Euphorbe ont le starter fort contre le tien (Gladio
  // aussi au Mont Lanakila : son Silvallié porte la ROM qui bat ton starter). Le Conseil 4
  // et Euphorbe reviennent plus forts quand tu défends ton titre.
  sm: {
    code: 'SL',
    gen: 7,
    versions: {},
    starters: [722, 725, 728],
    rematchNote: 'Défense du titre : après être devenu Maître, équipes plus fortes.',
    list: [
      { id: 'tili-1', page: 'Tili (jeux vidéo)', name: 'Tili', section: 'première rencontre', starter: true, role: 'Ami et rival, Lili’i', milestone: 'altheo', zone: 'lilii' },
      { id: 'tili-2', page: 'Tili (jeux vidéo)', name: 'Tili', section: 'deuxième rencontre', starter: true, role: 'Ami et rival, Lili’i (fête du village)', milestone: 'altheo', zone: 'lilii' },
      { id: 'altheo', page: 'Althéo', section: 'Ekaeka', role: 'Capitaine, avant l’épreuve de la Grotte Verdoyante', milestone: 'altheo', zone: 'ekaeka' },
      { id: 'tili-3', page: 'Tili (jeux vidéo)', name: 'Tili', section: 'Route 3', starter: true, role: 'Ami et rival, Route 3', milestone: 'hala', zone: 'route-3' },
      { id: 'pectorius', page: 'Pectorius', section: 'Lili\'i', role: 'Doyen de Mele-Mele, Grand Défi', milestone: 'hala', zone: 'lilii' },
      { id: 'tili-ohana', page: 'Tili (jeux vidéo)', name: 'Tili', section: 'Ohana', starter: true, role: 'Ami et rival, Ohana', milestone: 'lana', zone: 'ohana' },
      { id: 'gladio-5', page: 'Gladio (jeux vidéo)', name: 'Gladio', section: 'Route 5', role: 'Team Skull (garde du corps)', milestone: 'lana', zone: 'route-5' },
      { id: 'nephie', page: 'Néphie (jeux vidéo)', name: 'Néphie', section: 'Colline Clapotis', role: 'Capitaine', milestone: 'lana', zone: 'colline-clapotis' },
      { id: 'kiawe', page: 'Kiawe (jeux vidéo)', name: 'Kiawe', section: 'Rue du Dôme Royal', role: 'Capitaine', milestone: 'kiawe', zone: 'rue-dome-royal' },
      { id: 'barbara', page: 'Barbara (jeux vidéo)', name: 'Barbara', section: 'Jungle Sombrefeuille', role: 'Capitaine', milestone: 'barbara', zone: 'jungle' },
      { id: 'alyxia', page: 'Alyxia', section: 'Ruines de l\'Éveil', role: 'Doyenne d’Akala, Grand Défi', milestone: 'alyxia', zone: 'ruines-eveil' },
      { id: 'tili-malie', page: 'Tili (jeux vidéo)', name: 'Tili', section: 'Malié', starter: true, role: 'Ami et rival, Malié', milestone: 'chrys', zone: 'malie' },
      { id: 'guzma-parc', page: 'Guzma', section: 'Parc de Malié', role: 'Chef de la Team Skull', milestone: 'chrys', zone: 'parc-malie' },
      { id: 'guzma-manoir', page: 'Guzma', section: 'Manoir Chelou', role: 'Chef de la Team Skull, Village Toko', milestone: 'danh', zone: 'village-toko' },
      { id: 'gladio-foyer', page: 'Gladio (jeux vidéo)', name: 'Gladio', section: 'Foyer Æther', role: 'Gladio, au Foyer Æther (Route 15)', milestone: 'danh', zone: 'route-15' },
      { id: 'danh', page: 'Danh', section: 'Malié', role: 'Doyen d’Ula-Ula, Grand Défi', milestone: 'danh', zone: 'malie' },
      { id: 'guzma-aether', page: 'Guzma', section: 'Paradis Æther', role: 'Chef de la Team Skull', milestone: 'poni', zone: 'paradis-aether' },
      { id: 'elsa-mina-aether', page: 'Elsa-Mina', section: 'Paradis Æther', role: 'Présidente de la Fondation Æther', milestone: 'poni', zone: 'paradis-aether' },
      { id: 'paulie', page: 'Paulie', section: 'Grand Canyon de Poni', role: 'Doyenne de Poni, Grand Défi', milestone: 'canyon', zone: 'canyon' },
      { id: 'elsa-mina-ultra', page: 'Elsa-Mina', section: 'Ultra-Dimension', role: 'Elsa-Mina, fusionnée avec Zéroïd (Ultra-Dimension)', milestone: 'canyon', zone: 'autel' },
      { id: 'tili-lanakila', page: 'Tili (jeux vidéo)', name: 'Tili', section: 'Mont Lanakila', starter: true, role: 'Ami et rival, Mont Lanakila', milestone: 'ligue', zone: 'lanakila' },
      { id: 'gladio-lanakila', page: 'Gladio (jeux vidéo)', name: 'Gladio', section: 'Mont Lanakila', starter: true, role: 'Gladio, Mont Lanakila (Silvallié et sa ROM)', milestone: 'ligue', zone: 'lanakila' },
      { id: 'pectorius-c4', page: 'Pectorius', section: 'Premier combat', again: 'Deuxième combat', role: 'Conseil 4 (Combat)', milestone: 'ligue', zone: 'ligue' },
      { id: 'alyxia-c4', page: 'Alyxia', section: 'Premier combat', again: 'Deuxième combat', role: 'Conseil 4 (Roche)', milestone: 'ligue', zone: 'ligue' },
      { id: 'margie-c4', page: 'Margie', again: 'Deuxième combat', role: 'Conseil 4 (Spectre)', milestone: 'ligue', zone: 'ligue' },
      { id: 'kahili-c4', page: 'Kahili', again: 'Deuxième combat', role: 'Conseil 4 (Vol)', milestone: 'ligue', zone: 'ligue' },
      { id: 'euphorbe', page: 'Euphorbe', name: 'Prof. Euphorbe', section: 'Combat pour le Titre', starter: true, role: 'Combat pour le titre de Maître', milestone: 'ligue', zone: 'ligue' },
      { id: 'euphorbe', page: 'Euphorbe', name: 'Prof. Euphorbe', section: 'Défense du Titre', starter: true, rematch: true, role: 'Défense du titre (un des challengers)', milestone: 'ligue', zone: 'ligue' }
    ]
  },
  // Ultra-Soleil / Ultra-Lune : Tili est le dernier adversaire de la Ligue (combat pour le
  // titre). Molène remplace Pectorius au Conseil 4. Après la Ligue, la Team Rainbow Rocket.
  usum: {
    code: 'USUL',
    gen: 7,
    versions: { us: 'ultra-soleil', ul: 'ultra-lune' },
    starters: [722, 725, 728],
    rematchNote: 'Défense du titre : après être devenu Maître, équipes plus fortes.',
    list: [
      { id: 'tili-1', page: 'Tili (jeux vidéo)', name: 'Tili', section: 'Route 1', starter: true, role: 'Ami et rival, Route 1', milestone: 'altheo', zone: 'route-1' },
      { id: 'tili-2', page: 'Tili (jeux vidéo)', name: 'Tili', section: 'Lili\'i', starter: true, role: 'Ami et rival, Lili’i (fête du village)', milestone: 'altheo', zone: 'lilii' },
      { id: 'altheo', page: 'Althéo', section: 'Ekaeka', role: 'Capitaine, avant l’épreuve de la Grotte Verdoyante', milestone: 'altheo', zone: 'ekaeka' },
      { id: 'tili-3', page: 'Tili (jeux vidéo)', name: 'Tili', section: 'Route 3', starter: true, role: 'Ami et rival, Route 3', milestone: 'hala', zone: 'route-3' },
      { id: 'pectorius', page: 'Pectorius', section: 'Lili\'i', role: 'Doyen de Mele-Mele, Grand Défi', milestone: 'hala', zone: 'lilii' },
      { id: 'tili-ohana', page: 'Tili (jeux vidéo)', name: 'Tili', section: 'Ohana', starter: true, role: 'Ami et rival, Ohana', milestone: 'lana', zone: 'ohana' },
      { id: 'gladio-5', page: 'Gladio (jeux vidéo)', name: 'Gladio', section: 'Route 5', role: 'Team Skull (garde du corps)', milestone: 'lana', zone: 'route-5' },
      { id: 'alyxia', page: 'Alyxia', section: 'Ruines de l\'Éveil', role: 'Doyenne d’Akala, Grand Défi', milestone: 'alyxia', zone: 'ruines-eveil' },
      { id: 'tili-malie', page: 'Tili (jeux vidéo)', name: 'Tili', section: 'Malié', starter: true, role: 'Ami et rival, Malié', milestone: 'chrys', zone: 'malie' },
      { id: 'guzma-parc', page: 'Guzma', section: 'Parc de Malié', role: 'Chef de la Team Skull', milestone: 'chrys', zone: 'parc-malie' },
      { id: 'guzma-manoir', page: 'Guzma', section: 'Manoir Chelou', role: 'Chef de la Team Skull, Village Toko', milestone: 'danh', zone: 'village-toko' },
      { id: 'gladio-foyer', page: 'Gladio (jeux vidéo)', name: 'Gladio', section: 'Foyer Æther', role: 'Gladio, au Foyer Æther (Route 15)', milestone: 'danh', zone: 'route-15' },
      { id: 'danh', page: 'Danh', section: 'Malié', role: 'Doyen d’Ula-Ula, Grand Défi', milestone: 'danh', zone: 'malie' },
      { id: 'guzma-aether', page: 'Guzma', section: 'Paradis Æther', role: 'Chef de la Team Skull', milestone: 'poni', zone: 'paradis-aether' },
      { id: 'elsa-mina-aether', page: 'Elsa-Mina', section: 'Paradis Æther', role: 'Présidente de la Fondation Æther', milestone: 'poni', zone: 'paradis-aether' },
      { id: 'paulie', page: 'Paulie', section: 'Île Noadkoko', role: 'Doyenne de Poni, Grand Défi', milestone: 'canyon', zone: 'ile-noadkoko' },
      { id: 'gladio-lanakila', page: 'Gladio (jeux vidéo)', name: 'Gladio', section: 'Mont Lanakila', starter: true, role: 'Gladio, Mont Lanakila (Silvallié et sa ROM)', milestone: 'ligue', zone: 'lanakila' },
      { id: 'molene-c4', page: 'Molène', again: 'Deuxième combat', role: 'Conseil 4 (Acier)', milestone: 'ligue', zone: 'ligue' },
      { id: 'alyxia-c4', page: 'Alyxia', section: 'Premier combat', again: 'Deuxième combat', role: 'Conseil 4 (Roche)', milestone: 'ligue', zone: 'ligue' },
      { id: 'margie-c4', page: 'Margie', again: 'Deuxième combat', role: 'Conseil 4 (Spectre)', milestone: 'ligue', zone: 'ligue' },
      { id: 'kahili-c4', page: 'Kahili', again: 'Deuxième combat', role: 'Conseil 4 (Vol)', milestone: 'ligue', zone: 'ligue' },
      { id: 'tili-ligue', page: 'Tili (jeux vidéo)', name: 'Tili', section: 'Ligue Pokémon', starter: true, nth: 0, role: 'Combat pour le titre de Maître', milestone: 'ligue', zone: 'ligue' },
      { id: 'tili-ligue', page: 'Tili (jeux vidéo)', name: 'Tili', section: 'Ligue Pokémon', starter: true, nth: 1, rematch: true, role: 'Défense du titre (un des challengers)', milestone: 'ligue', zone: 'ligue' },
      { id: 'giovanni-rr', page: 'Giovanni', name: 'Giovanni', section: 'USUL', role: 'Chef de la Team Rainbow Rocket (Château Rocket, Paradis Æther)', milestone: 'rocket', zone: 'paradis-aether' }
    ]
  },
  // Diamant Étincelant / Perle Scintillante : Louka a le starter fort contre le tien. Les
  // revanches (Champions d'Arène, Conseil 4, Cynthia, Louka) viennent avec le Pokédex National.
  bdsp: {
    code: 'DEPS',
    gen: 8,
    versions: {},
    starters: [387, 390, 393],
    rematchMilestone: 'national',
    rematchNote: 'Revanche : après la Ligue, une fois le Pokédex National obtenu (équipes niveau 60-80).',
    list: [
      { id: 'louka-202', page: 'Louka', section: 'Route 202', starter: true, role: 'Rival, Route 202', milestone: 'felicite', zone: 'route-202' },
      { id: 'louka-felicite', page: 'Louka', section: 'Féli-Cité', starter: true, role: 'Rival, Féli-Cité', milestone: 'charbon', zone: 'felicite' },
      { id: 'pierrick', page: 'Pierrick', role: 'Champion d’Arène', milestone: 'charbon', zone: 'charbourg' },
      { id: 'mars-eoliennes', page: 'Mars', section: 'Parc Éolien', role: 'Commandante de la Team Galaxie', milestone: 'foret', zone: 'eoliennes' },
      { id: 'jupiter-vestigion', page: 'Jupiter', section: 'Centre Galaxie de Vestigion', role: 'Commandante de la Team Galaxie', milestone: 'velo', zone: 'vestigion' },
      { id: 'flo', page: 'Flo', role: 'Championne d’Arène', milestone: 'foret', zone: 'vestigion' },
      { id: 'louka-voilaroc', page: 'Louka', section: 'Voilaroc', starter: true, role: 'Rival, Voilaroc', milestone: 'pave', zone: 'voilaroc' },
      { id: 'melina', page: 'Mélina', role: 'Championne d’Arène', milestone: 'pave', zone: 'voilaroc' },
      { id: 'lovis', page: 'Lovis', role: 'Champion d’Arène', milestone: 'palustre', zone: 'verchamps' },
      { id: 'kimera', page: 'Kiméra', role: 'Championne d’Arène', milestone: 'fantome', zone: 'unionpolis' },
      { id: 'charles', page: 'Charles (Champion)', role: 'Champion d’Arène', milestone: 'mine', zone: 'joliberges' },
      { id: 'saturne-lac', page: 'Saturne', section: 'Lac Courage', role: 'Commandant de la Team Galaxie', milestone: 'glacon', zone: 'lac-courage' },
      { id: 'mars-lac', page: 'Mars', section: 'Lac Vérité', role: 'Commandante de la Team Galaxie', milestone: 'glacon', zone: 'lac-verite' },
      { id: 'gladys', page: 'Gladys', role: 'Championne d’Arène', milestone: 'glacon', zone: 'frimapic' },
      { id: 'saturne-qg', page: 'Saturne', section: 'Centre Galaxie de Voilaroc', role: 'Commandant de la Team Galaxie, QG de Voilaroc', milestone: 'galaxie', zone: 'voilaroc' },
      { id: 'helio-qg', page: 'Hélio', section: 'Centre Galaxie de Voilaroc', role: 'Chef de la Team Galaxie, QG de Voilaroc', milestone: 'galaxie', zone: 'voilaroc' },
      { id: 'helio-colonnes', page: 'Hélio', section: 'Colonnes Lances', role: 'Chef de la Team Galaxie, Colonnes Lances', milestone: 'galaxie', zone: 'colonnes-lances' },
      { id: 'tanguy', page: 'Tanguy', cond: 'Premier combat', role: 'Champion d’Arène', milestone: 'phare', zone: 'rivamar' },
      { id: 'aaron', page: 'Aaron (Conseil 4)', again: 'Deuxième combat', role: 'Conseil 4 (1)', milestone: 'ligue', zone: 'ligue' },
      { id: 'terry', page: 'Terry (Conseil 4)', again: 'Deuxième combat', role: 'Conseil 4 (2)', milestone: 'ligue', zone: 'ligue' },
      { id: 'adrien', page: 'Adrien', cond: 'Premier combat', role: 'Conseil 4 (3)', milestone: 'ligue', zone: 'ligue' },
      { id: 'adrien', page: 'Adrien', cond: 'Revanche (avant le Mont Abrupt)', rematch: true, role: 'Conseil 4 (3)', milestone: 'ligue', zone: 'ligue' },
      { id: 'lucio', page: 'Lucio', again: 'Deuxième combat', role: 'Conseil 4 (4)', milestone: 'ligue', zone: 'ligue' },
      { id: 'cynthia', page: 'Cynthia', cond: 'Premier combat', role: 'Maîtresse de la Ligue', milestone: 'ligue', zone: 'ligue' },
      { id: 'cynthia', page: 'Cynthia', cond: 'Équipe intermédiaire', rematch: true, role: 'Maîtresse de la Ligue', milestone: 'ligue', zone: 'ligue' },
      { id: 'louka-littorella', page: 'Louka', section: 'Littorella', starter: true, nth: 0, rematch: true, role: 'Rival, Littorella (après la Ligue)', milestone: 'ligue', zone: 'littorella' }
    ]
  },
  // Épée / Bouclier : Nabil et Tarak ont le starter fort contre le tien. Deux arènes changent
  // selon la version (Faïza / Alistair, Chaz / Lona). Après le 8e badge, le Tournoi des
  // Médaillés puis le Tournoi des Champions à Winscor ; Shehroz interrompt la finale.
  swsh: {
    code: 'EB',
    gen: 8,
    versions: {},
    starters: [810, 813, 816],
    list: [
      { id: 'nabil-paddoxton', page: RIVAL_EB, name: 'Nabil', section: 'Paddoxton', starter: true, role: 'Rival, Paddoxton', milestone: 'sauvages', zone: 'paddoxton' },
      { id: 'nabil-2', page: RIVAL_EB, name: 'Nabil', section: 'Route 2', starter: true, role: 'Rival, Route 2', milestone: 'sauvages', zone: 'route-2' },
      { id: 'nabil-motorby', page: RIVAL_EB, name: 'Nabil', section: 'Motorby', starter: true, role: 'Rival, gare de Motorby', milestone: 'b1', zone: 'motorby' },
      { id: 'rosemary-motorby', page: 'Rosemary', section: 'Motorby', role: 'Rivale, cérémonie d’ouverture', milestone: 'b1', zone: 'motorby' },
      { id: 'travis-mine', page: 'Travis', section: 'Mine de Galar', role: 'Rival, Mine de Galar', milestone: 'b1', zone: 'mine-galar' },
      { id: 'percy', page: 'Percy', role: 'Champion d’Arène', milestone: 'b1', zone: 'greenbury' },
      { id: 'nabil-5', page: RIVAL_EB, name: 'Nabil', section: 'Route 5', starter: true, role: 'Rival, Route 5', milestone: 'b2', zone: 'route-5' },
      { id: 'travis-mine2', page: 'Travis', section: 'Mine de Galar n°2', role: 'Rival, Mine de Galar n° 2', milestone: 'b2', zone: 'mine-galar-2' },
      { id: 'donna', page: 'Donna', role: 'Championne d’Arène', milestone: 'b2', zone: 'skifford' },
      { id: 'kabu', page: 'Kabu', role: 'Champion d’Arène', milestone: 'b3', zone: 'motorby' },
      { id: 'nabil-chister', page: RIVAL_EB, name: 'Nabil', section: 'Old Chister', starter: true, role: 'Rival, Old Chister', milestone: 'b4', zone: 'old-chister' },
      { id: 'travis-chister', page: 'Travis', section: 'Old Chister', role: 'Rival, Old Chister', milestone: 'b4', zone: 'old-chister' },
      { id: 'faiza', page: 'Faïza', version: 'epee', role: 'Championne d’Arène (Épée)', milestone: 'b4', zone: 'old-chister' },
      { id: 'alistair', page: 'Alistair', version: 'bouclier', role: 'Champion d’Arène (Bouclier)', milestone: 'b4', zone: 'old-chister' },
      { id: 'sally', page: 'Sally', section: 'Stade de Corrifey', role: 'Championne d’Arène', milestone: 'b5', zone: 'corrifey' },
      { id: 'nabil-7', page: RIVAL_EB, name: 'Nabil', section: 'Route 7', starter: true, role: 'Rival, Route 7', milestone: 'b6', zone: 'route-7' },
      { id: 'chaz', page: 'Chaz (Galar)', version: 'epee', role: 'Champion d’Arène (Épée)', milestone: 'b6', zone: 'ludester' },
      { id: 'lona', page: 'Lona', version: 'bouclier', role: 'Championne d’Arène (Bouclier)', milestone: 'b6', zone: 'ludester' },
      { id: 'nabil-ludester', page: RIVAL_EB, name: 'Nabil', section: 'Ludester', starter: true, role: 'Rival, Ludester', milestone: 'b7', zone: 'ludester' },
      { id: 'rosemary-9', page: 'Rosemary', section: 'Route 9', role: 'Rivale, Route 9 (tunnel de Smashings)', milestone: 'b7', zone: 'route-9' },
      { id: 'peterson', page: 'Peterson', role: 'Champion d’Arène', milestone: 'b7', zone: 'smashings' },
      { id: 'roy', page: 'Roy', role: 'Champion d’Arène', milestone: 'b8', zone: 'kickenham' },
      { id: 'rosemary-medailles', page: 'Rosemary', section: 'Tournoi des Médaillés', role: 'Tournoi des Médaillés (demi-finale)', milestone: 'ligue', zone: 'winscor' },
      { id: 'nabil-medailles', page: RIVAL_EB, name: 'Nabil', section: 'Tournoi des Médaillés', starter: true, role: 'Tournoi des Médaillés (finale)', milestone: 'ligue', zone: 'winscor' },
      { id: 'donna-champions', page: 'Donna', section: 'Tournoi des Champions', role: 'Tournoi des Champions (1er tour)', milestone: 'ligue', zone: 'winscor' },
      { id: 'faiza-champions', page: 'Faïza', section: 'Tournoi des Champions', version: 'epee', role: 'Tournoi des Champions (demi-finale)', milestone: 'ligue', zone: 'winscor' },
      { id: 'alistair-champions', page: 'Alistair', section: 'Tournoi des Champions', version: 'bouclier', role: 'Tournoi des Champions (demi-finale)', milestone: 'ligue', zone: 'winscor' },
      { id: 'roy-champions', page: 'Roy', section: 'Tournoi des Champions', role: 'Tournoi des Champions (finale)', milestone: 'ligue', zone: 'winscor' },
      { id: 'shehroz', page: 'Shehroz', name: 'Shehroz', role: 'Président de la Ligue, sommet de la Tour Rose (avant Éthernatos)', milestone: 'ligue', zone: 'winscor' },
      { id: 'tarak', page: 'Tarak', section: 'Match Ultime', starter: true, role: 'Maître de Galar, Match Ultime', milestone: 'ligue', zone: 'winscor' },
      { id: 'nabil-sleepwood', page: RIVAL_EB, name: 'Nabil', section: 'Forêt de Sleepwood', starter: true, rematch: true, role: 'Rival, Forêt de Sleepwood (après la Ligue)', milestone: 'ligue', zone: 'foret-sleepwood' }
    ]
  },
  // Écarlate / Violet : les arènes se font dans l'ordre qu'on veut (`open` : proposées dans leur
  // ville à tout moment ; l'étape « Ne badge » suit l'ordre conseillé). Menzi a le starter fort
  // contre le tien. Revanches des Champions d'Arène après la fin de l'histoire.
  sv: {
    code: 'EV',
    gen: 9,
    versions: {},
    starters: [906, 909, 912],
    rematchMilestone: 'zero',
    rematchNote: 'Revanche : après la fin de l’histoire, dans son Arène (équipe niveau 65).',
    list: [
      { id: 'menzi-1', page: 'Menzi', section: 'Cuchalaga', starter: true, role: 'Rivale, Cuchalaga (premier duel)', milestone: 'depart', zone: 'cabopoco' },
      { id: 'pepper-1', page: 'Pepper', section: 'Route de Cuchalaga', nth: 0, role: 'Pepper, Route de Cuchalaga', milestone: 'depart', zone: 'pocopath' },
      { id: 'menzi-2', page: 'Menzi', section: 'Zone Sud n° 1', starter: true, role: 'Rivale, Zone Sud n° 1', milestone: 'depart', zone: 'southprovinceareaone' },
      { id: 'era', page: 'Éra', role: 'Championne d’Arène (Insecte), Sevaro', open: true, milestone: 'b1', zone: 'cortondo' },
      { id: 'colza', page: 'Colza', role: 'Champion d’Arène (Plante), Cuencia', open: true, milestone: 'b2', zone: 'artazon' },
      { id: 'menzi-3', page: 'Menzi', section: 'Avant le troisième Badge', starter: true, role: 'Rivale, avant le 3e badge', milestone: 'b3' },
      { id: 'mashynn', page: 'Mashynn', role: 'Championne d’Arène (Électrik), Levalendura', open: true, milestone: 'b3', zone: 'levincia' },
      { id: 'kombu', page: 'Kombu', role: 'Champion d’Arène (Eau), Jarramanca', open: true, milestone: 'b4', zone: 'cascarrafa' },
      { id: 'okuba', page: 'Okuba', section: 'Combat d\'Arène', role: 'Champion d’Arène (Normal), Mezclamora', open: true, milestone: 'b5', zone: 'medali' },
      { id: 'okuba', page: 'Okuba', section: 'Mezclamora', rematch: true, role: 'Champion d’Arène (Normal), Mezclamora', open: true, milestone: 'b5', zone: 'medali' },
      { id: 'menzi-6', page: 'Menzi', section: 'Après le cinquième Badge', starter: true, role: 'Rivale, après le 5e badge', milestone: 'b6' },
      { id: 'laim', page: 'Laïm', role: 'Championne d’Arène (Spectre), Frigao', open: true, milestone: 'b6', zone: 'montenevera' },
      { id: 'menzi-7', page: 'Menzi', section: 'Avant le septième Badge', starter: true, role: 'Rivale, avant le 7e badge', milestone: 'b7' },
      { id: 'grusha', page: 'Grusha', role: 'Champion d’Arène (Glace), Mont Nappé', open: true, milestone: 'b7', zone: 'glaseadomountain' },
      { id: 'tully', page: 'Tully', role: 'Championne d’Arène (Psy), Alforneira', open: true, milestone: 'b8', zone: 'alfornada' },
      { id: 'cayenn', page: 'Cayenn', section: 'Ligue Pokémon', role: 'Conseil 4 (Sol)', milestone: 'ligue', zone: 'pokemonleague' },
      { id: 'popi', page: 'Popi', section: 'Ligue Pokémon', role: 'Conseil 4 (Acier)', milestone: 'ligue', zone: 'pokemonleague' },
      { id: 'okuba-c4', page: 'Okuba', section: 'Ligue Pokémon', role: 'Conseil 4 (Vol)', milestone: 'ligue', zone: 'pokemonleague' },
      { id: 'hassa', page: 'Hassa', section: 'Ligue Pokémon', role: 'Conseil 4 (Dragon)', milestone: 'ligue', zone: 'pokemonleague' },
      { id: 'alisma', page: 'Alisma', section: 'Ligue Pokémon', role: 'Maîtresse de la Ligue (Présidente)', milestone: 'ligue', zone: 'pokemonleague' },
      { id: 'menzi-maitre', page: 'Menzi', section: 'Mesaledo', starter: true, role: 'Menzi, Maîtresse : le duel promis, devant l’Académie', milestone: 'ligue', zone: 'mesagoza' },
      { id: 'pepper-2', page: 'Pepper', section: 'Route de Cuchalaga', nth: 1, role: 'Pepper, Route de Cuchalaga (avant la Zone Zéro)', milestone: 'zero', zone: 'pocopath' }
    ]
  },
  za: {
    code: 'LPZA',
    versions: {},
    starters: [152, 498, 158],
    list: [
      { id: 'boro-3', page: 'Boro', name: 'Boro / Cety', section: 'Beau-Vert (1<sup>er</sup> combat)', starter: true, role: 'Team MZ', zone: 'hotelz', mission: 'p3' },
      { id: 'inno-7', page: 'Inno', section: 'Beau-Vert (1<sup>er</sup> combat)', role: 'Team MZ', zone: 'hotelz', mission: 'p7' },
      { id: 'rudi-8', page: 'Rudi', section: '5<sup>e</sup> arrondissement de Beau-Vert', role: 'Team MZ', mission: 'p8' },
      { id: 'boro-10', page: 'Boro', name: 'Boro / Cety', section: 'Beau-Vert (2<sup>e</sup> combat)', starter: true, role: 'Team MZ', zone: 'hotelz', mission: 'p10' },
      { id: 'musquat-10', page: 'Musquat', name: 'Musquat', section: 'Match qualificatif', role: 'Match qualificatif (passage au rang F) · société Quazar', mission: 'p10' },
      { id: 'inno-14', page: 'Inno', section: 'Beau-Vert (2<sup>e</sup> combat)', role: 'Team MZ', zone: 'hotelz', mission: 'p14' },
      { id: 'narica-14', page: 'Narica', name: 'Narica', section: 'Match qualificatif', role: 'Match qualificatif (passage au rang E) · Digi-Z4P', mission: 'p14' },
      { id: 'albia-19', page: 'Albia', name: 'Albia', section: 'Égouts d\'Illumis', role: 'Poings de la Justice', zone: 'egouts', mission: 'p19' },
      { id: 'narica-19', page: 'Narica', name: 'Narica', section: 'Bâti-Racines', role: 'Revanche · Digi-Z4P', mission: 'p19' },
      { id: 'nivis-19', page: 'Nivis', name: 'Nivis', section: 'Match qualificatif', role: 'Match qualificatif (passage au rang D) · Poings de la Justice', mission: 'p19' },
      { id: 'gypso-20', page: 'Gypso', section: '4<sup>e</sup> arrondissement de Valcyan', role: 'Clan Dérouillard', mission: 'p20' },
      { id: 'corvault-24', page: 'Corvault', section: 'Match qualificatif', role: 'Match qualificatif (passage au rang C) · Clan Dérouillard', mission: 'p24' },
      { id: 'rudi-25', page: 'Rudi', section: '4<sup>e</sup> arrondissement de Beau-Vert', role: 'Team MZ', mission: 'p25' },
      { id: 'inno-25', page: 'Inno', section: '4<sup>e</sup> arrondissement de Beau-Vert', role: 'Team MZ', mission: 'p25' },
      { id: 'narica-30', page: 'Narica', name: 'Narica', section: 'Le Crésus', role: 'Grands Jeux de Violine, 1er tour', mission: 'p30' },
      { id: 'nivis-30', page: 'Nivis', name: 'Nivis', section: 'Le Crésus', role: 'Grands Jeux de Violine, 2e tour', mission: 'p30' },
      { id: 'corvault-30', page: 'Corvault', section: 'Le Crésus', role: 'Grands Jeux de Violine, demi-finale', mission: 'p30' },
      { id: 'violine-30', page: 'Violine', section: 'Match qualificatif', role: 'Match qualificatif (passage au rang B), finale des Grands Jeux · FRIM', mission: 'p30' },
      { id: 'cendro-35', page: 'Cendro', section: 'Match qualificatif', role: 'Match qualificatif (passage au rang A) · Néo Team Flare', mission: 'p35' },
      { id: 'boro-36', page: 'Boro', name: 'Boro / Cety', section: 'Place Centrale', starter: true, role: 'Match qualificatif du rang A · Team MZ', mission: 'p36' },
      { id: 'l-42', page: 'Lysandre', name: 'L', role: 'Lysandre, devant l’Hôtel Z', zone: 'hotelz', mission: 'p42' },
      { id: 'albia-118', page: 'Albia', name: 'Albia', section: 'Dojo de la Justice', role: 'Poings de la Justice', mission: 's118' },
      { id: 'cornelia-e1', page: 'Cornélia', name: 'Cornélia', section: 'Agence Dérouillard', role: 'Avec la Méga-Évolution', mission: 'e1' },
      { id: 'delphie-e2', page: 'Delphie', section: '8<sup>e</sup> arrondissement de Beau-Vert', role: 'Combat avec Albia, cour de l’Hôtel Z · FRIM', zone: 'hotelz', mission: 'e2' },
      { id: 'violine-184', page: 'Violine', section: 'S184', role: 'Extra bataille contre la FRIM', mission: 's184' },
      { id: 'cornelia-197', page: 'Cornélia', name: 'Cornélia', section: 'Hôtel Z', role: 'Lucario contre Lucario : seulement un Lucario, Hôtel Z', mission: 's197' }
    ],
    // Pokémon Méga-Ferox : liste (et niveau) de la page Méga-Évolution, types de la page
    // de chaque Méga (« Méga-Altaria »). Mission vérifiée : son titre (« Flagadoss
    // Méga-Ferox ») ou ses objectifs nomment le Pokémon.
    ferox: {
      page: 'Méga-Évolution',
      mission: {
        Absol: 'p9', Flagadoss: 'p11', 'Camérupt': 'p12', Empiflor: 'p13', Dardargnan: 'p16', 'Brutalibré': 'p17', Branette: 'p18',
        Mysdibule: 'p21', Golgopathe: 'p22', Pharamp: 'p23', Momartik: 'p27', Altaria: 'p28', Florizarre: 'p29',
        Dracolosse: 'p32', Tyranocif: 'p33', Staross: 'p34',
        'Absol Z': 'e1', 'Étouraptor': 'e3', Nigirigon: 'e6', Mistigrix: 'e8', Heatran: 'e9', Darkrai: 'e11', Rayquaza: 'e12', Zeraora: 's203'
      }
    }
  },
  lgpe: {
    code: 'LGPE',
    versions: { lgp: 'pikachu', lge: 'evoli' },
    list: [
      { id: 'pierre', page: 'Pierre (Kanto)', role: 'Champion d’Arène', milestone: 'roche', zone: 'argenta' },
      { id: 'ondine', page: 'Ondine', role: 'Championne d’Arène', milestone: 'cascade', zone: 'azuria' },
      { id: 'major-bob', page: 'Major Bob', role: 'Champion d’Arène', milestone: 'foudre', zone: 'carmin' },
      { id: 'erika', page: 'Erika', role: 'Championne d’Arène', milestone: 'prisme', zone: 'celadopole' },
      { id: 'giovanni-repaire', page: 'Giovanni', section: 'Repaire Rocket', role: 'Chef de la Team Rocket', milestone: 'envol', zone: 'celadopole' },
      { id: 'giovanni-sylphe', page: 'Giovanni', section: 'Safrania', role: 'Chef de la Team Rocket (Sylphe SARL)', milestone: 'sylphe', zone: 'safrania' },
      { id: 'koga', page: 'Koga', role: 'Champion d’Arène', milestone: 'terre', zone: 'parmanie' },
      { id: 'morgane', page: 'Morgane', role: 'Championne d’Arène', milestone: 'terre', zone: 'safrania' },
      { id: 'auguste', page: 'Auguste', role: 'Champion d’Arène', milestone: 'terre', zone: 'cramoisile' },
      { id: 'giovanni', page: 'Giovanni', section: 'Jadielle', role: 'Champion d’Arène', milestone: 'terre', zone: 'jadielle' },
      { id: 'olga', page: 'Olga (Conseil 4)', role: 'Conseil 4 (1)', milestone: 'ligue', zone: 'plateau-indigo' },
      { id: 'aldo', page: 'Aldo', role: 'Conseil 4 (2)', milestone: 'ligue', zone: 'plateau-indigo' },
      { id: 'agatha', page: 'Agatha (Conseil 4)', role: 'Conseil 4 (3)', milestone: 'ligue', zone: 'plateau-indigo' },
      { id: 'peter', page: 'Peter', role: 'Conseil 4 (4)', milestone: 'ligue', zone: 'plateau-indigo' },
      { id: 'trace', page: 'Trace', section: 'Plateau Indigo', role: 'Maître de la Ligue', milestone: 'ligue', zone: 'plateau-indigo' }
    ]
  }
};

const TYPE_ID = {
  normal: 'normal', feu: 'feu', eau: 'eau', plante: 'plante', 'électrik': 'electrik', glace: 'glace',
  combat: 'combat', poison: 'poison', sol: 'sol', vol: 'vol', psy: 'psy', insecte: 'insecte',
  roche: 'roche', spectre: 'spectre', dragon: 'dragon', 'ténèbres': 'tenebres', acier: 'acier', 'fée': 'fee'
};
/** Starters (n° du Pokédex national) et leurs lignées. Chaque jeu dit les siens (`starters`). */
const STARTER_LINES = {
  1: ['Bulbizarre', 'Herbizarre', 'Florizarre'],
  4: ['Salamèche', 'Reptincel', 'Dracaufeu'],
  7: ['Carapuce', 'Carabaffe', 'Tortank'],
  152: ['Germignon', 'Macronium', 'Méganium'],
  155: ['Héricendre', 'Feurisson', 'Typhlosion'],
  498: ['Gruikui', 'Grotichon', 'Roitiflam'],
  158: ['Kaiminus', 'Crocrodil', 'Aligatueur'],
  650: ['Marisson', 'Boguérisse', 'Blindépique'],
  653: ['Feunnec', 'Roussil', 'Goupelin'],
  656: ['Grenousse', 'Croâporal', 'Amphinobi'],
  252: ['Arcko', 'Massko', 'Jungko'],
  255: ['Poussifeu', 'Galifeu', 'Braségali'],
  258: ['Gobou', 'Flobio', 'Laggron'],
  722: ['Brindibou', 'Efflèche', 'Archéduc'],
  725: ['Flamiaou', 'Matoufeu', 'Félinferno'],
  728: ['Otaquin', 'Otarlette', 'Oratoria'],
  387: ['Tortipouss', 'Boskara', 'Torterra'],
  390: ['Ouisticram', 'Chimpenfeu', 'Simiabraz'],
  393: ['Tiplouf', 'Prinplouf', 'Pingoléon'],
  810: ['Ouistempo', 'Badabouin', 'Gorythmic'],
  813: ['Flambino', 'Lapyro', 'Pyrobut'],
  816: ['Larméléon', 'Arrozard', 'Lézargus'],
  906: ['Poussacha', 'Matourgeon', 'Miascarade'],
  909: ['Chochodile', 'Crocogril', 'Flâmigator'],
  912: ['Coiffeton', 'Canarbello', 'Palmaval']
};

const ORDINAL = { première: 1, deuxième: 2, troisième: 3, quatrième: 4, cinquième: 5, sixième: 6, septième: 7, huitième: 8 };
/**
 * Type d'une attaque dans un jeu ancien. Poképédia le note dans « type-diff »
 * (Morsure : « Type [[Normal]] dans la [[première génération]] », Tornade : « … avant la
 * [[deuxième génération]] »). Les attaques Fée (Charme, Doux Baiser…) étaient Normal avant
 * la 6e génération, sans que la page le dise.
 */
function typeAt(page, now, gen, code) {
  const d = page.match(/\|\s*type-diff\s*=([^\n]*)/)?.[1] || '';
  // « Type [[Normal (type)|Normal]] avant {{jeu|LPZA}} » : changé dans Z-A (le plus récent).
  const before = d.match(/\[\[(?:[^\]|]+\|)?([^\]|]+)\]\][^[{]*?avant {{jeu\|(\w+)}}/i);
  if (before) {
    if (before[2].toUpperCase() !== 'LPZA') throw new Error(`type-diff : jeu ${before[2]} à ranger (${d})`);
    return code === 'LPZA' ? now : typeId(before[1]);
  }
  for (const m of d.matchAll(/\[\[(?:[^\]|]+\|)?([^\]|]+)\]\][^[]*?(dans la|avant la) \[\[(\S+) génération\]\]/gi)) {
    const g = ORDINAL[m[3].toLowerCase()];
    if (!g) throw new Error(`type-diff illisible : ${d}`);
    if (m[2].toLowerCase() === 'dans la' ? gen === g : gen < g) return typeId(m[1]);
  }
  if (d.trim() && !/(dans|avant) la \[\[\S+ génération\]\]/i.test(d)) throw new Error(`type-diff illisible : ${d}`);
  return now === 'fee' && gen < 6 ? 'normal' : now;
}

const typeId = (t) => {
  const id = TYPE_ID[(t || '').trim().toLowerCase()];
  if (!id) throw new Error(`type inconnu : « ${t} »`);
  return id;
};

/** Contenu de plusieurs pages (redirections suivies), 50 par requête. */
async function pages(titles) {
  const out = {};
  for (let i = 0; i < titles.length; i += 50) {
    const batch = titles.slice(i, i + 50);
    const bad = batch.filter(t => t.includes("|")); if (bad.length) throw new Error(`titre invalide : ${bad.join(" ; ")}`);
    const url = `${API}?action=query&prop=revisions&rvprop=content&rvslots=main&redirects=1&format=json&formatversion=2&titles=${encodeURIComponent(batch.join('|'))}`;
    const res = await fetch(url, { headers: UA });
    if (!res.ok) throw new Error(`Poképédia ${res.status}`);
    const j = await res.json();
    if (!j.query) throw new Error(`réponse inattendue : ${JSON.stringify(j).slice(0, 300)}`);
    const norm = Object.fromEntries((j.query.normalized || []).map(n => [n.from, n.to]));
    const red = Object.fromEntries((j.query.redirects || []).map(r => [r.from, r.to]));
    const byTitle = Object.fromEntries((j.query.pages || []).map(p => [p.title, p.revisions?.[0]?.slots?.main?.content]));
    for (const t of batch) {
      const n = norm[t] ?? t;
      out[t] = byTitle[red[n] ?? n];
    }
    await new Promise(r => setTimeout(r, 300));
  }
  return out;
}

/** Tableaux « Tableau Dresseur » d'un jeu, avec le titre de section qui les précède. */
function tables(text, code) {
  const out = [];
  const re = /{{Tableau Dresseur([\s\S]*?)\n}}/g;
  let m, end = 0;
  while ((m = re.exec(text))) {
    const body = m[1];
    const field = (k) => { const x = body.match(new RegExp(`\\|\\s*${k}\\s*=([^\\n]*)`)); return x ? x[1].trim() : ''; };
    // Texte juste avant le tableau (Gladio : « Si le Pokémon de départ choisi est [[Brindibou]] : »).
    const before = text.slice(end, m.index);
    end = m.index + m[0].length;
    if (field('jeu').toUpperCase() !== code) continue;
    const heads = text.slice(0, m.index).split('\n').filter(l => /^=+[^=]/.test(l));
    out.push({ field, before, section: heads[heads.length - 1] || '' });
  }
  return out;
}

/** Nom du dresseur : « [[Champion]]<br>Pierre<br>[[Fichier:…|Badge Roche]] » → « Pierre »,
 *  « Nacchara<br>du Clan Perle » → « Nacchara » (titre, image du badge et complément enlevés). */
const trainerName = (s) => {
  let parts = s.split(/<br\s*\/?>/i).map(p => p.trim()).filter(p => p && !/Fichier:/i.test(p) && !/^[a-zé]/.test(clean(p)));
  if (parts.length > 1) parts = parts.filter(p => !/^\[\[[^\]]*\]\]$/.test(p) && !/^(Champion(ne)?|Boss|Conseil 4|Maître|Rival)$/.test(clean(p)));
  return clean(parts[0] || s).replace(/ (du|de la|le|la) .*$/, '');
};

/** Forme régionale écrite dans le nom (« Feunard d'Alola », « Ponyta de Galar »). */
const REGIONAL = / (?:d'|de )(Alola|Galar|Hisui|Paldea)$/;

const clean = (s) => s.replace(/{{!}}/g, '|').replace(/<br\s*\/?>/gi, ' ').replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, '$1').replace(/'''?/g, '').replace(/\s+/g, ' ').trim();

/**
 * Pokémon Méga-Ferox (Z-A) : tableau « Pokémon Méga-Ferox » de la page Méga-Évolution
 * (nom, niveau), types de la page de chaque Méga. La mission est vérifiée dans
 * missions.gen.json : son titre (« Flagadoss Méga-Ferox ») ou ses objectifs nomment
 * le Pokémon (Absol, mission 9 : son titre ne le dit pas, d'où l'exception).
 */
async function ferox(conf) {
  const page = (await pages([conf.page]))[conf.page];
  const sec = page?.match(/==== Pokémon Méga-Ferox ====([\s\S]*?)\n=== /);
  if (!sec) throw new Error('Méga-Ferox : section « Pokémon Méga-Ferox » introuvable');
  const rows = [...sec[1].matchAll(/\[\[Méga-([^\]|]+)\]\]\s*\n\|\s*(\d+)/g)].map(m => ({ name: m[1].trim(), level: Number(m[2]) }));
  const missing = Object.keys(conf.mission).filter(n => !rows.some(r => r.name === n));
  const extra = rows.filter(r => !conf.mission[r.name]).map(r => r.name);
  if (missing.length || extra.length) throw new Error(`Méga-Ferox : liste changée (absents : ${missing.join(', ') || '-'} ; nouveaux : ${extra.join(', ') || '-'})`);
  const ms = JSON.parse(await readFile(join(ROOT, 'src', 'games', 'missions.gen.json'), 'utf8')).games.za;
  const kinds = { p: 'main', e: 'extra', s: 'side' };
  for (const r of rows) {
    const id = conf.mission[r.name];
    const m = ms[kinds[id[0]]].find(x => x.n === Number(id.slice(1)));
    const base = r.name.replace(/ Z$/, '');
    if (!m) throw new Error(`Méga-Ferox ${r.name} : mission ${id} introuvable`);
    if (r.name !== 'Absol' && m.title !== `${base} Méga-Ferox` && !m.objectives.some(o => o.includes(base))) throw new Error(`Méga-Ferox ${r.name} : la mission ${id} « ${m.title} » ne le nomme pas`);
  }
  const txt = await pages(rows.map(r => `Méga-${r.name}`));
  return rows.map(r => {
    const t = txt[`Méga-${r.name}`];
    const ty = [1, 2].map(n => (t?.match(new RegExp(`\\|\\s*type${n}\\s*=([^\\n|]*)`)) || [])[1]?.trim()).filter(Boolean);
    if (!ty.length) throw new Error(`types introuvables : Méga-${r.name}`);
    return {
      id: `ferox-${r.name.toLowerCase().replace(/\s+/g, '-')}`, name: `${r.name} Méga-Ferox`, role: 'Pokémon Méga-Ferox',
      mission: conf.mission[r.name],
      note: 'Méga-Ferox : les attaques normales lui font peu de dégâts, les attaques + beaucoup plus. Le vaincre donne sa Méga-Gemme.',
      team: [{ name: r.name.replace(/ Z$/, ''), form: r.name.endsWith(' Z') ? 'Méga Z' : 'Méga', level: r.level, types: ty.map(typeId), moves: [] }]
    };
  });
}

async function main() {
  const result = { source: 'Poképédia (pokepedia.fr), modèle « Tableau Dresseur »', generated: new Date().toISOString().slice(0, 10), games: {} };
  for (const [game, conf] of Object.entries(BATTLES)) {
    const txt = await pages([...new Set(conf.list.map(b => b.page))]);
    const battles = [];
    const moves = new Set();
    /** Page Poképédia de chaque attaque (nom affiché → page). */
    const pageOf = {};
    for (const b of conf.list) {
      const t = txt[b.page];
      if (!t) throw new Error(`page introuvable : ${b.page}`);
      const all = tables(t, conf.code);
      const picked = b.cond || b.section;
      let found = b.cond ? all.filter(x => x.field('condition').replace(/[«»"]/g, '').includes(b.cond))
        : b.section ? all.filter(x => x.section.includes(b.section)) : all.slice(0, 1);
      if (b.cond) found = found.slice(0, 1);
      // Revanche (après la Ligue) : le 1er tableau sous un titre « Revanche » (ou `again` : « Deuxième combat »).
      const againRe = new RegExp(b.again || 'revanche', 'i');
      const again = picked && !b.again ? [] : all.filter(x => againRe.test(x.section)).slice(0, 1).map(x => ({ ...x, rematch: true }));
      if (b.again && !again.length) throw new Error(`${b.id} : pas de tableau sous « ${b.again} »`);
      if (b.rematch) found = found.map(x => ({ ...x, rematch: true }));
      // Deux tableaux pour un même combat = un par version (condition lgp / lge), sauf combat en plusieurs phases.
      // `nth` : le n-ième tableau de la section (X / Y : deux combats contre Lysandre au Repaire).
      if (b.nth != null && b.starter) found = found.filter((x, i, a) => a.slice(0, i).filter(y => y.field('pokémon-départ') === x.field('pokémon-départ')).length === b.nth);
      else if (b.nth != null) found = found.slice(b.nth, b.nth + 1);
      else if (b.section && !b.all && !b.starter) found = found.filter((x, i, a) => x.field('type-condition') ? a.findIndex(y => y.field('type-condition') === x.field('type-condition')) === i : i === 0);
      if (!found.length) throw new Error(`aucun tableau ${conf.code} pour ${b.id} (${b.page}${picked ? ' / ' + picked : ''})`);
      for (const f of [...found, ...again]) {
        const team = [];
        for (let n = 1; n <= 6; n++) {
          const name = f.field(`p${n}-nom`);
          if (!name) continue;
          // Une attaque peut être un lien vers une autre page : [[Vol (capacité)|Vol]].
          // « — » : case vide (Pokémon qui connaît moins de 4 attaques).
          const mv = [1, 2, 3, 4].map(c => f.field(`p${n}-capacité${c}`)).filter(x => x && !/^[—–-]+$/.test(x)).map(raw => {
            // Le modèle fait lui-même le lien : « Vol (capacité){{!}}Vol » = page | nom affiché.
            const [page, label] = raw.replace(/{{!}}/g, '|').replace(/^\[\[|\]\]$/g, '').split('|');
            const name = clean(label ?? page);
            pageOf[name] = clean(page);
            return name;
          });
          mv.forEach(x => moves.add(x));
          team.push({
            // « Feunard d'Alola », « Ponyta de Galar » : le nom de l'espèce seul, la forme à part.
            name: clean(name).replace(REGIONAL, ''),
            form: f.field(`p${n}-forme`) || clean(name).match(REGIONAL)?.[1],
            level: parseInt(f.field(`p${n}-niveau`), 10) || undefined, // « 50<br><small>Défense +1</small> » : le nombre seul
            types: [f.field(`p${n}-type1`), f.field(`p${n}-type2`)].filter(Boolean).map(typeId),
            // Écarlate / Violet : le Pokémon se Téracristallise (il prend ce type seul).
            ...(/oui/i.test(f.field(`p${n}-téra`)) && f.field(`p${n}-typetéracristal`) ? { tera: typeId(f.field(`p${n}-typetéracristal`)) } : {}),
            moves: mv
          });
        }
        if (!team.length) throw new Error(`équipe vide pour ${b.id}`);
        // Variante selon le starter du joueur : le champ « pokémon-départ » du tableau,
        // sinon la lignée absente de l'équipe adverse (Z-A : Boro garde les deux autres).
        let starter;
        if (b.starter) {
          const lines = Object.entries(STARTER_LINES).filter(([k]) => conf.starters.includes(Number(k)));
          const dep = clean(f.field('pokémon-départ') || (f.before.match(/départ (?:choisi )?est \[\[([^\]|]+)/) || [])[1] || '');
          const mine = dep ? lines.filter(([, line]) => line.includes(dep)) : lines.filter(([, line]) => !team.some(p => line.includes(p.name)));
          if (mine.length !== 1) throw new Error(`${b.id} : starter du joueur introuvable (${dep || team.map(p => p.name).join(', ')})`);
          starter = mine[0][0];
        }
        const cond = f.field('type-condition');
        // Combat en plusieurs phases : la phase dans le nom (« Percupio · Seconde phase »).
        // Variante (Jaune : « Si Évoli a évolué en Voltali ») : dans le nom aussi, « · si Évoli… ».
        const phase = b.all && found.length > 1 ? clean(f.field('condition')).replace(/^Si /, 'si ') : '';
        battles.push({
          id: b.id, name: (b.name || trainerName(f.field('d-nom'))) + (phase ? ` · ${phase}` : ''), role: b.role,
          ...(b.milestone ? { milestone: f.rematch && (b.rematchMilestone || conf.rematchMilestone) ? b.rematchMilestone || conf.rematchMilestone : b.milestone } : {}),
          ...(b.zone ? { zone: b.zone } : {}), ...(b.open ? { open: true } : {}), ...(b.mission ? { mission: b.mission } : {}),
          ...(b.note || (f.rematch && conf.rematchNote) ? { note: b.note || conf.rematchNote } : {}),
          version: cond ? conf.versions[cond] : b.version,
          ...(starter ? { starter } : {}),
          ...(f.rematch ? { rematch: true } : {}), team
        });
      }
    }
    // Types des attaques (page de chaque attaque).
    const mt = await pages([...new Set(Object.values(pageOf))]);
    // Page d'homonymie (« Puissance ») : l'attaque est sur « Puissance (capacité) ».
    const homo = Object.keys(mt).filter(t => mt[t] && /{{Homonymie}}/i.test(mt[t]));
    if (homo.length) {
      const alt = await pages(homo.map(t => `${t} (capacité)`));
      homo.forEach(t => { if (alt[`${t} (capacité)`]) mt[t] = alt[`${t} (capacité)`]; });
    }
    const moveType = {};
    /** Attaques de statut (Abri, Mur Lumière…) : pas de dégâts, pas une menace de type. */
    const status = new Set();
    for (const mvName of moves) {
      const page = mt[pageOf[mvName]];
      const ty = page?.match(/\|\s*type\s*=\s*([^\n|]*)/);
      const cat = page?.match(/\|\s*catégorie\s*=\s*([^\n|]*)/);
      if (!ty || !cat) throw new Error(`type ou catégorie introuvable pour l'attaque « ${mvName} »`);
      moveType[mvName] = typeAt(page, typeId(ty[1]), conf.gen ?? 9, conf.code);
      if (/statut/i.test(cat[1])) status.add(mvName);
    }
    battles.forEach(b => b.team.forEach(p => {
      p.moves = p.moves.map(name => ({ name, type: moveType[name], ...(status.has(name) ? { status: true } : {}) }));
    }));
    if (conf.ferox) battles.push(...await ferox(conf.ferox));
    result.games[game] = battles;
    console.log(`${game} : ${battles.length} combats, ${moves.size} attaques`);
  }
  await writeFile(OUT, JSON.stringify(result, null, 1) + '\n');
  console.log('→', OUT);
}

main().catch(e => { console.error('Échec :', e.message); process.exit(1); });
