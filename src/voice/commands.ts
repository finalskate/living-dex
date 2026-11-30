/* ==========================================================================
 * voice/commands.ts — Registre des commandes vocales (modulaire)
 * --------------------------------------------------------------------------
 * Chaque commande = { id, titre, exemples, match, run }. L'aide-mémoire à
 * l'écran est généré à partir de ce registre : ajouter une commande ici la
 * rend à la fois utilisable ET visible. Le même registre pourra servir à
 * d'autres entrées (raccourcis, recherche…).
 * L'ordre compte : la première commande qui reconnaît la phrase l'emporte ;
 * « ajoute » est en dernier (une phrase qui contient juste un nom de Pokémon
 * vaut « ajoute »).
 * ========================================================================== */

import { nameOf, type FormKey } from '../home/forms';
import { G } from '../games/current';
import { GAME_VIEWS } from '../core/nav';
import { lg, lgId, catchOne, evolve, markShiny, tradeIn } from '../core/save';
import { BALL_BY_ID, ballsFor, type BallId } from '../core/balls';
import { CHANNELS, UPCOMING } from '../core/games';
import { NAV, NAV_BY_TAB, viewOf, type Tab, type View } from '../core/nav';
import type { AppApi } from '../ui/ctx';
import { evoItems } from '../games/bag';
import { digits, findBest, norm, stripWake, without, type Candidate } from './parse';

export interface VoiceCtx {
  api: AppApi;
  /** Défait la dernière action (comme « Annuler »). false s'il n'y a rien. */
  undoLast: () => boolean;
  openHelp: () => void;
  /** Recherche globale pré-remplie. */
  openSearch: (q: string) => void;
  /** Choisit le n-ième résultat de la recherche ouverte (absent : pas de recherche ouverte). */
  pick?: ((n: number) => string) | null;
}

export interface VoiceCommand {
  id: string;
  title: string;
  /** Phrases d'exemple, affichées dans l'aide-mémoire (sans le mot code). */
  examples: string[];
  match: (t: string) => any;
  /** Renvoie la réponse (dite à voix haute et affichée). */
  run: (m: any, ctx: VoiceCtx) => string;
}

/* ----- Listes connues --------------------------------------------------------- */

