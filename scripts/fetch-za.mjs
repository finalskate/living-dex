/* ==========================================================================
 * fetch-za.mjs — Rencontres de Légendes Pokémon : Z-A (et Méga-Dimension),
 * d'après Serebii (Pokéarth : Lumiose City)
 * --------------------------------------------------------------------------
 * PokéAPI connaît les Pokédex d'Illumis et d'Extra Illumis mais pas les
 * rencontres. Serebii publie :
 *   - une carte interactive d'Illumis : chaque point d'apparition (rues,
 *     toits, Zones sauvages) et chaque Alpha garanti renvoie à une table
 *     /pokearth/lumiosecity/spawntable/<n>.txt (espèces, niveaux, rareté,
 *     chance d'Alpha) ; les Zones sauvages ont leur propre repère (5001-5020) ;
 *   - une page par lieu (Zone sauvage n° 1, quartier Bleu, Égouts…) avec la
 *     liste fusionnée de ses Pokémon ;
 *   - les Zones sauvages d'Extra Illumis (DLC), par type et par étoiles ;
 *   - les Pokémon qui n'apparaissent que le jour ou que la nuit.
 * Un point d'apparition va au lieu dont la liste contient toutes ses espèces
 * (le plus proche s'il y en a plusieurs) : la position d'un lieu = centre de
 * ses points.
 *
 * Sortie : src/games/za/encounters.gen.json. Cache : scripts/.cache/serebii
 * (une requête toutes les 250 ms, seulement la première fois).
 *
 *   node scripts/fetch-za.mjs
 * ========================================================================== */

import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const CACHE = join(ROOT, 'scripts', '.cache', 'serebii');
const OUT = join(ROOT, 'src', 'games', 'za', 'encounters.gen.json');
const FORMS = JSON.parse(await readFile(join(ROOT, 'src', 'home', 'pokemon.gen.json'), 'utf8')).forms;
const SITE = 'https://www.serebii.net';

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

const decode = s => s.replace(/&eacute;/g, 'é').replace(/&amp;/g, '&').replace(/&#039;|&rsquo;/g, '’').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();

/** Sprite Serebii (« 079 », « 079-g », « 670-e ») → clé de forme de l'appli. */
const odd = new Set();
function keyOfSprite(s) {
  const m = s.match(/^0*(\d+)(?:-(\w+))?$/);
  if (!m) return null;
  const n = Number(m[1]), suf = m[2];
  if (!suf || suf === 'm' || suf === 'f') return String(n);
  const region = { h: 'hisui', a: 'alola', g: 'galar', p: 'paldea' }[suf];
  if (region && FORMS[`${n}-${region}`]) return `${n}-${region}`;
  odd.add(s);
  return String(n);
}

/* ----- Tables (fichier .txt de la carte, ou section « Spawns » d'une page) ---
 * Une table = rangées de cellules : sprites, noms (+ icône Alpha), types,
 * « Level », « Rarity », « Alpha Chance ». On lit chaque rangée dans l'ordre
 * et on recolle par colonne, rangée de sprites par rangée de sprites. */
function parseMons(html) {
  const out = [];
  for (const tbl of html.split(/<table class="extradextable"/).slice(1)) {
    const rows = tbl.split(/<tr>/).slice(1);
    let cur = null;
    for (const r of rows) {
      const cells = [...r.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map(m => m[1]);
      if (!cells.length) continue;
      if (cells.some(c => /class="wildsprite"/.test(c) || /wildsprite/.test(c))) {
        cur = cells.map(c => ({ k: keyOfSprite((c.match(/\/pokemon\/([\w-]+)\.png/) || [])[1] || ''), alpha: false, lv: null, rate: null, alphaRate: null }));
        out.push(...cur.filter(m => m.k));
        continue;
      }
      if (!cur) continue;
      cells.forEach((c, i) => {
        const m = cur[i];
        if (!m) return;
        if (/alt="Alpha"/.test(c)) m.alpha = true;
        const lv = c.match(/<b>(?:Base )?Level<\/b><br \/>\s*(\d+)\s*-\s*(\d+)/);
        if (lv) m.lv = [Number(lv[1]), Number(lv[2])];
        const ra = c.match(/Rarity[^<]*<\/b>(?:<br \/>|:)?\s*([\d.]+)%/);
        if (ra) m.rate = Number(ra[1]);
        const al = c.match(/<b>Alpha Chance<\/b><br \/>\s*([\d.]+)%/);
        if (al) m.alphaRate = Number(al[1]);
      });
    }
  }
  return out;
}
/** Résumé par forme : [niv. min, niv. max, rareté max %, chance d'Alpha max %, Alpha seulement ?]. */
function pack(mons) {
  const out = {};
  for (const m of mons) {
    const alphaOnly = m.alpha || m.alphaRate === 100;
    const e = (out[m.k] ||= [99, 0, 0, 0, 1]);
    if (m.lv && !alphaOnly) { e[0] = Math.min(e[0], m.lv[0]); e[1] = Math.max(e[1], m.lv[1]); }
    if (m.rate != null) e[2] = Math.max(e[2], m.rate);
    if (m.alphaRate != null) e[3] = Math.max(e[3], m.alphaRate);
    if (!alphaOnly) e[4] = 0;
    if (alphaOnly && m.lv && e[1] === 0) { e[0] = m.lv[0]; e[1] = m.lv[1]; }
  }
  for (const e of Object.values(out)) if (e[0] === 99) { e[0] = 0; e[1] = 0; }
  return out;
}

/* ----- Carte -------------------------------------------------------------- */
function markersOf(html) {
  const sc = [...html.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)].map(m => m[1]).sort((a, b) => b.length - a.length)[0] || '';
  return [...sc.matchAll(/\{\s*coords:\s*\[([^\]]*)\]\s*,\s*icon:\s*(\w+)\s*,\s*tableID:\s*(\d+)\s*,\s*layer:\s*(\w+)\s*\}/g)]
    .map(m => { const c = m[1].split(',').map(Number); return { x: Math.round(c[0]), z: Math.round(c[2]), icon: m[2], t: +m[3], layer: m[4].replace(/^lay/, '') }; });
}

