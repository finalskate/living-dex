/* ==========================================================================
 * fetch-pla.mjs — Rencontres de Légendes Pokémon : Arceus, d'après Serebii
 * (Pokéarth : Hisui)
 * --------------------------------------------------------------------------
 * PokéAPI connaît les lieux de Hisui (noms français) mais pas les
 * rencontres. Serebii publie :
 *   - par grande zone (Plaines Obsidiennes…) une carte interactive : chaque
 *     point d'apparition (standard, Alpha, distorsion, arbre / gisement qui
 *     tremble, apparition massive, Zarbi…) renvoie à une table
 *     /pokearth/hisui/spawntable/<n>.txt : espèces, taux par moment de la
 *     journée et par météo, niveaux, Alpha ;
 *   - par sous-lieu (Colline Ambition…) les mêmes tables, pour les Pokémon
 *     qui y reçoivent la mention « Rencontré à … ».
 * Une table de sous-lieu est retrouvée parmi celles de la carte (contenu
 * identique) : ses points donnent la position du sous-lieu. Les points des
 * autres couches (Alphas, arbres, gisements, Zarbi) vont au sous-lieu le plus
 * proche.
 *
 * Sortie : src/games/pla/encounters.gen.json. Cache : scripts/.cache/serebii
 * (une requête toutes les 250 ms, seulement la première fois).
 *
 *   node scripts/fetch-pla.mjs
 * ========================================================================== */

import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const CACHE = join(ROOT, 'scripts', '.cache', 'serebii');
const OUT = join(ROOT, 'src', 'games', 'pla', 'encounters.gen.json');
const FORMS = JSON.parse(await readFile(join(ROOT, 'src', 'home', 'pokemon.gen.json'), 'utf8')).forms;
const SITE = 'https://www.serebii.net';
const API = 'https://pokeapi.co/api/v2';
const REGIONS = ['obsidianfieldlands', 'crimsonmirelands', 'cobaltcoastlands', 'coronethighlands', 'alabastericelands'];

