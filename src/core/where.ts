/* ==========================================================================
 * core/where.ts — « Où trouver ce qui me manque ? » (HOME national)
 * --------------------------------------------------------------------------
 * Pour chaque forme absente des boîtes HOME (jamais enregistrée, ou
 * enregistrée mais plus en boîte), ce que chacun de tes jeux peut te donner :
 *   - tes SAUVEGARDES (Réglages → Mes sauvegardes) : le plan de la partie, avec
 *     ses étapes cochées → maintenant / plus tard (après tel jalon) / avec un ami
 *     ou l'autre version / cas particulier ;
 *   - les jeux de l'appli SANS sauvegarde : faisable dans une partie neuve,
 *     version par version (exclusivités).
 * Puis le classement « quel jeu lancer ? » et ce que seule la 3DS peut donner
 * (Pokémon Bank ferme le 26 février 2027).
 * Pokémon GO et les événements ne sont pas comptés comme sources ici (GO :
 * seulement ce qui est déjà dans ton stockage importé).
 * Fonctions pures, testables.
 * ========================================================================== */

import { nameOf, type FormKey } from '../home/forms';
import type { Plan, Row } from '../games/types';
import { hasKit, kitFor, type Kit } from '../games/current';
import { howText } from '../games/engine';
import { GAMES, GAME_BY_ID, versionName, type GameId } from './catalog';
import { NATIONAL_KEYS, homeStates, type HomeState } from './home';
import { LGPE_DEFAULT, inBoxMap, ownedMap, spareMap, type SaveData, type SaveSlot } from './save';

/** now = faisable tout de suite dans la partie ; later = après un jalon ;
 *  away = avec un ami / l'autre version ; fresh = jeu sans sauvegarde dans l'appli ;
 *  special = cas particulier (événement, glitch…). */
export type OfferStatus = 'now' | 'later' | 'away' | 'fresh' | 'special';
const RANK: Record<OfferStatus, number> = { now: 0, later: 1, away: 2, fresh: 3, special: 4 };
/** Statuts qui veulent dire « tu peux l'avoir toi-même dans ce jeu ». */
export const OBTAINABLE = new Set<OfferStatus>(['now', 'later', 'fresh']);

export interface Offer {
  game: GameId;
  /** Sauvegarde (null = jeu sans sauvegarde). */
  slot: string | null;
  /** « Écarlate », « Épée ou Bouclier », « Lune · Compte 2 ». */
  name: string;
  platform: '3ds' | 'switch';
  status: OfferStatus;
  /** Comment / où (« Route 3 · 12 % », « après Badge Roche »…). */
  text: string;
}

export interface WhereEntry {
  key: FormKey;
  state: Extract<HomeState, 'missing' | 'seen'>;
  /** Meilleure offre d'abord. */
  offers: Offer[];
  /** Les seuls jeux qui peuvent te le donner sont sur 3DS. */
  only3ds: boolean;
  /** Aucun de tes jeux ne peut te le donner toi-même (ami, GO, événement…). */
  none: boolean;
  /** Déjà dans ton stockage Pokémon GO importé. */
  inGo: boolean;
}

export interface SlotRank {
  slot: string; game: GameId; name: string; platform: '3ds' | 'switch';
  now: FormKey[]; later: FormKey[];
  /** Obtenables dans ce jeu et dans aucun autre de tes jeux (ni dans un jeu sans sauvegarde). */
  unique: FormKey[];
}

export interface WhereResult {
  entries: WhereEntry[];
  bySlot: SlotRank[];
  byKey: Record<FormKey, WhereEntry>;
}

/* ----- Plan d'une sauvegarde -------------------------------------------------- */

/** Le plan d'une sauvegarde, avec ses étapes cochées, groupe « en plus » compris. */
export function slotPlan(s: SaveData, slot: SaveSlot, kit: Kit): Plan {
  const g = s.games[slot.id] || LGPE_DEFAULT;
  return kit.E.computePlan({
    owned: ownedMap(s, slot.game), spare: spareMap(s, slot.id), method: g.method, milestones: g.milestones,
    gifts: g.gifts, choices: g.choices, showAlola: true, inBox: inBoxMap(s, slot.id)
  });
}

/** Plan d'une partie neuve (rien de coché) : ne dépend pas de la sauvegarde, gardé en cache. */
const FRESH = new Map<string, Plan>();
function freshPlan(kit: Kit): Plan {
  let p = FRESH.get(kit.id);
  if (!p) {
    p = kit.E.computePlan({ owned: {}, spare: {}, method: {}, milestones: {}, gifts: {}, choices: {}, showAlola: true });
    FRESH.set(kit.id, p);
  }
  return p;
}

