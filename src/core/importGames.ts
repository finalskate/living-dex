/* ==========================================================================
 * core/importGames.ts — Importer la boîte d'un jeu (tous) ou le stockage de GO
 * --------------------------------------------------------------------------
 * Même chemin que l'import HOME (Gemini lit des captures → tableau CSV →
 * relecture), mais on ne REMPLACE pas les Pokémon : on RAPPROCHE, espèce
 * par espèce, le nombre lu et le nombre noté. Ceux qui restent gardent leur
 * date de capture, leur Ball et leur ligne du journal ; on ajoute ce qui
 * manque, on retire ce qui n'y est plus (d'abord les réserves sans date).
 * Pas d'IV : dans GO ils changent au transfert, et dans Let's Go tous ne
 * partiront pas dans HOME.
 *   - Jeux (toute sauvegarde) : boîte + équipe. « Je l'ai / en double » est
 *     déduit après coup. « Miaouss −1, Persian +1 » dans une même lignée =
 *     une évolution : le spécimen change de forme (date, Ball gardées).
 *   - GO : stockage. Jamais « gardé » (une source, pas une case du dex) ;
 *     sert à dire « tu l'as déjà dans GO » (Parc GO, transfert GO → HOME).
 * Fonctions pures, testées (tests/import-games.test.ts).
 * ========================================================================== */

import { FORMS, type FormKey } from '../home/forms';
import { hasKit, kitFor } from '../games/current';
import { keptOf, logEvent, newId, reform, register, settle, slotById, type LogEntry, type SaveData, type SlotId, type Specimen } from './save';
import { CHANNEL_BY_ID, type GameId } from './games';
import type { ImportRow, ParsedImport } from './importHome';

/** Une sauvegarde de jeu (son id) ou le stockage de GO. */
export type GameTarget = SlotId | 'go';

/** Le kit (Pokédex, évolutions) du jeu d'une sauvegarde. */
const kitOf = (s: SaveData, slot: SlotId) => {
  const x = slotById(s, slot);
  return x && hasKit(x.game) ? kitFor(x.game, x.version, x.dlc) : null;
};

export interface FormDiff {
  key: FormKey;
  before: number;
  after: number;
  /** Chromatiques lus en plus de ceux déjà notés. */
  shinyAdd: number;
}

/** « Miaouss −1, Persian +1 » dans la même lignée : une évolution, pas un départ + une arrivée. */
export interface EvoPair { from: FormKey; to: FormKey; n: number }

export interface GamePlan {
  target: GameTarget;
  range: [number, number] | null;
  /** Espèces dont le nombre change (ou qui gagnent un chromatique). */
  diffs: FormDiff[];
  /** Évolutions déduites (comptées à part : ni ajoutées, ni retirées). */
  evolutions: EvoPair[];
  added: number;
  removed: number;
  /** Jeu : formes qui manquaient et dont la case se remplit. */
  newKept: FormKey[];
  /** Jeu : formes dont la case se vide (relâchés, échangés, mal lus ?). */
  lostKept: FormKey[];
  doubts: ImportRow[];
  skipped: ImportRow[];
  /** Jeu : lus, mais absents du Pokédex de ce jeu (erreur de lecture). */
  outside: ImportRow[];
  /** Lignes retenues, par forme. */
  rows: Map<FormKey, ImportRow[]>;
}

/** Ordre de départ quand il faut en retirer (ou en faire évoluer) : double sans date d'abord. */
const removeRank = (x: Specimen) => (x.kept ? 4 : 0) + (x.shiny ? 2 : 0) + (x.at ? 1 : 0);

/**
 * Prépare l'import. `replace` : les espèces de la plage de numéros lue mais
 * absentes du tableau sont retirées (import par morceaux : seule la plage
 * vue est touchée). Décoché : on n'ajoute que ce qui manque. `fromStart` : la
 * lecture commence au tout début de la boîte (la plage part du n° 1 : un
 * Bulbizarre devenu Florizarre est reconnu même si la boîte commence au n° 3).
 */
