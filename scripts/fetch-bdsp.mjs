/* ==========================================================================
 * fetch-bdsp.mjs — Rencontres sauvages de Diamant Étincelant / Perle Scintillante
 * --------------------------------------------------------------------------
 * PokéAPI n'a pas de tables pour le remake ; ses tables de Diamant / Perle
 * (DS) sont reprises telles quelles par le remake pour l'herbe, le surf et
 * les cannes, à deux exceptions près, que l'on traite ici :
 *   - les apparitions « 2e fente » (cartouche GBA insérée) n'existent plus
 *     (ces Pokémon sont passés dans les Grands Souterrains) → ignorées ;
 *   - Poké Radar et essaims : gardés comme méthodes à part (après le
 *     Pokédex National).
 * Le moment de la journée (matin / jour / nuit) est noté par espèce.
 * Diamant → Diamant Étincelant (de), Perle → Perle Scintillante (ps).
 * Sortie : src/games/bdsp/encounters.gen.json. Cache : scripts/.cache.
 *
 *   node scripts/fetch-bdsp.mjs
 * ========================================================================== */

import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const CACHE = join(ROOT, 'scripts', '.cache');
const OUT = join(ROOT, 'src', 'games', 'bdsp', 'encounters.gen.json');
const API = 'https://pokeapi.co/api/v2';
const VERSIONS = { diamond: 'de', pearl: 'ps' };
const METHOD = { walk: 'sol', surf: 'eau', 'old-rod': 'canne', 'good-rod': 'super-canne', 'super-rod': 'mega-canne', 'honey-tree': 'miel', 'feebas-tile-fishing': 'barpau' };
/** Pour consultation (écrits à la main dans data.ts, le remake en change) : dons, fixes, échanges, errants. */
const OTHER = new Set(['npc-trade', 'static', 'gift-egg', 'gift', 'roaming-grass', 'roaming-water']);
const others = [];
const TIMES = ['time-morning', 'time-day', 'time-night'];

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
const region = await getJson(`${API}/region/sinnoh`);
const out = {};
const names = {};
const unknown = new Set();
const unknownCond = new Set();
for (const loc of region.locations) {
  const l = await getJson(loc.url);
  for (const a of l.areas) {
    const area = await getJson(a.url);
    // rows[n|mode][version] = { base, t: {morning, day, night}, lv }
    const rows = {};
    for (const pe of area.pokemon_encounters) {
      const num = idOf(pe.pokemon.url);
      if (num > 493) continue; // formes (Sancoki Mer Orient…) : le n° d'espèce suffit
      for (const vd of pe.version_details) {
        const v = VERSIONS[vd.version.name];
        if (!v) continue;
        for (const d of vd.encounter_details) {
          let m = METHOD[d.method.name];
          const conds = d.condition_values.map(c => c.name);
          if (!m) {
            if (OTHER.has(d.method.name)) others.push([area.name, num, d.method.name, v, d.min_level, conds.join(' ')]);
            else unknown.add(d.method.name);
            continue;
          }
          if (conds.some(c => c.startsWith('slot2-') && c !== 'slot2-none')) continue;
          if (conds.includes('radar-on')) m = 'radar';
          else if (conds.includes('swarm-yes')) m = 'essaim';
          // tag : après le Pokédex National, avant lui, Grand Marais (jour au hasard), Jardin Trophée (M. Jardin).
          const tag = conds.includes('story-progress-national-dex') ? 'nat'
            : conds.includes('story-progress-before-national-dex') ? 'avnat'
            : conds.some(c => /^great-marsh-daily-slot-\d/.test(c)) ? 'marais'
            : conds.includes('backlot-mentioned') ? 'jardin'
            : (conds.find(c => c.startsWith('honey-tree-group-')) || '').replace('honey-tree-group-', 'miel-');
          for (const c of conds) if (!/^(slot2-|radar-|swarm-|time-|story-progress|great-marsh|backlot|honey-tree-group)/.test(c)) unknownCond.add(c);
          const key = `${num}|${m}|${tag}`;
          const r = (rows[key] ||= { n: num, m, tag, de: null, ps: null });
          const x = (r[v] ||= { base: 0, t: { 'time-morning': 0, 'time-day': 0, 'time-night': 0 }, lv: [99, 0] });
          const t = conds.find(c => TIMES.includes(c));
          if (t) x.t[t] += d.chance; else x.base += d.chance;
          x.lv = [Math.min(x.lv[0], d.min_level), Math.max(x.lv[1], d.max_level)];
        }
      }
    }
    const list = [];
    for (const r of Object.values(rows)) {
      const per = v => {
        const x = r[v];
        if (!x) return { rate: 0, mask: 0, lv: [0, 0] };
        const rates = TIMES.map(t => x.base + x.t[t]);
        const mask = rates.reduce((m, q, i) => m | (q > 0 ? 1 << i : 0), 0);
        return { rate: Math.min(100, Math.max(...rates)), mask, lv: x.lv };
      };
      const de = per('de'), ps = per('ps');
      if (!de.rate && !ps.rate) continue;
      const lv = [Math.min(...[de, ps].filter(p => p.rate).map(p => p.lv[0])), Math.max(de.lv[1], ps.lv[1])];
      const mask = (de.mask | ps.mask) === 7 ? 0 : de.mask | ps.mask; // 0 = à toute heure
      list.push([r.n, r.m, de.rate, ps.rate, lv[0], lv[1], mask, r.tag]);
    }
    list.sort((a, b) => a[1].localeCompare(b[1]) || Math.max(b[2], b[3]) - Math.max(a[2], a[3]));
    if (list.length) {
      out[area.name] = list;
      names[area.name] = (area.names.find(n => n.language.name === 'fr') || l.names.find(n => n.language.name === 'fr') || {}).name || '';
    }
  }
}
await writeFile(OUT, JSON.stringify({
  source: 'PokéAPI (diamond, pearl ; sans la 2e fente GBA)',
  format: '[n° national, méthode, taux Diamant Étincelant %, taux Perle Scintillante %, niv. min, niv. max, moments (bits matin=1 jour=2 nuit=4 ; 0 = toujours), étiquette (nat = après le Pokédex National, avnat = avant, marais = Grand Marais un jour sur deux…, jardin = Jardin Trophée, M. Jardin)]',
  names, areas: out
}, null, 0).replace(/\],"/g, '],\n"'));
console.log(`${Object.keys(out).length} lieux → ${OUT}`);
await writeFile(join(CACHE, 'bdsp-others.json'), JSON.stringify(others, null, 0).replace(/\],\[/g, '],\n['));
if (unknown.size) console.log('Méthodes ignorées :', [...unknown].join(', '));
if (unknownCond.size) console.log('Conditions inconnues :', [...unknownCond].join(', '));
