/* ==========================================================================
 * core/balls.ts — Poké Balls (registre commun à tous les jeux)
 * --------------------------------------------------------------------------
 * La Ball d'un spécimen le suit dans HOME : on la note à la capture
 * (bouton, journal ou voix). `games` = jeux où on peut l'utiliser.
 * ========================================================================== */

import type { GameId } from './games';

export type BallId = 'poke' | 'super' | 'hyper' | 'master' | 'honor';

export interface BallInfo { id: BallId; name: string; color: string; games: GameId[]; aliases: string[] }

export const BALLS: BallInfo[] = [
  { id: 'poke', name: 'Poké Ball', color: '#e3350d', games: ['lgpe'], aliases: ['poke ball', 'pokeball', 'poke'] },
  { id: 'super', name: 'Super Ball', color: '#3a7bd5', games: ['lgpe'], aliases: ['super ball', 'superball', 'super'] },
  { id: 'hyper', name: 'Hyper Ball', color: '#f2c200', games: ['lgpe'], aliases: ['hyper ball', 'hyperball', 'hyper'] },
  { id: 'master', name: 'Master Ball', color: '#8a3fc7', games: ['lgpe'], aliases: ['master ball', 'masterball', 'master'] },
  { id: 'honor', name: 'Honor Ball', color: '#f4f4f4', games: ['lgpe'], aliases: ['honor ball', 'honorball', 'honneur', 'honor'] }
];
export const BALL_BY_ID = Object.fromEntries(BALLS.map(b => [b.id, b])) as Record<BallId, BallInfo>;
export const ballsFor = (g: GameId) => BALLS.filter(b => b.games.includes(g));
