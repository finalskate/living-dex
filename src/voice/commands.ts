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
import { ALL_KEYS, ZONE_BY_ID } from '../games/lgpe/engine';
import * as D from '../games/lgpe/data';
import { catchOne, markShiny } from '../core/save';
import { BALLS, BALL_BY_ID, type BallId } from '../core/balls';
import { CHANNELS, UPCOMING } from '../core/games';
import type { AppApi, Tab } from '../ui/ctx';
import { digits, findBest, norm, stripWake, without, type Candidate } from './parse';

export interface VoiceCtx {
  api: AppApi;
  /** Défait la dernière action (comme « Annuler »). false s'il n'y a rien. */
  undoLast: () => boolean;
  openHelp: () => void;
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

const MON_CANDS: Candidate<FormKey>[] = ALL_KEYS.map(k => {
  const n = nameOf(k);
  const names = [n];
  if (k.endsWith('-alola')) { const base = n.replace(/ d[’']Alola$/, ''); names.push(`${base} d alola`, `${base} alola`); }
  if (k === '122') names.push('mister mime', 'm mime', 'monsieur mime');
  if (k === '29') names.push('nidoran f', 'nidoran fille');
  if (k === '32') names.push('nidoran m', 'nidoran garcon');
  return { value: k, names };
});
const BALL_CANDS: Candidate<BallId>[] = BALLS.map(b => ({ value: b.id, names: [b.name, ...b.aliases.filter(a => /ball|honneur/.test(a))] })); // « ball » exigé : « Mister » ≠ « Master »
const ZONE_CANDS: Candidate<string>[] = D.ZONES.map(z => ({ value: z.id, names: [z.name, digits(norm(z.name))] }));
const TABS: [Tab, string[]][] = [
  ['session', ['aujourd hui', 'session', 'accueil']], ['map', ['carte']], ['dex', ['pokedex']], ['boxes', ['boites', 'boite']],
  ['journal', ['journal', 'frise']], ['go', ['go', 'echanges', 'pokemon go']], ['settings', ['reglages', 'parametres']]
];
const TAB_CANDS: Candidate<Tab>[] = TABS.map(([t, names]) => ({ value: t, names }));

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
      const cur = c.api.save.games.lgpe.combo;
      if (m.n && !cur) return 'Pas de combo en cours.';
      c.api.act(d => { d.games.lgpe.combo = m.n && cur ? { ...cur, n: m.n } : null; });
      return m.n ? `Combo à ${m.n}.` : 'Combo remis à zéro.';
    }
  },
  {
    id: 'ball', title: 'Ball utilisée pour les prochaines captures', examples: ['j’utilise des Hyper Ball', 'Ball en main : Super Ball'],
    match: t => {
      if (!/^(j utilise|je lance|ball en main|en main|je prends)\b/.test(t)) return null;
      return findBest(t, BALL_CANDS, 0.75);
    },
    run: (m, c) => { c.api.act(d => { d.games.lgpe.ball = m.value; }); return `${BALL_BY_ID[m.value as BallId].name} pour les prochaines captures.`; }
  },
  {
    id: 'game', title: 'Changer de jeu', examples: ['change de jeu : Let’s Go', 'passe sur Rouge Feu'],
    match: t => {
      const m = t.match(/^(change de jeu|changer de jeu|passe sur|passe a|jeu)\s*(.*)$/);
      if (!m) return null;
      const all = [...CHANNELS.map(c => ({ value: c.id as string, names: [c.name, ...c.aliases] })), ...UPCOMING.map(u => ({ value: 'soon:' + u.name, names: [u.name, ...u.aliases] }))];
      return findBest(m[2], all, 0.7) || { value: null };
    },
    run: m => {
      if (!m.value) return 'Quel jeu ? Pour l’instant, il y a Let’s Go Évoli.';
      if (String(m.value).startsWith('soon:')) return `${String(m.value).slice(5)} arrive bientôt. Tu restes sur Let’s Go Évoli.`;
      const ch = CHANNELS.find(c => c.id === m.value)!;
      return ch.ready ? `Tu es sur ${ch.name}.` : `${ch.name} arrive bientôt. Tu restes sur Let’s Go Évoli.`;
    }
  },
  {
    id: 'zone', title: 'Dire où tu es', examples: ['je suis à Carmin sur Mer', 'je suis sur la Route 12'],
    match: t => {
      const m = digits(t).match(/^(je suis|on est|je vais|va|j arrive)\s+(a la|a l|au|aux|a|dans la|dans le|dans l|dans|sur la|sur le|sur l|sur|en)?\s*(.+)$/);
      return m ? findBest(m[3], ZONE_CANDS, 0.72) : null;
    },
    run: (m, c) => {
      const z = ZONE_BY_ID[m.value];
      c.api.act(d => { d.games.lgpe.zone = z.id; }, `Tu es ici : ${z.name}`);
      const n = c.api.plan.zoneNeeds[z.id]?.open.length || 0;
      return `${z.name}. ${n ? `${n} capture${n > 1 ? 's' : ''} utile${n > 1 ? 's' : ''} ici.` : 'Rien d’utile ici.'}`;
    }
  },
  {
    id: 'tab', title: 'Ouvrir un écran', examples: ['ouvre la carte', 'montre le journal'],
    match: t => {
      const m = t.match(/^(ouvre|affiche|montre|va sur|va dans)\s+(la |le |les |l )?(.+)$/);
      return m ? findBest(m[3], TAB_CANDS, 0.75) : null;
    },
    run: (m, c) => { c.api.setUi({ tab: m.value, mon: null }); return 'Voilà.'; }
  },
  {
    id: 'add', title: 'Ajouter une capture', examples: ['ajoute Rattata', 'ajoute Rattata shiny en Super Ball', 'ajoute trois Roucool', 'ajoute Goupix d’Alola'],
    match: t => {
      let rest = digits(t.replace(/^(ajoute|ajouter|ajout|capture|captur[eé]s?|j ai (attrape|capture|eu|chope)|attrape|plus un|plus 1|note)\s*/, ''));
      const shiny = SHINY.test(rest) && !NOT_SHINY.test(rest);
      rest = rest.replace(NOT_SHINY, ' ').replace(SHINY, ' ').replace(/\s+/g, ' ').trim();
      const ball = findBest(rest.replace(/\b(en|avec|une|un|dans)\b/g, ' ').replace(/\s+/g, ' ').trim(), BALL_CANDS, 0.8);
      if (ball) rest = without(rest.replace(/\b(en|avec|une|un|dans)\b/g, ' ').replace(/\s+/g, ' ').trim(), ball);
      const count = rest.match(/^(\d{1,2})\b/);
      if (count) rest = rest.slice(count[0].length).trim();
      const mon = findBest(rest, MON_CANDS);
      return mon ? { key: mon.value, n: Math.min(30, Math.max(1, count ? Number(count[1]) : 1)), shiny, ball: ball?.value ?? null } : null;
    },
    run: (m, c) => {
      const name = nameOf(m.key);
      let kept = 0;
      c.api.act(d => {
        const ids: string[] = [];
        for (let i = 0; i < m.n; i++) ids.push(catchOne(d, m.key, m.ball ? { ball: m.ball } : {}).id);
        if (m.shiny) markShiny(d, ids[0]);   // un shiny devient le gardé
        kept = d.specimens.filter(x => ids.includes(x.id) && x.kept).length;
        return `${m.n > 1 ? m.n + ' ' : ''}${name} capturé${m.n > 1 ? 's' : ''}${m.shiny ? ' ✨' : ''}${m.ball ? ` (${BALL_BY_ID[m.ball as BallId].name})` : ''} — ${kept ? 'gardé ✓' : 'en réserve'}`;
      });
      return `${m.n > 1 ? m.n + ' ' : ''}${name}${m.shiny ? ' chromatique' : ''} ajouté${m.n > 1 ? 's' : ''}${m.ball ? `, ${BALL_BY_ID[m.ball as BallId].name}` : ''}. ${kept ? (m.shiny ? 'Gardé.' : 'Nouveau !') : 'En réserve.'}`;
    }
  }
];

/** Comprend une phrase transcrite et l'exécute. */
export function interpret(raw: string, ctx: VoiceCtx): { id: string | null; reply: string } {
  const t = stripWake(norm(raw));
  if (!t) return { id: null, reply: '' };
  for (const c of COMMANDS) {
    const m = c.match(t);
    if (m) return { id: c.id, reply: c.run(m, ctx) };
  }
  return { id: null, reply: `Je n’ai pas compris « ${raw.trim()} ». Dis « aide » pour la liste.` };
}

/** Indice pour Whisper : les noms qu'il risque d'entendre maintenant (zone, cibles). */
export function whisperPrompt(api: AppApi): string {
  const zone = ZONE_BY_ID[api.save.games.lgpe.zone];
  const names = new Set<string>();
  zone?.enc.forEach(e => names.add(e[0]));
  api.plan.captureList.slice(0, 40).forEach(c => names.add(c.name));
  return `Living Dex, ajoute ${[...names].join(', ')}. Shiny, Super Ball, Hyper Ball, Honor Ball. Annule. Je suis à ${zone?.name || 'Carmin sur Mer'}.`;
}
