/* ==========================================================================
 * fetch-evos.mjs — Évolutions jusqu'à la 4e génération, règles d'un jeu
 * --------------------------------------------------------------------------
 * Pour chaque espèce 1-493 (PokéAPI, chaînes d'évolution) : de quoi elle
 * évolue et comment, en prenant les conditions du groupe de versions demandé
 * quand PokéAPI les distingue (Magnézone au Mont Couronné, Phyllali près du
 * Rocher Mousse…), sinon la condition par défaut. Noms d'objets, de capacités
 * et de lieux en français.
 * Sortie : src/games/<jeu>/evolutions.gen.json  { "466": { from: "125", how: {…} } }
 *
 *   node scripts/fetch-evos.mjs bdsp brilliant-diamond-shining-pearl 493
 * ========================================================================== */

import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const [GAME = 'bdsp', VG = 'brilliant-diamond-shining-pearl', MAX = '493'] = process.argv.slice(2);
const MAXN = Number(MAX);
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const CACHE = join(ROOT, 'scripts', '.cache');
const OUT = join(ROOT, 'src', 'games', GAME, 'evolutions.gen.json');
const API = 'https://pokeapi.co/api/v2';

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
const fr = async (ref) => {
  if (!ref) return '';
  const j = await getJson(ref.url);
  return (j.names.find(n => n.language.name === 'fr') || j.names.find(n => n.language.name === 'en') || { name: ref.name }).name;
};

await mkdir(CACHE, { recursive: true });
const chains = new Set();
for (let n = 1; n <= MAXN; n++) {
  const sp = await getJson(`${API}/pokemon-species/${n}`);
  if (sp.evolution_chain) chains.add(sp.evolution_chain.url);
}
const out = {};
const odd = [];
async function walk(node, parent) {
  const n = idOf(node.species.url);
  if (parent && n <= MAXN && parent <= MAXN) {
    const all = node.evolution_details;
    const mine = all.filter(d => d.version_group?.name === VG);
    // Sans détail propre au jeu : on écarte les règles des jeux récents (Pierre Foudre pour Magnézone…)
    // en gardant d'abord les conditions de lieu, propres aux jeux de 4e génération.
    const list = mine.length ? mine : all.filter(d => !d.version_group || d.is_default !== false);
    for (const d of list.length ? list : all) {
      const how = {};
      const notes = [];
      const trig = d.trigger.name;
      if (trig === 'trade') how.trade = true;
      if (d.min_level) how.lvl = d.min_level;
      if (d.item) how.item = await fr(d.item);
      if (d.held_item) { how.item = await fr(d.held_item); if (!how.trade) notes.push('tenu, monte d’un niveau'); }
      if (d.min_happiness) how.friend = true;
      if (d.min_beauty) notes.push('beauté au maximum (Poffins), monte d’un niveau');
      if (d.known_move) notes.push(`monte d’un niveau en connaissant ${await fr(d.known_move)}`);
      if (d.known_move_type) notes.push(`monte d’un niveau en connaissant une capacité ${await fr(d.known_move_type)}`);
      if (d.location) notes.push(`monte d’un niveau à : ${await fr(d.location)}`);
      if (d.party_species) notes.push(`monte d’un niveau avec ${await fr(d.party_species)} dans l’équipe`);
      if (d.party_type) notes.push(`avec un Pokémon ${await fr(d.party_type)} dans l’équipe`);
      if (d.time_of_day === 'day') notes.push('le jour');
      if (d.time_of_day === 'night') notes.push('la nuit');
      if (d.gender === 1) notes.push('femelle');
      if (d.gender === 2) notes.push('mâle');
      if (d.relative_physical_stats === 1) notes.push('Attaque > Défense');
      if (d.relative_physical_stats === -1) notes.push('Attaque < Défense');
      if (d.relative_physical_stats === 0) notes.push('Attaque = Défense');
      if (d.trade_species) notes.push(`échangé contre ${await fr(d.trade_species)}`);
      if (d.needs_overworld_rain) notes.push('sous la pluie');
      if (trig === 'shed') notes.push('place libre dans l’équipe et une Poké Ball (apparaît à l’évolution de Ningale)');
      if (notes.length) how.note = notes.join(', ');
      if (!how.lvl && !how.item && !how.trade && !how.friend && !how.note) odd.push(`${n} ← ${parent} (${trig})`);
      // Plusieurs façons : on garde la première (la plus simple : niveau / objet) — sauf Ningale → Munja.
      out[String(n)] ||= { from: String(parent), how };
    }
  }
  for (const c of node.evolves_to) await walk(c, n);
}
for (const url of chains) await walk((await getJson(url)).chain, 0);
await mkdir(dirname(OUT), { recursive: true });
await writeFile(OUT, JSON.stringify(out).replace(/\},"/g, '},\n"'));
console.log(`${Object.keys(out).length} évolutions → ${OUT}`);
if (odd.length) console.log('Sans condition lisible :', odd.join('; '));
