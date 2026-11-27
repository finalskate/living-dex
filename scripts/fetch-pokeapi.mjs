/* ==========================================================================
 * fetch-pokeapi.mjs — Génère src/home/pokemon.gen.json depuis PokéAPI (REST)
 * --------------------------------------------------------------------------
 * Pour chaque espèce 1..1025 : nom français, types, génération.
 * Plus les formes régionales utiles aux jeux suivis (Alola pour Let's Go).
 * Les réponses brutes sont mises en cache dans scripts/.cache (relancer le
 * script ne refait aucune requête déjà faite).
 *
 *   npm run data
 * ========================================================================== */

import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const CACHE = join(ROOT, 'scripts', '.cache');
const OUT = join(ROOT, 'src', 'home', 'pokemon.gen.json');
const API = 'https://pokeapi.co/api/v2';
const MAX_DEX = 1025;

/** Formes non par défaut à inclure : clé de forme → nom PokéAPI. */
const EXTRA_FORMS = {
  '19-alola': 'rattata-alola', '20-alola': 'raticate-alola', '26-alola': 'raichu-alola',
  '27-alola': 'sandshrew-alola', '28-alola': 'sandslash-alola', '37-alola': 'vulpix-alola',
  '38-alola': 'ninetales-alola', '50-alola': 'diglett-alola', '51-alola': 'dugtrio-alola',
  '52-alola': 'meowth-alola', '53-alola': 'persian-alola', '74-alola': 'geodude-alola',
  '75-alola': 'graveler-alola', '76-alola': 'golem-alola', '88-alola': 'grimer-alola',
  '89-alola': 'muk-alola', '103-alola': 'exeggutor-alola', '105-alola': 'marowak-alola'
};

const TYPE_FR = {
  normal: 'normal', fire: 'feu', water: 'eau', grass: 'plante', electric: 'electrik', ice: 'glace',
  fighting: 'combat', poison: 'poison', ground: 'sol', flying: 'vol', psychic: 'psy', bug: 'insecte',
  rock: 'roche', ghost: 'spectre', dragon: 'dragon', dark: 'tenebres', steel: 'acier', fairy: 'fee'
};

async function getJson(path) {
  const file = join(CACHE, path.replace(/[/?=&]/g, '_') + '.json');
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

/** Exécute `fn` sur chaque élément avec au plus `n` requêtes en parallèle. */
async function pool(items, n, fn) {
  const out = new Array(items.length);
  let i = 0, done = 0;
  await Promise.all(Array.from({ length: n }, async () => {
    while (i < items.length) {
      const idx = i++;
      out[idx] = await fn(items[idx]);
      if (++done % 100 === 0) console.log(`  ${done} / ${items.length}`);
    }
  }));
  return out;
}

const frName = names => (names.find(x => x.language.name === 'fr') || {}).name;
const typesOf = p => p.types.sort((a, b) => a.slot - b.slot).map(t => TYPE_FR[t.type.name]);

await mkdir(CACHE, { recursive: true });
console.log(`Espèces 1..${MAX_DEX}`);
const ids = Array.from({ length: MAX_DEX }, (_, i) => i + 1);
const species = await pool(ids, 10, async id => {
  const s = await getJson(`pokemon-species/${id}`);
  const p = await getJson(`pokemon/${id}`);
  return { key: String(id), n: id, name: frName(s.names), types: typesOf(p), gen: Number(s.generation.url.match(/(\d+)\/$/)[1]), art: id };
});

console.log('Formes supplémentaires');
const extra = await pool(Object.entries(EXTRA_FORMS), 6, async ([key, apiName]) => {
  const p = await getJson(`pokemon/${apiName}`);
  const f = await getJson(`pokemon-form/${apiName}`);
  const base = species[Number(key.split('-')[0]) - 1];
  return { key, n: base.n, name: frName(f.names) || `${base.name} (${key})`, types: typesOf(p), gen: base.gen, art: p.id };
});

const forms = {};
for (const f of species.concat(extra)) {
  if (!f.name) throw new Error(`Nom français manquant : ${f.key}`);
  const { key, ...rest } = f;
  forms[key] = rest;
}
await writeFile(OUT, JSON.stringify({ source: 'PokéAPI', generated: new Date().toISOString().slice(0, 10), forms }, null, 0) + '\n');
console.log(`OK : ${Object.keys(forms).length} formes → ${OUT}`);
