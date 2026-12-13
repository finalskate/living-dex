/* ==========================================================================
 * fetch-wisps.mjs — Les Flammes Étranges de Légendes Arceus (Spiritomb)
 *                   → src/games/pla/wisps.gen.json
 * --------------------------------------------------------------------------
 * Source : cartes interactives de Serebii (Pokéarth, Hisui), couche
 * « Spiritomb » : la position de chacune des 20 flammes de chaque grande
 * zone (même repère que les autres points : plaToMap dans pla/data.ts).
 * Les 7 de Rusti-Cité n'y sont pas (pas de carte du village) : l'appli les
 * coche sans position.
 * Chaque flamme est nommée d'après le lieu le plus proche (encounters.gen.json,
 * noms français). Ordre : du nord au sud, pour une numérotation lisible.
 *
 *   node scripts/fetch-wisps.mjs     (cache : scripts/.cache/serebii)
 * ========================================================================== */

import { existsSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const CACHE = join(ROOT, 'scripts', '.cache', 'serebii');
const OUT = join(ROOT, 'src', 'games', 'pla', 'wisps.gen.json');
const REGIONS = ['obsidianfieldlands', 'crimsonmirelands', 'cobaltcoastlands', 'coronethighlands', 'alabastericelands'];

async function page(region) {
  const file = join(CACHE, `pokearth_hisui_${region}.shtml`);
  if (existsSync(file)) return readFile(file, 'latin1');
  const res = await fetch(`https://www.serebii.net/pokearth/hisui/${region}.shtml`, { headers: { 'User-Agent': 'Mozilla/5.0 (living-dex data script)' } });
  if (!res.ok) throw new Error(`Serebii ${region} : HTTP ${res.status}`);
  const buf = Buffer.from(await res.arrayBuffer());
  await mkdir(CACHE, { recursive: true });
  await writeFile(file, buf);
  return buf.toString('latin1');
}

const gen = JSON.parse(await readFile(join(ROOT, 'src', 'games', 'pla', 'encounters.gen.json'), 'utf8'));
const out = { source: 'Serebii Pokéarth (Hisui), couche Spiritomb', generated: new Date().toISOString().slice(0, 10), regions: {} };
let total = 0;
for (const region of REGIONS) {
  const html = await page(region);
  const seen = new Set();
  const pts = [];
  for (const m of html.matchAll(/\{\s*coords:\s*\[([^\]]*)\],\s*icon:\s*\w+,\s*tableID:\s*\d+,\s*layer:\s*laySpiritomb\s*\}/g)) {
    const [x, , z] = m[1].split(',').map(Number);
    const k = `${Math.round(x)},${Math.round(z)}`;
    if (seen.has(k)) continue;
    seen.add(k);
    pts.push([Math.round(x), Math.round(z)]);
  }
  // Lieu le plus proche (sous-lieux avec une position).
  const areas = Object.values(gen.regions[region].areas).filter(a => a.pos && a.fr);
  const near = ([x, z]) => areas.reduce((b, a) => { const d = Math.hypot(a.pos[0] - x, a.pos[1] - z); return d < b.d ? { d, fr: a.fr } : b; }, { d: Infinity, fr: '' }).fr;
  pts.sort((a, b) => a[1] - b[1] || a[0] - b[0]);
  out.regions[region] = pts.map(p => [...p, near(p)]);
  total += pts.length;
  console.log(`${region} : ${pts.length} flammes`);
}
await writeFile(OUT, JSON.stringify(out, null, 0).replace(/\],\[/g, '],\n[') + '\n');
console.log(`${total} flammes (+ 7 à Rusti-Cité, sans position) → ${OUT}`);
