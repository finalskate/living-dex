/* ==========================================================================
 * fetch-swsh.mjs — Rencontres d'Épée / Bouclier (+ Isolarmure, Couronneige)
 * --------------------------------------------------------------------------
 * PokéAPI a les tables du jeu et de ses deux DLC (versions sword / shield,
 * the-isle-of-armor-*, the-crown-tundra-*) : on les ramène à deux colonnes,
 * Épée (ep) et Bouclier (bo). Pour chaque lieu :
 *   - sauvages : herbes (walk), visibles (overworld, wanderer…), eau, vol,
 *     sol (overworld-dirt), coins de pêche (bubbling-spots), arbres à baies ;
 *     météo notée par espèce (bits, 0 = toute météo du lieu) ; « hof » =
 *     seulement après le Maître de la Ligue ; niveau min AVANT la Ligue
 *     (sert à déduire le badge exigé : plafond de capture).
 *   - Raids Dynamax : tous les antres d'un lieu réunis (étoiles en bits).
 *   - Aventure Dynamax (Grand Antre Dynamax, Couronneige).
 * Dons, fixes, échanges : écrits à la main dans data.ts ; la liste brute est
 * gardée pour consultation dans scripts/.cache/swsh-others.json.
 * Formes : les formes régionales connues de l'appli (« 52-galar »…) gardent
 * leur clé, les autres formes comptent pour l'espèce.
 * Sortie : src/games/swsh/encounters.gen.json. Cache : scripts/.cache.
 *
 *   node scripts/fetch-swsh.mjs
 * ========================================================================== */

import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const CACHE = join(ROOT, 'scripts', '.cache');
const OUT = join(ROOT, 'src', 'games', 'swsh', 'encounters.gen.json');
const FORMS = JSON.parse(await readFile(join(ROOT, 'src', 'home', 'pokemon.gen.json'), 'utf8')).forms;
const API = 'https://pokeapi.co/api/v2';
const VERSION = { sword: 'ep', shield: 'bo', 'the-isle-of-armor-sword': 'ep', 'the-isle-of-armor-shield': 'bo', 'the-crown-tundra-sword': 'ep', 'the-crown-tundra-shield': 'bo' };
const METHOD = {
  walk: 'sol', overworld: 'sol', wanderer: 'sol', 'overworld-dirt': 'sol',
  'overworld-water': 'eau', 'wanderer-water': 'eau', 'chase-water': 'eau',
  'overworld-flying': 'ciel', 'bubbling-spots': 'canne', 'berry-trees': 'baie',
  'max-raid': 'raid', 'dynamax-adventure': 'aventure'
};
/** Sous-méthode notée dans l'étiquette (texte dans data.ts). */
const SUB = { walk: 'herbes', wanderer: 'errant', 'overworld-dirt': 'creuse', 'chase-water': 'poursuite', 'wanderer-water': 'errant' };
const WEATHER = ['normal', 'overcast', 'raining', 'thunderstorm', 'snowing', 'snowstorm', 'intense-sun', 'sandstorm', 'fog'];
const OTHER = new Set(['static', 'gift', 'npc-trade']);
const others = [];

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

/** Pokémon PokéAPI → clé de forme de l'appli. */
const keyCache = {};
async function formKey(ref) {
  const id = idOf(ref.url);
  if (id < 10000) return String(id);
  if (keyCache[id]) return keyCache[id];
  const p = await getJson(ref.url);
  const n = idOf(p.species.url);
  const m = p.name.match(/-(alola|galar|hisui|paldea)/);
  const k = m && FORMS[`${n}-${m[1]}`] ? `${n}-${m[1]}` : String(n);
  return (keyCache[id] = k);
}

