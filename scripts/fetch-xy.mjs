/* ==========================================================================
 * fetch-xy.mjs — Rencontres de X / Y (Kalos, 3DS)
 * --------------------------------------------------------------------------
 * PokéAPI, versions sun / moon, toutes les zones de la région
 * d'Alola (et la Poké Plage). Méthodes :
 *   walk → sol, surf → eau, super-rod → canne, bubbling-spots → canne sur
 *   remous, sos / sos-from-bubbling-spot → appel à l'aide (SOS),
 *   island-scan → Scanner d'Îles, berry-trees → arbres à baies.
 * Les dons, Pokémon fixes et échanges sont aussi sortis (dans le même
 * fichier, à part) : on les reprend et commente à la main dans data.ts.
 * Pas de condition de moment dans PokéAPI pour la 7e génération.
 * Sortie : src/games/sm/encounters.gen.json. Cache : scripts/.cache.
 *
 *   node scripts/fetch-sm.mjs
 * ========================================================================== */

import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const CACHE = join(ROOT, 'scripts', '.cache');
const OUT = join(ROOT, 'src', 'games', 'xy', 'encounters.gen.json');
const API = 'https://pokeapi.co/api/v2';
const VERSIONS = { x: 'x', y: 'y' };
const METHOD = { walk: 'sol', surf: 'eau', 'old-rod': 'canne', 'good-rod': 'super-canne', 'super-rod': 'mega-canne', 'rock-smash': 'eclate-roc',
  'yellow-flowers': 'fleurs', 'red-flowers': 'fleurs', 'purple-flowers': 'fleurs', horde: 'horde', 'rough-terrain': 'terrain',
  'rustling-bush-ambush': 'buisson', 'ceiling-ambush': 'plafond', 'ground-ambush': 'sol-cache', 'trash-can-ambush': 'poubelle', 'sky-ambush': 'ciel', 'berry-trees': 'baie' };
const OTHER = new Set(['npc-trade', 'static', 'gift', 'gift-egg']);

async function getJson(url) {
  const path = url.replace(API + '/', '');
  const file = join(CACHE, path.replace(/[/?=&]/g, '_').replace(/_$/, '') + '.json');
  if (existsSync(file)) return JSON.parse(await readFile(file, 'utf8'));
  for (let attempt = 1; ; attempt++) {
    const res = await fetch(`${API}/${path}`, { headers: { 'User-Agent': 'living-dex-data-script' } });
    if (res.ok) { const json = await res.json(); await writeFile(file, JSON.stringify(json)); return json; }
    if (attempt >= 4) throw new Error(`${path} : HTTP ${res.status}`);
    await new Promise(r => setTimeout(r, 1000 * attempt));
  }
}
const idOf = url => Number(url.split('/').filter(Boolean).pop());

await mkdir(CACHE, { recursive: true });
await mkdir(dirname(OUT), { recursive: true });
const region = await getJson(`${API}/region/kalos`);
const out = {}, names = {}, others = [];
const unknown = new Set(), conds = new Set();
/** Forme → espèce (Rattata d'Alola…) : n° d'espèce + forme régionale. */
const speciesOf = async (ref) => {
  const n = idOf(ref.url);
  if (n <= 10000) return { n, f: '' };
  const p = await getJson(ref.url);
  const form = p.name.replace(/^[^-]+-/, '');
  return { n: idOf(p.species.url), f: form };
};
for (const loc of region.locations) {
  const l = await getJson(loc.url);
  for (const a of l.areas) {
    const area = await getJson(a.url);
    const rows = {};
    for (const pe of area.pokemon_encounters) {
      const { n, f } = await speciesOf(pe.pokemon);
      for (const vd of pe.version_details) {
        const v = VERSIONS[vd.version.name];
        if (!v) continue;
        for (const d of vd.encounter_details) {
          const cv = d.condition_values.map(c => c.name);
          cv.forEach(c => conds.add(c));
          const m = METHOD[d.method.name];
          if (!m) {
            if (OTHER.has(d.method.name)) others.push([area.name, n, f, d.method.name, v, d.min_level, cv.join(' ')]);
            else unknown.add(d.method.name);
            continue;
          }
          const tag = cv.join(' ');
          const key = `${n}|${f}|${m}|${tag}`;
          const r = (rows[key] ||= { n, f, m, tag, x: 0, y: 0, lv: [99, 0] });
          r[v] += d.chance;
          r.lv = [Math.min(r.lv[0], d.min_level), Math.max(r.lv[1], d.max_level)];
        }
      }
    }
    const list = Object.values(rows).map(r => [r.n, r.f, r.m, Math.min(100, r.x), Math.min(100, r.y), r.lv[0], r.lv[1], r.tag]);
    list.sort((a, b) => a[2].localeCompare(b[2]) || Math.max(b[3], b[4]) - Math.max(a[3], a[4]));
    if (list.length) {
      out[area.name] = list;
      names[area.name] = (l.names.find(n => n.language.name === 'fr') || {}).name || '';
    }
  }
}
const dex = [];
for (const p of ['kalos-central', 'kalos-coastal', 'kalos-mountain']) {
  const pd = await getJson(`${API}/pokedex/${p}`);
  dex.push(pd.pokemon_entries.map(e => idOf(e.pokemon_species.url)));
}
await writeFile(OUT, JSON.stringify({
  source: 'PokéAPI (x, y)',
  format: '[n° national, forme (alola…), méthode, taux X %, taux Y %, niv. min, niv. max, conditions PokéAPI]',
  dex, names, areas: out, others
}, null, 0).replace(/\],"/g, '],\n"').replace(/\],\[/g, '],\n['));
console.log(`${Object.keys(out).length} lieux, ${others.length} dons/fixes/échanges, Pokédex ${dex.map(d => d.length).join(" + ")} → ${OUT}`);
if (unknown.size) console.log('Méthodes ignorées :', [...unknown].join(', '));
console.log('Conditions :', [...conds].join(', '));
