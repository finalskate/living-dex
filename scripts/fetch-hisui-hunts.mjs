/* ==========================================================================
 * fetch-hisui-hunts.mjs — Légendes Arceus : ce qu'on cherche un par un sur
 * la carte → src/games/pla/hunts.gen.json
 *   - les Flammes Étranges (Spiritomb) : 20 par grande zone ;
 *   - les Zarbi (Alphabet Zarbi) : 5 par grande zone, avec leur lettre.
 * --------------------------------------------------------------------------
 * Source : cartes interactives de Serebii (Pokéarth, Hisui), couches
 * « Spiritomb » et « Unown » (même repère que les autres points : plaToMap
 * dans pla/data.ts). La lettre d'un Zarbi : sa fiche (spawntable/<n>.txt).
 * Rusti-Cité n'a pas de carte : 7 flammes et 3 Zarbi (H, W, ?) sans
 * position ; les lettres du village viennent de sa page Serebii.
 * Chaque point est nommé d'après le lieu le plus proche (encounters.gen.json,
 * noms français). Ordre : du nord au sud, pour une numérotation lisible.
 *
 *   node scripts/fetch-hisui-hunts.mjs     (cache : scripts/.cache/serebii)
 * ========================================================================== */

import { existsSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const CACHE = join(ROOT, 'scripts', '.cache', 'serebii');
const OUT = join(ROOT, 'src', 'games', 'pla', 'hunts.gen.json');
const REGIONS = ['obsidianfieldlands', 'crimsonmirelands', 'cobaltcoastlands', 'coronethighlands', 'alabastericelands'];

let last = 0;
async function get(path) {
  const file = join(CACHE, `pokearth_hisui_${path.replace(/\//g, '_')}`);
  if (existsSync(file)) return readFile(file, 'latin1');
  const wait = last + 250 - Date.now();
  if (wait > 0) await new Promise(r => setTimeout(r, wait));
  last = Date.now();
  const res = await fetch(`https://www.serebii.net/pokearth/hisui/${path}`, { headers: { 'User-Agent': 'Mozilla/5.0 (living-dex data script)' } });
  if (!res.ok) throw new Error(`Serebii ${path} : HTTP ${res.status}`);
  const buf = Buffer.from(await res.arrayBuffer());
  await mkdir(CACHE, { recursive: true });
  await writeFile(file, buf);
  return buf.toString('latin1');
}

/** Lettre d'un Zarbi d'après son image Serebii (« 201-h », « unown/em » = !, « qm » = ?). */
const letterOf = (code) => ({ em: '!', qm: '?', '!': '!', '?': '?' }[code] || code.toUpperCase());
const lettersIn = (html) => [...new Set([...html.matchAll(/201-([a-z!?]+)\.png|unown\/([a-z]+)\.jpg/g)].map(m => letterOf(m[1] || m[2])))];

const markers = (html, layer) => [...html.matchAll(new RegExp(`\\{\\s*coords:\\s*\\[([^\\]]*)\\],\\s*icon:\\s*\\w+,\\s*tableID:\\s*(\\d+),\\s*layer:\\s*${layer}\\s*\\}`, 'g'))]
  .map(m => { const [x, , z] = m[1].split(',').map(Number); return { x: Math.round(x), z: Math.round(z), t: m[2] }; })
  .filter((p, i, all) => all.findIndex(q => q.x === p.x && q.z === p.z) === i);

const gen = JSON.parse(await readFile(join(ROOT, 'src', 'games', 'pla', 'encounters.gen.json'), 'utf8'));
const out = { source: 'Serebii Pokéarth (Hisui), couches Spiritomb et Unown', generated: new Date().toISOString().slice(0, 10), wisps: {}, unown: {} };
for (const region of REGIONS) {
  const html = await get(`${region}.shtml`);
  const areas = Object.values(gen.regions[region].areas).filter(a => a.pos && a.fr);
  const near = (p) => areas.reduce((b, a) => { const d = Math.hypot(a.pos[0] - p.x, a.pos[1] - p.z); return d < b.d ? { d, fr: a.fr } : b; }, { d: Infinity, fr: '' }).fr;
  const byNorth = (a, b) => a.z - b.z || a.x - b.x;
  out.wisps[region] = markers(html, 'laySpiritomb').sort(byNorth).map(p => [p.x, p.z, near(p)]);
  const unown = [];
  for (const p of markers(html, 'layUnown').sort(byNorth)) {
    const [letter] = lettersIn(await get(`spawntable/${p.t}.txt`));
    if (!letter) throw new Error(`Zarbi sans lettre : ${region} table ${p.t}`);
    unown.push([p.x, p.z, near(p), letter]);
  }
  out.unown[region] = unown;
  console.log(`${region} : ${out.wisps[region].length} flammes, Zarbi ${unown.map(u => u[3]).join(' ')}`);
}
// Rusti-Cité : les lettres de sa page (sans position).
out.unown.jubilife = lettersIn(await get('jubilifevillage.shtml'));
const letters = [...Object.values(out.unown).flat().map(u => (Array.isArray(u) ? u[3] : u))];
console.log(`Rusti-Cité : Zarbi ${out.unown.jubilife.join(' ')}`);
if (new Set(letters).size !== 28 || letters.length !== 28) throw new Error(`28 Zarbi attendus, ${letters.length} trouvés (${[...new Set(letters)].sort().join('')})`);
await writeFile(OUT, JSON.stringify(out, null, 0).replace(/\],\[/g, '],\n[') + '\n');
console.log(`→ ${OUT}`);