await mkdir(CACHE, { recursive: true });
await mkdir(dirname(OUT), { recursive: true });
const region = await getJson(`${API}/region/galar`);
const out = {};
const names = {};
const unknown = new Set();
const unknownCond = new Set();
for (const loc of region.locations) {
  const l = await getJson(loc.url);
  for (const a of l.areas) {
    const area = await getJson(a.url);
    const den = /max-den/.test(area.name);
    const rows = {};
    for (const pe of area.pokemon_encounters) {
      const key = await formKey(pe.pokemon);
      for (const vd of pe.version_details) {
        const v = VERSION[vd.version.name];
        if (!v) continue;
        for (const d of vd.encounter_details) {
          const conds = d.condition_values.map(c => c.name);
          const m = METHOD[d.method.name];
          if (!m) {
            if (OTHER.has(d.method.name)) others.push([area.name, key, d.method.name, v, d.min_level, conds.join(' ')]);
            else unknown.add(d.method.name);
            continue;
          }
          const hof = conds.includes('story-progress-hall-of-fame');
          const sub = SUB[d.method.name] || '';
          const rk = `${key}|${m}|${sub}`;
          const r = (rows[rk] ||= { k: key, m, sub, ep: null, bo: null });
          const x = (r[v] ||= { rate: 0, lv: [999, 0], hofOnly: true, bits: 0 });
          x.rate = Math.max(x.rate, d.chance);
          if (!hof) x.hofOnly = false;
          // Niveau : avant la Ligue si possible (plafond de capture par badge).
          if (!hof) x.lv = [Math.min(x.lv[0], d.min_level), Math.max(x.lv[1], d.max_level)];
          else if (x.lv[1] === 0 || x.hofOnly) x.lvHof = [Math.min(x.lvHof?.[0] ?? 999, d.min_level), Math.max(x.lvHof?.[1] ?? 0, d.max_level)];
          if (m === 'raid') {
            const st = conds.find(c => c.startsWith('max-den-rating-'));
            if (st) x.bits |= 1 << (Number(st.match(/(\d)-star/)[1]) - 1);
          } else {
            const w = conds.find(c => c.startsWith('weather-'));
            if (w) x.bits |= 1 << WEATHER.indexOf(w.replace('weather-', ''));
            else x.allWeather = true;
          }
          for (const c of conds) if (!/^(story-progress-(before-)?hall-of-fame|weather-|max-den-)/.test(c)) unknownCond.add(c);
        }
      }
    }
    const list = [];
    for (const r of Object.values(rows)) {
      const per = v => r[v] ? { ...r[v], lv: r[v].hofOnly ? (r[v].lvHof || r[v].lv) : r[v].lv, bits: r[v].allWeather ? 0 : r[v].bits } : null;
      const ep = per('ep'), bo = per('bo');
      const both = [ep, bo].filter(Boolean);
      const lv = [Math.min(...both.map(p => p.lv[0])), Math.max(...both.map(p => p.lv[1]))];
      const bits = both.reduce((b, p) => (p.bits === 0 && r.m !== 'raid' ? -1 : b === -1 ? -1 : b | p.bits), 0);
      const tag = [both.every(p => p.hofOnly) ? 'hof' : '', r.sub].filter(Boolean).join(' ');
      list.push([r.k, r.m, ep?.rate || 0, bo?.rate || 0, lv[0], lv[1], Math.max(0, bits), tag]);
    }
    list.sort((a, b) => a[1].localeCompare(b[1]) || Math.max(b[2], b[3]) - Math.max(a[2], a[3]));
    if (!list.length) continue;
    // Antres d'un même lieu réunis : « bridge-field-max-den-a » → « bridge-field-raids ».
    const id = den ? area.name.replace(/-max-den-.*$/, '-raids') : area.name;
    if (den && out[id]) {
      for (const e of list) {
        const cur = out[id].find(x => x[0] === e[0]);
        if (!cur) { out[id].push(e); continue; }
        cur[2] = Math.max(cur[2], e[2]); cur[3] = Math.max(cur[3], e[3]);
        cur[4] = Math.min(cur[4], e[4]); cur[5] = Math.max(cur[5], e[5]); cur[6] |= e[6];
      }
    } else out[id] = list;
    names[id] = (l.names.find(n => n.language.name === 'fr') || {}).name || '';
  }
}
await writeFile(OUT, JSON.stringify({
  source: 'PokéAPI (sword, shield, the-isle-of-armor-*, the-crown-tundra-*)',
  format: '[forme, méthode, taux Épée %, taux Bouclier %, niv. min (avant la Ligue si possible), niv. max, bits (météo : normal=1 couvert=2 pluie=4 orage=8 neige=16 blizzard=32 soleil=64 sable=128 brouillard=256, 0 = toute météo ; raids : étoiles 1★=1 … 5★=16), étiquette (hof = après la Ligue seulement ; herbes, errant, creuse, poursuite)]',
  weather: WEATHER,
  names, areas: out
}, null, 0).replace(/\],"/g, '],\n"'));
console.log(`${Object.keys(out).length} lieux → ${OUT}`);
await writeFile(join(CACHE, 'swsh-others.json'), JSON.stringify(others, null, 0).replace(/\],\[/g, '],\n['));
if (unknown.size) console.log('Méthodes ignorées :', [...unknown].join(', '));
if (unknownCond.size) console.log('Conditions inconnues :', [...unknownCond].join(', '));
