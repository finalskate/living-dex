/* ==========================================================================
 * games/engine.ts — Moteur de calcul du living dex, commun à tous les jeux
 * --------------------------------------------------------------------------
 * Né du moteur de Let's Go (port de la v1, logique inchangée), il reçoit
 * maintenant les DONNÉES d'un jeu (GameData) et calcule :
 *   - pour chaque cible manquante, LA méthode retenue (auto ou forcée) et la
 *     chaîne concrète « capture X → fais évoluer → … » ;
 *   - la LISTE DE CAPTURES agrégée (combien de spécimens de chaque espèce
 *     attraper, pour quelles cibles) ;
 *   - les cadeaux, échanges internes, ce qui se fait « ailleurs » (Parc GO,
 *     échange avec un ami), les œufs à la Pension, les pierres ;
 *   - un score par zone (« ce qui te manque ici et que tu peux attraper »).
 *
 * Principe clé du living dex : faire évoluer CONSOMME un spécimen. Pour
 * garder Abo ET Arbok, il faut 2 Abo. Le moteur compte donc des « unités »
 * (spécimens à produire) et pas seulement des espèces.
 *
 * Reproduction (Rouge Feu…) : dès qu'un membre d'une famille est (ou sera)
 * à toi, les autres spécimens de sa forme de base peuvent venir d'œufs.
 * Sans `breeding` dans les données (Let's Go), rien ne change.
 * ========================================================================== */

import { keyByName, nameOf, dexNum, type FormKey } from '../home/forms';
import type {
  EncMode, EngineState, EvoHow, Evolution, GameData, Method, Plan, Row, Source, UnitPlan,
  CaptureNeed, GiftTodo, TradeTodo, FixedTodo, ZoneNeeds, Zone
} from './types';

export const WILD_MODES = new Set<EncMode>(['sol', 'eau', 'ciel', 'rare', 'rare-eau', 'rare-ciel', 'canne', 'super-canne', 'mega-canne', 'eclate-roc',
  'radar', 'essaim', 'miel', 'souterrain', 'quotidien', 'raid', 'aventure', 'baie',
  'arbre', 'minerai', 'distorsion', 'apparition', 'mega-apparition', 'alpha', 'dimension',
  'sos', 'scan', 'plage', 'breche', 'horde', 'safari', 'dexnav', 'plongee', 'mirage', 'coup-boule', 'concours']);

export const isAlola = (k: FormKey) => k.endsWith('-alola');
/** Espèce de Kanto correspondant à une forme d'Alola : "26-alola" → "26". */
export const alolaBase = (k: FormKey) => k.split('-')[0];
/** Forme régionale (Alola, Galar…) : « 52-galar ». */
const isRegionalForm = (k: FormKey) => k.includes('-');

export const METHOD_LABELS_BASE: Record<Method, string> = {
  capture: 'Capture', cadeau: 'Cadeau', fixe: 'Rencontre fixe', echange: 'Échange interne',
  evolution: 'Évolution', go: 'Ailleurs', special: 'Cas particulier', oeuf: 'Œuf (Pension)'
};

/** Texte court d'une méthode d'évolution. */
export function howText(how: EvoHow): string {
  const extra = how.note ? ` (${how.note})` : '';
  if (how.lvl) return `niv. ${how.lvl}${extra}`;
  if (how.trade) return `échange${how.item ? ` en tenant ${how.item}` : ''}${extra}`;
  if (how.item) return how.item + extra;
  if (how.friend) return `bonheur${extra}`;
  if (how.candy) return 'bonbons (GO)';
  return how.note || '?';
}

export type Engine = ReturnType<typeof createEngine>;