const pct = (r: number | null) => typeof r === 'number' ? ` · ${r < 1 ? '< 1' : Math.round(r)} %` : '';

/** Jalon qui bloque encore une ligne du plan (libellé), s'il y en a un. */
function blocking(kit: Kit, row: Row, plan: Plan): string | null {
  const E = kit.E, p = row.plan;
  if (!p) return null;
  const ids: string[] = [];
  if (p.via === 'capture') { const c = plan.captureList.find(x => x.key === p.raw); if (c?.nextMilestone) ids.push(c.nextMilestone); }
  if (p.via === 'cadeau' && p.gift) { const b = E.blockingMilestone(p.gift, plan.done); if (b) ids.push(b); }
  if (p.via === 'fixe' && p.fixed?.length) {
    const bs = p.fixed.map(f => E.blockingMilestone(f, plan.done));
    if (bs.every(Boolean)) ids.push(bs.sort((a, b) => E.MILESTONE_INDEX[a!] - E.MILESTONE_INDEX[b!])[0]!);
  }
  if (p.via === 'oeuf' && kit.D.breeding && !plan.done.has(kit.D.breeding.req)) ids.push(kit.D.breeding.req);
  for (const st of p.steps) {
    if (st.type === 'echange') {
      const src = E.SOURCES[st.to].find(x => x.mode === 'echange');
      const b = src && E.blockingMilestone(src, plan.done);
      if (b) ids.push(b);
    } else if (st.how.item && !st.how.trade) {
      const r = kit.D.STONES[st.how.item]?.req;
      if (r && !plan.done.has(r)) ids.push(r);
    }
  }
  if (!ids.length) return null;
  const last = ids.sort((a, b) => (E.MILESTONE_INDEX[b] ?? -1) - (E.MILESTONE_INDEX[a] ?? -1))[0];
  return E.milestoneLabel(last);
}

/** Texte court « comment » d'une ligne faisable. */
function howOf(kit: Kit, row: Row, plan: Plan, open: boolean): string {
  const p = row.plan!;
  const tail = (p.steps.some(st => st.type === 'evolution') ? ', puis évolution' : '')
    + (p.steps.some(st => st.type === 'echange') ? ', puis échange interne' : '');
  const raw = p.raw !== row.key ? `${nameOf(p.raw)} : ` : '';
  if (p.via === 'capture') {
    const c = plan.captureList.find(x => x.key === p.raw);
    const srcs = (open ? c?.open : c?.locked)?.length ? (open ? c!.open : c!.locked) : c?.open || [];
    const best = [...srcs].sort((a, b) => (b.rate ?? 0) - (a.rate ?? 0))[0];
    return `${raw}${best ? best.zoneName + (kit.D.rateWords ? '' : pct(best.rate)) : 'capture'}${tail}`;
  }
  if (p.via === 'reserve') return `un double de ${nameOf(p.raw)} en boîte${tail}`;
  if (p.via === 'cadeau') return `${raw}cadeau${p.gift ? ` · ${p.gift.zoneName}` : ''}${tail}`;
  if (p.via === 'fixe') return `${raw}rencontre unique${p.fixed?.[0] ? ` · ${p.fixed[0].zoneName}` : ''}${tail}`;
  if (p.via === 'oeuf') return `${raw}œuf à la Pension${tail}`;
  return row.note || '';
}

/** Ce qu'une ligne de plan dit de la forme dans cette partie. */
function offerOf(kit: Kit, plan: Plan, row: Row, inBox: Record<FormKey, boolean>, depth = 0): { status: OfferStatus; text: string } | null {
  if (row.owned) return { status: 'now', text: 'tu l’as déjà dans la partie : à transférer' };
  if (row.method === 'special') return { status: 'special', text: kit.D.SPECIAL[row.key] || 'cas particulier' };
  if (row.method === 'go' || !row.plan) {
    // Évolution d'un Pokémon unique (cadeau, rencontre fixe) : pour le living dex DU jeu il en
    // faudrait deux, mais pour HOME on peut faire évoluer le seul qu'on a.
    const e = kit.D.EVOLUTIONS[row.key];
    const base = e && row.options.includes('evolution') ? plan.rows.find(r => r.key === e.from) : undefined;
    const o = base && depth < 3 ? offerOf(kit, plan, base, inBox, depth + 1) : null;
    if (o && OBTAINABLE.has(o.status)) {
      const evo = `fais évoluer ${base!.owned ? 'ton' : 'le'} ${nameOf(e.from)} (${howText(e.how)}) : le seul de la partie`;
      return { status: o.status, text: base!.owned ? evo : `${o.text} → ${evo}` };
    }
    return { status: 'away', text: kit.D.AWAY_REASON[row.key] || kit.D.away.badge };
  }
  if (kit.E.doableNow(row, plan, inBox)) return { status: 'now', text: howOf(kit, row, plan, true) };
  const b = blocking(kit, row, plan);
  return { status: 'later', text: (b ? `après « ${b} » · ` : 'plus tard · ') + howOf(kit, row, plan, false) };
}

