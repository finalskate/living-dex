/* ==========================================================================
 * fetch-frlg.mjs — Rencontres sauvages de Rouge Feu / Vert Feuille (PokéAPI)
 * --------------------------------------------------------------------------
 * Pour chaque lieu de Kanto et des Îles Sevii (région « kanto » de PokéAPI) :
 * espèce, méthode (herbe, surf, cannes, Éclate-Roc), taux cumulé et niveaux,
 * séparément pour Rouge Feu et Vert Feuille → src/games/frlg/encounters.gen.json.
 * Les zones de l'appli (src/games/frlg/data.ts) regroupent ces lieux.
 * Cache : scripts/.cache (comme fetch-pokeapi.mjs).
 *
 *   node scripts/fetch-frlg.mjs
 * ========================================================================== */

import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const CACHE = join(ROOT, 'scripts', '.cache');
const OUT = join(ROOT, 'src', 'games', 'frlg', 'encounters.gen.json');
const API = 'https://pokeapi.co/api/v2';
const VERSIONS = { firered: 'rf', leafgreen: 'vf' };
/** Méthodes PokéAPI → méthodes de l'appli. */
const METHOD = { walk: 'sol', surf: 'eau', 'old-rod': 'canne', 'good-rod': 'super-canne', 'super-rod': 'mega-canne', 'rock-smash': 'eclate-roc',
  gift: 'cadeau', 'gift-egg': 'oeuf', static: 'fixe', pokeflute: 'fixe', 'npc-trade': 'echange', 'roaming-grass': 'errant' };

async function getJson(url) {
  const path = url.replace(API + '/', '');
  const file = join(CACHE, path.replace(/[/?=&]/g, '_').replace(/_$/, '') + '.json');
  if (existsSync(file)) return JSON.parse(await readFile(file, 'utf8'));
  for (let attempt = 1; ; attempt++) {
    const res = await fetch(`${API}/${path}`, { headers: { 'User-Agent': 'living-dex-data-script' } });
    if (res.ok) {
      const json = await res.json();
      await writeFile(file, JSON.stringify(json));
      return json;
    }
    if (attempt >= 4) throw new Error(`${path} : HTTP ${res.status}`);
    await new Promise(r => setTimeout(r, 1000 * attempt));
  }
}

const idOf = url => Number(url.split('/').filter(Boolean).pop());

await mkdir(CACHE, { recursive: true });
await mkdir(dirname(OUT), { recursive: true });
const region = await getJson(`${API}/region/kanto`);
const out = {};
const unknown = new Set();
for (const loc of region.locations) {
  const l = await getJson(loc.url);
  for (const a of l.areas) {
    const area = await getJson(a.url);
    const rows = {};
    for (const pe of area.pokemon_encounters) {
      const num = idOf(pe.pokemon.url);
      if (num > 386) continue; // formes alternatives (Zarbi…) : le n° d'espèce suffit
      for (const vd of pe.version_details) {
        const v = VERSIONS[vd.version.name];
        if (!v) continue;
        for (const d of vd.encounter_details) {
          const m = METHOD[d.method.name];
          if (!m) { unknown.add(d.method.name); continue; }
          const key = `${num}|${m}`;
          const r = rows[key] ||= { n: num, m, rf: 0, vf: 0, lv: [99, 0] };
          r[v] += d.chance;
          r.lv = [Math.min(r.lv[0], d.min_level), Math.max(r.lv[1], d.max_level)];
        }
      }
    }
    const list = Object.values(rows).filter(r => r.rf || r.vf).sort((a, b) => a.m.localeCompare(b.m) || Math.max(b.rf, b.vf) - Math.max(a.rf, a.vf));
    if (list.length) out[area.name] = list.map(r => [r.n, r.m, r.rf, r.vf, r.lv[0], r.lv[1]]);
  }
}
await writeFile(OUT, JSON.stringify({ source: 'PokéAPI (firered, leafgreen)', format: '[n° national, méthode, taux Rouge Feu %, taux Vert Feuille %, niv. min, niv. max]', areas: out }, null, 0).replace(/\],"/g, '],\n"'));
console.log(`${Object.keys(out).length} lieux → ${OUT}`);
if (unknown.size) console.log('Méthodes ignorées :', [...unknown].join(', '));