export function planGameImport(s: SaveData, p: ParsedImport, target: GameTarget, replace = true, fromStart = false): GamePlan {
  const kit = target === 'go' ? null : kitOf(s, target);
  const keys = kit ? new Set(kit.E.ALL_KEYS) : null;
  const withKey = p.rows.filter(r => r.match.key);
  const skipped = p.rows.filter(r => !r.match.key);
  const outside = keys ? withKey.filter(r => !keys.has(r.match.key!)) : [];
  const ok = withKey.filter(r => !outside.includes(r));
  const doubts = ok.filter(r => r.match.status !== 'ok');
  const rows = new Map<FormKey, ImportRow[]>();
  ok.forEach(r => { const k = r.match.key!; (rows.get(k) || rows.set(k, []).get(k)!).push(r); });
  const nums = ok.map(r => FORMS[r.match.key!].n);
  const range: [number, number] | null = nums.length ? [fromStart ? 1 : Math.min(...nums), Math.max(...nums)] : null;
  const loc = target;
  const mine = s.specimens.filter(x => x.loc === loc);
  const inRange = (k: FormKey) => !!range && FORMS[k]?.n >= range[0] && FORMS[k]?.n <= range[1];
  const forms = new Set<FormKey>([...rows.keys(), ...(replace ? mine.filter(x => inRange(x.form)).map(x => x.form) : [])]);

  const diffs: FormDiff[] = [];
  for (const k of forms) {
    const have = mine.filter(x => x.form === k);
    const read = rows.get(k) || [];
    const after = replace ? read.length : Math.max(read.length, have.length);
    const shinyRead = read.filter(r => r.shiny).length;
    const shinyAdd = Math.max(0, shinyRead - have.filter(x => x.shiny).length);
    // GO : un obscur purifié (ou l'inverse) compte aussi comme un changement.
    const flagsMoved = target === 'go' && (['shadow', 'costume'] as const).some(f =>
      read.filter(r => r.info[f]).length !== have.filter(x => x.info?.[f]).length);
    if (after === have.length && !shinyAdd && !flagsMoved) continue;
    diffs.push({ key: k, before: have.length, after, shinyAdd });
  }
  diffs.sort((a, b) => FORMS[a.key].n - FORMS[b.key].n || a.key.localeCompare(b.key));

  // Évolutions : un gain dont un ancêtre de la lignée perd autant.
  const evolutions: EvoPair[] = [];
  if (kit) {
    const gain = new Map(diffs.filter(d => d.after > d.before).map(d => [d.key, d.after - d.before]));
    const loss = new Map(diffs.filter(d => d.after < d.before).map(d => [d.key, d.before - d.after]));
    const prevo = (k: FormKey) => kit.D.EVOLUTIONS[k]?.from;
    // Les stades les plus évolués d'abord (Florizarre avant Herbizarre).
    const depth = (k: FormKey) => { let n = 0; for (let b = prevo(k); b; b = prevo(b)) n++; return n; };
    [...gain.keys()].sort((a, b) => depth(b) - depth(a)).forEach(to => {
      for (let a = prevo(to); a && gain.get(to)!; a = prevo(a)) {
        const n = Math.min(gain.get(to)!, loss.get(a) || 0);
        if (!n) continue;
        evolutions.push({ from: a, to, n });
        gain.set(to, gain.get(to)! - n);
        loss.set(a, loss.get(a)! - n);
      }
    });
  }
  const paired = (k: FormKey, side: 'from' | 'to') => evolutions.filter(e => e[side] === k).reduce((t, e) => t + e.n, 0);
  let added = 0, removed = 0;
  diffs.forEach(d => {
    if (d.after > d.before) added += d.after - d.before - paired(d.key, 'to');
    else removed += d.before - d.after - paired(d.key, 'from');
  });

  const newKept: FormKey[] = [];
  const lostKept: FormKey[] = [];
  if (kit) {
    const game = slotById(s, loc)!.game;
    diffs.forEach(d => {
      const kept = keptOf(s, d.key, game);
      if (!kept && d.after > 0) newKept.push(d.key);
      if (kept?.loc === loc && d.after === 0) lostKept.push(d.key);
    });
  }
  return { target, range, diffs, evolutions, added, removed, newKept, lostKept, doubts, skipped, outside, rows };
}

/** Applique un import préparé. Renvoie le message du toast. Une ligne du
 *  journal le résume ; « Annuler » sur cette ligne défait tout l'import. */
