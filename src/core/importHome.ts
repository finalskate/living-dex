/* ==========================================================================
 * core/importHome.ts — Importer sa collection HOME lue par Gemini
 * --------------------------------------------------------------------------
 * Gemini (appli, abonnement de l'utilisateur) regarde une vidéo ou des
 * captures de HOME et rend un tableau CSV. Ici, sans IA :
 *   1. lire le CSV (virgules, points-virgules ou tabulations ; guillemets ;
 *      bloc ```csv``` collé tel quel) ;
 *   2. reconnaître les colonnes par leur titre (souple : « N° Dex », « Nom »…) ;
 *   3. retrouver chaque Pokémon par son NOM (français, anglais, forme
 *      régionale) et vérifier qu'il colle avec le NUMÉRO : un désaccord est
 *      signalé, jamais corrigé en silence ;
 *   4. préparer les changements (relecture à l'écran), puis les appliquer.
 * Deux sortes de tableaux :
 *   - « boîtes » : un Pokémon par ligne (spécimens dans HOME) ;
 *   - « Pokédex » : une ligne par numéro, avec un statut (enregistré ou non).
 * Fonctions pures, testées (tests/import.test.ts).
 * ========================================================================== */

import { FORMS, keyByEnName, keyByName, nameOf, normalizeName, type FormKey } from '../home/forms';
import { similar } from '../voice/parse';
import { ballInText, type BallId } from './balls';
import { matchVariant } from '../home/variants';
import { logEvent, logoOf, settle, newId, type HomeSource, type OriginMark, type SaveData, type SpecInfo, type Specimen } from './save';

/* ----- 1. CSV ------------------------------------------------------------- */

/** Découpe un CSV. Le séparateur est deviné sur la 1re ligne. */
export function parseCsv(text: string): string[][] {
  const body = text.replace(/^﻿/, '').replace(/```[a-z]*\s*/gi, '').replace(/```/g, '').trim();
  const first = body.split(/\r?\n/)[0] || '';
  const count = (c: string) => first.split(c).length - 1;
  const sep = count('\t') > 1 ? '\t' : count(';') > count(',') ? ';' : ',';
  const rows: string[][] = [];
  let row: string[] = [], cell = '', quoted = false;
  for (let i = 0; i < body.length; i++) {
    const c = body[i];
    if (quoted) {
      if (c === '"' && body[i + 1] === '"') { cell += '"'; i++; }
      else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"' && cell.trim() === '') { quoted = true; cell = ''; }
    else if (c === sep) { row.push(cell.trim()); cell = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && body[i + 1] === '\n') i++;
      row.push(cell.trim()); cell = '';
      if (row.some(x => x)) rows.push(row);
      row = [];
    } else cell += c;
  }
  row.push(cell.trim());
  if (row.some(x => x)) rows.push(row);
  // Lignes de tableau Markdown (| a | b |) : Gemini en rend parfois.
  return rows.filter(r => !r.every(x => /^:?-{2,}:?$/.test(x) || x === ''));
}

/* ----- 2. Colonnes --------------------------------------------------------- */

export type Field =
  | 'num' | 'name' | 'form' | 'gender' | 'lvl' | 'lang' | 'game' | 'mark' | 'ot' | 'tid' | 'ability' | 'nature' | 'stats'
  | 'moves' | 'origin' | 'notes' | 'shiny' | 'ball' | 'box' | 'slot' | 'status' | 'judge' | 'shadow' | 'costume' | 'cp';

