/* ==========================================================================
 * core/catalog.ts — Catalogue des jeux (3DS → Switch 2) et interface d'un module
 * --------------------------------------------------------------------------
 * Un JEU (« module ») décrit ce qui est commun à tout le monde : ses versions
 * et leurs exclusivités, ses DLC, ses Pokédex, la forme de son monde, son lien
 * avec HOME, ses échanges, ses récompenses. Les données détaillées (zones,
 * rencontres, jalons…) vivent dans src/games/<id>/ quand le jeu est construit
 * (`ready`). Les autres sont déjà décrits ici : on peut y déclarer ses
 * sauvegardes et le Pokédex HOME du jeu se suit déjà depuis HOME.
 *
 * Une SAUVEGARDE (core/save.ts, SaveSlot) = jeu + version + étiquette (compte
 * Switch, « 2e partie »…) + DLC possédés. Plusieurs sauvegardes par jeu, un
 * seul HOME qui les reçoit toutes.
 *
 * `check` = règle reprise de mémoire ou d'une seule source : à revérifier au
 * moment de construire le jeu (affiché « à vérifier » dans l'appli).
 * ========================================================================== */

export type GameId =
  | 'vc1' | 'vc2' | 'xy' | 'oras' | 'sm' | 'usum'
  | 'lgpe' | 'frlg' | 'swsh' | 'bdsp' | 'pla' | 'sv' | 'za';

/** Lien avec HOME : aller-retour (Switch récents), aller simple, ou via Pokémon Bank (3DS). */
/** retour-du-jeu : seuls ses propres Pokémon reviennent de HOME (Let's Go). */
export type HomeLink = 'aller-retour' | 'retour-du-jeu' | 'aller-simple' | 'bank' | 'transporter';
/** Forme du monde : routes reliées, grandes zones + camps, monde ouvert, zones dans une ville. */
export type World = 'routes' | 'zones' | 'ouvert' | 'ville';

export interface Version { id: string; name: string; color: string }
export interface Dlc { id: string; name: string; /** sous-Pokédex HOME débloqué (nom de partie dans dexes.gen.json) */ dexPart?: string }

export interface Rule { text: string; check?: boolean }

export interface GameModule {
  id: GameId;
  name: string;
  short: string;
  platform: '3ds' | 'switch';
  gen: number;
  year: number;
  versions: Version[];
  dlc: Dlc[];
  world: World;
  worldNote?: string;
  /** Reproduction (pension) possible : sinon, une évolution = un spécimen capturé. */
  breeding: boolean;
  home: HomeLink;
  /** Échanges : en ligne avec un code ? `mirror` = code communautaire d'un échange
   *  miroir (on échange la même espèce, les deux évoluent), à partir du n° national. */
  trade: { online: boolean; code?: string; mirror?: (dexNum: number) => string; note?: string };
  /** Pokédex de HOME correspondant (id dans core/dexes) — s'il existe. */
  homeDex?: string;
  /** Charme Chroma : se DÉDUIT du Pokédex du jeu, jamais demandé. */
  charm?: Rule;
  /** Récompense de HOME quand le Pokédex du jeu y est complet. Ce Pokédex de
   *  HOME se remplit avec les Pokémon TRANSFÉRÉS depuis le jeu, pas en lisant
   *  le Pokédex de la partie (d'où le living dex par jeu). */
  homeReward?: Rule;
  /** Particularités utiles (décalage horaire de Lune…). */
  notes?: string[];
  /** Module construit dans l'appli (carte, plan, session…). */
  ready: boolean;
  color: string;
  aliases: string[];
}

const pad4 = (n: number) => String(n).padStart(4, '0');

/** Fin de Pokémon Bank : vendredi 26 février 2027 à 12 h, heure du Japon (= jeudi
 *  25 à 19 h, heure du Pacifique ; 26 à 4 h du matin en France). Le transfert vers
 *  HOME s'arrête au même moment (support Nintendo, annonce d'août 2026). */
export const BANK_END = Date.parse('2027-02-26T03:00:00Z');
const BANK_NOTE = 'Pokémon Bank ferme le 26 février 2027 (4 h du matin en France) : ensuite, plus aucun transfert de la 3DS vers HOME. Dernier délai : le 25 février au soir.';

