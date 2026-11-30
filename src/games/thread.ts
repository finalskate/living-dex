/* ==========================================================================
 * games/thread.ts — Le fil de « Ma partie » : tout ce qui est utile, dans
 * l'ordre où tu vas le faire, numéroté.
 * --------------------------------------------------------------------------
 * 1. Ici (la zone où tu es) : captures, rencontres fixes, cadeaux, échanges,
 *    objets à ramasser.
 * 2. Sans bouger : évolutions prêtes (le double + l'objet dans le sac).
 * 3. Vers l'étape d'histoire suivante : chaque zone traversée (dans l'ordre
 *    du trajet) avec ce qu'il y a à y faire, puis l'étape elle-même, puis ce
 *    qu'elle débloque sur place.
 * Dépendances : une évolution qui attend un objet ramassé (ou acheté) plus
 * loin sur le fil se range juste après lui (« dès que tu as la Pierre Lune,
 * étape 3 ») ; un échange dont le Pokémon à donner s'attrape plus tôt sur le
 * fil le dit ; un cadeau débloqué par l'étape attend après elle.
 * « Pas maintenant » : mis de côté jusqu'à la prochaine étape d'histoire
 * cochée (save : progression.later[id] = nombre d'étapes faites).
 * Pur (aucun rendu) : testé dans tests/thread.test.ts.
 * ========================================================================== */

import { nameOf, type FormKey } from '../home/forms';
import type { Milestone, Plan, Source, ZoneNeedItem } from './types';
import type { RouteResult } from './route';
import { G } from './current';
import { bagItems, readyEvolutions, stillNeeded, type BagItem } from './bag';
import { townTrades, type TownTrade } from './trades';
import { lg, type SaveData } from '../core/save';

export type ThreadKind = 'capture' | 'fixed' | 'gift' | 'trade' | 'item' | 'buy' | 'evolve' | 'story' | 'after';
type ReadyEvo = ReturnType<typeof readyEvolutions>['ready'][number];

export interface ThreadItem {
  /** Numéro sur le fil (1, 2, 3…). */
  n: number;
  /** Identifiant stable (pour « Pas maintenant »). */
  id: string;
  kind: ThreadKind;
  /** Zone où ça se fait ('' = n'importe où). */
  zone: string;
  /** Le Pokémon concerné (capturé, reçu, obtenu par échange, cible d'évolution). */
  key?: FormKey;
  /** Capture : rencontre sauvage. */
  need?: ZoneNeedItem;
  /** Cadeau, rencontre fixe, cadeau après l'étape. */
  src?: Source;
  trade?: TownTrade;
  /** Objet à ramasser / acheter, et la note du lieu. */
  bag?: BagItem;
  spot?: { note: string; daily?: boolean };
  /** Évolution (prête, ou en attente d'un objet trouvé plus haut sur le fil). */
  evo?: ReadyEvo;
  milestone?: Milestone;
  /** Étape : captures qu'elle débloque. */
  unlocks?: FormKey[];
  unlockCount?: number;
  /** Pas encore faisable : pourquoi, et l'élément du fil dont ça dépend. */
  wait?: { text: string; on?: ThreadItem };
}

export interface Stop { zone: string; items: ThreadItem[]; target?: boolean }

export interface Thread {
  here: ThreadItem[];
  ready: ThreadItem[];
  /** Vers l'étape suivante (null : toute l'histoire est faite). */
  way: { milestone: Milestone; where: string | null; route: RouteResult | null; stops: Stop[]; unlocks: number } | null;
  /** L'étape d'après, en aperçu. */
  then: { milestone: Milestone; unlocks: number } | null;
  /** Mis de côté (« Pas maintenant »), jusqu'à la prochaine étape cochée. */
  later: ThreadItem[];
  all: ThreadItem[];
}

/** Nombre d'étapes d'histoire faites : « Pas maintenant » dure jusqu'à la suivante. */
export const storyCount = (plan: Plan) => G.D.MILESTONES.filter(m => m.id !== 'depart' && plan.done.has(m.id)).length;

/** L'élément est-il mis de côté ? */
export function isLater(save: SaveData, plan: Plan, id: string) {
  const at = lg(save).later?.[id];
  return at !== undefined && at >= storyCount(plan);
}

const unlocksOf = (plan: Plan, id: string) => plan.captureList.filter(c => c.nextMilestone === id);

