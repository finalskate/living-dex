/* ==========================================================================
 * core/importGames.ts — Importer la boîte de Let's Go ou le stockage de GO
 * --------------------------------------------------------------------------
 * Même chemin que l'import HOME (Gemini lit des captures → tableau CSV →
 * relecture), mais on ne REMPLACE pas les Pokémon : on RAPPROCHE, espèce
 * par espèce, le nombre lu et le nombre noté. Ceux qui restent gardent leur
 * date de capture, leur Ball et leur ligne du journal ; on ajoute ce qui
 * manque, on retire ce qui n'y est plus (d'abord les réserves sans date).
 * Pas d'IV : dans GO ils changent au transfert, et dans Let's Go tous ne
 * partiront pas dans HOME.
 *   - Let's Go : boîte + équipe (sauf le partenaire). Un Pokémon qui manquait
 *     au Pokédex devient « gardé » ; les autres vont en réserve.
 *   - GO : stockage. Jamais « gardé » (une source, pas une case du dex) ;
 *     sert à dire « tu l'as déjà dans GO » (Parc GO, transfert GO → HOME).
 * Fonctions pures, testées (tests/import-games.test.ts).
 * ========================================================================== */

import { FORMS, type FormKey } from '../home/forms';
import { ALL_KEYS } from '../games/lgpe/engine';
import { activeSlot, keptOf, logEvent, newId, register, type SaveData, type Specimen } from './save';
import type { ImportRow, ParsedImport } from './importHome';

export type GameTarget = 'lgpe' | 'go';

const LGPE_KEYS = new Set(ALL_KEYS);

export interface FormDiff {
  key: FormKey;
  before: number;
  after: number;
  /** Chromatiques lus en plus de ceux déjà notés. */
  shinyAdd: number;
}

export interface GamePlan {
  target: GameTarget;
  range: [number, number] | null;
  /** Espèces dont le nombre change (ou qui gagnent un chromatique). */
  diffs: FormDiff[];
  added: number;
  removed: number;
  /** Let's Go : formes qui manquaient au Pokédex et deviennent gardées. */
  newKept: FormKey[];
  /** Let's Go : un gardé qui disparaît de la boîte (relâché, échangé ?). */
  lostKept: FormKey[];
  doubts: ImportRow[];
  skipped: ImportRow[];
  /** Let's Go : lus, mais absents du Pokédex de Let's Go (erreur de lecture). */
  outside: ImportRow[];
  /** Lignes retenues, par forme. */
  rows: Map<FormKey, ImportRow[]>;
}

/** Ordre de départ quand il faut en retirer : réserve sans date d'abord. */
const removeRank = (x: Specimen) => (x.kept ? 4 : 0) + (x.shiny ? 2 : 0) + (x.at ? 1 : 0);

/**
 * Prépare l'import. `replace` : les espèces de la plage de numéros lue mais
 * absentes du tableau sont retirées (import par morceaux : seule la plage
 * vue est touchée). Décoché : on n'ajoute que ce qui manque.
 */
export function planGameImport(s: SaveData, p: ParsedImport, target: GameTarget, replace = true): GamePlan {
  const withKey = p.rows.filter(r => r.match.key);
  const skipped = p.rows.filter(r => !r.match.key);
  const outside = target === 'lgpe' ? withKey.filter(r => !LGPE_KEYS.has(r.match.key!)) : [];
  const ok = withKey.filter(r => !outside.includes(r));
  const doubts = ok.filter(r => r.match.status !== 'ok');
  const rows = new Map<FormKey, ImportRow[]>();
  ok.forEach(r => { const k = r.match.key!; (rows.get(k) || rows.set(k, []).get(k)!).push(r); });
  const nums = ok.map(r => FORMS[r.match.key!].n);
  const range: [number, number] | null = nums.length ? [Math.min(...nums), Math.max(...nums)] : null;
  const loc = target === 'lgpe' ? activeSlot(s, 'lgpe') : 'go';
  const mine = s.specimens.filter(x => x.loc === loc);
  const inRange = (k: FormKey) => !!range && FORMS[k]?.n >= range[0] && FORMS[k]?.n <= range[1];
  const forms = new Set<FormKey>([...rows.keys(), ...(replace ? mine.filter(x => inRange(x.form)).map(x => x.form) : [])]);

  const diffs: FormDiff[] = [];
  const newKept: FormKey[] = [];
  const lostKept: FormKey[] = [];
  let added = 0, removed = 0;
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
    if (after > have.length) added += after - have.length; else removed += have.length - after;
    if (target === 'lgpe') {
      const kept = keptOf(s, k, 'lgpe');
      if (!kept && after > 0) newKept.push(k);
      if (kept?.loc === loc && after === 0) lostKept.push(k);
    }
  }
  diffs.sort((a, b) => FORMS[a.key].n - FORMS[b.key].n || a.key.localeCompare(b.key));
  return { target, range, diffs, added, removed, newKept, lostKept, doubts, skipped, outside, rows };
}