export const GAMES: GameModule[] = [
  {
    id: 'vc1', name: 'Rouge / Bleu / Jaune (Console virtuelle)', short: 'RBJ', platform: '3ds', gen: 1, year: 2016,
    versions: [{ id: 'rouge', name: 'Rouge', color: '#e3350d' }, { id: 'bleu', name: 'Bleu', color: '#3a7bd5' }, { id: 'jaune', name: 'Jaune', color: '#f2c200' }],
    dlc: [], world: 'routes', worldNote: 'Kanto seul ; pas de reproduction, un seul Évoli par partie', breeding: false, home: 'transporter',
    trade: { online: false, note: 'Câble link virtuel : deux 3DS côte à côte (Club Câble d’un Centre Pokémon). La Capsule Temps d’Or / Argent / Cristal (Console virtuelle) échange aussi avec ces jeux.' },
    notes: [BANK_NOTE, 'Pas de Pokédex Rouge / Bleu / Jaune dans HOME, donc pas de récompense ; le living dex de ce jeu se fait avec des Pokémon transférés depuis lui.',
      'Poké Transporter envoie TOUTE la boîte 1 d’un coup (20 Pokémon au plus) vers Pokémon Bank, sans retour ; on les retire ensuite dans HOME (abonnement Premium) ou dans Soleil / Lune, Ultra-Soleil / Ultra-Lune — pas dans X / Y ni ROSA.',
      'Pokémon Bank est gratuit depuis la fermeture de l’eShop 3DS (mars 2023), mais Bank et Poké Transporter ne se téléchargent plus : il faut les avoir déjà sur la console.',
      'Pour HOME, le jeu d’origine est celui depuis lequel tu transfères (la 1re génération ne note pas où le Pokémon a été attrapé) : un Pokémon reçu d’Or / Argent / Cristal par la Capsule Temps compte pour Rouge si tu le transfères depuis Rouge.',
      'Pas de chromatiques en 1re génération ; au transfert, un Pokémon devient chromatique si ses DV le permettent (≈ 1 sur 8 192).',
      'Une seule sauvegarde par jeu et par console : recommencer efface la partie.'],
    ready: true, color: '#b8433a', aliases: ['rouge', 'bleu', 'jaune', 'console virtuelle', 'rbj', 'rouge bleu jaune']
  },
  {
    id: 'vc2', name: 'Or / Argent / Cristal (Console virtuelle)', short: 'OAC', platform: '3ds', gen: 2, year: 2017,
    versions: [{ id: 'or', name: 'Or', color: '#c9a227' }, { id: 'argent', name: 'Argent', color: '#9aa4b1' }, { id: 'cristal', name: 'Cristal', color: '#5fb3d9' }],
    dlc: [], world: 'routes', worldNote: 'Johto puis Kanto après la Ligue ; matin / jour / nuit et jours de la semaine', breeding: true, home: 'transporter',
    trade: { online: false, note: 'Câble link virtuel : deux 3DS côte à côte (Club Câble d’un Centre Pokémon). La Capsule Temps échange aussi avec Rouge / Bleu / Jaune (Console virtuelle), Pokémon de Kanto seulement.' },
    notes: [BANK_NOTE, 'Pas de Pokédex Or / Argent / Cristal dans HOME, donc pas de récompense ; le living dex de ce jeu se fait avec des Pokémon transférés depuis lui.',
      'Poké Transporter envoie TOUTE la boîte 1 d’un coup (20 Pokémon au plus) vers Pokémon Bank, sans retour ; on les retire ensuite dans HOME (abonnement Premium) ou dans Soleil / Lune, Ultra-Soleil / Ultra-Lune — pas dans X / Y ni ROSA.',
      'Pokémon Bank est gratuit depuis la fermeture de l’eShop 3DS (mars 2023), mais Bank et Poké Transporter ne se téléchargent plus : il faut les avoir déjà sur la console.',
      'Les chromatiques restent chromatiques au transfert (≈ 1 sur 8 192 ; le Léviator rouge du Lac Colère l’est à coup sûr).',
      'Starters de Kanto, fossiles, oiseaux légendaires, Mewtwo et Mew ne sont pas dans ces jeux : Capsule Temps depuis Rouge / Bleu / Jaune.',
      'Cristal (Console virtuelle) : la GS Ball est offerte après la Ligue → Celebi au Bois aux Chênes.',
      'Une seule sauvegarde par jeu et par console : recommencer efface la partie.'],
    ready: true, color: '#b08d2e', aliases: ['or', 'argent', 'cristal', 'oac', 'or argent cristal', 'johto']
  },
  {
    id: 'xy', name: 'X / Y', short: 'X/Y', platform: '3ds', gen: 6, year: 2013,
    versions: [{ id: 'x', name: 'X', color: '#2a6fdb' }, { id: 'y', name: 'Y', color: '#d8333f' }],
    dlc: [], world: 'routes', breeding: true, home: 'bank',
    trade: { online: false, note: 'Échange local (PSS), deux 3DS côte à côte : le service en ligne de la 3DS a fermé en avril 2024.' },
    worldNote: 'Kalos en étoile autour d’Illumis ; hordes, Safari des Amis après la Ligue',
    charm: { text: 'Pokédex national complet (attrapés ; fabuleux exclus) : le directeur de Game Freak, à l’Hôtel Richissime d’Illumis', check: true },
    notes: [BANK_NOTE, 'Pas de Pokédex X / Y dans HOME, donc pas de récompense ; le living dex de ce jeu se fait avec des Pokémon attrapés ou éclos ici.', 'Pokémon Bank → HOME, sans retour ; Bank fait passer de X à Y (et à Rubis Oméga / Saphir Alpha, Soleil / Lune…).', 'Un seul oiseau légendaire par partie (selon le starter) ; Shauna t’échange un 2e starter de Kalos après la Ligue.', 'Safari des Amis : il faut des amis 3DS inscrits (leur type est fixé par leur code ami).'],
    ready: true, color: '#2a6fdb', aliases: ['x', 'y', 'x et y', 'kalos', 'illumis']
  },
  {
    id: 'oras', name: 'Rubis Oméga / Saphir Alpha', short: 'ROSA', platform: '3ds', gen: 6, year: 2014,
    versions: [{ id: 'rubis', name: 'Rubis Oméga', color: '#c7283b' }, { id: 'saphir', name: 'Saphir Alpha', color: '#2457b8' }],
    dlc: [], world: 'routes', breeding: true, home: 'bank',
    trade: { online: false, note: 'Échange local (PSS), deux 3DS côte à côte : le service en ligne de la 3DS a fermé en avril 2024.' },
    worldNote: 'Hoenn : le continent à l’ouest, la mer et ses îles à l’est ; DexNav, hordes, envol et Lieux Mirage',
    charm: { text: 'Pokédex national complet (attrapés ; fabuleux exclus) : le Prof. Seko, à son labo de Bourg-en-Vol', check: true },
    notes: [BANK_NOTE, 'Pas de Pokédex ROSA dans HOME, donc pas de récompense ; le living dex de ce jeu se fait avec des Pokémon attrapés ou éclos ici.', 'Pokémon Bank → HOME, sans retour ; Bank fait passer de ROSA à X / Y (et à Soleil / Lune…).', 'Après Groudon / Kyogre, la Flûte Éon : on vole sur Latios / Latias vers les Lieux Mirage (un par jour) et presque tous les légendaires des générations 1 à 5.', 'DexNav : après le Pokédex national, de nouveaux Pokémon cachés apparaissent sur les routes.'],
    ready: true, color: '#a23a52', aliases: ['rubis', 'saphir', 'rubis omega', 'saphir alpha', 'hoenn', 'rosa']
  },
  {
    id: 'sm', name: 'Soleil / Lune', short: 'S/L', platform: '3ds', gen: 7, year: 2016,
    versions: [{ id: 'soleil', name: 'Soleil', color: '#f0a020' }, { id: 'lune', name: 'Lune', color: '#5b6fd6' }],
    dlc: [], world: 'routes', worldNote: 'quatre îles, appels à l’aide (SOS), Ultra-Chimères après la Ligue', breeding: true, home: 'bank',
    trade: { online: false, note: 'Festival Plaza : échange local seulement, deux 3DS côte à côte (le service en ligne de la 3DS a fermé le 8 avril 2024 : plus de GTS ni d’Échange Miracle).' },
    charm: { text: 'Pokédex d’Alola complet (attrapés ; Magearna et Marshadow exclus), au bâtiment de Game Freak à Ho’ohale', check: true },
    notes: [BANK_NOTE, 'Pas de Pokédex Soleil / Lune dans HOME, donc pas de récompense ; le living dex de ce jeu se fait avec des Pokémon attrapés ou éclos ici.', 'Pokémon Bank → HOME, sans retour ; Bank fait passer de Soleil à Lune (et à Ultra-Soleil / Ultra-Lune). Un Pokémon de 7G ne peut pas redescendre en 6G.', 'Lune a 12 h de décalage : le jour du jeu est la nuit réelle.', 'Pas d’Ultra-Brèches : les légendaires des anciennes générations ne s’attrapent pas ici.'],
    ready: true, color: '#f0a020', aliases: ['soleil', 'lune', 'soleil et lune', 'alola']
  },
  {
    id: 'usum', name: 'Ultra-Soleil / Ultra-Lune', short: 'USUL', platform: '3ds', gen: 7, year: 2017,
    versions: [{ id: 'ultra-soleil', name: 'Ultra-Soleil', color: '#f07a20' }, { id: 'ultra-lune', name: 'Ultra-Lune', color: '#7b4fd6' }],
    dlc: [], world: 'routes', worldNote: 'quatre îles + Ultra-Dimension (Ultra-Brèches), appels à l’aide (SOS)', breeding: true, home: 'bank',
    trade: { online: false, note: 'Festival Plaza : échange local seulement, deux 3DS côte à côte (le service en ligne de la 3DS a fermé le 8 avril 2024 : plus de GTS ni d’Échange Miracle).' },
    charm: { text: 'Pokédex d’Alola complet (attrapés ; Magearna, Marshadow et Zeraora exclus), au bâtiment de Game Freak à Ho’ohale', check: true },
    notes: [BANK_NOTE, 'Pas de Pokédex Ultra-Soleil / Ultra-Lune dans HOME, donc pas de récompense ; le living dex de ce jeu se fait avec des Pokémon attrapés ou éclos ici.', 'Pokémon Bank → HOME, sans retour ; Bank fait passer d’Ultra-Soleil à Ultra-Lune (et à Soleil / Lune).', 'Ultra-Lune a 12 h de décalage : le jour du jeu est la nuit réelle.', 'Ultra-Brèches (après l’Ultra-Mégalopole) : légendaires des générations 1 à 6 et Ultra-Chimères.'],
    ready: true, color: '#c45a2a', aliases: ['ultra soleil', 'ultra lune', 'usul', 'usum', 'ultra soleil ultra lune']
  },
  {
    id: 'lgpe', name: 'Let’s Go Pikachu / Évoli', short: 'Let’s Go', platform: 'switch', gen: 7, year: 2018,
    versions: [{ id: 'pikachu', name: 'Pikachu', color: '#f2c200' }, { id: 'evoli', name: 'Évoli', color: '#c98a4b' }],
    dlc: [], world: 'routes', breeding: false, home: 'retour-du-jeu',
    trade: { online: true, code: '3 icônes de Pokémon', note: 'Échange en ligne : code de 3 icônes à convenir avec ton ami (pas de code communautaire connu).' },
    homeDex: 'lgpe',
    charm: { text: 'Les 150 Pokémon de Kanto enregistrés (sans Mew, Meltan, Melmetal)' },
    homeReward: { text: 'Meltan chromatique (Pokédex Let’s Go complet dans HOME)', check: true },
    ready: true, color: '#c98a4b', aliases: ['lets go', 'let s go', 'let\'s go', 'evoli', 'pikachu', 'let\'s go evoli', 'let\'s go pikachu']
  },
  {
    id: 'frlg', name: 'Rouge Feu / Vert Feuille', short: 'RFVF', platform: 'switch', gen: 3, year: 2026,
    versions: [{ id: 'rouge-feu', name: 'Rouge Feu', color: '#e3350d' }, { id: 'vert-feuille', name: 'Vert Feuille', color: '#3aa55d' }],
    dlc: [], world: 'routes', worldNote: 'Kanto + Îles Sevii (Pension de l’Île 4 après la Ligue)', breeding: true, home: 'aller-simple',
    trade: { online: false, note: 'Échange local sans fil uniquement (deux consoles côte à côte, Centre Pokémon, 1er étage).' },
    homeDex: 'frlg',
    homeReward: { text: 'Celebi (niv. 50) : les 150 de Kanto, sans Mew, transférés depuis le jeu dans HOME (HOME ne lit pas le Pokédex de la partie ; les deux versions comptent)' },
    notes: ['HOME 4.1.0 (octobre 2026) : vers HOME sans retour.', 'Ticketmystik et Ticketaurora après le Panthéon (Lugia, Ho-Oh, Deoxys).', 'Pas de Charme Chroma (3e génération).'],
    ready: true, color: '#e3350d', aliases: ['rouge feu', 'vert feuille', 'rfvf', 'rouge feu vert feuille']
  },
  {
    id: 'swsh', name: 'Épée / Bouclier', short: 'É/B', platform: 'switch', gen: 8, year: 2019,
    versions: [{ id: 'epee', name: 'Épée', color: '#2f8fd8' }, { id: 'bouclier', name: 'Bouclier', color: '#d8336b' }],
    dlc: [{ id: 'isolarmure', name: 'L’Île Solitaire de l’Armure', dexPart: 'Isolarmure' }, { id: 'couronneige', name: 'Les Terres Enneigées de la Couronne', dexPart: 'Couronneige' }],
    world: 'routes', worldNote: 'routes + Terres Sauvages (raids, météo)', breeding: true, home: 'aller-retour',
    trade: { online: true, code: '8 chiffres', mirror: n => `${pad4(n)} ${pad4(n)}`, note: 'Échange par code (8 chiffres).' },
    homeDex: 'swsh',
    charm: { text: 'Pokédex de Galar complet (attrapés), à l’hôtel de Ludester', check: true },
    homeReward: { text: 'Keldeo chromatique : Galar + Isolarmure + Couronneige complets dans HOME avec des Pokémon marqués Galar (attrapés ou éclos dans Épée / Bouclier et leurs DLC), Zarude exclu' },
    ready: true, color: '#5a6fd8', aliases: ['epee', 'bouclier', 'epee et bouclier', 'galar']
  },
  {
    id: 'bdsp', name: 'Diamant Étincelant / Perle Scintillante', short: 'DEPS', platform: 'switch', gen: 8, year: 2021,
    versions: [{ id: 'diamant', name: 'Diamant Étincelant', color: '#5a8fd8' }, { id: 'perle', name: 'Perle Scintillante', color: '#d87aa0' }],
    dlc: [], world: 'routes', worldNote: 'routes + Grands Souterrains', breeding: true, home: 'aller-retour',
    trade: { online: true, code: 'code de liaison', note: 'Salle Union (Centre Pokémon) : échange en local ou en ligne avec un code à convenir ; Échange miracle à la Station MEM (Féli-Cité). Pas de GTS.' },
    homeDex: 'bdsp',
    charm: { text: 'Pokédex National complet, fabuleux exclus (maison de la Rive du Lac Courage) ; dans ce jeu, il n’agit pas sur les rencontres sauvages' },
    homeReward: { text: 'Manaphy chromatique : les 150 de Sinnoh (sans Manaphy) attrapés ou éclos dans DEPS et transférés dans HOME (un Pokémon venu d’un autre jeu ne compte pas ; les deux versions comptent)' },
    notes: ['HOME aller-retour : un œuf pondu dans DEPS par un parent venu de HOME compte pour ce jeu.', 'Arceus : sauvegarde de Légendes Arceus ; Mew : sauvegarde de Let’s Go ; Jirachi : sauvegarde d’Épée / Bouclier.', 'Parc Rosa Rugosa (après la Ligue) : les légendaires de Kanto, Johto et Hoenn.'],
    ready: true, color: '#8a7fd0', aliases: ['diamant', 'perle', 'diamant etincelant', 'perle scintillante', 'sinnoh', 'deps']
  },
  {
    id: 'pla', name: 'Légendes Pokémon : Arceus', short: 'Arceus', platform: 'switch', gen: 8, year: 2022,
    versions: [{ id: 'arceus', name: 'Arceus', color: '#c9b37a' }],
    dlc: [], world: 'zones', worldNote: 'grandes zones avec camps, apparitions massives', breeding: false, home: 'aller-retour',
    trade: { online: true, code: 'code de liaison', mirror: n => `${pad4(n)} ${pad4(n)}`, note: 'Étal d’Échanges de Rusti-Cité (Trado), après la mission 5 : en local, ou en ligne avec un code (abonnement Nintendo Switch Online). Format du code à vérifier.' },
    homeDex: 'pla',
    charm: { text: 'Toutes les entrées du Pokédex de Hisui au niveau de recherche 10 (à montrer au Professeur Lavande)', check: true },
    homeReward: { text: 'Amovénus chromatique : Pokédex de Hisui complet dans HOME avec des Pokémon venus de Légendes Arceus, puis onglet Jeux → confirmer (Cadeau Mystère, une fois par compte Nintendo, HOME 3.2.2 et plus). Les fabuleux comptent aussi (Manaphy, Phione, Shaymin, Darkrai, Arceus) ; un Pokémon venu d’un autre jeu ne compte pas' },
    ready: true, color: '#a8925a', aliases: ['arceus', 'legendes arceus', 'hisui']
  },
  {
    id: 'sv', name: 'Écarlate / Violet', short: 'É/V', platform: 'switch', gen: 9, year: 2022,
    versions: [{ id: 'ecarlate', name: 'Écarlate', color: '#d8333f' }, { id: 'violet', name: 'Violet', color: '#7b3fc7' }],
    dlc: [{ id: 'masque', name: 'Le Masque Turquoise', dexPart: 'Septentria' }, { id: 'disque', name: 'Le Disque Indigo', dexPart: 'Myrtille' }],
    world: 'ouvert', worldNote: 'monde ouvert, raids Téracristal, apparitions massives', breeding: true, home: 'aller-retour',
    trade: { online: true, code: '8 chiffres', mirror: n => `${pad4(n)} ${pad4(n)}`, note: 'Poké Portail → Échange par code. Convention de la communauté : n° du Pokédex national deux fois (Spectrum → 0093 0093).' },
    homeDex: 'sv',
    charm: { text: 'Pokédex de Paldea complet (Pokémon attrapés), à montrer au professeur de biologie de l’Académie', check: true },
    homeReward: { text: 'Meloetta chromatique : Paldea + Septentria + les 240 premiers de Myrtille complets dans HOME avec des Pokémon marqués Paldea (attrapés ou éclos dans Écarlate / Violet et leurs DLC) ; Serpente-Eau, Vert-de-Fer et Pêchaminus exclus' },
    ready: true, color: '#a8365f', aliases: ['ecarlate', 'violet', 'ecarlate et violet', 'paldea']
  },
  {
    id: 'za', name: 'Légendes Pokémon : Z-A', short: 'Z-A', platform: 'switch', gen: 9, year: 2025,
    versions: [{ id: 'za', name: 'Z-A', color: '#3fbf8a' }],
    dlc: [{ id: 'megadimension', name: 'Méga-Dimension', dexPart: 'Extra Illumis' }],
    world: 'ville', worldNote: 'Illumis : 20 zones sauvages, toits et ruelles ; failles d’Extra Illumis (DLC)', breeding: false, home: 'aller-retour',
    trade: { online: true, code: 'code de liaison', mirror: n => `${pad4(n)} ${pad4(n)}`, note: 'Menu X → Jeu en ligne → Échange : en local, ou « joueurs à distance » avec un code à 8 chiffres (abonnement Nintendo Switch Online). Ouvert très tôt, après tes 5 premières captures.' },
    homeDex: 'za',
    charm: { text: 'Recherches du Pokédex de Myosotis (Laboratoire Pokémon) : niveau 50', check: true },
    homeReward: { text: 'Volcanion chromatique : Pokédex d’Illumis, des Méga-Évolutions et d’Extra Illumis complets dans HOME avec des Pokémon venus de Légendes Z-A, puis onglet Jeux → confirmer (Cadeau Mystère, avril 2026). Le Pokédex des Méga-Évolutions se remplit en jeu (formes Méga vues), l’appli ne le suit pas' },
    notes: ['Pas de reproduction : chaque Pokémon s’attrape, s’obtient ou évolue.', 'Le jour et la nuit alternent vite (~48 min) : un banc fait passer au jour ou à la nuit suivant.', 'Extra Illumis (Méga-Dimension) : failles ouvertes avec un Donut d’Anya ; leurs Pokémon dépendent du type et des étoiles de la faille.'],
    ready: true, color: '#3fbf8a', aliases: ['z a', 'za', 'legendes z a', 'illumis', 'lumiose', 'mega dimension', 'extra illumis']
  }
];

export const GAME_BY_ID = Object.fromEntries(GAMES.map(g => [g.id, g])) as Record<GameId, GameModule>;
export const versionName = (g: GameId, v: string) => GAME_BY_ID[g]?.versions.find(x => x.id === v)?.name || v;

export const HOME_LINK_TEXT: Record<HomeLink, string> = {
  'aller-retour': 'HOME aller-retour : passe d’une version à l’autre par HOME',
  'retour-du-jeu': 'Vers HOME ; retour possible seulement pour ses propres Pokémon (logo Let’s Go, jamais passés par un autre jeu) : ni GO, ni Bank, ni les autres jeux',
  'aller-simple': 'Vers HOME sans retour : entre deux sauvegardes, il faut échanger (deux consoles)',
  bank: 'Pokémon Bank → HOME sans retour, jusqu’au 25 février 2027 au soir ; Bank fait passer d’une version à l’autre',
  transporter: 'Poké Transporter → Bank → HOME, sans retour, jusqu’au 25 février 2027 au soir'
};