export function createEngine(D: GameData) {
  /* ----- 1. Index des cibles ---------------------------------------------- */
  const SPECIES_KEYS = D.SPECIES_KEYS;
  const ALOLA_KEYS = D.EXTRA_KEYS;
  const ALL_KEYS = SPECIES_KEYS.concat(ALOLA_KEYS);
  const IN_GAME = new Set(ALL_KEYS);
  const EXTRA = new Set(ALOLA_KEYS);
  /** Erreurs de données détectées au chargement (noms inconnus, etc.). */
  const LOAD_ERRORS: string[] = [];

  /* ----- 2. Index des rencontres ------------------------------------------ */
  const ZONE_BY_ID: Record<string, Zone> = {};
  const SOURCES: Record<FormKey, Source[]> = {};
  ALL_KEYS.forEach(k => { SOURCES[k] = []; });

  /** Clé de forme d'une rencontre (nom français écrit dans les données). */
  function encounterKey(nom: string): FormKey | undefined {
    const k = keyByName(nom);
    return k && IN_GAME.has(k) ? k : undefined;
  }

  D.ZONES.forEach(zone => {
    ZONE_BY_ID[zone.id] = zone;
    zone.enc.forEach(([nom, mode, rate, note, extraReq, group, giveName]) => {
      const key = encounterKey(nom);
      if (!key) { LOAD_ERRORS.push(`Zone « ${zone.name} » : Pokémon inconnu « ${nom} »`); return; }
      // Jalons : celui de la zone + ceux de l'entrée + implicites (surf, cannes…).
      const req = [zone.req].concat(Array.isArray(extraReq) ? extraReq : [], D.MODE_REQ[mode] || []);
      let give: FormKey | null = null;
      if (mode === 'echange') {
        give = giveName ? (keyByName(giveName) || null) : alolaBase(key);
        if (!give) LOAD_ERRORS.push(`Zone « ${zone.name} » : Pokémon à donner inconnu « ${giveName} »`);
      }
      SOURCES[key].push({
        zone: zone.id, zoneName: zone.name, mode, rate, note: note || '',
        req: Array.from(new Set(req)), group: group || null,
        // Un cadeau ou un groupe de cadeaux ne se reçoit qu'une fois.
        giftId: mode === 'cadeau' ? (group || `${zone.id}:${key}`) : null,
        give
      });
    });
  });

  Object.entries(D.EVOLUTIONS).forEach(([to, e]) => {
    if (!IN_GAME.has(to) || !IN_GAME.has(e.from)) LOAD_ERRORS.push(`Évolution invalide ${e.from} → ${to}`);
  });

  /* ----- Familles (reproduction) ------------------------------------------- */
  /** Forme de base d'une famille (ce qui éclot d'un œuf). */
  const rootOf = (k: FormKey): FormKey => { let b = k; while (D.EVOLUTIONS[b] && IN_GAME.has(D.EVOLUTIONS[b].from)) b = D.EVOLUTIONS[b].from; return b; };
  const NO_EGG = new Set(D.breeding?.noEgg || []);
  /** Peut-on obtenir cette forme en œuf ? (c'est la base de sa famille, et elle se reproduit) */
  const eggable = (k: FormKey) => !!D.breeding && rootOf(k) === k && !NO_EGG.has(k)
    && (!isRegionalForm(k) || (!!D.breeding.regionalEggs && !D.EVOLUTIONS[alolaBase(k)]));
  /** Membres d'une famille (pour savoir si un parent est en boîte). */
  const FAMILY: Record<FormKey, FormKey[]> = {};
  ALL_KEYS.forEach(k => { (FAMILY[rootOf(k)] ||= []).push(k); });

  /* ----- 3. Helpers sur les sources --------------------------------------- */
  const MILESTONE_INDEX: Record<string, number> = {};
  D.MILESTONES.forEach((m, i) => { MILESTONE_INDEX[m.id] = i; });
  const milestoneLabel = (id: string) => D.MILESTONES.find(m => m.id === id)?.label ?? id;

  /** Une source est-elle accessible avec les jalons cochés ? */
  const isOpen = (src: Source, done: Set<string>) => src.req.every(r => done.has(r));

  /** Jalon le plus tardif exigé par une source (pour dire « plus tard : … »). */
  function blockingMilestone(src: Source, done: Set<string>): string | null {
    const missing = src.req.filter(r => !done.has(r));
    if (!missing.length) return null;
    return missing.sort((a, b) => MILESTONE_INDEX[b] - MILESTONE_INDEX[a])[0];
  }

  /** Sources de capture « répétables » (sauvage, achat, fossile quotidien). */
  function catchSources(key: FormKey): Source[] {
    return SOURCES[key].filter(s => WILD_MODES.has(s.mode) || s.mode === 'achat' || s.mode === 'fossile');
  }

  /** Meilleur taux connu en capture « normale » (hors apparitions rares). */
  function bestRate(key: FormKey): number {
    let best = 0;
    catchSources(key).forEach(s => {
      if (s.mode === 'achat' || s.mode === 'fossile') best = Math.max(best, 100);
      else if (typeof s.rate === 'number' && !s.mode.startsWith('rare')) best = Math.max(best, s.rate);
    });
    return best;
  }

  const hasMode = (key: FormKey, mode: EncMode) => SOURCES[key].some(s => s.mode === mode);

  /** Évolution faisable dans le jeu (niveau, pierre, bonheur ; échange avec un ami si le jeu le permet) ? */
  function soloEvolution(key: FormKey): Evolution | null {
    const e = D.EVOLUTIONS[key];
    if (!e || e.how.candy) return null; // bonbons GO : impossible ici
    if (e.how.trade && !D.tradeEvoFriend) return null; // échange : impossible en solo
    return e;
  }

  /** Une clé est-elle faisable « ailleurs » (Parc GO, ami) ? Un cas particulier : non. */
  const goPossible = (key: FormKey) => !D.SPECIAL[key];

  /**
   * Réglages du choix capture / évolution.
   * easyRate : au-dessus, la capture directe est « facile » et passe devant
   * l'évolution (sauf si la forme évoluée n'est attrapable que plus tard).
   * Entre 5 % et easyRate, l'évolution passe devant si elle est faisable
   * MAINTENANT (pré-évolution en réserve ou attrapable, pierre trouvable) :
   * ex. Roucarnage (5 % dans le ciel) via un Roucoups (35 %) monté niv. 36.
   * Sous 5 % : évolution si possible (comme la v1). easyRate = 5 → règles v1.
   */
  const RULES = { easyRate: 10 };

  /* ----- 4. Méthodes possibles pour GARDER une cible ---------------------- */
  const METHOD_LABELS: Record<Method, string> = { ...METHOD_LABELS_BASE, go: D.away.method };

  function methodOptions(key: FormKey): Method[] {
    const opts: Method[] = [];
    if (catchSources(key).length) opts.push('capture');
    if (hasMode(key, 'cadeau')) opts.push('cadeau');
    if (hasMode(key, 'fixe')) opts.push('fixe');
    if (hasMode(key, 'echange')) opts.push('echange');
    if (soloEvolution(key)) opts.push('evolution');
    if (eggable(key)) opts.push('oeuf');
    if (D.SPECIAL[key]) opts.push('special');
    if (goPossible(key)) opts.push('go');
    return opts;
  }

  /* ----- 5. Calcul du plan complet ---------------------------------------- */
  function computePlan(state: EngineState): Plan {
    const done = new Set(Object.keys(state.milestones).filter(k => state.milestones[k]));
    done.add('depart');
    const targets = state.showAlola ? ALL_KEYS : SPECIES_KEYS;
    const dexGoal = D.goal === 'dex';

    // Réserves (spécimens en trop) : un budget consommé au fil du calcul.
    const spareBudget: Record<FormKey, number> = { ...(state.spare || {}) };

    // Cadeaux encore disponibles. Un groupe (dojo, fossile-ms) n'offre qu'UN
    // Pokémon : celui choisi.
    const giftsReceived = state.gifts || {};
    /** Choix faits, plus ceux qui en découlent (X / Y : l'oiseau légendaire et le starter de Shauna suivent le starter). */
    const choices: Record<string, FormKey> = { ...(state.choices || {}) };
    for (const l of D.choiceLinks || []) if (!choices[l.group] && choices[l.from] && l.map[choices[l.from]]) choices[l.group] = l.map[choices[l.from]];
    /** Rencontres fixes encore possibles : celles d'un groupe suivent le choix (un seul des oiseaux légendaires de X / Y). */
    const fixedOpen = (key: FormKey) => SOURCES[key].filter(s => s.mode === 'fixe' && (!s.group || !choices[s.group] || choices[s.group] === key));
    /** Choix à faire (starter) : groupe encore ni choisi ni reçu. */
    const pending = new Set((D.askChoice || []).filter(g => !choices[g] && !giftsReceived[g]));
    const isPending = (src?: Source | null) => !!src?.group && pending.has(src.group);
    const choiceMembers = (group: string) => ALL_KEYS.filter(k => SOURCES[k].some(s => s.mode === 'cadeau' && s.group === group));
    function giftAvailable(key: FormKey): Source | null {
      return SOURCES[key].find(s => {
        if (s.mode !== 'cadeau' || giftsReceived[s.giftId!]) return false;
        if (s.group) {
          const choice = choices[s.group];
          if (choice && choice !== key) return false;
        }
        return true;
      }) || null;
    }
    const giftConsumed: Record<string, FormKey> = {};

    // Reproduction : familles dont un membre est en boîte ou prévu par le plan.
    const inBox = state.inBox || {};
    const familyPlanned = new Set<FormKey>();
    ALL_KEYS.forEach(k => { if (inBox[k] || (spareBudget[k] || 0) > 0) familyPlanned.add(rootOf(k)); });
    const eggOk = (key: FormKey) => eggable(key) && familyPlanned.has(key);

    const catchableNow = (key: FormKey) => catchSources(key).some(s => isOpen(s, done));

    /**
     * Faut-il préférer l'évolution à la capture directe ? Oui quand la forme
     * évoluée n'est attrapable que plus tard alors que sa pré-évolution l'est
     * déjà (ex. Rhinoféros via un Rhinocorne de la Grotte Sombre → niv. 42).
     */
    function evolutionBeatsCapture(key: FormKey): boolean {
      const evo = soloEvolution(key);
      if (!evo || catchableNow(key)) return false;
      const sub = resolveUnit(evo.from, { dryRun: true });
      return sub.via === 'reserve' || (sub.via === 'capture' && catchableNow(sub.raw));
    }

    /** Évolution faisable tout de suite (départ en main, pierre trouvable) ? */
    function evolutionEasyNow(key: FormKey): boolean {
      const evo = soloEvolution(key);
      if (!evo || evo.how.trade) return false;
      if (evo.how.item && !done.has(D.STONES[evo.how.item]?.req)) return false;
      const sub = resolveUnit(evo.from, { dryRun: true });
      return sub.via === 'reserve' || (sub.via === 'capture' && catchableNow(sub.raw));
    }

    /** Capturer directement plutôt que faire évoluer ? */
    function preferCapture(key: FormKey): boolean {
      const r = bestRate(key);
      if (r >= RULES.easyRate) return !evolutionBeatsCapture(key);
      if (r >= 5) return !evolutionBeatsCapture(key) && !evolutionEasyNow(key);
      return false;
    }

    function autoMethod(key: FormKey): Method {
      const g = giftAvailable(key);
      if (g && (isPending(g) || !giftConsumed[g.giftId!])) return 'cadeau';
      if (fixedOpen(key).length) return 'fixe';
      if (hasMode(key, 'echange')) return 'echange';
      if (preferCapture(key)) return 'capture';
      const evo = soloEvolution(key);
      // Pokédex du jeu : même reçue d'un ami, la base suffit pour toute la lignée.
      if (evo && (dexGoal || resolveUnit(evo.from, { dryRun: true }).via !== 'go')) return 'evolution';
      if (eggOk(key) && bestRate(key) < 5) return 'oeuf';
      if (catchSources(key).length) return 'capture';
      if (eggOk(key)) return 'oeuf';
      if (D.SPECIAL[key]) return 'special';
      return 'go';
    }

    /**
     * Comment produire UN spécimen de `key` (pour le garder, le faire évoluer
     * ou le donner en échange). Récursif : remonte la lignée.
     * opts.dryRun : ne consomme ni réserve ni cadeau (pour l'auto-choix).
     */
    function resolveUnit(key: FormKey, opts: { dryRun?: boolean } = {}): UnitPlan {
      if ((spareBudget[key] || 0) > 0) {
        if (!opts.dryRun) spareBudget[key]--;
        return { raw: key, via: 'reserve', steps: [], items: [] };
      }
      if (preferCapture(key)) return { raw: key, via: 'capture', steps: [], items: [] };
      const trade = SOURCES[key].find(s => s.mode === 'echange');
      if (trade && trade.give) {
        const base = trade.give;
        const sub = resolveUnit(base, opts);
        return { raw: sub.raw, via: sub.via, items: sub.items,
          steps: sub.steps.concat([{ type: 'echange', from: base, to: key, where: trade.zoneName }]) };
      }
      const evo = soloEvolution(key);
      if (evo) {
        const sub = resolveUnit(evo.from, opts);
        if (sub.via !== 'go' || dexGoal) {
          return { raw: sub.raw, via: sub.via, gift: sub.gift,
            items: sub.items.concat(evo.how.item ? [evo.how.item] : []),
            steps: sub.steps.concat([{ type: 'evolution', from: evo.from, to: key, how: evo.how }]) };
        }
      }
      // Œuf plutôt qu'une capture très rare (Leveinard 1 %…) dès qu'un parent est là.
      if (eggOk(key) && bestRate(key) < 5) return { raw: key, via: 'oeuf', steps: [], items: [] };
      if (catchSources(key).length) return { raw: key, via: 'capture', steps: [], items: [] };
      const g = giftAvailable(key);
      if (g && !giftConsumed[g.giftId!] && !isPending(g)) {
        if (!opts.dryRun) giftConsumed[g.giftId!] = key;
        return { raw: key, via: 'cadeau', steps: [], items: [], gift: g };
      }
      if (eggOk(key)) return { raw: key, via: 'oeuf', steps: [], items: [] };
      return { raw: key, via: 'go', steps: [], items: [] };
    }

    /* ----- Parcours des cibles --------------------------------------------- */
    const rows: Row[] = [];
    const rawDemand: Record<FormKey, { count: number; for: FormKey[] }> = {};
    const giftTodo: GiftTodo[] = [];
    const tradeTodo: TradeTodo[] = [];
    const goTodo: Plan['goTodo'] = {};
    const eggTodo: Plan['eggTodo'] = {};
    const fixedTodo: FixedTodo[] = [];
    const evolveNow: Plan['evolveNow'] = [];
    const specialTodo: Plan['specialTodo'] = [];
    const itemsNeeded: Record<string, number> = {};

    function addRaw(rawKey: FormKey, via: UnitPlan['via'], forKey: FormKey) {
      if (via === 'go') {
        goTodo[rawKey] = goTodo[rawKey] || { count: 0, for: [] };
        goTodo[rawKey].count++; goTodo[rawKey].for.push(forKey);
        return;
      }
      if (via === 'oeuf') {
        eggTodo[rawKey] = eggTodo[rawKey] || { count: 0, for: [] };
        eggTodo[rawKey].count++; eggTodo[rawKey].for.push(forKey);
        return;
      }
      if (via === 'reserve' || via === 'cadeau') return; // déjà en boîte / compté dans giftTodo
      rawDemand[rawKey] = rawDemand[rawKey] || { count: 0, for: [] };
      rawDemand[rawKey].count++; rawDemand[rawKey].for.push(forKey);
    }

    // Les cadeaux « réservés » aux cibles qui les choisissent passent en
    // premier, pour qu'une lignée ne les consomme pas à leur place.
    const missing = targets.filter(k => !state.owned[k]);
    const chosen: Record<FormKey, Method | null> = {};
    missing.forEach(k => {
      const forced = (state.method || {})[k];
      chosen[k] = (forced && methodOptions(k).includes(forced)) ? forced : null;
    });
    // Pokédex du jeu : un cadeau va d'abord à la lignée la plus longue (Évoli
    // offert → Aquali, Évoli s'enregistre en chemin) ; seul un choix forcé le réserve.
    missing.forEach(k => {
      const m = chosen[k] || (!dexGoal && giftAvailable(k) ? 'cadeau' : null);
      if (m === 'cadeau') {
        const g = giftAvailable(k);
        if (isPending(g)) { chosen[k] = 'cadeau'; familyPlanned.add(rootOf(k)); return; }
        if (g && !giftConsumed[g.giftId!]) { giftConsumed[g.giftId!] = k; chosen[k] = 'cadeau'; familyPlanned.add(rootOf(k)); }
        else if (chosen[k] === 'cadeau') chosen[k] = null; // cadeau déjà pris
      }
    });

    // Pokédex du jeu : les formes finales d'abord ; leur chaîne enregistre au
    // passage la base et les stades intermédiaires (une seule capture pour
    // Bulbizarre, Herbizarre et Florizarre).
    const depth = (k: FormKey) => { let n = 0, b = k; while (D.EVOLUTIONS[b] && IN_GAME.has(D.EVOLUTIONS[b].from)) { b = D.EVOLUTIONS[b].from; n++; } return n; };
    const order = dexGoal ? targets.slice().sort((a, b) => depth(b) - depth(a)) : targets;
    const cover = new Map<FormKey, { by: FormKey; method: Method; plan: UnitPlan }>();

    order.forEach(key => {
      const owned = !!state.owned[key];
      const row: Row = {
        key, name: nameOf(key), num: dexNum(key), alola: EXTRA.has(key), owned,
        options: methodOptions(key), method: null, auto: null, forced: false, plan: null, note: ''
      };
      if (owned) { familyPlanned.add(rootOf(key)); rows.push(row); return; }
      const c = dexGoal && !(state.method || {})[key] ? cover.get(key) : undefined;
      if (c) {
        const idx = c.plan.steps.findIndex(s => s.to === key);
        const steps = c.plan.steps.slice(0, idx + 1);
        row.plan = { ...c.plan, steps, items: steps.flatMap(s => s.type === 'evolution' && s.how.item && !s.how.trade ? [s.how.item] : []) };
        row.method = row.auto = idx < 0 ? (c.plan.via === 'capture' ? 'capture' : c.method) : steps[idx].type === 'echange' ? 'echange' : 'evolution';
        row.note = `S’enregistre en chemin vers ${nameOf(c.by)} (même Pokémon).`;
        rows.push(row);
        return;
      }

      const auto = autoMethod(key);
      const method = chosen[key] || auto;
      row.auto = auto; row.method = method;
      row.forced = !!(state.method || {})[key] && chosen[key] === state.method[key];

      if (method === 'capture') {
        if ((spareBudget[key] || 0) > 0) {
          spareBudget[key]--;
          row.plan = { raw: key, via: 'reserve', steps: [], items: [] };
          row.note = 'Tu en as un en double : il remplit la case.';
        } else {
          row.plan = { raw: key, via: 'capture', steps: [], items: [] };
          addRaw(key, 'capture', key);
        }
      } else if (method === 'cadeau') {
        let g = SOURCES[key].find(s => s.mode === 'cadeau' && giftConsumed[s.giftId!] === key);
        const ask = !g ? giftAvailable(key) : null;
        if (isPending(ask)) {
          g = ask!;
          const others = choiceMembers(g.group!).filter(k2 => k2 !== key).map(nameOf);
          row.note = `Au choix avec ${others.join(' ou ')} : un seul des ${others.length + 1}, les autres viendront plus tard (autre source du jeu, ou un ami).`;
        } else if (!g) { // Pokédex du jeu : pas de réservation préalable, on le prend maintenant
          const a = giftAvailable(key);
          if (a && !giftConsumed[a.giftId!]) { giftConsumed[a.giftId!] = key; g = a; }
        }
        row.plan = { raw: key, via: 'cadeau', steps: [], items: [], gift: g };
        giftTodo.push({ key, src: g });
      } else if (method === 'fixe') {
        const f = fixedOpen(key).length ? fixedOpen(key) : SOURCES[key].filter(s => s.mode === 'fixe');
        row.plan = { raw: key, via: 'fixe', steps: [], items: [], fixed: f };
        fixedTodo.push({ key, srcs: f });
      } else if (method === 'echange') {
        const trade = SOURCES[key].find(s => s.mode === 'echange')!;
        const base = trade.give!;
        const sub = resolveUnit(base);
        row.plan = { raw: sub.raw, via: sub.via, items: sub.items, gift: sub.gift,
          steps: sub.steps.concat([{ type: 'echange', from: base, to: key, where: trade.zoneName }]) };
        addRaw(sub.raw, sub.via, key);
        tradeTodo.push({ key, give: base, where: trade.zoneName, src: trade });
      } else if (method === 'evolution') {
        const evo = soloEvolution(key)!;
        const sub = resolveUnit(evo.from);
        row.plan = { raw: sub.raw, via: sub.via, gift: sub.gift,
          items: sub.items.concat(evo.how.item && !evo.how.trade ? [evo.how.item] : []),
          steps: sub.steps.concat([{ type: 'evolution', from: evo.from, to: key, how: evo.how }]) };
        addRaw(sub.raw, sub.via, key);
        if (sub.via === 'cadeau' && sub.gift) giftTodo.push({ key: sub.raw, src: sub.gift, forKey: key });
        if (sub.via === 'reserve') evolveNow.push({ target: key, from: sub.raw, steps: row.plan.steps });
      } else if (method === 'oeuf') {
        row.plan = { raw: key, via: 'oeuf', steps: [], items: [] };
        addRaw(key, 'oeuf', key);
      } else if (method === 'special') {
        row.plan = { raw: key, via: 'special', steps: [], items: [] };
        specialTodo.push({ key, text: D.SPECIAL[key] });
      } else {
        row.plan = { raw: key, via: 'go', steps: [], items: [] };
        addRaw(key, 'go', key);
      }
      if (row.plan.via !== 'special') familyPlanned.add(rootOf(row.plan.raw));
      if (dexGoal && row.plan.via !== 'special') {
        const p = row.plan, m = row.method!;
        [p.raw, ...p.steps.map(s => s.to)].forEach(k => { if (k !== key && !state.owned[k] && !cover.has(k)) cover.set(k, { by: key, method: m, plan: p }); });
      }
      row.plan.items.forEach(it => { itemsNeeded[it] = (itemsNeeded[it] || 0) + 1; });
      rows.push(row);
    });

    /* ----- Liste de captures enrichie (zones accessibles / plus tard) ------ */
    const captureList: CaptureNeed[] = Object.keys(rawDemand).map(key => {
      const d = rawDemand[key];
      const srcs = catchSources(key);
      const open = srcs.filter(s => isOpen(s, done));
      const locked = srcs.filter(s => !isOpen(s, done));
      const sortSrc = (a: Source, b: Source) => (b.rate ?? 0.5) - (a.rate ?? 0.5);
      open.sort(sortSrc); locked.sort(sortSrc);
      let nextMilestone: string | null = null;
      if (!open.length && locked.length) {
        nextMilestone = locked.map(s => blockingMilestone(s, done)!)
          .sort((a, b) => MILESTONE_INDEX[a] - MILESTONE_INDEX[b])[0];
      }
      return { key, name: nameOf(key), num: dexNum(key), count: d.count, for: d.for,
               open, locked, nextMilestone, rare: srcs.length > 0 && bestRate(key) < 5 };
    }).sort((a, b) => a.num - b.num);

    /* ----- Score par zone : combien de captures utiles accessibles ici ----- */
    const zoneNeeds: Record<string, ZoneNeeds> = {};
    D.ZONES.forEach(z => { zoneNeeds[z.id] = { open: [], locked: [], score: 0, gifts: [], trades: [], fixed: [], bonus: [] }; });
    captureList.forEach(c => {
      c.open.forEach(s => {
        const zn = zoneNeeds[s.zone];
        if (zn.open.some(x => x.key === c.key)) return;
        // Seule zone ouverte pour cette espèce ? On la valorise (×2).
        const only = c.open.filter(x => x.zone !== s.zone).length === 0;
        zn.open.push({ key: c.key, name: c.name, count: c.count, rate: s.rate, mode: s.mode, note: s.note, only });
        zn.score += c.count * (typeof s.rate === 'number' ? Math.min(s.rate, 40) / 10 + 1 : 0.6) * (only ? 2 : 1);
      });
      c.locked.forEach(s => {
        const zn = zoneNeeds[s.zone];
        if (!zn.locked.some(x => x.key === c.key)) zn.locked.push({ key: c.key, name: c.name, count: c.count, rate: s.rate, mode: s.mode });
      });
    });
    // « Si tu le croises » : cibles manquantes prévues autrement (évolution,
    // échange…) mais qu'on peut AUSSI rencontrer ici. En attraper une
    // économise la chaîne prévue (ex. Feunard 1 % = un Goupix + une Pierre Feu).
    rows.forEach(r => {
      if (r.owned || !r.plan || (r.plan.raw === r.key && r.plan.via === 'capture')) return;
      if (!r.plan.steps.length || r.plan.via === 'reserve') return; // réserve : évolue-la plutôt
      catchSources(r.key).filter(s => WILD_MODES.has(s.mode) && isOpen(s, done)).forEach(s => {
        const zn = zoneNeeds[s.zone];
        if (zn.bonus.some(x => x.key === r.key)) return;
        zn.bonus.push({ key: r.key, name: r.name, count: 1, rate: s.rate, mode: s.mode, note: s.note, saves: r.plan!.steps, from: r.plan!.raw });
      });
    });
    giftTodo.forEach(g => { if (g.src) zoneNeeds[g.src.zone].gifts.push(g); });
    tradeTodo.forEach(t => { zoneNeeds[t.src.zone].trades.push(t); });
    fixedTodo.forEach(f => f.srcs.forEach(s => zoneNeeds[s.zone].fixed.push({ key: f.key, src: s })));

    /* ----- Statistiques ---------------------------------------------------- */
    const stats = {
      total: targets.length, owned: targets.filter(k => state.owned[k]).length,
      speciesTotal: SPECIES_KEYS.length, speciesOwned: SPECIES_KEYS.filter(k => state.owned[k]).length,
      alolaTotal: ALOLA_KEYS.length, alolaOwned: ALOLA_KEYS.filter(k => state.owned[k]).length,
      toCatch: captureList.reduce((n, c) => n + c.count, 0),
      toCatchNow: captureList.filter(c => c.open.length).reduce((n, c) => n + c.count, 0),
      goCount: Object.values(goTodo).reduce((n, g) => n + g.count, 0)
    };

    if (dexGoal) { const pos = new Map(targets.map((k, i) => [k, i])); rows.sort((a, b) => pos.get(a.key)! - pos.get(b.key)!); }

    const askChoice = [...pending].map(group => {
      const keys = choiceMembers(group);
      const src = SOURCES[keys[0]]?.find(s => s.group === group)!;
      return { group, keys, src };
    }).filter(c => c.keys.length > 1);

    return { rows, captureList, giftTodo, tradeTodo, goTodo, eggTodo, fixedTodo, evolveNow,
             specialTodo, itemsNeeded, zoneNeeds, stats, done, askChoice };
  }

  /* ----- 6. Helpers d'affichage partagés ----------------------------------- */

  /** Un parent pour l'œuf est-il dans la boîte (famille de `key`) ? */
  const eggParentIn = (key: FormKey, inBox: Record<FormKey, boolean>) => (FAMILY[key] || []).some(k => inBox[k]);

  /** Une cible manquante est-elle faisable avec les jalons actuels ? */
  function doableNow(row: Row, plan: Plan, inBox: Record<FormKey, boolean> = {}): boolean {
    if (row.owned || !row.plan) return false;
    const p = row.plan;
    let start = false;
    if (p.via === 'capture') start = (plan.captureList.find(c => c.key === p.raw)?.open.length ?? 0) > 0;
    else if (p.via === 'reserve') start = true;
    else if (p.via === 'cadeau') start = p.gift ? isOpen(p.gift, plan.done) : false;
    else if (p.via === 'fixe') start = (p.fixed || []).some(s => isOpen(s, plan.done));
    else if (p.via === 'oeuf') start = !!D.breeding && plan.done.has(D.breeding.req) && eggParentIn(p.raw, inBox);
    if (!start) return false;
    // Les étapes doivent aussi être faisables : échange dans une ville
    // accessible, pierre évolutive déjà trouvable.
    return p.steps.every(st => {
      if (st.type === 'echange') {
        const src = SOURCES[st.to].find(x => x.mode === 'echange');
        return !!src && isOpen(src, plan.done);
      }
      if (st.how.item && !st.how.trade) return plan.done.has(D.STONES[st.how.item]?.req);
      return true;
    });
  }

  /** Lignée complète (de la base aux formes finales) autour d'une clé. */
  function familyOf(key: FormKey): { k: FormKey; depth: number }[] {
    const base = rootOf(key);
    const out: { k: FormKey; depth: number }[] = [];
    (function walk(k: FormKey, depth: number) {
      out.push({ k, depth });
      Object.entries(D.EVOLUTIONS).filter(([, e]) => e.from === k).forEach(([to]) => walk(to, depth + 1));
    })(base, 0);
    return out;
  }

  /** Évolutions possibles depuis une clé. */
  const evolvesTo = (key: FormKey) =>
    Object.entries(D.EVOLUTIONS).filter(([, e]) => e.from === key).map(([to, e]) => ({ to, how: e.how }));

  /** Formes obtenues par échange interne, et leur source. */
  const TRADE_SOURCES: { get: FormKey; src: Source }[] = Object.entries(SOURCES)
    .flatMap(([k, srcs]) => srcs.filter(s => s.mode === 'echange').map(src => ({ get: k, src })));

  return {
    D, SPECIES_KEYS, ALOLA_KEYS, ALL_KEYS, LOAD_ERRORS, ZONE_BY_ID, SOURCES, MILESTONE_INDEX, RULES, METHOD_LABELS,
    TRADE_SOURCES, encounterKey, milestoneLabel, isOpen, blockingMilestone, catchSources, soloEvolution, howText,
    methodOptions, computePlan, doableNow, familyOf, evolvesTo, rootOf, eggable, eggParentIn, isExtra: (k: FormKey) => EXTRA.has(k)
  };
}