const HEADERS: [Field, RegExp][] = [
  ['num', /^(n|no|num|numero|n dex|no dex|n pokedex|dex|pokedex|#)$|^n\W*(dex|pokedex|national)|numero/],
  ['name', /^(pokemon|nom|espece|name|species)$|^nom|pokemon$/],
  ['form', /^forme|^form$/],
  ['gender', /^sexe|^genre|^gender/],
  ['lvl', /^niv|^niveau|^lv|^level/],
  ['lang', /^langue|^lang/],
  ['game', /^jeu|^logo|^game|^venu/],
  ['mark', /^marque d|^marque$|^symbole|^origin mark/],
  ['ot', /^d\s?o$|^do$|dresseur|^ot$/],
  ['tid', /^n\W*id$|^id$|^tid|identifiant/],
  ['ability', /^talent|^ability/],
  ['nature', /^nature/],
  ['stats', /^pv|^stats?\b|^statistiques/],
  ['moves', /^attaque|^capacit|^moves/],
  ['origin', /provenance|^origine|^origin|^lieu/],
  ['notes', /specificit|^notes?$|^remarque|^marque|^details/],
  ['shiny', /^shiny$|^chromatique$|^chroma/],
  ['ball', /^ball$|^poke ?ball$/],
  ['box', /^boite$|^box$/],
  ['slot', /^case$|^slot$|^emplacement/],
  ['status', /^statut|^etat|^enregistre|^status|^capture/],
  ['judge', /^juge|^judge|^ivs?$/],
  ['shadow', /^obscur|^ombre|^shadow/],
  ['costume', /^costume|^deguis/],
  ['cp', /^pc$|^cp$|^points de combat/]
];

const normHead = (h: string) => normalizeName(h).replace(/[^a-z0-9#]+/g, ' ').trim();

/** Colonne → champ. Les colonnes inconnues sont ignorées (et listées). */
export function mapHeaders(header: string[]): { map: (Field | null)[]; unknown: string[] } {
  const used = new Set<Field>();
  const unknown: string[] = [];
  const map = header.map(h => {
    const n = normHead(h);
    const f = HEADERS.find(([field, re]) => !used.has(field) && re.test(n))?.[0] ?? null;
    if (f) used.add(f); else if (h.trim()) unknown.push(h);
    return f;
  });
  return { map, unknown };
}

/* ----- 3. Reconnaître un Pokémon ------------------------------------------ */

const REGION_RE: [RegExp, string][] = [
  [/\balola|\balolan/i, 'alola'], [/\bgalar/i, 'galar'], [/\bhisui/i, 'hisui'], [/\bpaldea/i, 'paldea']
];
const TAUROS: [RegExp, string][] = [[/combat/i, 'combat'], [/flamboy|blaze|feu/i, 'blaze'], [/aqua|eau/i, 'aqua']];

export type MatchStatus = 'ok' | 'num' | 'name' | 'fuzzy' | 'none';
export interface Match { key: FormKey | null; status: MatchStatus; why?: string }

const SPECIES = Object.entries(FORMS).filter(([k]) => !k.includes('-')).map(([k, f]) => ({ k, n: normalizeName(f.name), en: normalizeName(f.en || '') }));

/** Nom (et forme éventuelle) → clé, vérifiée contre le numéro lu. */
export function matchMon(rawName: string, rawNum: string, rawForm = ''): Match {
  const num = Number.parseInt(rawNum.replace(/[^0-9]/g, ''), 10);
  const paren = rawName.match(/\(([^)]+)\)/)?.[1] || '';
  const name = rawName.replace(/\([^)]*\)/g, '').replace(/[♂♀]/g, '').trim();
  const all = `${name} ${rawForm} ${paren}`;
  const region = REGION_RE.find(([re]) => re.test(all))?.[1];

  const withRegion = (base: FormKey | undefined): FormKey | undefined => {
    if (!base || !region) return base;
    const n = FORMS[base].n;
    if (region === 'paldea' && n === 128) {
      const breed = TAUROS.find(([re]) => re.test(all))?.[1] || 'combat';
      return `128-paldea-${breed}`;
    }
    return FORMS[`${n}-${region}`] ? `${n}-${region}` : base;
  };
  const strip = (s: string) => s.replace(/\s*(d['’]\s*|de\s+)?(alola|galar|hisui|paldea)\b.*$/i, '').replace(/^(alolan|galarian|hisuian|paldean)\s+/i, '').trim();

  // Nidoran : le ♀/♂ fait partie du NOM de l'espèce (n° 29 / n° 32), il ne
  // faut pas le jeter comme un simple sexe. Sans symbole, le numéro tranche.
  const nidoran = /^nidoran\b/i.test(normalizeName(name))
    ? (/♀|\bfemelle\b|\bfemale\b|\(f\)/i.test(`${rawName} ${rawForm}`) ? '29'
      : /♂|\bm[aâ]le\b|\(m\)/i.test(`${rawName} ${rawForm}`) ? '32'
      : num === 29 || num === 32 ? String(num) : undefined)
    : undefined;
  let key = nidoran || keyByName(name) || keyByEnName(name) || (paren ? keyByEnName(paren) || keyByName(paren) : undefined);
  if (key && region && !key.includes('-')) key = withRegion(key);
  if (!key) key = withRegion(keyByName(strip(name)) || keyByEnName(strip(name)) || (paren ? keyByEnName(strip(paren)) : undefined));
  let status: MatchStatus = 'ok';
  let why: string | undefined;

  if (!key) {
    // Petite faute de lecture : nom le plus proche (si vraiment proche).
    const n = normalizeName(strip(name));
    let best = { k: '', s: 0 };
    for (const sp of SPECIES) {
      const s = Math.max(similar(n, sp.n), sp.en ? similar(n, sp.en) : 0);
      if (s > best.s) best = { k: sp.k, s };
    }
    if (best.s >= 0.8) { key = withRegion(best.k); status = 'fuzzy'; why = `« ${name} » lu comme ${nameOf(key!)}`; }
  }
  if (key && Number.isFinite(num) && FORMS[key].n !== num) {
    return { key, status: 'name', why: `n° ${num} lu, mais ${nameOf(key)} est le n° ${FORMS[key].n} : on garde le nom` };
  }
  if (!key && Number.isFinite(num) && FORMS[String(num)]) {
    return { key: withRegion(String(num)) || String(num), status: 'num', why: `nom « ${name} » inconnu : on suit le n° ${num}` };
  }
  if (!key) return { key: null, status: 'none', why: `« ${rawName} » introuvable` };
  return { key, status, why };
}

/* ----- 3 bis. Logo du jeu (fiche HOME) ----------------------------------- */

/** Logo lu → jeu (et version). Ordre : du plus précis au plus vague. */
const SOURCES: [RegExp, HomeSource, string?][] = [
  [/\bbank\b|banque/, 'bank'],
  [/rouge feu|firered|fire red/, 'frlg', 'rouge-feu'], [/vert feuille|leafgreen|leaf green/, 'frlg', 'vert-feuille'],
  [/let s go pikachu|^pikachu$|\bpikachu\b/, 'lgpe', 'pikachu'], [/let s go evoli|let s go eevee|\bevoli\b|\beevee\b/, 'lgpe', 'evoli'], [/let s go/, 'lgpe'],
  [/\bepee\b|\bsword\b/, 'swsh', 'epee'], [/\bbouclier\b|\bshield\b/, 'swsh', 'bouclier'],
  [/diamant|brilliant diamond/, 'bdsp', 'diamant'], [/\bperle\b|shining pearl/, 'bdsp', 'perle'],
  [/arceus|hisui/, 'pla'],
  [/ecarlate|scarlet/, 'sv', 'ecarlate'], [/^violet$|pokemon violet|\bviolet\b/, 'sv', 'violet'],
  [/\bz a\b|\bza\b|illumis|legends z/, 'za'],
  [/champions/, 'champions'],
  [/pokemon go|^go$|\bgo\b/, 'go'],
  [/\bhome\b|cadeau/, 'home']
];

/** Marque d'origine lue → marque. Let's Go avant GO (« Let's Go » contient « go »). */
const MARKS: [RegExp, OriginMark][] = [
  [/\baucune?\b|\bpas de\b|\bsans\b|\bnone\b|^non$/, 'none'],
  [/pentagon|\b6 ?g\b/, '6g'], [/trefle|clover|\balola\b|\b7 ?g\b/, '7g'], [/game ?boy|console virtuelle|\bgb\b/, 'vc'],
  [/let s go|\blg\b/, 'lgpe'], [/\bgo\b/, 'go'],
  [/\bgalar\b/, 'galar'], [/\bsinnoh\b|\bdeps\b|\bdiamant\b|\bperle\b/, 'sinnoh'], [/\bhisui\b|\barceus\b/, 'hisui'],
  [/\bpaldea\b|\becarlate\b|\bviolet\b/, 'paldea'], [/\bz a\b|\bza\b|\billumis\b/, 'za'], [/rouge feu|vert feuille|\bkanto\b/, 'frlg']
];

/** « Galar », « Pentagone », « GO », « Aucune »… → marque d'origine. */
export function parseOriginMark(raw: string): OriginMark | null {
  const t = normalizeName(raw).replace(/[^a-z0-9]+/g, ' ').trim();
  if (!t || /^(inconnu|illisible|vide)$/.test(t)) return null;
  return MARKS.find(([re]) => re.test(t))?.[1] ?? 'other';
}

/** « Bouclier », « Pokémon Bank », « GO »… → source du Pokémon dans HOME. */
export function parseHomeSource(raw: string): { came: HomeSource; ver?: string } | null {
  const t = normalizeName(raw).replace(/[^a-z0-9]+/g, ' ').trim();
  if (!t || /^(\?|inconnu|illisible|vide)$/.test(t)) return null;
  const hit = SOURCES.find(([re]) => re.test(t));
  return hit ? { came: hit[1], ...(hit[2] && { ver: hit[2] }) } : { came: 'other' };
}

/* ----- 4. Lignes ----------------------------------------------------------- */

export interface ImportRow {
  line: number;
  /** Jeu d'où il est arrivé dans HOME (logo de la fiche). */
  came?: { came: HomeSource; ver?: string } | null;
  /** Marque d'origine (où il a été attrapé). */
  mark?: OriginMark | null;
  raw: Record<string, string>;
  match: Match;
  shiny: boolean;
  ball?: BallId;
  info: SpecInfo;
  /** Tableau « Pokédex » : enregistré ? (undefined = ligne de boîte) */
  registered?: boolean;
  /** Forme à collectionner lue (« vivillon-marine »), onglet « Formes ». */
  variant?: string;
}

export interface ParsedImport {
  kind: 'boxes' | 'dex';
  rows: ImportRow[];
  unknownColumns: string[];
  error?: string;
}

const yes = (s: string) => /^(oui|yes|y|vrai|true|1|x|✓|✔|✨|chromatique|shiny)$/i.test(s.trim());

export function parseImport(text: string): ParsedImport {
  const table = parseCsv(text);
  if (table.length < 2) return { kind: 'boxes', rows: [], unknownColumns: [], error: 'Il faut une ligne de titres puis au moins une ligne.' };
  const { map, unknown } = mapHeaders(table[0]);
  if (!map.includes('name') && !map.includes('num')) return { kind: 'boxes', rows: [], unknownColumns: unknown, error: 'Colonnes « N° » et « Pokémon » introuvables dans la 1re ligne.' };
  const kind: ParsedImport['kind'] = map.includes('status') && !map.includes('lvl') && !map.includes('ot') ? 'dex' : 'boxes';
  const rows: ImportRow[] = table.slice(1).map((cells, i) => {
    const raw: Record<string, string> = {};
    map.forEach((f, j) => { if (f) raw[f] = cells[j] ?? ''; });
    const text = [raw.notes, raw.shiny, raw.ball].filter(Boolean).join(' · ');
    const shiny = raw.shiny ? yes(raw.shiny) || /chromatique|shiny|✨/i.test(raw.shiny) : /chromatique|\bshiny\b|✨/i.test(raw.notes || '') && !/non chromatique|pas chromatique/i.test(raw.notes || '');
    const lvl = Number.parseInt(raw.lvl || '', 10);
    const info: SpecInfo = {
      src: 'gemini',
      ...(raw.gender && { gender: raw.gender }),
      ...(Number.isFinite(lvl) && { lvl }),
      ...(raw.lang && { lang: raw.lang }),
      ...(raw.ot && { ot: raw.ot }),
      ...(raw.tid && { tid: raw.tid }),
      ...(raw.ability && { ability: raw.ability }),
      ...(raw.nature && { nature: raw.nature }),
      ...(raw.stats && { stats: raw.stats }),
      ...(raw.moves && { moves: raw.moves }),
      ...(raw.origin && { origin: raw.origin }),
      ...(raw.notes && { notes: raw.notes }),
      ...(raw.judge && { judge: raw.judge }),
      ...(raw.shadow && yes(raw.shadow) && { shadow: true }),
      ...(raw.costume && yes(raw.costume) && { costume: true }),
      ...(Number.isFinite(Number.parseInt(raw.cp || '', 10)) && { cp: Number.parseInt(raw.cp!, 10) }),
      ...(/gigamax/i.test(text) && { gmax: true }),
      ...(/\bfavori/i.test(text) && { fav: true })
    };
    const row: ImportRow = { line: i + 2, raw, match: matchMon(raw.name || '', raw.num || '', raw.form || ''), shiny, ball: ballInText(text), info };
    if (raw.game) row.came = parseHomeSource(raw.game);
    if (raw.mark) row.mark = parseOriginMark(raw.mark);
    const key = row.match.key;
    const variant = key && !key.includes('-') ? matchVariant(FORMS[key].n, raw.form || raw.name?.match(/\(([^)]+)\)/)?.[1] || '') : undefined;
    if (variant) row.variant = variant;
    if (kind === 'dex') row.registered = raw.status ? !/^(non|no|false|0|manquant|absent|pas)/i.test(raw.status.trim()) : true;
    return row;
  });
  return { kind, rows, unknownColumns: unknown };
}

/* ----- 5. Changements ------------------------------------------------------ */

export interface ImportPlan {
  kind: ParsedImport['kind'];
  /** Numéros couverts (du plus petit au plus grand lu). */
  range: [number, number] | null;
  /** Spécimens HOME actuels remplacés (dans la plage). */
  removed: Specimen[];
  /** Lignes reconnues : un Pokémon que l'appli suit déjà (dans HOME, ou dans
   *  une cartouche vidée du Sauvetage 3DS). Il est mis à jour, pas recréé : il
   *  garde sa partie d'origine, sa date, son journal. n° de ligne → spécimen. */
  links: Map<number, string>;
  /** Parmi eux, ceux qui étaient encore dans une cartouche vidée (ils passent dans HOME). */
  moved: number;
  added: { row: ImportRow; key: FormKey }[];
  /** Formes qui deviennent présentes dans HOME / enregistrées. */
  newForms: FormKey[];
  /** Formes qui étaient dans HOME (dans la plage) et n'y sont plus. */
  goneForms: FormKey[];
  doubts: ImportRow[];
  skipped: ImportRow[];
}

/**
 * Prépare l'import. `replace` (boîtes) : ce que l'appli savait de HOME pour
 * les numéros couverts est REMPLACÉ par le tableau (on peut importer la
 * collection en plusieurs vidéos, et réimporter sans doublons).
 */
export function planImport(s: SaveData, p: ParsedImport, replace = true): ImportPlan {
  const ok = p.rows.filter(r => r.match.key);
  const skipped = p.rows.filter(r => !r.match.key);
  const doubts = ok.filter(r => r.match.status !== 'ok');
  const nums = ok.map(r => FORMS[r.match.key!].n);
  const range: [number, number] | null = nums.length ? [Math.min(...nums), Math.max(...nums)] : null;
  const inRange = (k: FormKey) => !!range && FORMS[k]?.n >= range[0] && FORMS[k]?.n <= range[1];
  const homeBefore = new Set(s.specimens.filter(x => x.loc === 'home').map(x => x.form));

  if (p.kind === 'dex') {
    const reg = ok.filter(r => r.registered);
    const newForms = [...new Set(reg.map(r => r.match.key!))].filter(k => !s.homeSeen[k] && !homeBefore.has(k));
    return { kind: 'dex', range, removed: [], added: reg.map(r => ({ row: r, key: r.match.key! })), links: new Map(), moved: 0, newForms, goneForms: [], doubts, skipped };
  }
  const added = ok.map(r => ({ row: r, key: r.match.key! }));
  const { links, moved } = linkRows(s, added);
  const linked = new Set(links.values());
  const removed = replace ? s.specimens.filter(x => x.loc === 'home' && inRange(x.form) && !linked.has(x.id)) : [];
  const gone = new Set(removed.map(x => x.id));
  const after = new Set([...s.specimens.filter(x => x.loc === 'home' && !gone.has(x.id)).map(x => x.form), ...added.map(a => a.key)]);
  const newForms = [...after].filter(k => !homeBefore.has(k));
  const goneForms = [...homeBefore].filter(k => !after.has(k));
  return { kind: 'boxes', range, removed, added, links, moved, newForms, goneForms, doubts, skipped };
}

/**
 * Rapproche chaque ligne lue d'un Pokémon que l'appli connaît déjà, au lieu
 * de le recréer sans histoire : d'abord ceux de HOME, puis ceux d'une
 * cartouche cochée « vidée dans Bank » (Sauvetage 3DS) si le logo lu est
 * Pokémon Bank. Même forme ; un logo ou une marque connus des deux côtés
 * doivent concorder ; chromatique et Ball départagent.
 */
function linkRows(s: SaveData, added: { row: ImportRow; key: FormKey }[]) {
  const emptied = new Set(Object.keys(s.rescue || {}).filter(k => k.startsWith('bank:')).map(k => k.slice(5)));
  const used = new Set<string>();
  const links = new Map<number, string>();
  let moved = 0;
  const score = (x: Specimen, r: ImportRow): number => {
    const lx = logoOf(s, x), lr = r.came?.came;
    if (lx && lr && lx !== lr) return -1;
    if (x.mark && r.mark && x.mark !== r.mark) return -1;
    if (x.variant && r.variant && x.variant !== r.variant) return -1;
    return (!!x.shiny === r.shiny ? 4 : 0) + (x.ball && r.ball && x.ball === r.ball ? 2 : 0) + (lx && lr ? 2 : 0) + (x.from ? 1 : 0) + (x.variant && x.variant === r.variant ? 3 : 0);
  };
  const pick = (pool: Specimen[], r: ImportRow) => {
    let best: Specimen | undefined, bs = -1;
    for (const x of pool) { if (used.has(x.id)) continue; const v = score(x, r); if (v > bs) { best = x; bs = v; } }
    return best;
  };
  for (const a of added) {
    const same = s.specimens.filter(x => x.form === a.key);
    let x = pick(same.filter(y => y.loc === 'home'), a.row);
    if (!x && a.row.came?.came === 'bank') { x = pick(same.filter(y => emptied.has(y.loc)), a.row); if (x) moved++; }
    if (x) { used.add(x.id); links.set(a.row.line, x.id); }
  }
  return { links, moved };
}

/** Applique un import préparé. Renvoie le message du toast. */
export function applyImport(s: SaveData, plan: ImportPlan): string {
  if (plan.kind === 'dex') {
    plan.added.forEach(a => { s.homeSeen[a.key] = true; });
    logEvent(s, { game: 'home', kind: 'import', n: plan.added.length, text: `Import du Pokédex HOME (Gemini) · ${plan.added.length} enregistrés` });
    return `Pokédex HOME : ${plan.added.length} enregistrés notés (${plan.newForms.length} nouveaux)`;
  }
  const gone = new Set(plan.removed.map(x => x.id));
  const removed = s.specimens.filter(x => gone.has(x.id)).map(x => ({ ...x }));
  s.specimens = s.specimens.filter(x => !gone.has(x.id));
  const ids: string[] = [];
  const before: Specimen[] = [];
  for (const a of plan.added) {
    // Déjà suivi : mis à jour avec ce que HOME montre (il garde son histoire).
    const known = s.specimens.find(x => x.id === plan.links.get(a.row.line));
    if (known) {
      before.push(structuredClone(known));
      if (known.loc !== 'home') { known.from ||= known.loc; known.loc = 'home'; }
      known.info = a.row.info;
      if (a.row.shiny) known.shiny = true;
      if (a.row.ball) known.ball = a.row.ball;
      if (a.row.came) { known.came = a.row.came.came; if (a.row.came.ver) known.cameVer = a.row.came.ver; }
      if (a.row.mark) known.mark = a.row.mark;
      if (a.row.variant) known.variant = a.row.variant;
      s.homeSeen[a.key] = true;
      continue;
    }
    const sp: Specimen = { id: newId(), form: a.key, loc: 'home', kept: false, info: a.row.info };
    if (a.row.shiny) sp.shiny = true;
    if (a.row.ball) sp.ball = a.row.ball;
    if (a.row.came) { sp.came = a.row.came.came; if (a.row.came.ver) sp.cameVer = a.row.came.ver; }
    if (a.row.mark) sp.mark = a.row.mark;
    if (a.row.variant) sp.variant = a.row.variant;
    s.specimens.push(sp);
    ids.push(sp.id);
    s.homeSeen[a.key] = true;
  }
  // « Je l'ai » déduit : un par forme et par jeu d'origine, le chromatique d'abord.
  settle(s);
  plan.removed.forEach(x => { s.homeSeen[x.form] = true; }); // déjà vus : restent enregistrés
  const r = plan.range;
  logEvent(s, {
    game: 'home', kind: 'import', n: plan.added.length, specs: ids, undo: { removed, changed: [], shiny: [], logs: [], before },
    text: `Import des boîtes HOME (Gemini) · ${plan.added.length} Pokémon${before.length ? ` (${before.length} reconnus)` : ''}${r ? ` · n° ${r[0]} à ${r[1]}` : ''}`
  });
  return `${plan.added.length} Pokémon importés dans HOME${before.length ? ` · ${before.length} reconnus` : ''}${plan.moved ? ` (${plan.moved} sortis d’une cartouche vidée)` : ''}${plan.newForms.length ? ` · ${plan.newForms.length} nouvelles formes` : ''}`;
}

/* ----- 5 bis. Pokédex d'un jeu dans HOME (onglet « Jeux ») ------------------ */

export interface GameDexRead {
  rows: ImportRow[];
  /** n° national → enregistré. */
  entries: Record<string, boolean>;
  doubts: ImportRow[];
  skipped: ImportRow[];
  error?: string;
}

/**
 * Un Pokédex de jeu lu par Gemini : les numéros sont ceux DU JEU (Galar n° 1 =
 * Ouistempo). On les traduit en n° national avec la liste du Pokédex, puis on
 * vérifie le nom (un désaccord est signalé, jamais corrigé en silence).
 */
export function parseGameDexImport(text: string, species: number[] | null): GameDexRead {
  const p = parseImport(text);
  if (p.error) return { rows: [], entries: {}, doubts: [], skipped: [], error: p.error };
  const rows = p.rows.map(r => {
    const local = Number.parseInt((r.raw.num || '').replace(/[^0-9]/g, ''), 10);
    const nat = species && Number.isFinite(local) ? species[local - 1] : Number.isFinite(local) ? local : undefined;
    const registered = r.raw.status ? !/^(non|no|false|0|manquant|absent|pas)/i.test(r.raw.status.trim()) : true;
    return { ...r, registered, match: matchMon(r.raw.name || '', nat ? String(nat) : '', r.raw.form || '') };
  });
  const entries: Record<string, boolean> = {};
  for (const r of rows) {
    if (!r.match.key) continue;
    const n = String(FORMS[r.match.key].n);
    entries[n] = entries[n] || !!r.registered;
  }
  return { rows, entries, doubts: rows.filter(r => r.match.key && r.match.status !== 'ok'), skipped: rows.filter(r => !r.match.key) };
}

/** Garde la lecture (complète la précédente : les numéros lus remplacent les anciens). */
export function applyGameDexImport(s: SaveData, dexId: string, name: string, read: GameDexRead): string {
  s.homeGames ||= {};
  const prev = s.homeGames[dexId]?.entries || {};
  s.homeGames[dexId] = { at: new Date().toISOString(), entries: { ...prev, ...read.entries } };
  const reg = Object.values(read.entries).filter(Boolean).length;
  logEvent(s, { game: 'home', kind: 'import', n: reg, text: `Lecture du ${name} de HOME (Gemini) · ${reg} enregistrés sur ${Object.keys(read.entries).length} lus` });
  return `${name} : ${reg} enregistrés lus`;
}

/* ----- 6. Consignes pour Gemini ------------------------------------------- */

export const GEMINI_PROMPT_BOXES = `Tu regardes une vidéo (ou des captures d'écran) de mon application Pokémon HOME, où je fais défiler mes Pokémon un par un (écran de résumé de chaque Pokémon), triés par numéro du Pokédex.

Fais la liste de TOUS les Pokémon vus, un par ligne, dans l'ordre, SANS en sauter ni en inventer. Si deux Pokémon identiques se suivent, écris deux lignes.

Réponds UNIQUEMENT par un bloc CSV (séparateur virgule, guillemets autour des cellules qui contiennent une virgule), avec exactement ces colonnes :
N° Dex,Pokémon,Forme,Sexe,Niv.,Langue,Jeu (logo),Marque d'origine,D.O.,N° ID,Talent,Nature,PV / Atq / Déf / Atq. Spé / Déf. Spé / Vit,Juge,Attaques,Provenance / Date / Lieu,Chromatique,Ball,"Spécificités (Marque, Gigamax, Favori, etc.)"

Règles :
- « Jeu (logo) » = TRÈS IMPORTANT, ne jamais laisser vide si le logo est visible : le petit logo carré en haut à droite de la fiche, juste à droite de la langue (FRA). Écris le nom du jeu qu'il représente, EXACTEMENT avec un de ces mots :
  · « Pokémon Bank » : boîte orange avec une Poké Ball (Pokémon venus de la 3DS ou de la DS) ;
  · « Pokémon GO » : Poké Ball sur fond bleu ;
  · « Pokémon HOME » : logo coloré de l'appli HOME (cadeaux reçus dans HOME, D.O. souvent « HOME ») ;
  · « Pikachu » ou « Évoli » : tête de Pikachu (jaune) ou d'Évoli (marron) = Let's Go ;
  · « Épée » (épée bleue) ou « Bouclier » (bouclier rouge) ;
  · « Diamant Étincelant » (diamant bleu) ou « Perle Scintillante » (perle) ;
  · « Légendes Arceus » (emblème doré d'Arceus) ;
  · « Écarlate » (dragon rouge, Koraidon) ou « Violet » (dragon violet, Miraidon) ;
  · « Légendes Z-A » (logo Z-A vert) ;
  · « Rouge Feu » (flamme) ou « Vert Feuille » (feuille) ;
  · sinon, décris le logo en quelques mots. Ne confonds pas avec les petites icônes de jeux en bas à droite de l'illustration (ce sont les jeux où il peut aller).
- « Marque d'origine » = TRÈS IMPORTANT aussi : le petit symbole noir de la fiche, à gauche de la rangée de formes ● ▲ ■ ♥ ★ ◆ (pas l'étoile des chromatiques, qui peut être juste à côté). Il dit où le Pokémon a été ATTRAPÉ ; il peut être différent du logo (ex. logo Évoli mais marque GO : attrapé dans GO puis passé par Let's Go). Écris un de ces mots :
  · « Pentagone » (6e génération : X, Y, Rubis Oméga, Saphir Alpha) ;
  · « Trèfle » (symbole d'Alola, 7e génération : Soleil, Lune, Ultra-Soleil, Ultra-Lune) ;
  · « Game Boy » (Console virtuelle : Rouge, Bleu, Jaune, Or, Argent, Cristal) ;
  · « GO » (Pokémon GO) ; « Let's Go » (Let's Go Pikachu / Évoli) ;
  · « Galar » (Épée / Bouclier) ; « Sinnoh » (Diamant Étincelant / Perle Scintillante) ; « Hisui » (Légendes Arceus) ;
  · « Paldea » (Écarlate / Violet) ; « Z-A » (Légendes Z-A) ;
  · « Aucune » s'il n'y a pas de symbole ; sinon, décris-le en quelques mots.
Autres règles :
- « Pokémon » = le nom FRANÇAIS officiel de l'espèce (ex. Taupiqueur, M. Mime, Nidoran♀).
- « Forme » = la forme régionale ou spéciale si elle existe (ex. « d'Alola », « de Galar », « de Hisui », « de Paldea Race Combative »), sinon vide.
- « Forme » aussi, TOUJOURS remplie pour ces espèces (regarde l'illustration) : la lettre de Zarbi (« B », « ! », « ? ») ; le motif de Prismillon (« Motif Floraison », « Motif Rivage »…) ; la couleur de Flabébé, Floette, Florges (« Fleur Rouge », « Fleur Bleue »…) ; la coupe de Couafarel (« Forme Sauvage », « Coupe Cœur »…) ; la taille de Pitrouille / Banshitrouye (« Taille Mini », « Taille Normale », « Taille Maxi », « Taille Ultra ») ; la saison de Vivaldaim / Haydaim (« Forme Printemps »…) ; la cape de Cheniti / Cheniselle (« Cape Plante », « Cape Sable », « Cape Déchet ») ; la mer de Sancoki / Tritosor (« Mer Occident », « Mer Orient ») ; la casquette de Pikachu (« Casquette Originale »…, sinon « Sans casquette ») ; Motisma (« Chaleur », « Lavage », « Froid », « Hélice », « Tonte », sinon « Forme normale ») ; Deoxys, Bargantua, Boréas, Fulguris, Démétéros, Amovénus (« Forme Avatar » / « Forme Totémique »), Zygarde (« Forme 10 % » / « Forme 50 % »), Hoopa, Plumeline, Lougaroc, Météno (couleur du noyau), Magearna, Salarsen, Charmilly (la crème : « Lait Vanille », « Mélange Caramel »…), Shifours, Zarude, Ursaking (« Lune Vermeille »), Famignol, Tapatoès (« Plumage Bleu »…), Nigirigon, Deusolourdo, Mordudor : le nom officiel français de la forme.
- « N° Dex » = le numéro national sur 4 chiffres (0050 pour Taupiqueur, même d'Alola).
- « Chromatique » = Oui ou Non (étoile rouge / couleurs différentes = Oui).
- « Ball » = le nom français de la Ball (Poké Ball, Super Ball, Hyper Ball, Luxe Ball…).
- « Juge » = seulement si l'écran du Juge est affiché pour ce Pokémon : les 6 appréciations dans l'ordre PV / Atq / Déf / Atq. Spé / Déf. Spé / Vit, séparées par « / », recopiées telles quelles (ex. « Exceptionnel / Très bien / Bien / Pas mal / Exceptionnel / Pas terrible »). Sinon vide.
- Si une information n'est pas lisible, laisse la cellule vide. Ne devine pas.
- Si je m'arrête au milieu, liste seulement ce qui a été vu.`;

export const geminiPromptGameDex = (name: string) => `Tu regardes des captures d'écran du « ${name} » dans mon application Pokémon HOME (onglet « Jeux »).

Pour CHAQUE entrée visible, dis si elle est enregistrée : une icône du Pokémon en couleur = enregistré ; une silhouette grise, « ??? » ou une case vide = non enregistré.

Réponds UNIQUEMENT par un bloc CSV (séparateur virgule) avec ces colonnes :
N°,Pokémon,Statut

Règles :
- « N° » = le numéro affiché dans CE Pokédex (pas le numéro national), sans le « # ».
- « Pokémon » = le nom français si l'icône est visible ou le nom affiché, sinon vide.
- « Statut » = Enregistré ou Non.
- Une ligne par numéro visible, dans l'ordre ; ne saute aucun numéro visible et n'invente pas ceux qui ne sont pas à l'écran. Si un numéro apparaît sur deux captures, écris-le une seule fois.`;

export const GEMINI_PROMPT_DEX = `Tu regardes des captures d'écran du Pokédex de mon application Pokémon HOME (Pokédex national, grille avec les numéros).

Pour CHAQUE numéro visible, dis s'il est enregistré : une icône en couleur = enregistré ; une silhouette grise ou une case vide = non enregistré.

Réponds UNIQUEMENT par un bloc CSV (séparateur virgule) avec ces colonnes :
N° Dex,Pokémon,Statut

Règles :
- « N° Dex » = le numéro affiché (4 chiffres).
- « Pokémon » = le nom français si tu le connais avec certitude, sinon vide.
- « Statut » = Enregistré ou Non.
- Ne saute aucun numéro visible et n'invente pas ceux qui ne sont pas à l'écran.`;
