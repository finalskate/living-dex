/* ==========================================================================
 * core/games.ts — Registre des « canaux » : chaque jeu suivi (et HOME, GO)
 * --------------------------------------------------------------------------
 * Un seul endroit pour le nom, la couleur et l'état d'un jeu. Le sélecteur
 * de jeu, le journal (filtre par jeu) et les commandes vocales (« change de
 * jeu ») lisent tous ce registre. Les jeux eux-mêmes sont décrits dans
 * core/catalog.ts : un jeu construit (`ready`) devient un canal ; les autres
 * sont affichés « bientôt ».
 * ========================================================================== */

import { GAMES, type GameId } from './catalog';

export type { GameId } from './catalog';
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

/** Nom affiché d'un jeu construit (Let's Go : la version jouée jusqu'ici). */
const SHOWN: Partial<Record<GameId, string>> = { lgpe: 'Let’s Go Évoli' };

export const CHANNELS: ChannelInfo[] = [
  ...GAMES.filter(g => g.ready).map(g => ({ id: g.id, name: SHOWN[g.id] || g.name, short: g.short, color: g.color, ready: true, aliases: g.aliases })),
  { id: 'home', name: 'Pokémon HOME', short: 'HOME', color: '#2fb9a0', ready: true, aliases: ['home', 'pokemon home'] },
  { id: 'go', name: 'Pokémon GO', short: 'GO', color: '#3a7bd5', ready: false, aliases: ['go', 'pokemon go'] }
];
/** Jeux pas encore construits, affichés « bientôt » dans le sélecteur. */
export const UPCOMING = GAMES.filter(g => !g.ready).map(g => ({ id: g.id, name: g.name, color: g.color, aliases: g.aliases }));

export const CHANNEL_BY_ID = Object.fromEntries([
  ...GAMES.map(g => [g.id, { id: g.id, name: g.name, short: g.short, color: g.color, ready: g.ready, aliases: g.aliases }]),
  ...CHANNELS.map(c => [c.id, c])
]) as Record<Channel, ChannelInfo>;
