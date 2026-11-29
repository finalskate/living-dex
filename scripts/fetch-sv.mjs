/* ==========================================================================
 * fetch-sv.mjs — Rencontres d'Écarlate / Violet (+ Le Masque Turquoise,
 * Le Disque Indigo), d'après Serebii (Pokéarth)
 * --------------------------------------------------------------------------
 * PokéAPI n'a pas les rencontres de la 9e génération. Serebii publie, pour
 * Paldea, Septentria (Kitakami) et la Zone Terarium (Myrtille) :
 *   - une page par lieu : Pokémon « standard » du lieu, Pokémon fixes
 *     (visibles, niveau donné), objets ;
 *   - une carte interactive commune (Leaflet) : une table d'apparition par
 *     case de 250 × 250 (espèces, niveaux, biomes, terre / eau, heures ;
 *     tables « Scarlet » / « Violet » = exclusivités), arènes, Titans, bases
 *     de la Team Star, légendaires du Disque Indigo, pieux des Fléaux…
 * Chaque case est rattachée au lieu le plus précis dont la liste contient
 * toutes ses espèces : on en tire la position du lieu (centre des cases) et,
 * par espèce, niveaux / biomes / heures / version.
 *
 * Sortie : src/games/sv/encounters.gen.json. Cache : scripts/.cache/serebii
 * (une requête toutes les 250 ms, seulement la première fois).
 *
 *   node scripts/fetch-sv.mjs
 * ========================================================================== */

import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const CACHE = join(ROOT, 'scripts', '.cache', 'serebii');
const OUT = process.env.SV_OUT || join(ROOT, 'src', 'games', 'sv', 'encounters.gen.json');
const FORMS = JSON.parse(await readFile(join(ROOT, 'src', 'home', 'pokemon.gen.json'), 'utf8')).forms;
const SITE = 'https://www.serebii.net';
const REGIONS = process.env.SV_REGIONS ? process.env.SV_REGIONS.split(',') : ['paldea', 'kitakami', 'terarium'];