let last = 0;
async function getText(path) {
  const file = join(CACHE, path.replace(/^\//, '').replace(/[/?=&']/g, '_'));
  if (existsSync(file)) return readFile(file, 'latin1');
  for (let attempt = 1; ; attempt++) {
    const wait = last + 250 - Date.now();
    if (wait > 0) await new Promise(r => setTimeout(r, wait));
    last = Date.now();
    const res = await fetch(SITE + path, { headers: { 'User-Agent': 'Mozilla/5.0 (living-dex data script)' } });
    if (res.ok) {
      const buf = Buffer.from(await res.arrayBuffer());
      await writeFile(file, buf);
      return buf.toString('latin1');
    }
    if (res.status === 404) { await writeFile(file, ''); return ''; }
    if (attempt >= 4) throw new Error(`${path} : HTTP ${res.status}`);
    await new Promise(r => setTimeout(r, 1500 * attempt));
  }
}
async function getJson(url) {
  const file = join(ROOT, 'scripts', '.cache', url.replace(API + '/', '').replace(/[/?=&]/g, '_').replace(/_$/, '') + '.json');
  if (existsSync(file)) return JSON.parse(await readFile(file, 'utf8'));
  const res = await fetch(url, { headers: { 'User-Agent': 'living-dex-data-script' } });
  if (!res.ok) throw new Error(`${url} : HTTP ${res.status}`);
  const j = await res.json();
  await writeFile(file, JSON.stringify(j));
  return j;
}

const decode = s => s.replace(/&eacute;/g, 'é').replace(/&amp;/g, '&').replace(/&#039;|&rsquo;/g, '’').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();

/** Sprite Serebii (« 399 », « 570-h », « 077-shiny ») → clé de forme de l'appli. */
const odd = new Set();
function keyOfSprite(s) {
  const m = s.match(/^0*(\d+)(?:-(\w+))?$/);
  if (!m) return null;
  const n = Number(m[1]), suf = m[2];
  if (!suf || suf === 'shiny') return String(n);
  const region = { h: 'hisui', a: 'alola', g: 'galar' }[suf];
  if (region && FORMS[`${n}-${region}`]) return `${n}-${region}`;
  odd.add(s);
  return String(n);
}

/* ----- Tables d'apparition ------------------------------------------------- */
/** Une table (fichier .txt ou morceau de page) → blocs { title, slots: [{ when, mons: [{k, alpha, rate, lv}] }] }. */
function parseTables(html) {
  const blocks = [];
  for (const part of html.split(/<td colspan="32" class="interact">/).slice(1)) {
    const title = decode(part.slice(0, part.indexOf('</td>')));
    const slots = [];
    for (const sub of part.split(/<td colspan="32" class="black">/).slice(1)) {
      const when = decode(sub.slice(0, sub.indexOf('</td>')));
      const sprites = [...sub.matchAll(/pokemon\/small\/([\w-]+)\.png/g)].map(m => m[1]);
      const names = [...sub.matchAll(/<td[^>]*class="name">([\s\S]*?)<\/td>/g)].map(m => m[1]);
      const rates = [...sub.matchAll(/<td[^>]*class="rate">([\d.]+)%/g)].map(m => Number(m[1]));
      const lvs = [...sub.matchAll(/<td[^>]*class="level">\s*(\d+)\s*-\s*(\d+)/g)].map(m => [Number(m[1]), Number(m[2])]);
      const mons = sprites.map((s, i) => ({ k: keyOfSprite(s), alpha: /alt="Alpha"/.test(names[i] || ''), rate: rates[i] ?? null, lv: lvs[i] || null }))
        .filter(m => m.k);
      slots.push({ when, mons });
    }
    blocks.push({ title, slots });
  }
  return blocks;
}
const sig = b => JSON.stringify([b.title, b.slots.map(s => [s.when, s.mons.map(m => [m.k, m.alpha, m.rate, m.lv])])]);

/** Résumé d'un bloc par forme : [niv. min, niv. max, taux max %, moments, météos, Alpha seulement ?, taux Alpha max]. */
const TIMES = ['Morning', 'Day', 'Evening', 'Night'];
function summarize(blocks) {
  const out = {};
  const allW = new Set(blocks.flatMap(b => b.slots.map(s => s.when.split(' - ')[1]?.trim())));
  for (const b of blocks) for (const s of b.slots) {
    const [time, weather] = s.when.split(' - ').map(x => x.trim());
    for (const m of s.mons) {
      const e = (out[m.k] ||= { lv: [99, 0], rate: 0, alphaRate: 0, times: new Set(), weathers: new Set(), normal: false, title: new Set(), allW });
      e.title.add(b.title);
      if (m.lv) { e.lv[0] = Math.min(e.lv[0], m.lv[0]); e.lv[1] = Math.max(e.lv[1], m.lv[1]); }
      if (m.alpha) e.alphaRate = Math.max(e.alphaRate, m.rate || 0);
      else { e.normal = true; e.rate = Math.max(e.rate, m.rate || 0); }
      (time === 'All Day' ? TIMES : [time]).forEach(t => e.times.add(t));
      e.weathers.add(weather);
    }
  }
  return out;
}

/** Catégorie d'une table de sous-lieu. */
const CAT = t => /^Standard Spawn$/.test(t) ? 'sol' : /In Air|^Flying/.test(t) ? 'ciel' : /Swimming/.test(t) ? 'eau'
  : /Shaking Tree/.test(t) ? 'arbre' : /Shaking Ore/.test(t) ? 'minerai' : /Alpha/.test(t) ? 'alpha' : /Event/.test(t) ? 'event'
    : /Unown/.test(t) ? 'unown' : null;
/** Résumé compact : forme → [niv. min, niv. max, taux max %, taux Alpha max %, moments, météos (seulement si restreint)]. */
function pack(sum) {
  const out = {};
  for (const [k, e] of Object.entries(sum)) {
    const w = e.weathers.has('All Weather') || e.weathers.size >= e.allW.size ? '' : [...e.weathers].join(',');
    out[k] = [e.lv[0], e.lv[1], Math.round(e.rate * 100) / 100, Math.round(e.alphaRate * 100) / 100, TIMES.filter(t => e.times.has(t)).map(t => t[0]).join(''), w];
  }
  return out;
}

/* ----- Carte d'une grande zone -------------------------------------------- */
function markersOf(html) {
  const sc = [...html.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)].map(m => m[1]).sort((a, b) => b.length - a.length)[0] || '';
  return [...sc.matchAll(/\{\s*coords:\s*\[([^\]]*)\],\s*icon:\s*(\w+),\s*tableID:\s*(\d+),\s*layer:\s*(\w+)\s*\}/g)]
    .map(m => { const c = m[1].split(',').map(Number); return { x: Math.round(c[0]), z: Math.round(c[2]), t: +m[3], layer: m[4].replace(/^lay/, '') }; });
}
const POKE_LAYERS = new Set(['Pokeball', 'Alpha', 'Dist', 'Event', 'Swarm', 'Tree', 'Crystal', 'Unown', 'MassiveMass']);

await mkdir(CACHE, { recursive: true });
await mkdir(dirname(OUT), { recursive: true });

// Noms français des lieux (PokéAPI).
const FR = {};
for (const l of (await getJson(`${API}/region/hisui`)).locations) {
  const j = await getJson(l.url);
  const en = j.names.find(n => n.language.name === 'en')?.name;
  const fr = j.names.find(n => n.language.name === 'fr')?.name;
  if (en && fr) FR[en.replace(/[’']/g, "'")] = fr;
}

const index = await getText('/pokearth/hisui/obsidianfieldlands.shtml');
const SUBS = [...new Set([...index.matchAll(/<option value="\/pokearth\/hisui\/([^"]+)\.shtml">/g)].map(m => m[1]))]
  .filter(s => !REGIONS.includes(s) && s !== 'index');

const result = { source: 'Serebii Pokéarth (Hisui), PokéAPI (noms français), 2026-11-30', regions: {} };
const TABLES = {}; // tableID → blocs
for (const r of REGIONS) {
  const html = r === 'obsidianfieldlands' ? index : await getText(`/pokearth/hisui/${r}.shtml`);
  const marks = markersOf(html);
  const ids = [...new Set(marks.filter(m => POKE_LAYERS.has(m.layer)).map(m => m.t))];
  process.stdout.write(`${r} : ${marks.length} points, ${ids.length} tables… `);
  for (const t of ids) if (!TABLES[t]) TABLES[t] = parseTables(await getText(`/pokearth/hisui/spawntable/${t}.txt`));
  console.log('ok');
  const name = decode((html.match(/<title>([^<]*)/) || [])[1] || '').replace(/ - .*$/, '');
  result.regions[r] = { name, fr: null, areas: {}, marks, layers: {} };
}

// Sous-lieux : tables propres, retrouvées sur la carte.
const SIG_TO_TABLES = {};
for (const [t, blocks] of Object.entries(TABLES)) for (const b of blocks) (SIG_TO_TABLES[sig(b)] ||= new Set()).add(+t);
for (const s of SUBS) {
  const html = await getText(`/pokearth/hisui/${s}.shtml`);
  if (!html) continue;
  const name = decode((html.match(/<h1>([^<]*)<\/h1>/) || [])[1] || s);
  const loc = (html.match(/<b>Location<\/b>:\s*<a href="([\w']+)\.shtml"/) || [])[1] || '';
  const region = REGIONS.find(r => r === loc);
  const wild = html.indexOf('<a name="pokemon"></a>');
  const blocks = wild >= 0 ? parseTables(html.slice(wild)) : [];
  const tables = new Set();
  for (const b of blocks) for (const t of SIG_TO_TABLES[sig(b)] || []) tables.add(t);
  const R = result.regions[region || 'none'];
  const entry = { name, fr: FR[name.replace(/[’']/g, "'")] || null, tables: [...tables], blocks: blocks.map(b => b.title), info: {} };
  // Par catégorie de table (les apparitions massives et distorsions sont traitées par grande zone).
  const byCat = {};
  for (const b of blocks) { const c = CAT(b.title); if (c) (byCat[c] ||= []).push(b); }
  for (const [c, bs] of Object.entries(byCat)) entry.info[c] = pack(summarize(bs));
  if (R) R.areas[s] = entry;
  else (result.orphans ||= {})[s] = { ...entry, loc };
}

// Position de chaque sous-lieu : centre des points de ses tables propres
// (une table partagée par plusieurs sous-lieux : son point va au plus proche).
for (const r of REGIONS) {
  const R = result.regions[r];
  const owners = {};
  for (const [id, a] of Object.entries(R.areas)) for (const t of a.tables) (owners[t] ||= []).push(id);
  const pts = {};
  for (const m of R.marks) {
    const o = owners[m.t];
    if (o?.length === 1) (pts[o[0]] ||= []).push(m);
  }
  const centre = ps => ps?.length ? [Math.round(ps.reduce((s, p) => s + p.x, 0) / ps.length), Math.round(ps.reduce((s, p) => s + p.z, 0) / ps.length)] : null;
  for (let pass = 0; pass < 2; pass++) {
    const c = Object.fromEntries(Object.keys(R.areas).map(id => [id, centre(pts[id])]));
    const next = {};
    for (const m of R.marks) {
      const o = owners[m.t];
      if (!o) continue;
      const cand = o.filter(id => c[id]);
      const best = (cand.length ? cand : o).sort((a, b) => (c[a] ? Math.hypot(c[a][0] - m.x, c[a][1] - m.z) : 1e9) - (c[b] ? Math.hypot(c[b][0] - m.x, c[b][1] - m.z) : 1e9))[0];
      (next[best] ||= []).push(m);
    }
    Object.assign(pts, next);
  }
  for (const [id, a] of Object.entries(R.areas)) { a.pos = centre(pts[id]); a.points = pts[id]?.length || 0; }
  // Autres couches : par point, la table résumée (espèces) et le sous-lieu le plus proche.
  const placed = Object.entries(R.areas).filter(([, a]) => a.pos);
  const nearest = (x, z) => placed.sort((p, q) => Math.hypot(p[1].pos[0] - x, p[1].pos[1] - z) - Math.hypot(q[1].pos[0] - x, q[1].pos[1] - z))[0]?.[0];
  for (const m of R.marks) {
    if (!POKE_LAYERS.has(m.layer) || m.layer === 'Pokeball') continue;
    const L = (R.layers[m.layer] ||= {});
    const area = ['Dist', 'MassiveMass', 'Swarm'].includes(m.layer) ? '*' : nearest(m.x, m.z);
    const sum = summarize(TABLES[m.t] || []);
    const A = (L[area] ||= {});
    for (const [k, e] of Object.entries(sum)) {
      const prev = A[k];
      const v = [e.lv[0], e.lv[1], Math.round(e.rate * 100) / 100, Math.round(e.alphaRate * 100) / 100,
        TIMES.filter(t => e.times.has(t)).map(t => t[0]).join(''), [...e.weathers].filter(w => w !== 'All Weather').join(','), 1];
      if (!prev) A[k] = v;
      else { prev[0] = Math.min(prev[0], v[0]); prev[1] = Math.max(prev[1], v[1]); prev[2] = Math.max(prev[2], v[2]); prev[3] = Math.max(prev[3], v[3]); prev[6]++; }
    }
  }
  // Centre des points des couches « toute la zone » (distorsions, apparitions massives).
  R.centres = {};
  for (const layer of ['Dist', 'Swarm', 'MassiveMass']) {
    const ps = R.marks.filter(m => m.layer === layer);
    if (ps.length) R.centres[layer] = [Math.round(ps.reduce((s, p) => s + p.x, 0) / ps.length), Math.round(ps.reduce((s, p) => s + p.z, 0) / ps.length), ps.length];
  }
  // Silhouette de la carte : tous les points (arrondis à 20), pour dessiner les terres ;
  // 1 = point d'apparition dans l'eau (toutes ses tables « … Water »).
  const water = t => { const b = TABLES[t] || []; return b.length > 0 && b.every(x => /swimming|water/i.test(x.title)); };
  const shape = {};
  for (const m of R.marks) {
    const k = `${Math.round(m.x / 20) * 20},${Math.round(m.z / 20) * 20}`;
    const w = m.layer === 'Pokeball' && water(m.t) ? 1 : 0;
    shape[k] = k in shape ? Math.min(shape[k], w) : w;
  }
  R.shape = Object.entries(shape).map(([k, w]) => [...k.split(',').map(Number), w]);
  R.titles = [...new Set(R.marks.flatMap(m => (TABLES[m.t] || []).map(b => b.title)))];
  R.spiritomb = R.marks.filter(m => m.layer === 'Spiritomb').length;
  delete R.marks;
}

if (odd.size) console.log('Formes inconnues :', [...odd].join(', '));
for (const r of REGIONS) {
  const R = result.regions[r];
  const miss = Object.entries(R.areas).filter(([, a]) => !a.pos).map(([id]) => id);
  console.log(`${R.name} : ${Object.keys(R.areas).length} sous-lieux${miss.length ? ` (sans position : ${miss.join(', ')})` : ''}`);
}
if (result.orphans) console.log('Sans grande zone :', Object.keys(result.orphans).join(', '));
await writeFile(OUT, JSON.stringify(result, null, 0).replace(/\],"/g, '],\n"').replace(/\},"/g, '},\n"'));
console.log(`→ ${OUT}`);
