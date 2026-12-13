/* ==========================================================================
 * core/nav.ts — Registre des écrans (un seul endroit)
 * --------------------------------------------------------------------------
 * Chaque écran : son onglet, le « jeu » auquel il appartient (Let's Go, HOME,
 * ou commun), son libellé et les mots qui le désignent. Les barres d'onglets,
 * la voix (« montre-moi la carte », « allons dans les paramètres ») et la
 * recherche globale lisent toutes ce registre.
 * ========================================================================== */

/** Jeu affiché : un module de jeu (Let's Go, Rouge Feu…), ou HOME. */
export type View = 'lgpe' | 'frlg' | 'bdsp' | 'swsh' | 'pla' | 'sv' | 'za' | 'usum' | 'sm' | 'xy' | 'oras' | 'vc1' | 'vc2' | 'home';
/** Modules de jeu qui ont leurs écrans (Ma partie, Carte, Pokédex…). */
export type GameView = Exclude<View, 'home'>;
export const GAME_VIEWS: GameView[] = ['lgpe', 'frlg', 'bdsp', 'swsh', 'pla', 'sv', 'za', 'usum', 'sm', 'xy', 'oras', 'vc1', 'vc2'];

export type Tab =
  | 'session' | 'map' | 'dex' | 'boxes' | 'bilan'     // écrans d'un jeu
  | 'home' | 'hwhere' | 'hrescue' | 'transfers' | 'hdex' | 'hboxes' | 'hforms' // HOME
  | 'himport' | 'journal' | 'events' | 'go' | 'settings'; // communs

export interface NavItem {
  tab: Tab;
  /** 'game' = écran du jeu en cours (Let's Go, Rouge Feu…). */
  view: 'game' | 'home' | 'all';
  /** Libellé court (onglet). */
  label: string;
  /** Titre complet (recherche). */
  title: string;
  icon: string;
  /** Façons de le nommer (sans accents, minuscules). */
  words: string[];
}