export function applyGameImport(s: SaveData, plan: GamePlan): string {
  const loc = plan.target;
  const isGame = loc !== 'go';
  const slot = isGame ? slotById(s, loc) : undefined;
  const undo: NonNullable<LogEntry['undo']> = { removed: [], changed: [], shiny: [], logs: [] };
  const addedIds: string[] = [];
  const now = new Date().toISOString();

  // 1. Évolutions : le spécimen change de forme (il garde date, Ball, journal).
  for (const e of plan.evolutions) {
    const pool = s.specimens.filter(x => x.loc === loc && x.form === e.from).sort((a, b) => removeRank(a) - removeRank(b));
    pool.slice(0, e.n).forEach(x => {
      undo.changed.push([x.id, e.from]);
      reform(x, e.to);
      if (isGame) register(s, loc, e.to);
      const l = logEvent(s, { at: now, game: slot!.game, ...(s.slots.filter(y => y.game === slot!.game).length > 1 ? { slot: loc } : {}), kind: 'evolve', form: e.to, from: e.from, spec: x.id });
      undo.logs.push(l.id);
    });
  }

  for (const d of plan.diffs) {
    const read = plan.rows.get(d.key) || [];
    let have = s.specimens.filter(x => x.loc === loc && x.form === d.key);
    // 2. retirer ce qui n'y est plus
    if (have.length > d.after) {
      const gone = new Set([...have].sort((a, b) => removeRank(a) - removeRank(b)).slice(0, have.length - d.after).map(x => x.id));
      undo.removed.push(...s.specimens.filter(x => gone.has(x.id)).map(x => ({ ...x })));
      s.specimens = s.specimens.filter(x => !gone.has(x.id));
      have = have.filter(x => !gone.has(x.id));
    }
    // 3. ajouter ce qui manque (avec la Ball et les détails lus)
    const extra = read.slice(have.length);
    for (let i = have.length; i < d.after; i++) {
      const r = extra[i - have.length];
      const sp: Specimen = { id: newId(), form: d.key, loc, kept: false };
      if (isGame) { sp.from = loc; register(s, loc, d.key); }
      if (r?.ball) sp.ball = r.ball;
      if (r && Object.keys(r.info).length > 1) sp.info = r.info;
      s.specimens.push(sp);
      addedIds.push(sp.id);
      have.push(sp);
    }
    // 4. chromatiques lus : on les note sur ceux qui ne le sont pas encore
    let toMark = d.shinyAdd;
    for (const x of [...have].reverse()) { if (toMark && !x.shiny) { x.shiny = true; undo.shiny.push(x.id); toMark--; } }
    // GO : obscur / costumé suivent la ligne lue
    if (!isGame) have.forEach((x, i) => {
      const r = read[i];
      if (!r) return;
      x.info = { ...x.info, ...r.info };
      if (!r.info.shadow) delete x.info.shadow;
      if (!r.info.costume) delete x.info.costume;
    });
  }
  // 5. « Je l'ai / en double » : déduit (le chromatique d'abord).
  settle(s);
  // Évolutions lues : le journal dit si elles ont rempli une case.
  const evoLogs = new Set(undo.logs);
  s.log.forEach(l => { if (evoLogs.has(l.id)) l.kept = !!s.specimens.find(x => x.id === l.spec)?.kept; });

  const r = plan.range;
  const where = isGame ? `la boîte (${CHANNEL_BY_ID[slot!.game]?.name ?? slot!.game})` : 'ton stockage Pokémon GO';
  const evo = plan.evolutions.reduce((t, e) => t + e.n, 0);
  logEvent(s, {
    game: isGame ? slot!.game : 'go', ...(isGame && s.slots.filter(y => y.game === slot!.game).length > 1 ? { slot: loc } : {}),
    kind: 'import', n: plan.added, specs: addedIds, undo,
    text: `Import de ${where} (Gemini)${r ? ` · n° ${r[0]} à ${r[1]}` : ''} · +${plan.added} / −${plan.removed}${evo ? ` · ${evo} évolution${evo > 1 ? 's' : ''}` : ''}`
  });
  const news = plan.newKept.length ? ` · ${plan.newKept.length} nouveau${plan.newKept.length > 1 ? 'x' : ''}` : '';
  return `${isGame ? CHANNEL_BY_ID[slot!.game]?.short ?? slot!.game : 'Pokémon GO'} : +${plan.added} / −${plan.removed}${evo ? ` · ${evo} évolution${evo > 1 ? 's' : ''}` : ''}${news}`;
}

