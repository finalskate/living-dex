/* ==========================================================================
 * fetch-oras.mjs — Rencontres de Rubis Oméga / Saphir Alpha (Hoenn, 3DS)
 * --------------------------------------------------------------------------
 * Deux sources :
 *   - Serebii (pokearth/hoenn/*.shtml, pages ROSA) pour les rencontres
 *     sauvages : chaque page a ses sous-lieux (grottes, désert…), et par
 *     méthode (herbe, surf, cannes, Éclate-Roc, hordes, Poké Radar Hoenn
 *     « DexNav », algues sous l'eau…) un tableau par version. PokéAPI n'a
 *     que les hordes pour la plupart des routes de ROSA.
 *   - PokéAPI (versions omega-ruby / alpha-sapphire) pour les Lieux Mirage
 *     (Îles, Forêts, Grottes, Monts) que Serebii ne détaille pas, les dons /
 *     fixes (à reprendre à la main dans data.ts) et le Pokédex de Hoenn (211).
 * Taux Serebii « Common / Uncommon / Rare » (surf) → 50 / 25 / 5 (ordre de
 * grandeur) ; hordes, DexNav et Éclate-Roc sans taux (« -% ») → 100 (= présent dans cette version).
 * Les Pokémon fixes et dons sont écrits à la main dans data.ts. Sortie : src/games/oras/encounters.gen.json.
 * Cache : scripts/.cache (une requête par seconde vers Serebii).
 *
 *   node scripts/fetch-oras.mjs
 * ========================================================================== */

import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const CACHE = join(ROOT, 'scripts', '.cache');
const OUT = join(ROOT, 'src', 'games', 'oras', 'encounters.gen.json');
const API = 'https://pokeapi.co/api/v2';
const SEREBII = 'https://www.serebii.net/pokearth/hoenn/';

/* ---------------- Serebii ---------------- */
async function getPage(name) {
  const file = join(CACHE, 'serebii', `hoenn-${name}.html`);
  if (existsSync(file)) return readFile(file, 'latin1');
  let buf;
  for (let attempt = 1; ; attempt++) {
    await new Promise(r => setTimeout(r, 1500 * attempt));
    try {
      const res = await fetch(SEREBII + name, { headers: { 'User-Agent': 'Mozilla/5.0 (living-dex-data-script)' } });
      if (!res.ok) throw new Error(`${name} : HTTP ${res.status}`);
      buf = Buffer.from(await res.arrayBuffer());
      break;
    } catch (e) { if (attempt >= 5) throw e; }
  }
  await writeFile(file, buf);
  return buf.toString('latin1');
}
/** Méthode Serebii (ancre du tableau, puis son titre) → méthode courte. */
const SMETHOD = [
  [/dexnav/i, 'dexnav'], [/horde/i, 'horde'], [/oldrod/i, 'canne'], [/goodrod/i, 'super-canne'], [/superrod/i, 'mega-canne'],
  [/rocksmash|smash/i, 'eclate-roc'], [/surf/i, 'eau'], [/underwater|dive|seaweed/i, 'plongee'], [/grass|walk|cave|tall/i, 'sol'],
  [/interact|static|gift|trade/i, null]
];
const RATE_WORD = { common: 50, uncommon: 25, rare: 5, 'very rare': 1 };
const rateOf = (s) => {
  const t = s.replace('%', '').trim().toLowerCase();
  if (/^\d+(\.\d+)?$/.test(t)) return Number(t);
  return RATE_WORD[t] ?? 0;
};

