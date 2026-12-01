/* ==========================================================================
 * fetch-vc2.mjs — Rencontres sauvages d'Or / Argent / Cristal, Console virtuelle (PokéAPI)
 * --------------------------------------------------------------------------
 * Pour chaque lieu de Johto et de Kanto (régions « johto » et « kanto » de
 * PokéAPI) : espèce, méthode (herbe, surf, cannes, Coup d'Boule, Éclate-Roc,
 * essaim), taux cumulé MATIN / JOUR / NUIT et niveaux, séparément pour Or,
 * Argent et Cristal → src/games/vc2/encounters.gen.json.
 * Les zones de l'appli (src/games/vc2/data.ts) regroupent ces lieux.
 * Cache : scripts/.cache (comme fetch-pokeapi.mjs).
 *
 *   node scripts/fetch-vc2.mjs
 * ========================================================================== */

import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const CACHE = join(ROOT, 'scripts', '.cache');
const OUT = join(ROOT, 'src', 'games', 'vc2', 'encounters.gen.json');
const API = 'https://pokeapi.co/api/v2';
const VERSIONS = { gold: 0, silver: 1, crystal: 2 };
/** Méthodes PokéAPI → méthodes de l'appli (cadeaux, échanges, fixes : écrits à la main dans data.ts). */
const METHOD = { walk: 'sol', surf: 'eau', 'old-rod': 'canne', 'good-rod': 'super-canne', 'super-rod': 'mega-canne', 'rock-smash': 'eclate-roc',
  'headbutt-low': 'coup-boule', 'headbutt-normal': 'coup-boule', 'headbutt-high': 'coup-boule' };
const SKIP = new Set(['gift', 'gift-egg', 'npc-trade', 'pokeflute', 'only-one', 'squirt-bottle', 'roaming-grass', 'roaming-water', 'static']);
const TIMES = { 'time-morning': 0, 'time-day': 1, 'time-night': 2 };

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
const out = {};
const unknown = new Set();
const conds = new Set();
for (const reg of ['johto', 'kanto']) {
  const region = await getJson(`${API}/region/${reg}`);
  for (const loc of region.locations) {
    const l = await getJson(loc.url);
    for (const a of l.areas) {
      const area = await getJson(a.url);
      const rows = {};
      for (const pe of area.pokemon_encounters) {
        const num = idOf(pe.pokemon.url);
        if (num > 251) continue;
        for (const vd of pe.version_details) {
          const v = VERSIONS[vd.version.name];
          if (v === undefined) continue;
          for (const d of vd.encounter_details) {
            if (SKIP.has(d.method.name)) continue;
            let m = METHOD[d.method.name];
            if (!m) { unknown.add(d.method.name); continue; }
            const cv = d.condition_values.map(c => c.name);
            cv.forEach(c => conds.add(c));
            if (cv.includes('swarm-yes')) m = 'essaim';
            else if (cv.some(c => c.startsWith('swarm-'))) { /* swarm-no : table normale */ }
            // Coup d'Boule : arbres « peu / normalement / souvent » secoués = trois tables ; on garde la meilleure, sans les additionner.
            // Essaim : une table par canne / herbe ; même fusion.
            const key = `${num}|${m}|${m === 'coup-boule' || m === 'essaim' ? d.method.name : ''}`;
            const r = rows[key] ||= { n: num, m, rate: [[0, 0, 0], [0, 0, 0], [0, 0, 0]], lv: [99, 0] };
            const times = cv.filter(c => c in TIMES).map(c => TIMES[c]);
            // (PokéAPI dépasse parfois 100 % en cumulant des lignes en double : on plafonne.)
            for (const t of times.length ? times : [0, 1, 2]) r.rate[v][t] = Math.min(100, r.rate[v][t] + d.chance);
            r.lv = [Math.min(r.lv[0], d.min_level), Math.max(r.lv[1], d.max_level)];
          }
        }
      }
      // Fusion des tables de Coup d'Boule / d'essaim : meilleur taux par version et moment.
      for (const k of Object.keys(rows)) {
        if (!k.endsWith('|')) {
          const r = rows[k], base = `${r.n}|${r.m}|`;
          const cur = rows[base] ||= { n: r.n, m: r.m, rate: [[0, 0, 0], [0, 0, 0], [0, 0, 0]], lv: [99, 0] };
          cur.rate = cur.rate.map((vr, v) => vr.map((x, t) => Math.max(x, r.rate[v][t])));
          cur.lv = [Math.min(cur.lv[0], r.lv[0]), Math.max(cur.lv[1], r.lv[1])];
          delete rows[k];
        }
      }
      const max = r => Math.max(...r.rate.flat());
      const list = Object.values(rows).filter(r => max(r) > 0).sort((a, b) => a.m.localeCompare(b.m) || max(b) - max(a));
      // Taux d'une version : un nombre si identique matin / jour / nuit, sinon [matin, jour, nuit].
      const pack = t => (t[0] === t[1] && t[1] === t[2] ? t[0] : t);
      if (list.length) out[area.name] = list.map(r => [r.n, r.m, pack(r.rate[0]), pack(r.rate[1]), pack(r.rate[2]), r.lv[0], r.lv[1]]);
    }
  }
}
await writeFile(OUT, JSON.stringify({
  source: 'PokéAPI (gold, silver, crystal)',
  format: '[n° national, méthode, taux Or %, taux Argent %, taux Cristal %, niv. min, niv. max] ; un taux = nombre, ou [matin, jour, nuit] s’il change avec l’heure',
  areas: out
}, null, 0).replace(/\],"/g, '],\n"'));
console.log(`${Object.keys(out).length} lieux → ${OUT}`);
if (unknown.size) console.log('Méthodes ignorées :', [...unknown].join(', '));
console.log('Conditions vues :', [...conds].join(', '));