export const NAV: NavItem[] = [
  { tab: 'session', view: 'game', label: 'Ma partie', title: 'Ma partie · tu es ici, prochaines étapes, sac', icon: 'session', words: ['ma partie', 'partie', 'aujourd hui', 'session', 'accueil', 'tu es ici', 'ma session', 'page d accueil', 'debut', 'tableau de bord', 'sac', 'objets', 'pierres'] },
  { tab: 'map', view: 'game', label: 'Carte', title: 'Carte du jeu', icon: 'map', words: ['carte', 'plan', 'kanto', 'carte de kanto', 'carte de sinnoh', 'sinnoh', 'map', 'itineraire'] },
  { tab: 'dex', view: 'game', label: 'Pokédex', title: 'Pokédex du jeu', icon: 'dex', words: ['pokedex', 'dex', 'collection', 'liste', 'pokedex let s go', 'pokedex rouge feu', 'pokedex perle', 'pokedex diamant', 'cartes'] },
  { tab: 'boxes', view: 'game', label: 'Boîtes', title: 'Boîtes HOME du jeu', icon: 'boxes', words: ['boites', 'boite', 'rangement', 'cases'] },
  { tab: 'bilan', view: 'game', label: 'Bilan', title: 'Bilan du jeu', icon: 'star', words: ['bilan', 'resume let s go', 'ou j en suis', 'progression', 'statistiques', 'stats', 'ce qu il reste', 'reste a faire'] },
  { tab: 'home', view: 'home', label: 'Résumé', title: 'Pokémon HOME · Résumé', icon: 'home', words: ['home', 'pokemon home', 'resume', 'resume home', 'ecarts'] },
  { tab: 'hwhere', view: 'home', label: 'Où trouver', title: 'Où trouver ce qui me manque (HOME)', icon: 'search', words: ['ou trouver', 'ou le trouver', 'ou les trouver', 'ce qui me manque', 'il me manque', 'manquants', 'quel jeu', 'quel jeu lancer', 'a quel jeu jouer'] },
  { tab: 'hrescue', view: 'home', label: 'Sauvetage 3DS', title: 'Sauvetage 3DS (avant la fin de Pokémon Bank)', icon: 'warn', words: ['sauvetage', 'sauvetage 3ds', '3ds', 'bank', 'pokemon bank', 'transporter', 'poke transporter', 'cartouches', 'fin de bank', 'fermeture de bank'] },
  { tab: 'transfers', view: 'home', label: 'Transferts', title: 'Transferts vers HOME', icon: 'trade', words: ['transferts', 'transfert', 'a transferer', 'transferer'] },
  { tab: 'hdex', view: 'home', label: 'Pokédex', title: 'Pokédex national (HOME)', icon: 'dex', words: ['pokedex', 'dex', 'pokedex national', 'national', 'pokedex home', 'collection'] },
  { tab: 'hboxes', view: 'home', label: 'Boîtes', title: 'Boîtes HOME (national)', icon: 'boxes', words: ['boites', 'boite', 'boites home', 'rangement', 'cases'] },
  { tab: 'hforms', view: 'home', label: 'Formes', title: 'Formes à collectionner (HOME)', icon: 'star', words: ['formes', 'forme', 'zarbi', 'prismillon', 'motifs', 'flabebe', 'couafarel', 'coupes', 'pitrouille', 'tailles', 'casquettes', 'charmilly', 'collection de formes'] },
  { tab: 'himport', view: 'all', label: 'Import', title: 'Importer avec Gemini (HOME, Let’s Go, GO)', icon: 'upload', words: ['import', 'importer', 'gemini', 'importer home', 'importer ma collection', 'video', 'tableau', 'importer go', 'importer let s go', 'importer ma boite', 'stockage go', 'juge', 'iv'] },
  { tab: 'journal', view: 'all', label: 'Journal', title: 'Journal (frise)', icon: 'star', words: ['journal', 'frise', 'historique', 'chronologie', 'mes captures', 'captures'] },
  { tab: 'events', view: 'all', label: 'Événements', title: 'Événements, distributions et codes', icon: 'calendar', words: ['evenements', 'evenement', 'events', 'codes', 'code', 'code cadeau', 'cadeau mystere', 'distributions', 'distribution', 'promos', 'promo', 'raids', 'journee communaute'] },
  { tab: 'go', view: 'all', label: 'GO & échanges', title: 'Pokémon GO & échanges', icon: 'go', words: ['go', 'pokemon go', 'echanges', 'echange', 'parc go', 'a faire avec quelqu un'] },
  { tab: 'settings', view: 'all', label: 'Réglages', title: 'Réglages', icon: 'settings', words: ['reglages', 'reglage', 'parametres', 'parametre', 'options', 'configuration', 'preferences', 'reglage de l appli'] }
];

export const NAV_BY_TAB = Object.fromEntries(NAV.map(n => [n.tab, n])) as Record<Tab, NavItem>;

/** L'écran appartient-il à cette vue ? */
export const inView = (n: NavItem, v: View) => n.view === 'all' || (v === 'home' ? n.view === 'home' : n.view === 'game');
/** Onglets d'un jeu, dans l'ordre de la barre. */
export const tabsOf = (v: View) => NAV.filter(n => inView(n, v));
/** Écran d'arrivée quand on change de jeu. */
export const DEFAULT_TAB: Record<View, Tab> = { lgpe: 'session', frlg: 'session', bdsp: 'session', swsh: 'session', pla: 'session', sv: 'session', za: 'session', usum: 'session', sm: 'session', xy: 'session', oras: 'session', vc1: 'session', vc2: 'session', home: 'home' };
/** Jeu auquel appartient un onglet (les communs restent dans le jeu courant). */
export const viewOf = (t: Tab, cur: View, lastGame: GameView = 'lgpe'): View => {
  const v = NAV_BY_TAB[t].view;
  if (v === 'all') return cur;
  if (v === 'home') return 'home';
  return cur === 'home' ? lastGame : cur;
};
