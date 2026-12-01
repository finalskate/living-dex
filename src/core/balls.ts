/* ==========================================================================
 * core/balls.ts — Poké Balls (registre commun à tous les jeux)
 * --------------------------------------------------------------------------
 * La Ball d'un spécimen le suit dans HOME : on la note à la capture
 * (bouton, journal ou voix). `games` = jeux où on peut l'utiliser.
 * ========================================================================== */

import type { GameId } from './games';

/** Id court (« poke », « luxe »…). Les Balls des autres jeux servent à l'import HOME. */
export type BallId = string;

export interface BallInfo { id: BallId; name: string; color: string; games: GameId[]; aliases: string[] }

/** Balls de 3e génération qu'on trouve aussi dans Rouge Feu / Vert Feuille. */
const FRLG_BALLS = ['safari', 'filet', 'scuba', 'faiblo', 'bis', 'chrono', 'luxe'];
/** Diamant Étincelant / Perle Scintillante : celles de Rouge Feu + 4e génération. */
const BDSP_BALLS = [...FRLG_BALLS, 'soin', 'rapide', 'sombre', 'memoire'];
/** Épée / Bouclier : celles de Diamant / Perle + Balls Noigrume (Fabri-Doudou), Compète, Rêve, Ultra Ball. */
const SWSH_BALLS = [...BDSP_BALLS, 'niveau', 'appat', 'masse', 'love', 'copain', 'lune', 'speed', 'competition', 'reve', 'ultra'];
/** Écarlate / Violet : celles d'Épée / Bouclier sans Safari ni Compète Ball. */
const SV_BALLS = SWSH_BALLS.filter(b => b !== 'safari' && b !== 'competition');
/** Légendes Arceus : Balls de Hisui (Poké, Super, Hyper Ball ci-dessus + celles-ci). */
const PLA_BALLS = ['masse', 'plume', 'envol', 'propulse', 'megamasse', 'gigamasse', 'origine'];
/** Légendes Z-A : les mêmes qu'Épée / Bouclier (Safari, Compète, Rêve, Ultra Ball comprises). */
const ZA_BALLS = SWSH_BALLS;
/** Ultra-Soleil / Ultra-Lune (et Soleil / Lune) : celles d'Épée / Bouclier sans Safari ni Compète Ball (Ultra Ball = Bête Ball des Ultra-Chimères). */
const USUM_BALLS = SWSH_BALLS.filter(b => b !== 'safari' && b !== 'competition');
/** X / Y : celles de Diamant / Perle sans Safari Ball (pas de Balls Noigrume, ni Rêve, ni Ultra Ball). */
const XY_BALLS = BDSP_BALLS.filter(b => b !== 'safari');
/** Rubis Oméga / Saphir Alpha : celles de Diamant / Perle (Safari Ball comprise : Parc Safari). */
const ORAS_BALLS = BDSP_BALLS;
/** Rouge / Bleu / Jaune : Poké, Super, Hyper, Master Ball ci-dessous + Safari Ball. Au transfert,
 *  Poké Transporter les met tous dans une Poké Ball (la 1re génération ne note pas la Ball). */
const VC1_BALLS = ['safari'];
/** Or / Argent / Cristal : Parc Ball (Concours de Capture) et Balls Noigrume de Fargas (Écorcia).
 *  Au transfert, Poké Transporter les met aussi toutes dans une Poké Ball. */
const VC2_BALLS = ['parc', 'speed', 'niveau', 'appat', 'masse', 'love', 'copain', 'lune'];