/* Pokémon, échanges et zones : ceux du jeu affiché (calculés une fois par jeu). */
const CANDS: Record<string, { mon: Candidate<FormKey>[]; trade: Candidate<FormKey>[]; zone: Candidate<string>[] }> = {};
function cands() {
  if (!CANDS[G.id]) {
    const mon = G.E.ALL_KEYS.map(monCand);
    CANDS[G.id] = {
      mon,
      trade: mon.filter(c => G.E.TRADE_SOURCES.some(t => t.get === c.value)),
      zone: G.D.ZONES.map(z => ({ value: z.id, names: [z.name, digits(norm(z.name))] }))
    };
  }
  return CANDS[G.id];
}
function monCand(k: FormKey): Candidate<FormKey> {
  const n = nameOf(k);
  const names = [n];
  if (k.endsWith('-alola')) { const base = n.replace(/ d[’']Alola$/, ''); names.push(`${base} d alola`, `${base} dalola`, `${base} alola`); }
  if (k === '122') names.push('mister mime', 'm mime', 'monsieur mime');
  if (k === '29') names.push('nidoran f', 'nidoran fille', 'nidoran feminin', 'nidoran femelle');
  if (k === '32') names.push('nidoran m', 'nidoran garcon', 'nidoran masculin', 'nidoran male');
  return { value: k, names };
}
const BALL_CANDS: Candidate<BallId>[] = ballsFor('lgpe').map(b => ({ value: b.id, names: [b.name, ...b.aliases.filter(a => /ball|honneur/.test(a))] })); // « ball » exigé : « Mister » ≠ « Master »
/** Écrans : lus dans le registre commun (core/nav.ts). */
const TAB_CANDS: Candidate<Tab>[] = NAV.map(n => ({ value: n.tab, names: n.words }));

/**
 * Verbes de navigation : « ouvre », « montre-moi », « va à », « allons dans »,
 * « je veux voir », « emmène-moi à », « retourne sur »… (normalisés : sans
 * accents ni tirets). Le reste de la phrase = l'écran (ou un Pokémon, une zone).
 */
const NAV_VERB = new RegExp('^(?:(?:est ce que )?(?:tu peux |peux tu |tu pourrais )?'
  + '(?:ouvre|ouvrir|ouvres|affiche|afficher|montre|montrer|montres|fais voir|fais moi voir|va|vas|aller|allez|allons|on va|on passe|'
  + 'passe|passons|retourne|retournons|retour|reviens|revenir|emmene|amene|conduis|direction|je veux (?:aller|voir|ouvrir)|'
  + 'j aimerais (?:aller|voir)|je voudrais (?:aller|voir)|voir)(?: moi| nous)?(?: y)?)\\s+'
  + '(?:(?:sur|dans|a|au|aux|vers|en|jusqu a|jusqu au)\\s+)?(?:(?:la|le|les|l|mon|ma|mes)\\s+)?'
  + '(?:(?:page|ecran|onglet|menu|section|partie|vue)\\s+(?:de |des |du |d )?(?:la |le |les |l )?)?(.+)$');
/** Phrase réduite au nom d'un écran (« la carte », « réglages »). */
const BARE_TAB = /^(?:(?:la|le|les|l)\s+)?(.+)$/;

/**
 * Évolutions (phrases normalisées) : « Rattata a évolué (en Rattatac) »,
 * « mon Rattata vient d'évoluer », « j'ai fait évoluer Rattata »,
 * « évolution de Rattata », « Rattata est devenu Rattatac ».
 * Groupe 1 = celui qui évolue, groupe 2 (facultatif) = ce qu'il devient.
 */
const EVO_WORD = '(?:evolue|evoluee|evolues|evoluer|evolu)';
const EVO_DO = new RegExp(`^(?:j ai |je viens de |je |on a |tu peux )?(?:fait|fais|faire) ${EVO_WORD} (.+?)(?: (?:en|vers) (.+))?$`);
const EVO_NOUN = /^evolution (?:de |du |d )?(.+?)(?: (?:en|vers) (.+))?$/;
const EVO_DONE = new RegExp(`^(.+?) (?:(?:a|as|vient d|viens d|vient de|viens de|est|s est|il a|il est) )?${EVO_WORD}(?: (?:en|vers) (.+))?$`);
/** « Nidorino (a) évolué depuis Nidoran » : l'ordre est inversé. */
const EVO_FROM = new RegExp(`^(.+?) (?:(?:a|est|s est) )?${EVO_WORD} (?:depuis|a partir de|a partir d) (.+)$`);
const EVO_BECAME = /^(.+?) (?:est devenue?|s est transformee?|se transforme|devient) (?:en )?(.+)$/;
/** « Nidoran » dit sans précision : l'ancêtre de `to` qui porte ce nom (Nidoran♂ pour Nidorino). */
function sameNameAncestor(from: FormKey, to: FormKey): FormKey {
  const base = (k: FormKey) => norm(nameOf(k)).replace(/ (male|femelle)$/, '');
  for (let k: FormKey | undefined = G.D.EVOLUTIONS[to]?.from; k; k = G.D.EVOLUTIONS[k]?.from) {
    if (k === from) return from;
    if (base(k) === base(from)) return k;
  }
  return from;
}
const listOr = (xs: string[]) => xs.length > 1 ? `${xs.slice(0, -1).join(', ')} ou ${xs[xs.length - 1]}` : xs[0];

const SHINY = /\b(shiny|shinies|chromatique|brillant|chroma)\b/;
const NOT_SHINY = /\bpas (de )?(shiny|chromatique)\b/;

/* ----- Commandes -------------------------------------------------------------- */

export const COMMANDS: VoiceCommand[] = [
  {
    id: 'help', title: 'Afficher l’aide-mémoire', examples: ['aide', 'qu’est-ce que je peux dire'],
    match: t => /^(aide|au secours|qu est ce que je peux dire|commandes?)\b/.test(t) || null,
    run: (_m, c) => { c.openHelp(); return 'Voici ce que tu peux dire.'; }
  },
  {
    id: 'undo', title: 'Annuler la dernière action', examples: ['annule', 'oups'],
    match: t => /^(annule|annuler|oups|retire ca|efface)\b/.test(t) || null,
    run: (_m, c) => c.undoLast() ? 'Annulé.' : 'Rien à annuler.'
  },
  {
    id: 'shiny-last', title: 'La dernière capture était shiny', examples: ['c’était un shiny', 'shiny'],
    match: t => /^(c etait|c est|il etait|il est)?\s*(un |une )?(shiny|chromatique)$/.test(t) || null,
    run: (_m, c) => {
      const last = [...c.api.save.log].reverse().find(e => e.kind === 'catch' && e.spec && c.api.save.specimens.some(s => s.id === e.spec));
      if (!last) return 'Je ne trouve pas de capture récente.';
      c.api.act(d => `${nameOf(last.form!)} — ${markShiny(d, last.spec!)}`);
      return `${nameOf(last.form!)} chromatique, noté !`;
    }
  },
  {
    id: 'combo', title: 'Combo cassé / combo à N', examples: ['combo cassé', 'combo 25'],
    match: t => {
      if (!/^combo\b/.test(t)) return null;
      const n = digits(t).match(/\b(\d+)\b/);
      return { n: n ? Number(n[1]) : 0 };
    },
    run: (m, c) => {
      const cur = lg(c.api.save).combo;
      if (m.n && !cur) return 'Pas de combo en cours.';
      c.api.act(d => { lg(d).combo = m.n && cur ? { ...cur, n: m.n } : null; });
      return m.n ? `Combo à ${m.n}.` : 'Combo remis à zéro.';
    }
  },
  {
    id: 'ball', title: 'Ball utilisée pour les prochaines captures', examples: ['j’utilise des Hyper Ball', 'Ball en main : Super Ball'],
    match: t => {
      if (!/^(j utilise|je lance|ball en main|en main|je prends)\b/.test(t)) return null;
      return findBest(t, BALL_CANDS, 0.75);
    },
    run: (m, c) => { c.api.act(d => { lg(d).ball = m.value; }); return `${BALL_BY_ID[m.value as BallId].name} pour les prochaines captures.`; }
  },
  {
    id: 'game', title: 'Changer de jeu', examples: ['passe sur HOME', 'change de jeu : Let’s Go'],
    match: t => {
      const m = t.match(/^(change de jeu|changer de jeu|change jeu|passe sur|passe a|passe en|bascule sur|jeu)\s*(.*)$/);
      if (!m) return null;
      const all = [...CHANNELS.map(c => ({ value: c.id as string, names: [c.name, ...c.aliases] })), ...UPCOMING.map(u => ({ value: 'soon:' + u.name, names: [u.name, ...u.aliases] }))];
      const found = findBest(m[2], all, 0.7);
      // « passe sur la carte » n'est pas un changement de jeu : on laisse la navigation répondre.
      if (!found && m[1].startsWith('passe')) return null;
      return found || { value: null };
    },
    run: (m, c) => {
      if (!m.value) return 'Quel jeu ? Let’s Go Évoli ou Pokémon HOME.';
      if (String(m.value).startsWith('soon:')) return `${String(m.value).slice(5)} arrive bientôt.`;
      const ch = CHANNELS.find(x => x.id === m.value)!;
      if ((GAME_VIEWS as string[]).includes(ch.id) || ch.id === 'home') { c.api.setGame(ch.id as View); return `${ch.name}.`; }
      return `${ch.name} n’a pas encore d’écran à lui : regarde l’onglet GO & échanges.`;
    }
  },
  {
    id: 'search', title: 'Rechercher partout', examples: ['recherche Rattata', 'cherche export', 'trouve les captures d’hier'],
    match: t => {
      const m = t.match(/^(?:recherche|rechercher|cherche|chercher|trouve|trouver)(?: moi)?\s+(.+)$/);
      return m ? { q: m[1] } : null;
    },
    run: (m, c) => { c.openSearch(m.q); return `Je cherche ${m.q}.`; }
  },
  {
    id: 'pick', title: 'Choisir un résultat de la recherche', examples: ['le premier', 'ouvre le deuxième'],
    match: t => {
      const m = t.match(/^(?:(?:ouvre|prends|choisis|selectionne|va sur)\s+)?(?:le |la )?(premier|premiere|1er|deuxieme|second|seconde|troisieme|quatrieme|cinquieme|sixieme|septieme|huitieme|neuvieme|numero \d)(?: resultat| choix)?$/);
      if (!m) return null;
      const ORD: Record<string, number> = { premier: 1, premiere: 1, '1er': 1, deuxieme: 2, second: 2, seconde: 2, troisieme: 3, quatrieme: 4, cinquieme: 5, sixieme: 6, septieme: 7, huitieme: 8, neuvieme: 9 };
      return { n: ORD[m[1]] ?? Number(m[1].slice(-1)) };
    },
    run: (m, c) => c.pick ? c.pick(m.n) : 'Aucune recherche ouverte. Dis « recherche », puis ce que tu cherches.'
  },
  {
    id: 'zone', title: 'Dire où tu es', examples: ['je suis à Carmin sur Mer', 'je suis sur la Route 12'],
    match: t => {
      const m = digits(t).match(/^(je suis|on est|je vais|va|j arrive)\s+(a la|a l|au|aux|a|dans la|dans le|dans l|dans|sur la|sur le|sur l|sur|en)?\s*(.+)$/);
      return m ? findBest(m[3], cands().zone, 0.72) : null;
    },
    run: (m, c) => {
      const z = G.E.ZONE_BY_ID[m.value];
      c.api.act(d => { lg(d).zone = z.id; }, `Tu es ici : ${z.name}`);
      const n = c.api.plan.zoneNeeds[z.id]?.open.length || 0;
      return `${z.name}. ${n ? `${n} capture${n > 1 ? 's' : ''} utile${n > 1 ? 's' : ''} ici.` : 'Rien d’utile ici.'}`;
    }
  },
  {
    id: 'trade', title: 'Noter un échange interne (forme d’Alola)', examples: ['échange Taupiqueur contre Taupiqueur d’Alola', 'j’ai échangé un Racaillou'],
    match: t => {
      const m = t.match(/^(?:j ai echange|echange|echanger|j ai fait l echange)(?: d)?(?: un| une| mon| ma)?\s+(.+?)(?:\s+(?:contre|pour)(?: un| une)?\s+(.+))?$/);
      if (!m) return null;
      // On vise la forme d'Alola reçue : « contre X d'Alola », sinon « échange Taupiqueur » → Taupiqueur d'Alola.
      const got = m[2] ? findBest(m[2], cands().trade, 0.74) : null;
      if (got) return got;
      const give = findBest(m[1], cands().mon, 0.78);
      const t2 = give && G.E.TRADE_SOURCES.find(x => x.get === give.value || x.src.give === give.value);
      return t2 ? { value: t2.get } : null;
    },
    run: (m, c) => {
      const get = m.value as FormKey;
      const give = G.E.TRADE_SOURCES.find(x => x.get === get)?.src.give || get;
      let msg = '';
      c.api.act(d => (msg = tradeIn(d, give, get)));
      return msg.replace(/ ✓/g, '') + '.';
    }
  },
  {
    id: 'evolve', title: 'Un Pokémon a évolué', examples: ['Rattata a évolué', 'Évoli a évolué en Aquali', 'j’ai fait évoluer Salamèche en Dracaufeu'],
    match: t => {
      const back = t.match(EVO_FROM);
      const m = back ? [back[0], back[2], back[1]] : t.match(EVO_DO) || t.match(EVO_NOUN) || t.match(EVO_DONE) || t.match(EVO_BECAME);
      if (!m) return null;
      const from = findBest(digits(m[1]), cands().mon, 0.76);
      const to = m[2] ? findBest(digits(m[2]), cands().mon, 0.76) : null;
      if (!from && !to) return null;
      return { from: from && to ? sameNameAncestor(from.value, to.value) : from?.value ?? null, to: to?.value ?? null };
    },
    run: (m, c) => {
      let from: FormKey | null = m.from, to: FormKey | null = m.to;
      const kids = (k: FormKey) => Object.entries(G.D.EVOLUTIONS).filter(([, e]) => e.from === k).map(([k2]) => k2 as FormKey);
      if (!from && to) from = G.D.EVOLUTIONS[to]?.from ?? null;
      if (!from) return `${nameOf(to!)} n’évolue depuis rien dans ce jeu.`;
      if (!to) {
        const k = kids(from);
        if (k.length > 1) return `${nameOf(from)} peut devenir ${listOr(k.map(nameOf))} : dis « ${nameOf(from)} a évolué en ${nameOf(k[0])} ».`;
        if (k.length === 1) to = k[0];
        // « Rattatac a évolué » : il n'évolue plus, c'est donc qu'il vient d'apparaître par évolution.
        else if (G.D.EVOLUTIONS[from]) { to = from; from = G.D.EVOLUTIONS[from].from; }
        else return `${nameOf(from)} n’évolue pas dans ce jeu.`;
      }
      // Chaîne de `from` à `to` (« Salamèche en Dracaufeu » passe par Reptincel).
      const chain: FormKey[] = [to];
      while (chain[0] !== from && G.D.EVOLUTIONS[chain[0]]) chain.unshift(G.D.EVOLUTIONS[chain[0]].from);
      if (chain[0] !== from) return `${nameOf(from)} n’évolue pas en ${nameOf(to)} dans ce jeu.`;
      const msgs: string[] = [];
      c.api.act(d => {
        let id: string | undefined;
        for (let i = 0; i + 1 < chain.length; i++) {
          msgs.push(evolve(d, chain[i], chain[i + 1], id, evoItems(chain[i], chain[i + 1])));
          id = d.log[d.log.length - 1]?.spec;
        }
        return msgs.join(' · ');
      });
      const last = msgs[msgs.length - 1] || '';
      const lost = msgs[0]?.includes('il te manque de nouveau') ? ` Il te manque de nouveau ${nameOf(from)}.` : '';
      const bag = msgs.flatMap(x => x.split(' · ').filter(p => /^sac : /.test(p))).map(p => ` ${p[0].toUpperCase()}${p.slice(1)}.`).join('');
      return `${nameOf(from)} a évolué en ${nameOf(to)}. ${last.includes('nouveau ✓') ? 'Nouveau !' : 'En double.'}${lost}${bag}`;
    }
  },
  {
    id: 'tab', title: 'Aller à un écran, une fiche ou une zone', examples: ['montre-moi la carte', 'allons dans les paramètres', 'va au Pokédex', 'montre-moi Rattata', 'montre Azuria sur la carte'],
    match: t => {
      const verb = t.match(NAV_VERB);
      const rest = (verb ? verb[1] : (t.match(BARE_TAB)?.[1] ?? '')).replace(/\b(s il te plait|s il vous plait|stp|svp|merci)\b/g, '').replace(/\s+/g, ' ').trim();
      if (!rest) return null;
      // Sans verbe, la phrase entière doit être un nom d'écran (« la carte », « réglages »).
      if (!verb) {
        const exact = TAB_CANDS.find(c => c.names.some(n => norm(n) === rest));
        return exact ? { kind: 'nav', value: exact.value } : null;
      }
      const onMap = /\b(sur|dans) la carte$/.test(rest);
      const target = rest.replace(/\b(sur|dans) la carte$/, '').trim();
      const words = target.split(' ').length;
      const tab = !onMap ? findBest(target, TAB_CANDS, 0.78) : null;
      // L'écran doit couvrir presque toute la phrase (« la carte » oui, « Rattata de la carte » non).
      if (tab && tab.end - tab.start >= words - 1) return { kind: 'nav', value: tab.value };
      const zone = findBest(digits(target), cands().zone, 0.8);
      const mon = !onMap ? findBest(digits(target), cands().mon, 0.8) : null;
      if (mon && (!zone || mon.score >= zone.score)) return { kind: 'mon', value: mon.value };
      if (zone) return { kind: 'zone', value: zone.value };
      return tab ? { kind: 'nav', value: tab.value } : null;
    },
    run: (m, c) => {
      if (m.kind === 'mon') { c.api.openMon(m.value); return `Voici ${nameOf(m.value)}.`; }
      if (m.kind === 'zone') { c.api.openZone(m.value); return `${G.E.ZONE_BY_ID[m.value].name}, sur la carte.`; }
      const tab = resolveTab(m.value, c.api.ui.game);
      c.api.setGame(viewOf(tab, c.api.ui.game, c.api.ui.lastGame), tab);
      return `${NAV_BY_TAB[tab].title}.`;
    }
  },
  {
    id: 'add', title: 'Ajouter une capture', examples: ['ajoute Rattata', 'ajoute Rattata shiny en Super Ball', 'ajoute trois Roucool', 'ajoute Goupix d’Alola'],
    match: t => {
      // « … a évolué » mal compris ne doit jamais devenir une capture (« À quoi qu'a évolué » ≠ Évoli).
      if (/\bevolu/.test(t)) return null;
      let rest = digits(t.replace(/^(et |alors |bon )?(ajoute|ajouter|ajout|capture|captur[eé]s?|j ai (attrape|capture|eu|chope)|je viens d (attraper|capturer)|j attrape|je capture|attrape|plus un|plus 1|note)\s*/, ''));
      const shiny = SHINY.test(rest) && !NOT_SHINY.test(rest);
      rest = rest.replace(NOT_SHINY, ' ').replace(SHINY, ' ').replace(/\s+/g, ' ').trim();
      const ball = findBest(rest.replace(/\b(en|avec|une|un|dans)\b/g, ' ').replace(/\s+/g, ' ').trim(), BALL_CANDS, 0.8);
      if (ball) rest = without(rest.replace(/\b(en|avec|une|un|dans)\b/g, ' ').replace(/\s+/g, ' ').trim(), ball);
      const count = rest.match(/^(\d{1,2})\b/);
      if (count) rest = rest.slice(count[0].length).trim();
      const mon = findBest(rest, cands().mon);
      return mon ? { key: mon.value, n: Math.min(30, Math.max(1, count ? Number(count[1]) : 1)), shiny, ball: ball?.value ?? null } : null;
    },
    run: (m, c) => {
      const name = nameOf(m.key);
      let kept = 0;
      c.api.act(d => {
        const ids: string[] = [];
        for (let i = 0; i < m.n; i++) ids.push(catchOne(d, m.key, m.ball ? { ball: m.ball } : {}).id);
        if (m.shiny) markShiny(d, ids[0]);   // un chromatique passe devant pour remplir la case
        kept = d.specimens.filter(x => ids.includes(x.id) && x.kept).length;
        return `${m.n > 1 ? m.n + ' ' : ''}${name} capturé${m.n > 1 ? 's' : ''}${m.shiny ? ' ✨' : ''}${m.ball ? ` (${BALL_BY_ID[m.ball as BallId].name})` : ''} — ${kept ? 'nouveau ✓' : 'en double'}`;
      });
      return `${m.n > 1 ? m.n + ' ' : ''}${name}${m.shiny ? ' chromatique' : ''} ajouté${m.n > 1 ? 's' : ''}${m.ball ? `, ${BALL_BY_ID[m.ball as BallId].name}` : ''}. ${kept ? 'Nouveau !' : 'En double.'}`;
    }
  }
];

/**
 * « Le Pokédex », « les boîtes » existent dans Let's Go ET dans HOME : on
 * prend celui du jeu affiché. Un écran propre à l'autre jeu (« transferts »)
 * y fait basculer.
 */
export function resolveTab(tab: Tab, cur: View): Tab {
  const n = NAV_BY_TAB[tab];
  const want = cur === 'home' ? 'home' : 'game';
  if (n.view === 'all' || n.view === want) return tab;
  const twin = NAV.find(x => x.view === want && x.icon === n.icon && x.words[0] === n.words[0]);
  return twin ? twin.tab : tab;
}

/**
 * Comprend une phrase transcrite et l'exécute. `text` = la phrase avec les
 * noms compris écrits correctement (« Boosty Floor attrapé » → « Boustiflor
 * attrapé ») : c'est elle qu'on affiche.
 */
export function interpret(raw: string, ctx: VoiceCtx): { id: string | null; reply: string; text: string } {
  const t = stripWake(norm(raw));
  if (!t) return { id: null, reply: '', text: raw };
  for (const c of COMMANDS) {
    const m = c.match(t);
    if (m) return { id: c.id, reply: c.run(m, ctx), text: fixNames(raw, m) };
  }
  return { id: null, reply: `Je n’ai pas compris « ${raw.trim()} ». Dis « aide » pour la liste.`, text: raw };
}

/**
 * Réécrit dans la phrase brute les noms que la commande a reconnus (et
 * seulement eux : rien n'est « corrigé » au hasard). Les valeurs comprises
 * (clés de Pokémon, zones) sont lues dans le résultat de `match`.
 */
const STOP = new Set(['a', 'as', 'de', 'd', 'du', 'en', 'un', 'une', 'le', 'la', 'l', 'est', 'et', 'il', 'avec', 'vers']);
export function fixNames(raw: string, m: unknown): string {
  const vals = new Set<string>();
  const walk = (x: unknown) => { if (typeof x === 'string') vals.add(x); else if (x && typeof x === 'object') Object.values(x).forEach(walk); };
  walk(m);
  const known: Candidate<string>[] = [
    ...cands().mon.filter(c => vals.has(c.value)).map(c => ({ ...c, value: nameOf(c.value) })),
    ...cands().zone.filter(c => vals.has(c.value)).map(c => ({ ...c, value: G.E.ZONE_BY_ID[c.value]?.name || c.value }))
  ];
  if (!known.length) return raw;
  const toks = raw.trim().split(/\s+/);
  const words: string[] = [], tokOf: number[] = [];
  toks.forEach((tk, i) => norm(tk).split(' ').filter(Boolean).forEach(w => { words.push(w); tokOf.push(i); }));
  const used = new Set<number>();
  const fixes: { from: number; to: number; name: string; first: boolean }[] = [];
  for (let pass = 0; pass < known.length; pass++) {
    const f = findBest(words.map((w, i) => (used.has(i) ? '§' : w)).join(' '), known, 0.7);
    if (!f) break;
    // « Carapus a évolué » : le « a » n'appartient pas au nom.
    const own = norm(f.value).split(' ');
    while (f.end - f.start > 1 && STOP.has(words[f.end - 1]) && !own.includes(words[f.end - 1])) f.end--;
    while (f.end - f.start > 1 && STOP.has(words[f.start]) && !own.includes(words[f.start])) f.start++;
    for (let i = f.start; i < f.end; i++) used.add(i);
    fixes.push({ from: tokOf[f.start], to: tokOf[f.end - 1], name: f.value, first: tokOf[f.start - 1] !== tokOf[f.start] });
  }
  fixes.sort((a, b) => b.from - a.from).forEach(fx => {
    const span = toks.slice(fx.from, fx.to + 1).join(' ');
    if (norm(span).endsWith(norm(fx.name))) return;                 // déjà bien écrit
    const lead = fx.first ? '' : (toks[fx.from].match(/^.*?['’]/)?.[0] || '');   // « d'… », « l'… »
    const tail = toks[fx.to].match(/[.,;:!?…»"]+$/)?.[0] || '';
    toks.splice(fx.from, fx.to - fx.from + 1, lead + fx.name + tail);
  });
  return toks.join(' ');
}

/**
 * Indice pour Whisper. Il écrit bien un nom qu'on lui a montré juste avant,
 * mais il ne garde que la FIN du prompt (≈ 220 jetons) : la phrase type va
 * devant, les noms derrière. Le service compte les jetons et coupe la liste
 * `names` (rangée du plus probable au moins probable).
 */
export function whisperPrompt(api: AppApi): { prompt: string; names: string[] } {
  return {
    prompt: 'Living Dex, j’ai capturé un Rattata avec une Super Ball. Rattata a évolué en Rattatac. Hyper Ball, Honor Ball, shiny. Annule. Montre-moi la carte.',
    names: whisperNames(api)
  };
}

/** Noms qu'on risque d'entendre maintenant, du plus probable au moins probable. */
export function whisperNames(api: AppApi): string[] {
  const s = api.save, slot = lgId(s), here = lg(s).zone;
  const out = new Set<string>();
  const mon = (k?: FormKey) => { if (k) out.add(nameOf(k)); };
  const kids = (k: FormKey) => Object.entries(G.D.EVOLUTIONS).filter(([, e]) => e.from === k).map(([t]) => t as FormKey);
  const zone = G.E.ZONE_BY_ID[here];
  // 1. La zone où tu es, et les évolutions toutes prêtes.
  zone?.enc.forEach(e => out.add(e[0]));
  api.plan.evolveNow.forEach(e => { mon(e.from); mon(e.target); });
  // 2. Les derniers notés (et ce qu'ils deviennent).
  s.log.filter(e => e.form && (e.slot || slot) === slot).slice(-12).reverse()
    .forEach(e => { mon(e.form); kids(e.form!).forEach(mon); });
  // 3. Les zones voisines.
  G.D.LINKS.forEach(l => {
    const o = l.a === here ? l.b : l.b === here ? l.a : null;
    if (o) G.E.ZONE_BY_ID[o]?.enc.forEach(e => out.add(e[0]));
  });
  // 4. Tes doubles (à faire évoluer), puis les cibles du plan.
  s.specimens.filter(x => x.loc === slot && !x.kept).forEach(x => { mon(x.form); kids(x.form).forEach(mon); });
  api.plan.captureList.forEach(c => out.add(c.name));
  // 5. Les lieux, en dernier recours.
  if (zone) out.add(zone.name);
  return [...out].filter(Boolean);
}