/** Applique un import préparé. Renvoie le message du toast. */
export function applyGameImport(s: SaveData, plan: GamePlan): string {
  const L = plan.target;
  const loc = L === 'lgpe' ? activeSlot(s, 'lgpe') : 'go';
  for (const d of plan.diffs) {
    const read = plan.rows.get(d.key) || [];
    let have = s.specimens.filter(x => x.loc === loc && x.form === d.key);
    // 1. retirer ce qui n'y est plus
    if (have.length > d.after) {
      const gone = new Set([...have].sort((a, b) => removeRank(a) - removeRank(b)).slice(0, have.length - d.after).map(x => x.id));
      s.specimens = s.specimens.filter(x => !gone.has(x.id));
      have = have.filter(x => !gone.has(x.id));
    }
    // 2. ajouter ce qui manque (avec la Ball et les détails lus)
    const extra = read.slice(have.length);
    for (let i = have.length; i < d.after; i++) {
      const r = extra[i - have.length];
      const sp: Specimen = { id: newId(), form: d.key, loc, kept: false };
      if (L === 'lgpe') { sp.from = loc; register(s, loc, d.key); }
      if (r?.ball) sp.ball = r.ball;
      if (r && Object.keys(r.info).length > 1) sp.info = r.info;
      s.specimens.push(sp);
      have.push(sp);
    }
    // 3. chromatiques lus : on les note sur ceux qui ne le sont pas encore
    let toMark = d.shinyAdd;
    for (const x of [...have].reverse()) { if (toMark && !x.shiny) { x.shiny = true; toMark--; } }
    // GO : obscur / costumé suivent la ligne lue
    if (L === 'go') have.forEach((x, i) => {
      const r = read[i];
      if (!r) return;
      x.info = { ...x.info, ...r.info };
      if (!r.info.shadow) delete x.info.shadow;
      if (!r.info.costume) delete x.info.costume;
    });
    // 4. Let's Go : un gardé par forme (le chromatique s'il y en a un)
    if (L === 'lgpe') {
      const kept = keptOf(s, d.key, 'lgpe');
      const shiny = have.find(x => x.shiny && !x.kept);
      if (!kept && have.length) (have.find(x => x.shiny) || have[0]).kept = true;
      else if (kept && kept.loc === loc && !kept.shiny && shiny) { kept.kept = false; shiny.kept = true; }
    }
  }
  const r = plan.range;
  const where = L === 'lgpe' ? 'la boîte de Let’s Go' : 'ton stockage Pokémon GO';
  logEvent(s, {
    game: L, kind: 'import', n: plan.added,
    text: `Import de ${where} (Gemini)${r ? ` · n° ${r[0]} à ${r[1]}` : ''} · +${plan.added} / −${plan.removed}`
  });
  const news = plan.newKept.length ? ` · ${plan.newKept.length} nouveaux au Pokédex` : '';
  return `${L === 'lgpe' ? 'Let’s Go' : 'Pokémon GO'} : +${plan.added} / −${plan.removed}${news}`;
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

export const GEMINI_PROMPT_LGPE = `Tu regardes des captures d'écran (ou une vidéo) de la Boîte Pokémon de mon jeu Pokémon Let's Go Évoli, triée par numéro du Pokédex. On voit aussi mon équipe.

Fais la liste de TOUS les Pokémon visibles (équipe + boîte), un par ligne, dans l'ordre, SANS en sauter ni en inventer. Si plusieurs Pokémon identiques se suivent, écris autant de lignes. NE compte PAS mon Évoli partenaire (celui qui a une coiffure / qui me suit).

Réponds UNIQUEMENT par un bloc CSV (séparateur virgule), avec exactement ces colonnes :
N° Dex,Pokémon,Forme,Chromatique,Niv.

Règles :
- « Pokémon » = le nom FRANÇAIS officiel de l'espèce (ex. Taupiqueur, M. Mime, Nidoran♀). Un surnom ne compte pas : écris l'espèce.
- « Forme » = « d'Alola » pour une forme d'Alola, sinon vide.
- « N° Dex » = le numéro national sur 4 chiffres (0050 pour Taupiqueur, même d'Alola).
- « Chromatique » = Oui ou Non (petites étoiles / couleurs différentes = Oui).
- Si une information n'est pas lisible, laisse la cellule vide. Ne devine pas.
- Si je m'arrête au milieu, liste seulement ce qui a été vu.`;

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

