/* ==========================================================================
 * engine.js — Moteur de calcul du living dex (aucun accès au DOM)
 * --------------------------------------------------------------------------
 * Rôle : à partir des données (data.js) et de l'état du joueur (ce qu'il a
 * gardé, ses réserves, ses jalons), calculer :
 *   - pour chaque cible manquante, LA méthode retenue (auto ou forcée) et la
 *     chaîne concrète « capture X → fais évoluer → … » ;
 *   - la LISTE DE CAPTURES agrégée (combien de spécimens de chaque espèce
 *     attraper, pour quelles cibles) ;
 *   - les cadeaux à récupérer, les échanges internes à faire, la liste
 *     Pokémon GO, les pierres nécessaires ;
 *   - un score par zone (« ce qui te manque ici et que tu peux attraper »).
 *
 * Principe clé du living dex : faire évoluer CONSOMME un spécimen. Pour
 * garder Abo ET Arbok, il faut 2 Abo. Le moteur compte donc des « unités »
 * (spécimens à produire) et pas seulement des espèces.
 *
 * Utilisable dans le navigateur (global LD) et sous Node (tests).
 * ========================================================================== */

'use strict';

(function (root) {
  // Sous Node, on charge data.js via require ; dans le navigateur, les
  // constantes de data.js sont déjà globales.
  const D = (typeof module !== 'undefined' && module.exports)
    ? require('./data.cjs')
    : root.LD_DATA;

  /* ------------------------------------------------------------------------
   * 1. Index des cibles et des noms
   * ---------------------------------------------------------------------- */

  /** Liste ordonnée des clés : 1..151, 808, 809, puis les 18 formes d'Alola. */
  const SPECIES_KEYS = Object.keys(D.SPECIES_NAMES).sort((a, b) => a - b);
  const ALOLA_KEYS = Object.keys(D.ALOLA);
  const ALL_KEYS = SPECIES_KEYS.concat(ALOLA_KEYS);

  /** Nom affiché d'une clé. */
  function nameOf(key) {
    return D.ALOLA[key] ? D.ALOLA[key].name : D.SPECIES_NAMES[key];
  }

  /** Numéro national (pour l'affichage et le tri) : a26 → 26. */
  function dexNum(key) {
    return D.ALOLA[key] ? D.ALOLA[key].base : Number(key);
  }

  // Table nom → clé (pour lire les zones écrites avec des noms français).
  const NAME_TO_KEY = {};
  ALL_KEYS.forEach(k => { NAME_TO_KEY[nameOf(k)] = k; });

  /** Erreurs de données détectées au chargement (noms inconnus, etc.). */
  const LOAD_ERRORS = [];

  /* ------------------------------------------------------------------------
   * 2. Index des rencontres : pour chaque clé, toutes ses sources par zone.
   *    Chaque source porte la liste complète des jalons nécessaires.
   * ---------------------------------------------------------------------- */

  const WILD_MODES = new Set(['sol', 'eau', 'ciel', 'rare', 'rare-eau', 'rare-ciel']);
  const ZONE_BY_ID = {};
  const SOURCES = {}; // clé → [{zone, mode, rate, note, req[], group, giftId}]
  ALL_KEYS.forEach(k => { SOURCES[k] = []; });

  D.ZONES.forEach(zone => {
    ZONE_BY_ID[zone.id] = zone;
    zone.enc.forEach(entry => {
      const [nom, mode, rate, note, extraReq, group] = entry;
      const key = NAME_TO_KEY[nom];
      if (!key) {
        LOAD_ERRORS.push(`Zone « ${zone.name} » : Pokémon inconnu « ${nom} »`);
        return;
      }
      // Jalons : celui de la zone + ceux de l'entrée + implicites.
      const req = [zone.req].concat(Array.isArray(extraReq) ? extraReq : []);
      if (mode === 'eau' || mode === 'rare-eau') req.push('navigation');
      if (mode === 'rare-ciel') req.push('ligue');
      const src = {
        zone: zone.id, zoneName: zone.name, mode,
        rate: rate, note: note || '', req: Array.from(new Set(req)),
        group: group || null,
        // Un cadeau ou un groupe de cadeaux ne se reçoit qu'une fois.
        giftId: mode === 'cadeau' ? (group || `${zone.id}:${key}`) : null
      };
      SOURCES[key].push(src);
    });
  });

  // Contrôle : les évolutions référencent des clés existantes.
  Object.entries(D.EVOLUTIONS).forEach(([to, e]) => {
    if (!nameOf(to) || !nameOf(e.from)) LOAD_ERRORS.push(`Évolution invalide ${e.from} → ${to}`);
  });

  /* ------------------------------------------------------------------------
   * 3. Helpers sur les sources
   * ---------------------------------------------------------------------- */

  const MILESTONE_INDEX = {};
  D.MILESTONES.forEach((m, i) => { MILESTONE_INDEX[m.id] = i; });

  /** Une source est-elle accessible avec les jalons cochés ? */
  function isOpen(src, done) {
    return src.req.every(r => done.has(r));
  }

  /** Jalon le plus tardif exigé par une source (pour dire « plus tard : … »). */
  function blockingMilestone(src, done) {
    const missing = src.req.filter(r => !done.has(r));
    if (!missing.length) return null;
    return missing.sort((a, b) => MILESTONE_INDEX[b] - MILESTONE_INDEX[a])[0];
  }

  /** Sources de capture « répétables » (sauvage, achat, fossile quotidien). */
  function catchSources(key) {
    return SOURCES[key].filter(s => WILD_MODES.has(s.mode) || s.mode === 'achat' || s.mode === 'fossile');
  }

  /** Meilleur taux connu en capture « normale » (hors apparitions rares). */
  function bestRate(key) {
    let best = 0;
    catchSources(key).forEach(s => {
      if (s.mode === 'achat' || s.mode === 'fossile') best = Math.max(best, 100);
      else if (typeof s.rate === 'number' && !s.mode.startsWith('rare')) best = Math.max(best, s.rate);
    });
    return best;
  }

  function hasMode(key, mode) { return SOURCES[key].some(s => s.mode === mode); }

  /** Évolution faisable en solo dans le jeu (niveau ou pierre) ? */
  function soloEvolution(key) {
    const e = D.EVOLUTIONS[key];
    if (!e) return null;
    if (e.how.trade || e.how.candy) return null; // échange ou bonbons GO : impossible ici
    return e;
  }

  /** Texte court d'une méthode d'évolution. */
  function howText(how) {
    if (how.lvl) return `niv. ${how.lvl}`;
    if (how.item) return how.item;
    if (how.trade) return 'échange';
    if (how.candy) return 'bonbons (GO)';
    return '?';
  }

  /** Une clé est-elle transférable via le Parc GO ? (Mew : non retenu) */
  function goPossible(key) { return key !== '151'; }

  /* ------------------------------------------------------------------------
   * 4. Méthodes possibles pour GARDER une cible
   * ---------------------------------------------------------------------- */

  const METHOD_LABELS = {
    capture: 'Capture', cadeau: 'Cadeau', fixe: 'Rencontre fixe', echange: 'Échange interne',
    evolution: 'Évolution', go: 'Pokémon GO → Parc GO', special: 'Cas particulier'
  };

  /** Liste des méthodes envisageables pour une cible (ordre d'affichage). */
  function methodOptions(key) {
    const opts = [];
    if (catchSources(key).length) opts.push('capture');
    if (hasMode(key, 'cadeau')) opts.push('cadeau');
    if (hasMode(key, 'fixe')) opts.push('fixe');
    if (hasMode(key, 'echange')) opts.push('echange');
    if (soloEvolution(key)) opts.push('evolution');
    if (D.SPECIAL[key]) opts.push('special');
    if (goPossible(key)) opts.push('go');
    return opts;
  }

  /* ------------------------------------------------------------------------
   * 5. Calcul du plan complet
   * ---------------------------------------------------------------------- */

  /**
   * @param {object} state  état du joueur (voir app.js : defaultState()).
   * @returns {object} plan (voir la fin de la fonction).
   */
  function computePlan(state) {
    const done = new Set(Object.keys(state.milestones).filter(k => state.milestones[k]));
    done.add('depart');
    const targets = state.showAlola ? ALL_KEYS : SPECIES_KEYS;

    // Réserves (spécimens en trop, non comptés dans le living dex). On les
    // consomme au fil du calcul : c'est un budget.
    const spareBudget = Object.assign({}, state.spare || {});

    // Cadeaux encore disponibles : giftId → { key, src }.
    // Un groupe (dojo, fossile-ms) n'offre qu'UN Pokémon : celui choisi.
    const giftsReceived = state.gifts || {};
    function giftAvailable(key) {
      return SOURCES[key].find(s => {
        if (s.mode !== 'cadeau' || giftsReceived[s.giftId]) return false;
        if (s.group) {
          const choice = (state.choices || {})[s.group];
          if (choice && choice !== key) return false;
        }
        return true;
      }) || null;
    }
    const giftConsumed = {}; // giftId → clé qui l'utilise dans ce plan

    /** Peut-on attraper cette espèce MAINTENANT (une source ouverte) ? */
    function catchableNow(key) {
      return catchSources(key).some(s => isOpen(s, done));
    }

    /**
     * Faut-il préférer l'évolution à la capture directe ? Oui quand la forme
     * évoluée n'est attrapable que plus tard alors que sa pré-évolution l'est
     * déjà (ex. Rhinoféros : Route Victoire plus tard, mais Rhinocorne dès la
     * Grotte Sombre → niv. 42). Les bonbons rendent la montée de niveau rapide.
     */
    function evolutionBeatsCapture(key) {
      const evo = soloEvolution(key);
      if (!evo || catchableNow(key)) return false;
      const sub = resolveUnit(evo.from, { dryRun: true });
      return sub.via === 'reserve' || (sub.via === 'capture' && catchableNow(sub.raw));
    }

    /* ----- Choix automatique de la méthode pour garder une cible ---------- */
    function autoMethod(key) {
      const g = giftAvailable(key);
      if (g && !giftConsumed[g.giftId]) return 'cadeau';
      if (hasMode(key, 'fixe')) return 'fixe';
      if (hasMode(key, 'echange')) return 'echange';
      if (bestRate(key) >= 5 && !evolutionBeatsCapture(key)) return 'capture';
      const evo = soloEvolution(key);
      if (evo && resolveUnit(evo.from, { dryRun: true }).via !== 'go') return 'evolution';
      if (catchSources(key).length) return 'capture';
      if (D.SPECIAL[key]) return 'special';
      return 'go';
    }

    /**
     * Comment produire UN spécimen de `key` (pour le garder, le faire évoluer
     * ou le donner en échange). Récursif : remonte la lignée.
     * Renvoie { raw, via, steps[], items[] } :
     *   raw   = espèce à attraper/recevoir réellement ;
     *   via   = 'capture' | 'reserve' | 'cadeau' | 'go' ;
     *   steps = étapes de transformation (évolutions, échanges) dans l'ordre.
     * opts.dryRun : ne consomme ni réserve ni cadeau (pour l'auto-choix).
     */
    function resolveUnit(key, opts = {}) {
      // a) Une réserve de cette espèce ? On l'utilise.
      if ((spareBudget[key] || 0) > 0) {
        if (!opts.dryRun) spareBudget[key]--;
        return { raw: key, via: 'reserve', steps: [], items: [] };
      }
      // b) Capturable facilement → on capture directement (sauf si la
      //    pré-évolution est accessible maintenant et pas elle).
      if (bestRate(key) >= 5 && !evolutionBeatsCapture(key)) return { raw: key, via: 'capture', steps: [], items: [] };
      // c) Forme d'Alola obtenue par échange interne → il faut l'espèce de Kanto à donner.
      const trade = SOURCES[key].find(s => s.mode === 'echange');
      if (trade) {
        const sub = resolveUnit(String(D.ALOLA[key].base), opts);
        return { raw: sub.raw, via: sub.via, items: sub.items,
          steps: sub.steps.concat([{ type: 'echange', from: String(D.ALOLA[key].base), to: key, where: trade.zoneName }]) };
      }
      // d) Évolution en solo depuis un parent qu'on sait produire hors GO.
      const evo = soloEvolution(key);
      if (evo) {
        const sub = resolveUnit(evo.from, opts);
        if (sub.via !== 'go') {
          return { raw: sub.raw, via: sub.via,
            items: sub.items.concat(evo.how.item ? [evo.how.item] : []),
            steps: sub.steps.concat([{ type: 'evolution', from: evo.from, to: key, how: evo.how }]) };
        }
      }
      // e) Capture rare ou à faible taux.
      if (catchSources(key).length) return { raw: key, via: 'capture', steps: [], items: [] };
      // f) Un cadeau encore libre (ex. Bulbizarre si tu as déjà le tien).
      const g = giftAvailable(key);
      if (g && !giftConsumed[g.giftId]) {
        if (!opts.dryRun) giftConsumed[g.giftId] = key;
        return { raw: key, via: 'cadeau', steps: [], items: [], gift: g };
      }
      // g) Sinon : Pokémon GO.
      return { raw: key, via: 'go', steps: [], items: [] };
    }

    /* ----- Parcours des cibles --------------------------------------------- */
    const rows = [];          // une ligne par cible (affichage du dex)
    const rawDemand = {};     // espèce → { count, for:[cibles], via }
    const giftTodo = [];      // cadeaux à aller chercher
    const tradeTodo = [];     // échanges internes à faire
    const goTodo = {};        // clé → { count, for:[] }
    const fixedTodo = [];     // rencontres fixes
    const evolveNow = [];     // évolutions faisables avec une réserve
    const specialTodo = [];
    const itemsNeeded = {};   // pierre → nombre

    function addRaw(rawKey, via, forKey) {
      if (via === 'go') {
        goTodo[rawKey] = goTodo[rawKey] || { count: 0, for: [] };
        goTodo[rawKey].count++; goTodo[rawKey].for.push(forKey);
        return;
      }
      if (via === 'reserve') return; // déjà en boîte
      if (via === 'cadeau') return;  // compté dans giftTodo
      rawDemand[rawKey] = rawDemand[rawKey] || { count: 0, for: [] };
      rawDemand[rawKey].count++; rawDemand[rawKey].for.push(forKey);
    }

    // Les cadeaux « réservés » aux cibles qui les choisissent passent en
    // premier, pour qu'une lignée ne les consomme pas à leur place.
    const missing = targets.filter(k => !state.owned[k]);
    const chosen = {};
    missing.forEach(k => {
      const forced = (state.method || {})[k];
      chosen[k] = (forced && methodOptions(k).includes(forced)) ? forced : null;
    });
    // Pré-réservation des cadeaux (auto ou forcés).
    missing.forEach(k => {
      const m = chosen[k] || (giftAvailable(k) ? 'cadeau' : null);
      if (m === 'cadeau') {
        const g = giftAvailable(k);
        if (g && !giftConsumed[g.giftId]) { giftConsumed[g.giftId] = k; chosen[k] = 'cadeau'; }
        else if (chosen[k] === 'cadeau') chosen[k] = null; // cadeau déjà pris
      }
    });

    targets.forEach(key => {
      const owned = !!state.owned[key];
      const row = {
        key, name: nameOf(key), num: dexNum(key), alola: !!D.ALOLA[key], owned,
        options: methodOptions(key), method: null, auto: null, forced: false,
        plan: null, note: ''
      };
      if (owned) { rows.push(row); return; }

      const auto = autoMethod(key);
      const method = chosen[key] || auto;
      row.auto = auto; row.method = method; row.forced = !!(state.method || {})[key] && chosen[key] === state.method[key];

      if (method === 'capture') {
        // Une réserve de l'espèce elle-même : il suffit de la marquer « gardée ».
        if ((spareBudget[key] || 0) > 0) {
          spareBudget[key]--;
          row.plan = { raw: key, via: 'reserve', steps: [], items: [] };
          row.note = 'Tu en as un en réserve : marque-le comme gardé.';
        } else {
          row.plan = { raw: key, via: 'capture', steps: [], items: [] };
          addRaw(key, 'capture', key);
        }
      } else if (method === 'cadeau') {
        const g = SOURCES[key].find(s => s.mode === 'cadeau' && giftConsumed[s.giftId] === key);
        row.plan = { raw: key, via: 'cadeau', steps: [], items: [], gift: g };
        giftTodo.push({ key, src: g });
      } else if (method === 'fixe') {
        const f = SOURCES[key].filter(s => s.mode === 'fixe');
        row.plan = { raw: key, via: 'fixe', steps: [], items: [], fixed: f };
        fixedTodo.push({ key, srcs: f });
      } else if (method === 'echange') {
        const trade = SOURCES[key].find(s => s.mode === 'echange');
        const sub = resolveUnit(String(D.ALOLA[key].base));
        row.plan = { raw: sub.raw, via: sub.via, items: sub.items,
          steps: sub.steps.concat([{ type: 'echange', from: String(D.ALOLA[key].base), to: key, where: trade.zoneName }]) };
        addRaw(sub.raw, sub.via, key);
        tradeTodo.push({ key, give: String(D.ALOLA[key].base), where: trade.zoneName, src: trade });
      } else if (method === 'evolution') {
        const evo = soloEvolution(key);
        const sub = resolveUnit(evo.from);
        row.plan = { raw: sub.raw, via: sub.via,
          items: sub.items.concat(evo.how.item ? [evo.how.item] : []),
          steps: sub.steps.concat([{ type: 'evolution', from: evo.from, to: key, how: evo.how }]) };
        addRaw(sub.raw, sub.via, key);
        if (sub.via === 'cadeau' && sub.gift) giftTodo.push({ key: sub.raw, src: sub.gift, forKey: key });
        if (sub.via === 'reserve') evolveNow.push({ target: key, from: sub.raw, steps: row.plan.steps });
      } else if (method === 'special') {
        row.plan = { raw: key, via: 'special', steps: [], items: [] };
        specialTodo.push({ key, text: D.SPECIAL[key] });
      } else { // go
        row.plan = { raw: key, via: 'go', steps: [], items: [] };
        addRaw(key, 'go', key);
      }
      (row.plan.items || []).forEach(it => { itemsNeeded[it] = (itemsNeeded[it] || 0) + 1; });
      rows.push(row);
    });

    /* ----- Liste de captures enrichie (zones accessibles / plus tard) ------ */
    const captureList = Object.keys(rawDemand).map(key => {
      const d = rawDemand[key];
      const srcs = catchSources(key);
      const open = srcs.filter(s => isOpen(s, done));
      const locked = srcs.filter(s => !isOpen(s, done));
      const sortSrc = (a, b) => (b.rate ?? 0.5) - (a.rate ?? 0.5);
      open.sort(sortSrc); locked.sort(sortSrc);
      // Jalon le plus proche qui débloquerait une source (si rien d'ouvert).
      let nextMilestone = null;
      if (!open.length && locked.length) {
        nextMilestone = locked.map(s => blockingMilestone(s, done))
          .sort((a, b) => MILESTONE_INDEX[a] - MILESTONE_INDEX[b])[0];
      }
      return { key, name: nameOf(key), num: dexNum(key), count: d.count, for: d.for,
               open, locked, nextMilestone, rare: srcs.length > 0 && bestRate(key) < 5 };
    }).sort((a, b) => a.num - b.num);

    /* ----- Score par zone : combien de captures utiles accessibles ici ----- */
    const zoneNeeds = {};
    D.ZONES.forEach(z => { zoneNeeds[z.id] = { open: [], locked: [], score: 0, gifts: [], trades: [], fixed: [] }; });
    captureList.forEach(c => {
      c.open.forEach(s => {
        const zn = zoneNeeds[s.zone];
        if (zn.open.some(x => x.key === c.key)) return;
        // Seule zone ouverte pour cette espèce ? On le signale et on la valorise.
        const only = c.open.filter(x => x.zone !== s.zone).length === 0;
        zn.open.push({ key: c.key, name: c.name, count: c.count, rate: s.rate, mode: s.mode, note: s.note, only });
        // Poids : taux élevé = session rentable ; rares = poids faible ;
        // ×2 si c'est le seul endroit accessible pour cette espèce.
        zn.score += c.count * (typeof s.rate === 'number' ? Math.min(s.rate, 40) / 10 + 1 : 0.6) * (only ? 2 : 1);
      });
      c.locked.forEach(s => {
        const zn = zoneNeeds[s.zone];
        if (!zn.locked.some(x => x.key === c.key)) zn.locked.push({ key: c.key, name: c.name, count: c.count, rate: s.rate, mode: s.mode });
      });
    });
    giftTodo.forEach(g => { if (g.src) zoneNeeds[g.src.zone].gifts.push(g); });
    tradeTodo.forEach(t => { zoneNeeds[t.src.zone].trades.push(t); });
    fixedTodo.forEach(f => f.srcs.forEach(s => zoneNeeds[s.zone].fixed.push({ key: f.key, src: s })));

    /* ----- Statistiques ----------------------------------------------------- */
    const ownedCount = targets.filter(k => state.owned[k]).length;
    const stats = {
      total: targets.length, owned: ownedCount,
      speciesTotal: SPECIES_KEYS.length, speciesOwned: SPECIES_KEYS.filter(k => state.owned[k]).length,
      alolaTotal: ALOLA_KEYS.length, alolaOwned: ALOLA_KEYS.filter(k => state.owned[k]).length,
      toCatch: captureList.reduce((n, c) => n + c.count, 0),
      toCatchNow: captureList.filter(c => c.open.length).reduce((n, c) => n + c.count, 0),
      goCount: Object.values(goTodo).reduce((n, g) => n + g.count, 0)
    };

    return { rows, captureList, giftTodo, tradeTodo, goTodo, fixedTodo, evolveNow,
             specialTodo, itemsNeeded, zoneNeeds, stats, done };
  }

  /* ------------------------------------------------------------------------
   * 6. Export
   * ---------------------------------------------------------------------- */
  const LD = {
    computePlan, nameOf, dexNum, methodOptions, howText, isOpen, blockingMilestone,
    SOURCES, ZONE_BY_ID, ALL_KEYS, SPECIES_KEYS, ALOLA_KEYS, NAME_TO_KEY,
    METHOD_LABELS, MILESTONE_INDEX, LOAD_ERRORS, D
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = LD;
  else root.LD = LD;
})(typeof window !== 'undefined' ? window : globalThis);
