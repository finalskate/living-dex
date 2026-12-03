/* ==========================================================================
 * core/rescue.ts — Sauvetage 3DS (avant la fermeture de Pokémon Bank)
 * --------------------------------------------------------------------------
 * Pokémon Bank ferme le 26 février 2027 (4 h, heure de Paris) : ensuite, plus
 * rien ne passe de la 3DS (ni des jeux DS par Poké Transporter) vers HOME.
 * La marche à suivre, cochée dans la sauvegarde (`save.rescue` : étape → date) :
 *   0. tes cartouches déclarées (une sauvegarde par cartouche, histoire finie
 *      d'un clic) ;
 *   1. tout ce qui est déjà dessus → Bank (Poké Transporter pour la Console
 *      virtuelle et les jeux DS) ;
 *   2. Bank → HOME, puis import de HOME (Gemini) : l'appli sait ce qui manque ;
 *   3. ce que SEULE la 3DS peut encore donner, cartouche par cartouche ;
 *   4. dernier passage Bank → HOME avant la date limite.
 * Fonctions pures, testables.
 * ========================================================================== */

import type { FormKey } from '../home/forms';
import { kitFor } from '../games/current';
import { BANK_END, GAMES, GAME_BY_ID, versionName, type GameId } from './catalog';
import { addSlot, logEvent, type SaveData, type SaveSlot } from './save';
import { OBTAINABLE, type Offer, type WhereResult } from './where';

/** Dernier délai conseillé : une semaine de marge avant la fermeture. */
export const RESCUE_TARGET = BANK_END - 7 * 864e5;
export const daysLeft = (end: number, now = Date.now()) => Math.ceil((end - now) / 864e5);

/** Jeux DS de 5e génération (pas de module dans l'appli) : seulement à vider. */
export const DS5_STEP = 'bank:ds5';

export const isDone = (s: SaveData, id: string) => !!s.rescue?.[id];
/** Coche / décoche une étape (date du jour). Avec son libellé, elle s'inscrit
 *  au journal (canal HOME) ; décochée, la ligne s'en va. */
export function toggleRescue(s: SaveData, id: string, on = !isDone(s, id), label?: string) {
  s.rescue ||= {};
  if (on) s.rescue[id] = new Date().toISOString(); else delete s.rescue[id];
  if (!label) return;
  const text = `Sauvetage 3DS : ${label}`;
  s.log = s.log.filter(e => !(e.kind === 'milestone' && e.game === 'home' && e.text === text));
  if (on) logEvent(s, { game: 'home', kind: 'milestone', text });
}

/** Toutes les étapes de l'histoire cochées (partie finie, Ligue battue). */
export function finishStory(s: SaveData, slot: SaveSlot) {
  const D = kitFor(slot.game, slot.version, slot.dlc).D;
  const g = s.games[slot.id];
  if (!g) return;
  const left = D.MILESTONES.filter(m => !g.milestones[m.id]);
  for (const m of left) g.milestones[m.id] = true;
  if (left.length) logEvent(s, { game: slot.game, ...(s.slots.length > 1 && { slot: slot.id }), kind: 'milestone', text: `Histoire finie (${left.length} étape${left.length > 1 ? 's' : ''} cochée${left.length > 1 ? 's' : ''})` });
}

/** Déclare une cartouche (jeu + version), histoire finie ou non. */
export function addCartridge(s: SaveData, game: GameId, version: string, finished: boolean): SaveSlot {
  const n = s.slots.filter(x => x.game === game && !x.archived).length;
  const slot = addSlot(s, { game, version, label: n ? `Cartouche ${n + 1}` : 'Cartouche' });
  if (finished) finishStory(s, slot);
  return slot;
}

/** Cartouches 3DS possibles (jeu × version) et celles déjà déclarées. */
export function cartridges(s: SaveData) {
  return GAMES.filter(g => g.platform === '3ds').flatMap(g => g.versions.map(v => ({
    game: g.id, version: v.id, name: versionName(g.id, v.id), color: v.color, transporter: g.home === 'transporter',
    slot: s.slots.find(x => x.game === g.id && x.version === v.id && !x.archived)
  })));
}

/** Sauvegardes 3DS en cours (à vider dans Bank). */
export const rescueSlots = (s: SaveData) => s.slots.filter(x => !x.archived && GAME_BY_ID[x.game]?.platform === '3ds');

export interface RescueGroup {
  /** Sauvegarde, ou null = jeu 3DS sans sauvegarde (partie neuve). */
  slot: string | null;
  game: GameId;
  name: string;
  now: { key: FormKey; offer: Offer }[];
  later: { key: FormKey; offer: Offer }[];
  fresh: { key: FormKey; offer: Offer }[];
}

/**
 * Formes que seule la 3DS peut encore te donner, rangées sous la cartouche qui
 * les donne le mieux (maintenant > plus tard > partie neuve). Une forme n'apparaît
 * qu'une fois ; les autres cartouches possibles restent dans `offer`… de la fiche.
 */
export function rescueGroups(w: WhereResult): RescueGroup[] {
  const groups = new Map<string, RescueGroup>();
  for (const e of w.entries) {
    if (!e.only3ds) continue;
    const o = e.offers.find(x => OBTAINABLE.has(x.status));
    if (!o) continue;
    const id = o.slot ?? `fresh:${o.game}`;
    let g = groups.get(id);
    if (!g) { g = { slot: o.slot, game: o.game, name: o.name, now: [], later: [], fresh: [] }; groups.set(id, g); }
    (o.status === 'now' ? g.now : o.status === 'later' ? g.later : g.fresh).push({ key: e.key, offer: o });
  }
  const size = (g: RescueGroup) => g.now.length * 1000 + g.later.length * 10 + g.fresh.length;
  return [...groups.values()].sort((a, b) => (a.slot ? 0 : 1) - (b.slot ? 0 : 1) || size(b) - size(a));
}

/** Les étapes à cocher, dans l'ordre (une par cartouche déclarée). */
export const rescueSteps = (s: SaveData) =>
  ['prep-apps', 'prep-premium', 'prep-keep', ...rescueSlots(s).map(x => `bank:${x.id}`), DS5_STEP, 'home-move', 'home-import', 'last'];

/** Avancement global : étapes cochées sur étapes utiles. */
export function rescueProgress(s: SaveData) {
  const steps = rescueSteps(s);
  const done = steps.filter(id => isDone(s, id)).length;
  return { done, total: steps.length };
}