/* ----- Lectures : « tu l'as déjà dans GO » ---------------------------------- */

export interface GoHave { n: number; shadow: number; costume: number; shiny: number }

/** Ce que le stockage GO importé contient pour une forme. */
export function goHave(s: SaveData, k: FormKey): GoHave | null {
  const list = s.specimens.filter(x => x.loc === 'go' && x.form === k);
  if (!list.length) return null;
  return {
    n: list.length,
    shadow: list.filter(x => x.info?.shadow).length,
    costume: list.filter(x => x.info?.costume).length,
    shiny: list.filter(x => x.shiny).length
  };
}

/** Résumé court : « 2 dans GO (1 obscur) ». */
export function goHaveText(h: GoHave): string {
  const bits = [h.shadow && `${h.shadow} obscur${h.shadow > 1 ? 's' : ''} à purifier`, h.costume && `${h.costume} costumé${h.costume > 1 ? 's' : ''}`, h.shiny && `${h.shiny} ✨`].filter(Boolean);
  return `${h.n} dans ton GO${bits.length ? ` (${bits.join(', ')})` : ''}`;
}

/** Envoyable par le Parc GO : ni obscur, ni costumé. */
export const goSendable = (h: GoHave | null) => !!h && h.n - h.shadow - h.costume > 0;

/**
 * Reçu dans Let's Go depuis le Parc GO : il quitte le stockage GO (on retire
 * le spécimen GO le plus ordinaire de cette forme, s'il y en a un).
 */
export function leaveGo(s: SaveData, k: FormKey): void {
  const list = s.specimens.filter(x => x.loc === 'go' && x.form === k && !x.info?.shadow && !x.info?.costume);
  if (!list.length) return;
  const pick = list.find(x => !x.shiny) || list[0];
  s.specimens = s.specimens.filter(x => x.id !== pick.id);
}

/* ----- Consignes pour Gemini ----------------------------------------------- */

/** Ce qui change d'un jeu à l'autre dans les consignes et les étapes. */
const BOX_HINTS: Partial<Record<GameId, { where: string; skip?: string; steps: string }>> = {
  lgpe: {
    where: 'la Boîte Pokémon (et mon équipe)',
    skip: 'NE compte PAS mon Pikachu ou mon Évoli partenaire (celui qui a une coiffure / qui me suit).',
    steps: 'Ouvre la Boîte Pokémon et trie-la par numéro.'
  },
  frlg: { where: 'les boîtes du PC (et mon équipe)', steps: 'Ouvre le PC de Léo et passe tes boîtes une à une.' },
  bdsp: { where: 'les boîtes (et mon équipe)', steps: 'Ouvre les boîtes (triées par numéro si le jeu le propose).' },
  swsh: { where: 'les boîtes (et mon équipe)', steps: 'Ouvre les boîtes et passe-les une à une.' },
  pla: { where: 'les boîtes et les Pâturages (et mon équipe)', steps: 'Ouvre les Pâturages (au camp ou au village) et passe-les un à un.' },
  sv: { where: 'les boîtes (et mon équipe)', steps: 'Ouvre les boîtes (triées par numéro si le jeu le propose).' },
  za: { where: 'les boîtes (et mon équipe)', steps: 'Ouvre les boîtes (menu X → Boîtes) et passe-les une à une.' },
  usum: { where: 'les boîtes du PC (et mon équipe)', steps: 'Ouvre le PC (un Centre Pokémon) et passe tes boîtes une à une ; l’écran du bas suffit.' },
  sm: { where: 'les boîtes du PC (et mon équipe)', steps: 'Ouvre le PC (un Centre Pokémon) et passe tes boîtes une à une ; l’écran du bas suffit.' },
  xy: { where: 'les boîtes du PC (et mon équipe)', steps: 'Ouvre le PC (un Centre Pokémon) et passe tes boîtes une à une ; l’écran du bas suffit.' },
  oras: { where: 'les boîtes du PC (et mon équipe)', steps: 'Ouvre le PC (un Centre Pokémon) et passe tes boîtes une à une ; l’écran du bas suffit.' },
  vc1: { where: 'les boîtes du PC (et mon équipe)', steps: 'Au PC de LEO, « Retirer » affiche la liste de la boîte en cours ; « Changer boîte » passe à la suivante (12 boîtes de 20).' },
  vc2: { where: 'les boîtes du PC (et mon équipe)', steps: 'Au PC, « Système de Stockage » → « Retirer » affiche la liste de la boîte en cours ; « Changer boîte » passe à la suivante (14 boîtes de 20).' }
};

