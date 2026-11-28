/* ==========================================================================
 * core/nav.ts — Registre des écrans (un seul endroit)
 * --------------------------------------------------------------------------
 * Chaque écran : son onglet, le « jeu » auquel il appartient (Let's Go, HOME,
 * ou commun), son libellé et les mots qui le désignent. Les barres d'onglets,
 * la voix (« montre-moi la carte », « allons dans les paramètres ») et la
 * recherche globale lisent toutes ce registre.
 * ========================================================================== */

/** Jeu affiché : un module de jeu, ou HOME. */
export type View = 'lgpe' | 'home';

export type Tab =
  | 'session' | 'map' | 'dex' | 'boxes' | 'bilan'     // Let's Go
  | 'home' | 'transfers' | 'hdex' | 'hboxes'            // HOME
  | 'himport' | 'journal' | 'events' | 'go' | 'settings'; // communs

export interface NavItem {
  tab: Tab;
  view: View | 'all';
  /** Libellé court (onglet). */
  label: string;
  /** Titre complet (recherche). */
  title: string;
  icon: string;
  /** Façons de le nommer (sans accents, minuscules). */
  words: string[];
}

export const NAV: NavItem[] = [
  { tab: 'session', view: 'lgpe', label: 'Aujourd’hui', title: 'Aujourd’hui · Tu es ici', icon: 'session', words: ['aujourd hui', 'session', 'accueil', 'tu es ici', 'ma session', 'page d accueil', 'debut'] },
  { tab: 'map', view: 'lgpe', label: 'Carte', title: 'Carte de Kanto', icon: 'map', words: ['carte', 'plan', 'kanto', 'carte de kanto', 'map', 'itineraire'] },
  { tab: 'dex', view: 'lgpe', label: 'Pokédex', title: 'Pokédex Let’s Go', icon: 'dex', words: ['pokedex', 'dex', 'collection', 'liste', 'pokedex let s go', 'cartes'] },
  { tab: 'boxes', view: 'lgpe', label: 'Boîtes', title: 'Boîtes HOME de Let’s Go', icon: 'boxes', words: ['boites', 'boite', 'rangement', 'cases'] },
  { tab: 'bilan', view: 'lgpe', label: 'Bilan', title: 'Bilan Let’s Go', icon: 'star', words: ['bilan', 'resume let s go', 'ou j en suis', 'progression', 'statistiques', 'stats', 'ce qu il reste', 'reste a faire'] },
  { tab: 'home', view: 'home', label: 'Résumé', title: 'Pokémon HOME · Résumé', icon: 'home', words: ['home', 'pokemon home', 'resume', 'resume home', 'ecarts'] },
  { tab: 'transfers', view: 'home', label: 'Transferts', title: 'Transferts vers HOME', icon: 'trade', words: ['transferts', 'transfert', 'a transferer', 'transferer'] },
  { tab: 'hdex', view: 'home', label: 'Pokédex', title: 'Pokédex national (HOME)', icon: 'dex', words: ['pokedex', 'dex', 'pokedex national', 'national', 'pokedex home', 'collection'] },
  { tab: 'hboxes', view: 'home', label: 'Boîtes', title: 'Boîtes HOME (national)', icon: 'boxes', words: ['boites', 'boite', 'boites home', 'rangement', 'cases'] },
  { tab: 'himport', view: 'all', label: 'Import', title: 'Importer avec Gemini (HOME, Let’s Go, GO)', icon: 'upload', words: ['import', 'importer', 'gemini', 'importer home', 'importer ma collection', 'video', 'tableau', 'importer go', 'importer let s go', 'importer ma boite', 'stockage go', 'juge', 'iv'] },
  { tab: 'journal', view: 'all', label: 'Journal', title: 'Journal (frise)', icon: 'star', words: ['journal', 'frise', 'historique', 'chronologie', 'mes captures', 'captures'] },
  { tab: 'events', view: 'all', label: 'Événements', title: 'Événements, distributions et codes', icon: 'calendar', words: ['evenements', 'evenement', 'events', 'codes', 'code', 'code cadeau', 'cadeau mystere', 'distributions', 'distribution', 'promos', 'promo', 'raids', 'journee communaute'] },
  { tab: 'go', view: 'all', label: 'GO & échanges', title: 'Pokémon GO & échanges', icon: 'go', words: ['go', 'pokemon go', 'echanges', 'echange', 'parc go', 'a faire avec quelqu un'] },
  { tab: 'settings', view: 'all', label: 'Réglages', title: 'Réglages', icon: 'settings', words: ['reglages', 'reglage', 'parametres', 'parametre', 'options', 'configuration', 'preferences', 'reglage de l appli'] }
];

export const NAV_BY_TAB = Object.fromEntries(NAV.map(n => [n.tab, n])) as Record<Tab, NavItem>;

/** Onglets d'un jeu, dans l'ordre de la barre. */
export const tabsOf = (v: View) => NAV.filter(n => n.view === v || n.view === 'all');
/** Écran d'arrivée quand on change de jeu. */
export const DEFAULT_TAB: Record<View, Tab> = { lgpe: 'session', home: 'home' };
/** Jeu auquel appartient un onglet (les communs restent dans le jeu courant). */
export const viewOf = (t: Tab, cur: View): View => {
  const v = NAV_BY_TAB[t].view;
  return v === 'all' ? cur : v;
};