function parsePage(html, page, out, names, unknown) {
  // Sous-lieux : <a name="xy…"> … <u>Nom</u> ; sans sous-lieu, toute la page.
  const parts = html.includes('<a name="xy') ? html.split(/<a name="(xy[^"]*)">/).slice(1) : ['xy', html.slice(html.indexOf('<a name="pokemon">'))];
  for (let i = 0; i < parts.length; i += 2) {
    const anchor = parts[i];
    const body = parts[i + 1];
    const sub = (body.match(/<u>([^<]+)<\/u>/) || [])[1]?.trim() || 'Main Area';
    const area = `${page}${anchor === 'xy' ? '' : '-' + anchor.replace(/^xy-/, '')}`;
    // Méthodes : <td colspan="24" class="…"><a name="ancre">Titre</a></td>
    const blocks = body.split(/<td colspan="24" class="[^"]*"><a name="([^"]*)">/).slice(1);
    const rows = {};
    for (let k = 0; k < blocks.length; k += 2) {
      // Le dernier tableau d'un lieu est suivi des dresseurs et des objets : on coupe.
      const b = blocks[k + 1].split(/<a name="(?:trainers|items)">/)[0];
      const label = `${blocks[k]} ${b.slice(0, b.indexOf('<')).trim()}`;
      const hit = SMETHOD.find(([re]) => re.test(label));
      if (!hit) { unknown.add(`${page}: ${label}`); continue; }
      const m = hit[1];
      if (!m) continue;
      // Versions : class="ruby" / class="sapphire" ; sinon les deux.
      const vparts = b.split(/<td colspan="24" class="(ruby|sapphire)">/);
      const chunks = vparts.length > 1 ? vparts.slice(1).reduce((a, x, j, arr) => (j % 2 === 0 ? a.push([x, arr[j + 1]]) : 0, a), []) : [['both', b]];
      for (const [ver, t] of chunks) {
        const ids = [...t.matchAll(/\/pokedex-xy\/(\d+)\.shtml"><img/g)].map(x => Number(x[1]));
        const rates = [...t.matchAll(/class="rate">([^<]*)</g)].map(x => x[1]);
        const lvls = [...t.matchAll(/class="level">([^<]*)</g)].map(x => x[1].split('-').map(n => Number(n.trim())));
        // Dans un tableau, une espèce sur plusieurs cases : on additionne ; entre
        // tableaux de la même méthode (herbes et hautes herbes) : on garde le plus haut.
        const sum = {};
        ids.forEach((n, j) => {
          const rate = rates[j] !== undefined ? rateOf(rates[j]) : 0;
          const t = (sum[n] ||= { rate: 0, lv: [99, 0] });
          t.rate += rate || (m === 'horde' || m === 'dexnav' || m === 'eclate-roc' ? 100 : 0);
          const [lo, hi = lo] = lvls[j] || [];
          if (lo) t.lv = [Math.min(t.lv[0], lo), Math.max(t.lv[1], hi || lo)];
        });
        for (const [n, t] of Object.entries(sum)) {
          const r = (rows[`${n}|${m}`] ||= { n: Number(n), m, r: 0, s: 0, lv: [99, 0] });
          for (const v of ver === 'both' ? ['r', 's'] : [ver === 'ruby' ? 'r' : 's']) r[v] = Math.max(r[v], t.rate);
          r.lv = [Math.min(r.lv[0], t.lv[0]), Math.max(r.lv[1], t.lv[1])];
        }
      }
    }
    const list = Object.values(rows).map(r => [r.n, '', r.m, Math.min(100, r.r), Math.min(100, r.s), r.lv[0] === 99 ? 0 : r.lv[0], r.lv[1], '']);
    if (list.length) { out[area] = list; names[area] = sub; }
  }
}
/** Grottes et donjons : pas dans l'index de Serebii (les pages d'Émeraude seulement, Grotte Marine…, sont laissées). */
const DUNGEONS = ['granitecave', 'petalburgwoods', 'rusturftunnel', 'fierypath', 'jaggedpass', 'mt.chimney', 'mt.pyre', 'shoalcave', 'seafloorcavern',
  'caveoforigin', 'victoryroad', 'skypillar', 'safarizone', 'newmauville', 'seamauville', 'scorchedslab', 'abandonedship', 'magmahideout',
  'aquahideout', 'sealedchamber'];
// Lieux Mirage : PokéAPI (toutes les sortes) ; Serebii n'a que les Îles Mirage.

/* ---------------- PokéAPI ---------------- */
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
const VERSIONS = { 'omega-ruby': 'r', 'alpha-sapphire': 's' };
const AMETHOD = { walk: 'sol', surf: 'eau', 'old-rod': 'canne', 'good-rod': 'super-canne', 'super-rod': 'mega-canne', 'rock-smash': 'eclate-roc', horde: 'horde' };
const OTHER = new Set(['npc-trade', 'static', 'gift', 'gift-egg', 'devon-scope', 'seaweed']);

await mkdir(join(CACHE, 'serebii'), { recursive: true });
await mkdir(dirname(OUT), { recursive: true });

const out = {}, names = {}, unknown = new Set();
const index = await getPage('');
const pages = [...new Set([...[...index.matchAll(/href="\/pokearth\/hoenn\/([a-z0-9]+\.shtml)"/g)].map(m => m[1]), ...DUNGEONS.map(d => d + '.shtml')])];
for (const p of pages) parsePage(await getPage(p), p.replace('.shtml', '').replace('.', ''), out, names, unknown);

const region = await getJson(`${API}/region/hoenn`);
const others = [];
for (const loc of region.locations) {
  const l = await getJson(loc.url);
  for (const a of l.areas) {
    const area = await getJson(a.url);
    const mirage = area.name.startsWith('mirage-spot');
    const rows = {};
    for (const pe of area.pokemon_encounters) {
      const n = idOf(pe.pokemon.url);
      if (n > 10000) continue;
      for (const vd of pe.version_details) {
        const v = VERSIONS[vd.version.name];
        if (!v) continue;
        for (const d of vd.encounter_details) {
          const cv = d.condition_values.map(c => c.name).join(' ');
          if (OTHER.has(d.method.name)) { others.push([area.name, n, '', d.method.name, v, d.min_level, cv]); continue; }
          if (!mirage) continue;
          const m = AMETHOD[d.method.name];
          if (!m) { unknown.add('pokeapi:' + d.method.name); continue; }
          const r = (rows[`${n}|${m}`] ||= { n, m, r: 0, s: 0, lv: [99, 0] });
          r[v] += d.chance;
          r.lv = [Math.min(r.lv[0], d.min_level), Math.max(r.lv[1], d.max_level)];
        }
      }
    }
    const list = Object.values(rows).map(r => [r.n, '', r.m, Math.min(100, r.r), Math.min(100, r.s), r.lv[0], r.lv[1], '']);
    if (list.length) { out[area.name] = list; names[area.name] = (l.names.find(x => x.language.name === 'fr') || {}).name || ''; }
  }
}
for (const list of Object.values(out)) list.sort((a, b) => a[2].localeCompare(b[2]) || Math.max(b[3], b[4]) - Math.max(a[3], a[4]));
const pd = await getJson(`${API}/pokedex/updated-hoenn`);
const dex = pd.pokemon_entries.map(e => idOf(e.pokemon_species.url));
await writeFile(OUT, JSON.stringify({
  source: 'Serebii (pokearth/hoenn, ROSA) + PokéAPI (omega-ruby, alpha-sapphire : Lieux Mirage, dons, Pokédex)',
  format: '[n° national, forme, méthode, taux Rubis Oméga %, taux Saphir Alpha %, niv. min, niv. max, conditions]',
  dex, names, areas: out, others
}, null, 0).replace(/\],"/g, '],\n"').replace(/\],\[/g, '],\n['));
console.log(`${pages.length} pages Serebii, ${Object.keys(out).length} lieux, ${others.length} dons/fixes, Pokédex ${dex.length} → ${OUT}`);
if (unknown.size) console.log('Méthodes ignorées :', [...unknown].join(' | '));