await mkdir(CACHE, { recursive: true });
await mkdir(dirname(OUT), { recursive: true });

const index = await getText('/pokearth/lumiosecity/');
const marks = markersOf(index);
const AREAS = [...new Set([...index.matchAll(/<option value="\/pokearth\/lumiosecity\/([^"]+)\.shtml">/g)].map(m => m[1]))]
  .filter(s => s !== 'index');
console.log(`Carte : ${marks.length} repères ; ${AREAS.length} lieux`);

// Tables des points d'apparition et des Alphas.
const TABLES = {};
const ids = [...new Set(marks.filter(m => m.layer === 'Pokeball' || m.layer === 'Alpha').map(m => m.t))];
process.stdout.write(`${ids.length} tables… `);
for (const t of ids) TABLES[t] = pack(parseMons(await getText(`/pokearth/lumiosecity/spawntable/${t}.txt`)));
console.log('ok');

// Lieux : liste fusionnée de leurs Pokémon.
const result = { source: 'Serebii Pokéarth (Lumiose City), Serebii Legends Z-A (Hyperspace Wild Zones, Day & Night), 2026-11-30', areas: {}, hyperspace: {}, day: [], night: [] };
for (const a of AREAS) {
  const html = await getText(`/pokearth/lumiosecity/${a}.shtml`);
  if (!html) continue;
  const name = decode((html.match(/<h1>([^<]*)<\/h1>/) || [])[1] || a);
  const i = html.indexOf('<h2>Spawns</h2>');
  const j = html.indexOf('<h2>Items</h2>', i);
  const mons = i >= 0 ? pack(parseMons(html.slice(i, j > i ? j : undefined))) : {};
  result.areas[a] = { name, mons, pos: null, points: 0, alpha: {} };
}

// Zones sauvages : repère propre (5001 → wildzone1…).
for (const m of marks.filter(m => m.layer === 'WZ')) {
  const a = result.areas[`wildzone${m.t - 5000}`];
  if (a) { a.pos = [m.x, m.z]; a.wz = true; }
}

// Points d'apparition → lieu.
//  - Zone sauvage : le point est à moins de WZ_R de son repère et elle a toutes ses espèces.
//  - Sinon, rues et toits : les pages de quartier ont presque les mêmes listes ;
//    on les départage par secteur autour de la Place Centrale (centre de la carte),
//    d'après les Méga-Ferox de chaque quartier (missions principales).
const WZ_R = 380, MID = [2048, 2048];
const ROGUE_DISTRICT = { Slowbro: 'bleudistrict', Barbaracle: 'bleudistrict', Froslass: 'bleudistrict', Starmie: 'bleudistrict',
  Camerupt: 'jaunedistrict', Banette: 'jaunedistrict', Venusaur: 'jaunedistrict', Tyranitar: 'jaunedistrict',
  Victreebel: 'magentadistrict', Hawlucha: 'magentadistrict', Mawile: 'magentadistrict', Altaria: 'magentadistrict',
  Ampharos: 'rougedistrict', Beedrill: 'vertdistrict', Dragonite: 'vertdistrict' };
const angle = (x, z) => Math.atan2(z - MID[1], x - MID[0]);
const ANCHORS = marks.filter(m => m.layer === 'Rogue' && ROGUE_DISTRICT[m.icon]).map(m => ({ d: ROGUE_DISTRICT[m.icon], a: angle(m.x, m.z) }));
const angDiff = (p, q) => { const d = Math.abs(p - q) % (2 * Math.PI); return d > Math.PI ? 2 * Math.PI - d : d; };
const districtOf = m => { const a = angle(m.x, m.z); return ANCHORS.sort((p, q) => angDiff(p.a, a) - angDiff(q.a, a))[0].d; };
const cover = (a, t) => Object.keys(t).every(k => a.mons[k]);
function centre(ps) { return ps?.length ? [Math.round(ps.reduce((s, p) => s + p.x, 0) / ps.length), Math.round(ps.reduce((s, p) => s + p.z, 0) / ps.length)] : null; }
const city = Object.entries(result.areas).filter(([id]) => !id.startsWith('hyperspace'));
const wzs = city.filter(([, a]) => a.wz);
const pts = {};
let unplaced = 0;
for (const m of marks.filter(m => m.layer === 'Pokeball' || m.layer === 'Alpha')) {
  const t = TABLES[m.t] || {};
  if (!Object.keys(t).length) continue;
  const wz = wzs.filter(([, a]) => Math.hypot(a.pos[0] - m.x, a.pos[1] - m.z) < WZ_R && cover(a, t))
    .sort((p, q) => Math.hypot(p[1].pos[0] - m.x, p[1].pos[1] - m.z) - Math.hypot(q[1].pos[0] - m.x, q[1].pos[1] - m.z))[0];
  const id = wz ? wz[0] : districtOf(m);
  if (!wz && !cover(result.areas[id], t)) unplaced++;
  (pts[id] ||= []).push(m);
}
for (const [id, a] of city) {
  if (!a.wz) a.pos = centre(pts[id]);
  a.points = pts[id]?.length || 0;
  // Alphas garantis : espèce → niveau.
  for (const m of (pts[id] || []).filter(m => m.layer === 'Alpha'))
    for (const [k, e] of Object.entries(TABLES[m.t] || {})) a.alpha[k] = [e[0], e[1]];
  // Rues et toits : espèces vues aux points du quartier (la page liste toute la ville).
  if (!a.wz && pts[id]) {
    const seen = {};
    for (const m of pts[id].filter(m => m.layer === 'Pokeball')) for (const [k, e] of Object.entries(TABLES[m.t] || {})) {
      const s = (seen[k] ||= [e[0], e[1], e[2], e[3], e[4], 0]);
      s[0] = Math.min(s[0] || 99, e[0] || 99); s[1] = Math.max(s[1], e[1]); s[2] = Math.max(s[2], e[2]); s[3] = Math.max(s[3], e[3]); s[4] = s[4] && e[4]; s[5]++;
    }
    a.spots = seen;
  }
}
result.unplaced = unplaced;
// Missions secondaires : repère n° → position (12001 → mission 1).
result.side = Object.fromEntries(marks.filter(m => m.layer === 'Side').map(m => [m.t - 12000, [m.x, m.z]]));

// Silhouette : tous les points (arrondis à 64) pour dessiner la ville.
const shape = new Set(marks.map(m => `${Math.round(m.x / 64) * 64},${Math.round(m.z / 64) * 64}`));
result.shape = [...shape].map(k => k.split(',').map(Number));
// Repères utiles : envol (Centres Pokémon…), Méga-Ferox.
result.fly = marks.filter(m => m.layer === 'Fly').map(m => [m.x, m.z]);
result.rogue = marks.filter(m => m.layer === 'Rogue').map(m => [m.icon, m.x, m.z]);

// Extra Illumis : Zones sauvages par type (et étoiles).
const TYPES = ['normal', 'fighting', 'flying', 'poison', 'ground', 'rock', 'bug', 'ghost', 'steel', 'fire', 'water', 'grass', 'electric', 'psychic', 'ice', 'dragon', 'dark', 'fairy', 'special'];
for (const ty of TYPES) {
  const html = await getText(`/legendsz-a/hyperspacewildzone/${ty}.shtml`);
  if (!html) continue;
  // Sections par étoiles : <a name="1star"> … ; une Zone = « Hyperspace Wild Zone N ».
  const parts = html.split(/<a name="(\d)star">/);
  let star = 0;
  for (let i = 0; i < parts.length; i++) {
    if (/^\d$/.test(parts[i])) { star = Number(parts[i]); continue; }
    if (!star) continue;
    for (const [k, e] of Object.entries(pack(parseMons(parts[i])))) {
      const h = (result.hyperspace[k] ||= { types: [], star: 9, lv: [999, 0] });
      if (!h.types.includes(ty)) h.types.push(ty);
      h.star = Math.min(h.star, star);
      if (e[1]) { h.lv[0] = Math.min(h.lv[0], e[0]); h.lv[1] = Math.max(h.lv[1], e[1]); }
    }
  }
}

// Jour / nuit seulement.
{
  const html = await getText('/legendsz-a/daynightcycle.shtml');
  const i = html.indexOf('Exclusive to Morning'), j = html.indexOf('Exclusive to Night'), k = html.indexOf('Game Names', j);
  const grab = s => [...new Set([...s.matchAll(/\/pokemon\/([\w-]+)\.png|icon\/za\/([\w-]+)\.png|pokedex-sv\/icon\/(\d+)\.png|<td class="cen"><a href="\/pokedex-sv\/[^"]+"><img src="[^"]*?\/(\d{3}[\w-]*)\.png/g)]
    .map(m => keyOfSprite(m[1] || m[2] || m[3] || m[4])).filter(Boolean))];
  if (i >= 0 && j > i) result.day = grab(html.slice(i, j));
  if (j >= 0) result.night = grab(html.slice(j, k > j ? k : undefined));
}

// Objets : lieux (au sol), boutiques, missions, Extra Illumis.
result.items = {};
{
  const html = await getText('/legendsz-a/items.shtml');
  for (const row of html.split(/<tr height="32">/).slice(1)) {
    const tds = [...row.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map(m => m[1]);
    if (tds.length < 4) continue;
    const name = decode(tds[1]).replace(/’/g, "'");
    if (!name || result.items[name]) continue;
    const [where, shop = ''] = tds[3].split(/<b>Shop<\/b>/);
    const places = [...where.matchAll(/<a href="\/pokearth\/lumiosecity\/([^"]+)\.shtml">([^<]*)<\/a>/g)].map(m => [m[1], decode(m[2])]);
    const missions = [...where.matchAll(/Side Mission (\d+):\s*<a[^>]*><u>([^<]*)<\/u>/g)].map(m => `${m[1]}: ${decode(m[2])}`);
    const shops = [...shop.matchAll(/<a href="\/pokearth\/lumiosecity\/([^"]+)\.shtml">/g)].map(m => m[1]);
    const other = decode(where.replace(/<a href="\/pokearth[^>]*>[^<]*<\/a>,?/g, '').replace(/Side Mission \d+:\s*<a[^>]*><u>[^<]*<\/u><\/a>/g, ''));
    result.items[name] = { places, missions, shops, other };
  }
}

if (odd.size) console.log('Formes inconnues :', [...odd].join(', '));
const miss = city.filter(([, a]) => !a.pos && Object.keys(a.mons).length).map(([id]) => id);
console.log(`${city.length} lieux de la ville${miss.length ? ` (avec Pokémon mais sans position : ${miss.join(', ')})` : ''} ; ${result.unplaced} points sans lieu`);
console.log(`Extra Illumis : ${Object.keys(result.hyperspace).length} espèces ; jour ${result.day.length}, nuit ${result.night.length}`);
await writeFile(OUT, JSON.stringify(result, null, 0).replace(/\],"/g, '],\n"').replace(/\},"/g, '},\n"'));
console.log(`→ ${OUT}`);