/* ----- Calcul complet ------------------------------------------------------------ */

export function whereToFind(s: SaveData): WhereResult {
  const st = homeStates(s);
  const targets = NATIONAL_KEYS.filter(k => st[k] === 'missing' || st[k] === 'seen');
  const want = new Set(targets);
  const offers: Record<FormKey, Offer[]> = {};
  targets.forEach(k => { offers[k] = []; });
  const several = (g: GameId) => s.slots.filter(x => x.game === g && !x.archived).length > 1;

  // 1. Tes sauvegardes.
  const live = s.slots.filter(x => !x.archived && hasKit(x.game));
  const bySlot: SlotRank[] = [];
  for (const slot of live) {
    const kit = kitFor(slot.game, slot.version, slot.dlc);
    const plan = slotPlan(s, slot, kit);
    const inBox = inBoxMap(s, slot.id);
    const mod = GAME_BY_ID[slot.game];
    const ver = versionName(slot.game, slot.version);
    const name = (mod.versions.length > 1 ? ver : mod.short) + (several(slot.game) ? ` · ${slot.label}` : '');
    const rank: SlotRank = { slot: slot.id, game: slot.game, name, platform: mod.platform, now: [], later: [], unique: [] };
    for (const row of plan.rows) {
      if (!want.has(row.key)) continue;
      const o = offerOf(kit, plan, row, inBox);
      if (!o) continue;
      offers[row.key].push({ game: slot.game, slot: slot.id, name, platform: mod.platform, ...o });
      if (o.status === 'now') rank.now.push(row.key);
      else if (o.status === 'later') rank.later.push(row.key);
    }
    bySlot.push(rank);
  }

  // 2. Les jeux de l'appli sans sauvegarde : une partie neuve, version par version.
  const withSave = new Set(live.map(x => x.game));
  for (const mod of GAMES) {
    if (!hasKit(mod.id) || withSave.has(mod.id)) continue;
    const okBy: Record<FormKey, { vs: string[]; text: string }> = {};
    for (const v of mod.versions) {
      const kit = kitFor(mod.id, v.id);
      const plan = freshPlan(kit);
      for (const row of plan.rows) {
        if (!want.has(row.key)) continue;
        const o = offerOf(kit, plan, row, {});
        if (!o || !OBTAINABLE.has(o.status)) continue;
        (okBy[row.key] ||= { vs: [], text: o.text }).vs.push(v.name);
      }
    }
    for (const [k, { vs, text }] of Object.entries(okBy)) {
      const all = vs.length === mod.versions.length;
      offers[k].push({
        game: mod.id, slot: null, name: mod.short, platform: mod.platform, status: 'fresh',
        text: (all ? '' : `${vs.join(' ou ')} seulement · `) + text
      });
    }
  }

  // 3. Tri, 3DS seule, aucun jeu.
  const inGo = new Set(s.specimens.filter(x => x.loc === 'go').map(x => x.form));
  const entries: WhereEntry[] = targets.map(k => {
    const list = offers[k].sort((a, b) => RANK[a.status] - RANK[b.status] || (a.platform === b.platform ? 0 : a.platform === 'switch' ? -1 : 1));
    const can = list.filter(o => OBTAINABLE.has(o.status));
    return {
      key: k, state: st[k] as WhereEntry['state'], offers: list,
      only3ds: can.length > 0 && can.every(o => o.platform === '3ds'),
      none: can.length === 0, inGo: inGo.has(k)
    };
  });
  const byKey = Object.fromEntries(entries.map(e => [e.key, e]));
  for (const r of bySlot) {
    r.unique = [...r.now, ...r.later].filter(k => byKey[k].offers.filter(o => OBTAINABLE.has(o.status)).every(o => o.game === r.game));
  }
  bySlot.sort((a, b) => b.now.length - a.now.length || b.unique.length - a.unique.length || b.later.length - a.later.length);
  return { entries, bySlot, byKey };
}