export function buildThread(plan: Plan, save: SaveData, cur: string): Thread {
  const E = G.E, D = G.D;
  const done = plan.done;
  const zoneOk = (id: string) => !!E.ZONE_BY_ID[id] && done.has(E.ZONE_BY_ID[id].req);
  const bag = bagItems(plan, save);
  const bagBy = new Map(bag.map(b => [b.item, b]));
  const evo = readyEvolutions(plan, save);
  const later: ThreadItem[] = [];
  /** Objets encore à trouver (diminue à chaque ligne « à ramasser » posée). */
  const left = new Map(bag.map(b => [b.item, stillNeeded(b)]));
  /** Objets qui seront dans le sac après chaque ramassage (pour les évolutions en attente). */
  const have = new Map(bag.map(b => [b.item, b.have]));
  // Ce que les évolutions déjà prêtes vont prendre dans le sac.
  evo.ready.forEach(e => e.items.forEach(it => have.set(it, (have.get(it) ?? 0) - 1)));
  const pickedBy = new Map<string, ThreadItem[]>();
  let waiting = evo.waiting.slice();
  const placed = new Set<string>();
  const caught = new Map<FormKey, ThreadItem>();

  const keep = (it: ThreadItem, list: ThreadItem[]) => {
    if (isLater(save, plan, it.id)) { later.push(it); return false; }
    list.push(it);
    return true;
  };

  /** Après un ramassage : les évolutions en attente qui ont maintenant tout leur objet. */
  function unlockEvos(list: ThreadItem[], zone: string) {
    waiting = waiting.filter(e => {
      const ok = e.items.every(it => (have.get(it) ?? 0) > 0);
      if (!ok) return true;
      e.items.forEach(it => have.set(it, (have.get(it) ?? 0) - 1));
      const src = e.items.map(it => (pickedBy.get(it) || []).at(-1)).find(Boolean);
      const id = 'e:' + e.target;
      if (placed.has(id)) return false;
      placed.add(id);
      keep({ n: 0, id, kind: 'evolve', zone, key: e.target, evo: e, wait: { text: `dès que tu as : ${e.items.join(', ')}`, on: src } }, list);
      return false;
    });
  }

  /** Ce qu'il y a à faire dans une zone. `best` : zone retenue pour chaque capture du trajet. */
  function zoneItems(zone: string, opts: { best?: Map<FormKey, string> } = {}): ThreadItem[] {
    const out: ThreadItem[] = [];
    if (!zoneOk(zone)) return out;
    const zn = plan.zoneNeeds[zone];
    if (zn) {
      zn.open.slice().sort((a, b) => (b.rate ?? 0.4) - (a.rate ?? 0.4)).forEach(t => {
        if (caught.has(t.key)) return;
        if (opts.best && opts.best.get(t.key) !== zone) return;
        const it: ThreadItem = { n: 0, id: 'c:' + t.key, kind: 'capture', zone, key: t.key, need: t };
        if (keep(it, out)) caught.set(t.key, it);
      });
      zn.fixed.filter(f => E.isOpen(f.src, done)).forEach(f => {
        if (caught.has(f.key)) return;
        const it: ThreadItem = { n: 0, id: 'f:' + f.key + '@' + zone, kind: 'fixed', zone, key: f.key, src: f.src };
        if (keep(it, out)) caught.set(f.key, it);
      });
      zn.gifts.filter(x => x.src && E.isOpen(x.src, done)).forEach(x => {
        keep({ n: 0, id: 'g:' + (x.src!.giftId || x.key), kind: 'gift', zone, key: x.key, src: x.src }, out);
      });
    }
    townTrades(zone, plan, save).filter(t => t.open && t.need > 0).forEach(t => {
      const it: ThreadItem = { n: 0, id: `t:${t.give}>${t.get}`, kind: 'trade', zone, key: t.get, trade: t };
      // Le Pokémon à donner manque : attrapé plus haut sur le fil, ou à trouver d'abord.
      if (!t.giveSpare && !t.giveKept) it.wait = caught.has(t.give) ? { text: `avec le ${nameOf(t.give)} attrapé`, on: caught.get(t.give)! } : { text: `il te faut d’abord un ${nameOf(t.give)}` };
      keep(it, out);
    });
    // Objets à ramasser ici (un par endroit noté, tant qu'il en manque).
    bag.forEach(b => {
      (b.info?.spots || []).filter(sp => sp.zone === zone).forEach((sp, i) => {
        if ((left.get(b.item) ?? 0) <= 0) return;
        const it: ThreadItem = { n: 0, id: `i:${b.item}@${zone}#${i}`, kind: 'item', zone, bag: b, spot: { note: sp.note, daily: sp.daily } };
        if (!keep(it, out)) return;
        left.set(b.item, (left.get(b.item) ?? 0) - 1);
        have.set(b.item, (have.get(b.item) ?? 0) + 1);
        pickedBy.set(b.item, [...(pickedBy.get(b.item) || []), it]);
        unlockEvos(out, zone);
      });
    });
    // Boutique : les objets en vente qui manquent à une évolution dont tu as le double.
    if (D.shop?.zone === zone) {
      const short = new Map<string, number>();
      waiting.forEach(e => e.items.forEach(it => { if ((have.get(it) ?? 0) <= 0) short.set(it, (short.get(it) ?? 0) + 1); }));
      short.forEach((n, item) => {
        const b = bagBy.get(item);
        if (!b?.buyable) return;
        const it: ThreadItem = { n: 0, id: `b:${item}`, kind: 'buy', zone, bag: b, spot: { note: D.shop.text } };
        if (!keep(it, out)) return;
        have.set(item, (have.get(item) ?? 0) + n);
        pickedBy.set(item, [...(pickedBy.get(item) || []), it]);
        unlockEvos(out, zone);
      });
    }
    return out;
  }

  // 1. Ici.
  const here = zoneItems(cur);

  // 2. Sans bouger : évolutions prêtes tout de suite.
  const ready: ThreadItem[] = [];
  evo.ready.forEach(e => keep({ n: 0, id: 'e:' + e.target, kind: 'evolve', zone: '', key: e.target, evo: e }, ready));

  // 3. Vers l'étape suivante.
  const m = D.MILESTONES.find(x => !done.has(x.id)) || null;
  let way: Thread['way'] = null;
  let then: Thread['then'] = null;
  if (m) {
    const where = m.where && E.ZONE_BY_ID[m.where] ? m.where : null;
    let route = where && where !== cur ? G.R.findRoute(cur, where, done) : null;
    // Le vol est le plus court, mais à pied on passe par des zones utiles :
    // si ce n'est pas beaucoup plus long, on marche (c'est tout l'intérêt du fil).
    if (route?.steps.some(st => st.via === 'fly') && D.flyMilestone) {
      const noFly = new Set(done); noFly.delete(D.flyMilestone);
      const walk = G.R.findRoute(cur, where!, noFly);
      const useful = (r: RouteResult) => r.steps.filter(st => st.to !== where && (plan.zoneNeeds[st.to]?.open.length || 0) > 0).length;
      if (walk?.ok && walk.steps.length <= 5 && useful(walk) > useful(route)) route = walk;
    }
    // Zones traversées, jusqu'au premier passage encore fermé.
    const ids: string[] = [];
    for (const st of route?.steps || []) {
      if (st.needs.some(n => !n.done)) break;
      if (!ids.includes(st.to) && st.to !== cur) ids.push(st.to);
    }
    // Une capture possible dans plusieurs zones du trajet : là où elle est la plus fréquente.
    const best = new Map<FormKey, string>();
    const bestRate = new Map<FormKey, number>();
    ids.forEach(id => (zoneOk(id) ? plan.zoneNeeds[id]?.open || [] : []).forEach(t => {
      const r = t.rate ?? 0.4;
      if (!best.has(t.key) || r > bestRate.get(t.key)!) { best.set(t.key, id); bestRate.set(t.key, r); }
    }));
    const stops: Stop[] = ids.map(id => ({ zone: id, items: zoneItems(id, { best }) }));
    const unl = unlocksOf(plan, m.id);
    const story: ThreadItem = { n: 0, id: 'm:' + m.id, kind: 'story', zone: where || '', milestone: m,
      unlocks: unl.map(c => c.key), unlockCount: unl.reduce((n, c) => n + c.count, 0) };
    let last = stops.find(s => s.zone === where);
    if (!last) { last = { zone: where === cur ? cur : where || '', items: [] }; stops.push(last); }
    last.target = true;
    last.items.push(story);
    // Ce que l'étape débloque sur place : cadeaux et rencontres fixes.
    const zn = where ? plan.zoneNeeds[where] : null;
    const opensWith = (src: Source) => !E.isOpen(src, done) && src.req.includes(m.id) && src.req.every(r => r === m.id || done.has(r));
    zn?.gifts.filter(x => x.src && opensWith(x.src)).forEach(x => {
      last!.items.push({ n: 0, id: 'g:' + (x.src!.giftId || x.key), kind: 'after', zone: where!, key: x.key, src: x.src, wait: { text: 'après l’étape', on: story } });
    });
    zn?.fixed.filter(f => opensWith(f.src)).forEach(f => {
      last!.items.push({ n: 0, id: 'f:' + f.key + '@' + where, kind: 'after', zone: where!, key: f.key, src: f.src, wait: { text: 'après l’étape', on: story } });
    });
    way = { milestone: m, where, route, stops: stops.filter(s => s.items.length || s.target), unlocks: story.unlockCount! };
    const m2 = D.MILESTONES.find(x => !done.has(x.id) && x.id !== m.id);
    if (m2) then = { milestone: m2, unlocks: unlocksOf(plan, m2.id).reduce((n, c) => n + c.count, 0) };
  }

  // Numérotation, dans l'ordre d'affichage.
  const all = [...here, ...ready, ...(way?.stops.flatMap(s => s.items) || [])];
  all.forEach((it, i) => { it.n = i + 1; });
  return { here, ready, way, then, later, all };
}