let last = 0;
async function getText(path) {
  const file = join(CACHE, path.replace(/^\//, '').replace(/[/?=&]/g, '_'));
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

const decode = s => s.replace(/&eacute;/g, 'é').replace(/&amp;/g, '&').replace(/&#039;|&rsquo;/g, '’').replace(/\s+/g, ' ').trim();

/** Icône Serebii (« 194-p », « 128-b », « 026-a ») → clé de forme de l'appli. */
const unknownSuffix = new Set();
function keyOfIcon(icon) {
  const m = icon.match(/^0*(\d+)(?:-(\w+))?$/);
  if (!m) return null;
  const n = Number(m[1]), s = m[2];
  if (!s) return String(n);
  if (n === 128) return { p: '128-paldea-combat', b: '128-paldea-blaze', a: '128-paldea-aqua' }[s] || '128-paldea-combat';
  const region = { p: 'paldea', a: 'alola', g: 'galar', h: 'hisui' }[s];
  if (region && FORMS[`${n}-${region}`]) return `${n}-${region}`;
  unknownSuffix.add(`${n}-${s}`);
  return String(n);
}

/** Script de la carte : marqueurs { coords, icon, tableID, layer }. */
function markersOf(html) {
  const sc = [...html.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)].map(m => m[1]).sort((a, b) => b.length - a.length)[0] || '';
  return [...sc.matchAll(/\{\s*coords:\s*\[([^\]]*)\],\s*icon:\s*(\w+),\s*tableID:\s*(\d+),\s*layer:\s*(\w+)\s*\}/g)]
    .map(m => { const c = m[1].split(',').map(Number); return { x: Math.round(c[0]), z: Math.round(c[2]), icon: m[2], t: +m[3], layer: m[4] }; });
}

/** Page d'un lieu. */
function parseArea(html) {
  const title = decode((html.match(/<title>([^<]*)/) || [])[1] || '').replace(/ - (Paldea|Kitakami|Terarium|Blueberry Academy).*$/, '').replace(/ - Serebii.*$/, '');
  const species = [...html.matchAll(/pokeToggle\((\d+),this\)"><img src="\/pokedex-sv\/icon\/(?:new\/)?([^".]+)\.png"[^>]*><br \/>([^<]+)/g)]
    .map(m => keyOfIcon(m[2])).filter(Boolean);
  const fixed = [];
  const fi = html.indexOf('>Fixed Spawns<');
  if (fi > 0) {
    const tbl = html.slice(fi, html.indexOf('</table>', fi));
    // Par blocs : icônes, noms, types, niveaux → même ordre pour les icônes et les niveaux.
    const icons = [...tbl.matchAll(/pokemon\/new\/small\/([^".]+)\.png/g)].map(m => keyOfIcon(m[1]));
    const lvls = [...tbl.matchAll(/Level(?:<\/b><br \/>|\s)+(?:Lv\. )?(\d+)/g)].map(m => +m[1]);
    if (icons.length === lvls.length) icons.forEach((k, i) => { if (k) fixed.push([k, lvls[i]]); });
    else console.log('Fixes : icônes / niveaux décalés', title, icons.length, lvls.length);
  }
  const items = [];
  const ii = html.indexOf('name="items"');
  if (ii > 0) {
    const tbl = html.slice(ii, html.indexOf('</table>', ii));
    for (const r of tbl.matchAll(/<td width="35%" class="fooinfo"><a [^>]*>([^<]+)<\/a><\/td><td width="35%" class="fooinfo">([^<]*)<\/td>/g))
      items.push([decode(r[1]), decode(r[2])]);
  }
  const links = [...new Set([...html.matchAll(/href="([a-z0-9]+)\.shtml"/g)].map(m => m[1]))];
  return { title, species: [...new Set(species)], fixed, items, links };
}

/** Table d'apparition d'une case. */
function parseSpawn(html) {
  // Titre de la table (la classe CSS est « scarlet » pour les deux versions).
  const head = (html.match(/Pok&eacute;mon (Scarlet & Violet|Scarlet|Violet)</) || [])[1] || '';
  const ver = head === 'Scarlet' ? 'e' : head === 'Violet' ? 'v' : '';
  const out = [];
  for (const tbl of html.split('<table').slice(1)) {
    const icons = [...tbl.matchAll(/pokemon\/new\/small\/([^".\]]+)\.png/g)].map(m => keyOfIcon(m[1]));
    if (!icons.length) continue;
    const cells = name => [...tbl.matchAll(new RegExp(`<b>${name}</b><br />([\\s\\S]*?)</td>`, 'g'))].map(m => decode(m[1].replace(/<br \/>/g, ',').replace(/<[^>]+>/g, '')));
    const lv = cells('Level'), bio = cells('Biomes'), loc = cells('Location'), time = cells('Time');
    icons.forEach((k, i) => {
      if (!k) return;
      const [lo, hi] = (lv[i] || '').split('-').map(s => parseInt(s, 10));
      out.push({ k, lo: lo || 0, hi: hi || lo || 0, bio: [...new Set((bio[i] || '').split(',').map(s => s.trim()).filter(Boolean))],
        loc: (loc[i] || '').split(',').map(s => s.trim()).filter(Boolean), time: (time[i] || '').split(',').map(s => s.trim()).filter(Boolean) });
    });
  }
  return { ver, rows: out };
}

/** Petite table (Titan, légendaire, pieu…) : Pokémon + niveau. */
function parseSmall(html) {
  const icon = (html.match(/pokemon\/new\/(?:small\/)?([^".]+)\.png/) || [])[1];
  const lv = (html.match(/Level\s*(?:<[^>]*>|\s)*(?:Lv\.\s*)?(\d+)/) || [])[1];
  return { k: icon ? keyOfIcon(icon) : null, lv: lv ? +lv : null, text: decode(html.replace(/<[^>]+>/g, ' ')).slice(0, 200) };
}

await mkdir(CACHE, { recursive: true });
await mkdir(dirname(OUT), { recursive: true });
const result = { source: 'Serebii Pokéarth (Paldea, Kitakami, Terarium), ' + new Date().toISOString().slice(0, 10), regions: {} };

for (const region of REGIONS) {
  const index = await getText(`/pokearth/${region}/`);
  const slugs = new Set([...index.matchAll(new RegExp(`pokearth/${region}/([a-z0-9]+)\\.shtml`, 'g'))].map(m => m[1]));
  slugs.delete('index');
  const areas = {};
  let markers = [];
  const queue = [...slugs];
  for (let i = 0; i < queue.length; i++) {
    const slug = queue[i];
    const html = await getText(`/pokearth/${region}/${slug}.shtml`);
    if (!html) continue;
    const a = parseArea(html);
    if (!markers.length) markers = markersOf(html);
    // Le menu de la page liste aussi les lieux absents de l'index (bases, stations…).
    for (const l of a.links) if (!slugs.has(l) && l !== 'index' && /^[a-z0-9]+$/.test(l) && html.includes(`href="${l}.shtml"`)) { slugs.add(l); queue.push(l); }
    areas[slug] = { name: a.title, species: a.species, fixed: a.fixed, items: a.items };
  }
  // Tables d'apparition des cases.
  const spawnLayers = /^lay(Pokeball|Scarlet|Violet)$/;
  const cells = [];
  for (const m of markers.filter(m => spawnLayers.test(m.layer))) {
    const s = parseSpawn(await getText(`/pokearth/${region}/spawntable/${m.t}.txt`));
    if (s.rows.length) cells.push({ x: m.x, z: m.z, t: m.t, ver: s.ver, rows: s.rows });
  }
  // Repères : arènes, Titans, Team Star, légendaires, pieux, sanctuaires…
  const marks = [];
  for (const m of markers.filter(m => !spawnLayers.test(m.layer) && !/^lay(Trainer|Coin|Raid|Symbol|Fly|Chest|Tera|Item|Ditto)$/.test(m.layer))) {
    const s = parseSmall(await getText(`/pokearth/${region}/spawntable/${m.t}.txt`));
    marks.push({ layer: m.layer.replace(/^lay/, ''), icon: m.icon, x: m.x, z: m.z, t: m.t, k: s.k, lv: s.lv, text: s.text });
  }
  const fly = markers.filter(m => m.layer === 'layFly').map(m => ({ icon: m.icon, x: m.x, z: m.z }));
  const tera = [];
  for (const m of markers.filter(m => m.layer === 'layTera')) {
    const s = parseSmall(await getText(`/pokearth/${region}/spawntable/${m.t}.txt`));
    tera.push({ x: m.x, z: m.z, k: s.k, lv: s.lv });
  }

  // Pokémon fixes de la carte (coordonnées exactes) : ils situent les lieux.
  const symbols = [];
  for (const m of markers.filter(m => m.layer === 'laySymbol')) {
    const s = parseSmall(await getText(`/pokearth/${region}/spawntable/${m.t}.txt`));
    if (s.k) symbols.push({ x: m.x, z: m.z, k: s.k, lv: s.lv });
  }
  // Repère d'un lieu : ses fixes (espèce + niveau) retrouvés sur la carte, de préférence
  // ceux qu'aucun autre lieu n'a ; centre = médiane, rayon = écart moyen.
  const pairOwners = {};
  for (const [slug, a] of Object.entries(areas)) for (const [k, lv] of a.fixed) (pairOwners[`${k}|${lv}`] ||= new Set()).add(slug);
  const median = xs => { const s = [...xs].sort((a, b) => a - b); return s[Math.floor(s.length / 2)]; };
  const anchor = {};
  for (const [slug, a] of Object.entries(areas)) {
    const pairs = new Set(a.fixed.map(([k, lv]) => `${k}|${lv}`));
    const uniq = [...pairs].filter(p => pairOwners[p].size === 1);
    const use = new Set(uniq.length >= 2 ? uniq : pairs);
    const pts = symbols.filter(s => use.has(`${s.k}|${s.lv}`));
    if (!pts.length) continue;
    const cx = median(pts.map(p => p.x)), cz = median(pts.map(p => p.z));
    // Points trop loin du centre : homonymes d'un autre lieu.
    const near = pts.filter(p => Math.hypot(p.x - cx, p.z - cz) < 900);
    const r = near.reduce((s, p) => s + Math.hypot(p.x - cx, p.z - cz), 0) / Math.max(1, near.length);
    anchor[slug] = { x: Math.round(median(near.map(p => p.x))), z: Math.round(median(near.map(p => p.z))), r: Math.round(r), n: near.length };
  }

  // Rattachement de chaque case : espèces en commun (cosinus) et, si le lieu a
  // un repère, proximité (gaussienne autour du repère).
  const sets = Object.fromEntries(Object.entries(areas).map(([s, a]) => [s, new Set(a.species)]));
  const own = {};
  for (const c of cells) {
    const ks = [...new Set(c.rows.map(r => r.k))];
    let best = null, bestScore = 0;
    for (const [slug, set] of Object.entries(sets)) {
      if (!set.size) continue;
      const hit = ks.filter(k => set.has(k)).length;
      if (hit < ks.length / 2) continue;
      let score = hit / Math.sqrt(ks.length * set.size);
      const an = anchor[slug];
      if (an) { const sg = Math.max(450, an.r * 1.6); const d = Math.hypot(c.x - an.x, c.z - an.z); score *= Math.exp(-(d * d) / (2 * sg * sg)); }
      else score *= 0.35;
      if (score > bestScore) { best = slug; bestScore = score; }
    }
    c.area = best;
    if (best) (own[best] ||= []).push(c);
  }
  for (const [slug, a] of Object.entries(areas)) {
    const cs = own[slug] || [];
    a.cells = cs.length;
    if (anchor[slug]) { a.pos = [anchor[slug].x, anchor[slug].z]; a.anchor = anchor[slug].n; }
    else if (cs.length) a.pos = [Math.round(cs.reduce((s, c) => s + c.x, 0) / cs.length), Math.round(cs.reduce((s, c) => s + c.z, 0) / cs.length)];
    // Par espèce : niveaux, biomes, terre / eau, heures, version (cases du lieu).
    const info = {};
    for (const c of cs) for (const r of c.rows) {
      const x = (info[r.k] ||= { lo: 999, hi: 0, bio: new Set(), loc: new Set(), time: new Set(), ver: new Set(), at: new Set() });
      x.at.add(`${c.x},${c.z}`);
      if (r.lo) x.lo = Math.min(x.lo, r.lo);
      x.hi = Math.max(x.hi, r.hi);
      r.bio.forEach(b => x.bio.add(b)); r.loc.forEach(l => x.loc.add(l)); r.time.forEach(t => x.time.add(t));
      x.ver.add(c.ver || 'ev');
    }
    // Part des cases du lieu où l'espèce apparaît (en %) : sert d'indice de fréquence.
    const spots = new Set(cs.map(c => `${c.x},${c.z}`)).size || 1;
    a.info = Object.fromEntries(Object.entries(info).map(([k, x]) => [k, [x.lo === 999 ? 0 : x.lo, x.hi, [...x.bio].join(','), [...x.loc].join(','), [...x.time].join(','), [...x.ver].join(''), Math.round(100 * x.at.size / spots)]]));
  }
  // Version de chaque espèce sur toute la région (exclusivités).
  const ver = {};
  for (const c of cells) for (const r of c.rows) (ver[r.k] ||= new Set()).add(c.ver || 'ev');
  result.regions[region] = {
    areas, marks, fly, tera, symbols: symbols.length,
    // Coffres de Mordudor (forme Coffre).
    chests: markers.filter(m => m.layer === 'layChest').map(m => [m.x, m.z]),
    versions: Object.fromEntries(Object.entries(ver).map(([k, s]) => [k, [...s].join('')])),
    // Cases (décor de la carte) : x, z, terre (1) / eau seulement (0), biome le plus cité.
    cells: cells.filter((c, i, all) => all.findIndex(o => o.x === c.x && o.z === c.z) === i).map(c => {
      const same = cells.filter(o => o.x === c.x && o.z === c.z);
      const land = same.some(o => o.rows.some(r => r.loc.includes('Land'))) ? 1 : 0;
      const count = {};
      for (const o of same) for (const r of o.rows) for (const b of r.bio) count[b] = (count[b] || 0) + 1;
      const biome = Object.entries(count).sort((a, b) => b[1] - a[1])[0]?.[0] || '';
      return [c.x, c.z, land, biome];
    })
  };
  for (const m of marks) delete m.text;
  console.log(`${region} : ${Object.keys(areas).length} lieux, ${cells.length} cases (${cells.filter(c => !c.area).length} sans lieu), ${marks.length} repères`);
}

await writeFile(OUT, JSON.stringify(result, null, 0).replace(/\],"/g, '],\n"').replace(/\},"/g, '},\n"'));
console.log(`→ ${OUT}`);
if (unknownSuffix.size) console.log('Suffixes de forme comptés pour l’espèce :', [...unknownSuffix].sort().join(' '));
