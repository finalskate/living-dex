/* ==========================================================================
 * core/games.ts — Registre des « canaux » : chaque jeu suivi (et HOME, GO)
 * --------------------------------------------------------------------------
 * Un seul endroit pour le nom, la couleur et l'état d'un jeu. Le sélecteur
 * de jeu, le journal (filtre par jeu) et les commandes vocales (« change de
 * jeu ») lisent tous ce registre : ajouter un jeu = ajouter une ligne ici.
 * ========================================================================== */

export type GameId = 'lgpe';
/** Canal du journal : un jeu, ou HOME / Pokémon GO. */
export type Channel = GameId | 'home' | 'go';

export interface ChannelInfo {
  id: Channel;
  name: string;
  short: string;
  color: string;      // pastille (donnée d'identité du jeu, pas un thème)
  ready: boolean;     // module disponible dans l'appli
  /** Autres façons de le nommer (recherche, voix). */
  aliases: string[];
}

export const CHANNELS: ChannelInfo[] = [
  { id: 'lgpe', name: 'Let’s Go Évoli', short: 'Let’s Go', color: '#c98a4b', ready: true, aliases: ['lets go', 'let s go', 'let\'s go', 'evoli', 'let\'s go evoli'] },
  { id: 'home', name: 'Pokémon HOME', short: 'HOME', color: '#2fb9a0', ready: false, aliases: ['home', 'pokemon home'] },
  { id: 'go', name: 'Pokémon GO', short: 'GO', color: '#3a7bd5', ready: false, aliases: ['go', 'pokemon go'] }
];
/** Jeux pas encore construits, affichés « bientôt » dans le sélecteur. */
export const UPCOMING = [
  { name: 'Rouge Feu', color: '#e3350d', aliases: ['rouge feu', 'rouge', 'vert feuille'] },
  { name: 'Soleil / Lune', color: '#f0a020', aliases: ['soleil', 'lune', 'ultra soleil', 'ultra lune'] }
];

export const CHANNEL_BY_ID = Object.fromEntries(CHANNELS.map(c => [c.id, c])) as Record<Channel, ChannelInfo>;
