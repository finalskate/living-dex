/* ==========================================================================
 * fetch-pokeapi.mjs — Génère src/home/pokemon.gen.json depuis PokéAPI (REST)
 * --------------------------------------------------------------------------
 * Pour chaque espèce 1..1025 : nom français, types, génération.
 * Plus les formes régionales (Alola, Galar, Hisui, Paldea), trouvées dans les
 * « variétés » de chaque espèce, le nom anglais (import Gemini tolérant) et
 * les Pokédex de jeu de HOME (src/home/dexes.gen.json).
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

/** Variétés régionales à inclure (sauf Totem, casquettes, mode Transe). */
const REGIONAL = /-(alola|galar|hisui|paldea)/;
const SKIP = /totem|-cap|-zen/;
/** "tauros-paldea-combat-breed" → "128-paldea-combat" ; "darmanitan-galar-standard" → "555-galar". */
const formKey = (n, apiName) => `${n}-` + apiName.slice(apiName.indexOf('-') + 1).replace(/^.*?(alola|galar|hisui|paldea)/, '$1').replace(/-(breed|standard)$/, '');

/** Pokédex de jeu de HOME : id → [nom, jeu, pokédex PokéAPI…]. */
const GAME_DEXES = [
  ['lgpe', "Let's Go Pikachu / Évoli", ['letsgo-kanto']],
  ['frlg', 'Rouge Feu / Vert Feuille', ['kanto']],
  ['swsh', 'Épée / Bouclier', ['galar', 'isle-of-armor', 'crown-tundra']],
  ['bdsp', 'Diamant Étincelant / Perle Scintillante', ['original-sinnoh']],
  ['pla', 'Légendes Pokémon : Arceus', ['hisui']],
  ['sv', 'Écarlate / Violet', ['paldea', 'kitakami', 'blueberry']],
  ['za', 'Légendes Pokémon : Z-A', ['lumiose-city', 'hyperspace']],
  ['champions', 'Pokémon Champions', ['champions']]
];
const DEX_OUT = join(ROOT, 'src', 'home', 'dexes.gen.json');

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
const enName = names => (names.find(x => x.language.name === 'en') || {}).name;
const typesOf = p => p.types.sort((a, b) => a.slot - b.slot).map(t => TYPE_FR[t.type.name]);

await mkdir(CACHE, { recursive: true });
console.log(`Espèces 1..${MAX_DEX}`);
const ids = Array.from({ length: MAX_DEX }, (_, i) => i + 1);
const species = await pool(ids, 10, async id => {
  const s = await getJson(`pokemon-species/${id}`);
  const p = await getJson(`pokemon/${id}`);
  const vars = s.varieties.filter(v => !v.is_default && REGIONAL.test(v.pokemon.name) && !SKIP.test(v.pokemon.name)).map(v => v.pokemon.name);
  return { key: String(id), n: id, name: frName(s.names), en: enName(s.names), types: typesOf(p), gen: Number(s.generation.url.match(/(\d+)\/$/)[1]), art: id, vars };
});

console.log('Formes supplémentaires');
const extraList = species.flatMap(b => b.vars.map(apiName => [formKey(b.n, apiName), apiName, b]));
const extra = await pool(extraList, 6, async ([key, apiName, base]) => {
  const p = await getJson(`pokemon/${apiName}`);
  const f = await getJson(`pokemon-form/${apiName}`);
  return { key, n: base.n, name: (frName(f.names) || `${base.name} (${key})`).replace(/ Normal$/, ''), en: enName(f.names) || base.en, types: typesOf(p), gen: base.gen, art: p.id };
});

const forms = {};
for (const f of species.concat(extra)) {
  if (!f.name) throw new Error(`Nom français manquant : ${f.key}`);
  const { key, vars, ...rest } = f;
  forms[key] = rest;
}
await writeFile(OUT, JSON.stringify({ source: 'PokéAPI', generated: new Date().toISOString().slice(0, 10), forms }, null, 0) + '\n');
console.log(`OK : ${Object.keys(forms).length} formes → ${OUT}`);

console.log('Pokédex de jeu');
const dexes = [];
for (const [id, name, apiDexes] of GAME_DEXES) {
  const parts = [];
  for (const d of apiDexes) {
    const j = await getJson(`pokedex/${d}`);
    const species = j.pokemon_entries.sort((a, b) => a.entry_number - b.entry_number)
      .map(e => Number(e.pokemon_species.url.match(/(\d+)\/$/)[1]));
    parts.push({ name: frName(j.names) || d, species });
  }
  dexes.push({ id, name, parts });
}
await writeFile(DEX_OUT, JSON.stringify({ source: 'PokéAPI', generated: new Date().toISOString().slice(0, 10), dexes }) + '\n');
console.log(`OK : ${dexes.length} jeux → ${DEX_OUT}`);