export const BALLS: BallInfo[] = [
  { id: 'poke', name: 'Poké Ball', color: '#e3350d', games: ['lgpe', 'frlg', 'bdsp', 'swsh', 'pla', 'sv', 'za', 'usum', 'sm', 'xy', 'oras', 'vc1', 'vc2'], aliases: ['poke ball', 'pokeball', 'poke'] },
  { id: 'super', name: 'Super Ball', color: '#3a7bd5', games: ['lgpe', 'frlg', 'bdsp', 'swsh', 'pla', 'sv', 'za', 'usum', 'sm', 'xy', 'oras', 'vc1', 'vc2'], aliases: ['super ball', 'superball', 'super'] },
  { id: 'hyper', name: 'Hyper Ball', color: '#f2c200', games: ['lgpe', 'frlg', 'bdsp', 'swsh', 'pla', 'sv', 'za', 'usum', 'sm', 'xy', 'oras', 'vc1', 'vc2'], aliases: ['hyper ball', 'hyperball', 'hyper'] },
  { id: 'master', name: 'Master Ball', color: '#8a3fc7', games: ['lgpe', 'frlg', 'bdsp', 'swsh', 'sv', 'za', 'usum', 'sm', 'xy', 'oras', 'vc1', 'vc2'], aliases: ['master ball', 'masterball', 'master'] },
  { id: 'honor', name: 'Honor Ball', color: '#f4f4f4', games: ['lgpe', 'frlg', 'bdsp', 'swsh', 'sv', 'za', 'usum', 'sm', 'xy', 'oras'], aliases: ['honor ball', 'honorball', 'honneur', 'honor'] },
  // Autres jeux (import de la collection HOME ; certaines aussi dans Rouge Feu) : pas proposées dans Let's Go.
  ...([
    ['safari', 'Safari Ball', '#6a8f3a'], ['filet', 'Filet Ball', '#3aa0a0'], ['scuba', 'Scuba Ball', '#2f7fd0'],
    ['faiblo', 'Faiblo Ball', '#8fbf3f'], ['bis', 'Bis Ball', '#e0603a'], ['chrono', 'Chrono Ball', '#e8e8e8'],
    ['luxe', 'Luxe Ball', '#2b2b2b'], ['memoire', 'Mémoire Ball', '#d0306a'],
    ['soin', 'Soin Ball', '#f090c0'], ['rapide', 'Rapide Ball', '#f0c030'], ['sombre', 'Sombre Ball', '#303050'],
    ['niveau', 'Niveau Ball', '#e0a020'], ['appat', 'Appât Ball', '#3060c0'], ['masse', 'Masse Ball', '#707070'],
    ['love', 'Love Ball', '#f070a0'], ['copain', 'Copain Ball', '#50a050'], ['lune', 'Lune Ball', '#405080'],
    ['speed', 'Speed Ball', '#f0b020'], ['parc', 'Parc Ball', '#f0d040'], ['competition', 'Compète Ball', '#e0a040'],
    ['reve', 'Rêve Ball', '#f0a0d0'], ['ultra', 'Ultra Ball', '#3a3a8a'], ['bizarre', 'Bizarre Ball', '#8a6ab0'],
    ['origine', 'Origine Ball', '#d0d0d0'], ['go', 'GO Ball', '#3a7bd5'],
    ['plume', 'Plume Ball', '#c8d8e8'], ['envol', 'Envol Ball', '#7ab0e0'], ['propulse', 'Propulse Ball', '#4a6ab0'],
    ['megamasse', 'Mégamasse Ball', '#7a7a7a'], ['gigamasse', 'Gigamasse Ball', '#4a4a4a']
  ] as [string, string, string][]).map(([id, name, color]) => ({ id, name, color, games: [...(FRLG_BALLS.includes(id) ? ['frlg'] : []), ...(BDSP_BALLS.includes(id) ? ['bdsp'] : []), ...(SWSH_BALLS.includes(id) ? ['swsh'] : []), ...(PLA_BALLS.includes(id) ? ['pla'] : []), ...(SV_BALLS.includes(id) ? ['sv'] : []), ...(ZA_BALLS.includes(id) ? ['za'] : []), ...(USUM_BALLS.includes(id) ? ['usum', 'sm'] : []), ...(XY_BALLS.includes(id) ? ['xy'] : []), ...(ORAS_BALLS.includes(id) ? ['oras'] : []), ...(VC1_BALLS.includes(id) ? ['vc1'] : []), ...(VC2_BALLS.includes(id) ? ['vc2'] : [])] as GameId[], aliases: [name.toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '')] }))
];
export const BALL_BY_ID = Object.fromEntries(BALLS.map(b => [b.id, b])) as Record<BallId, BallInfo>;
const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '');
/** Retrouve une Ball citée dans un texte libre (« Hyper Ball », « Luxury Ball »…). */
const EN: Record<string, BallId> = { great: 'super', ultra: 'hyper', premier: 'honor', luxury: 'luxe', cherish: 'memoire', heal: 'soin', quick: 'rapide', dusk: 'sombre', net: 'filet', dive: 'scuba', nest: 'faiblo', repeat: 'bis', timer: 'chrono', level: 'niveau', lure: 'appat', heavy: 'masse', friend: 'copain', moon: 'lune', fast: 'speed', dream: 'reve', beast: 'ultra', strange: 'bizarre', sport: 'competition' };
export function ballInText(text: string): BallId | undefined {
  const t = norm(text);
  for (const b of BALLS) if (t.includes(norm(b.name))) return b.id;
  const m = t.match(/\b([a-z]+) ball\b/);
  if (m && EN[m[1]]) return EN[m[1]];
  if (/\bpoke ?ball\b/.test(t)) return 'poke';
  return undefined;
}
export const ballsFor = (g: GameId) => BALLS.filter(b => b.games.includes(g));