/** Consignes Gemini pour la boîte d'un jeu (`title` = « Pokémon Let's Go Évoli »…). */
export function geminiPromptGame(game: GameId, title: string): string {
  const h: { where: string; skip?: string } = BOX_HINTS[game] || { where: 'les boîtes (et mon équipe)' };
  return `Tu regardes des captures d'écran (ou une vidéo) de mon jeu ${title} : ${h.where}.

Fais la liste de TOUS les Pokémon visibles, un par ligne, dans l'ordre, SANS en sauter ni en inventer. Si plusieurs Pokémon identiques se suivent, écris autant de lignes.${h.skip ? ' ' + h.skip : ''}

Réponds UNIQUEMENT par un bloc CSV (séparateur virgule), avec exactement ces colonnes :
N° Dex,Pokémon,Forme,Chromatique,Niv.,Ball

Règles :
- « Pokémon » = le nom FRANÇAIS officiel de l'espèce (ex. Taupiqueur, M. Mime, Nidoran♀). Un surnom ne compte pas : reconnais l'espèce à son image.
- « Forme » = la forme régionale si elle existe (« d'Alola », « de Galar », « de Hisui », « de Paldea Race Combative »…), sinon vide.
- « N° Dex » = le numéro NATIONAL sur 4 chiffres (0050 pour Taupiqueur, même d'Alola), pas celui du Pokédex régional du jeu.
- « Chromatique » = Oui ou Non (petites étoiles / couleurs différentes = Oui).
- « Ball » = la Ball dans laquelle il a été capturé si elle est visible (ex. Poké Ball, Super Ball), sinon vide.
- Si une information n'est pas lisible, laisse la cellule vide. Ne devine pas.
- Si je m'arrête au milieu, liste seulement ce qui a été vu.`;
}

/** Étapes affichées dans l'appli pour la boîte d'un jeu. */
export function gameImportSteps(game: GameId): string[] {
  const h = BOX_HINTS[game];
  return [
    `Dans le jeu : ${h?.steps || 'ouvre tes boîtes.'} Si le jeu trie par numéro, tu peux t’arrêter où tu veux : seuls les numéros vus sont touchés. Sinon, montre TOUTES tes boîtes.`,
    'Fais des captures d’écran (bouton Capture de la manette) ou une vidéo, envoie-les sur ton téléphone (Album → Envoyer vers un smartphone), joins-les dans Gemini et colle les consignes ci-dessous.',
    'Copie la réponse de Gemini et colle-la ici. L’appli compare avec ce qui est noté : une évolution faite sans la noter est reconnue (le Pokémon garde sa date et sa Ball).'
  ];
}

export const GEMINI_PROMPT_GO = `Tu regardes des captures d'écran (ou une vidéo) du stockage de Pokémon de mon jeu Pokémon GO, trié par numéro.

Fais la liste de TOUS les Pokémon visibles, un par ligne, dans l'ordre, SANS en sauter ni en inventer. Si plusieurs Pokémon identiques se suivent, écris autant de lignes.

Réponds UNIQUEMENT par un bloc CSV (séparateur virgule), avec exactement ces colonnes :
N° Dex,Pokémon,Forme,Chromatique,Obscur,Costume,PC

Règles :
- « Pokémon » = le nom FRANÇAIS officiel de l'espèce, même si le Pokémon a un surnom (reconnais-le à son image).
- « Forme » = la forme régionale si elle existe (« d'Alola », « de Galar », « de Hisui », « de Paldea »), sinon vide.
- « N° Dex » = le numéro national sur 4 chiffres.
- « Chromatique » = Oui ou Non (petites étoiles à côté du Pokémon = Oui).
- « Obscur » = Oui si le Pokémon est obscur (flammes violettes), sinon Non. Un Pokémon purifié = Non.
- « Costume » = Oui s'il porte un chapeau, un costume ou un accessoire d'événement, sinon Non.
- « PC » = le nombre affiché (points de combat).
- Si une information n'est pas lisible, laisse la cellule vide. Ne devine pas.`;

