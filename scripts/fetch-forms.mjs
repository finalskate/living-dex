/* ==========================================================================
 * fetch-forms.mjs — Génère src/home/variants.gen.json depuis PokéAPI (REST)
 * --------------------------------------------------------------------------
 * Les formes NON régionales qu'on peut garder en boîte dans HOME (onglet
 * « Formes » de l'appli) : lettres de Zarbi, motifs de Prismillon, couleurs
 * de Flabébé, coupes de Couafarel, tailles de Pitrouille, saisons…
 * Choix fait avec l'utilisateur (13/12/2026) :
 *   - pas les différences mâle / femelle ;
 *   - Charmilly : les 9 crèmes (sucrerie Fraise), pas les 63 combinaisons ;
 *   - pas les formes de combat (Méga, Gigamax, Zen, Primo…), ni celles qui
 *     viennent d'un objet tenu ou d'une fusion (Arceus, Silvallié, Genesect,
 *     Giratina / Dialga / Palkia Originel, Zacian / Zamazenta, Ogerpon,
 *     Kyurem / Necrozma / Sylveroy fusionnés), ni les formes que rien ne
 *     distingue à l'œil (Papilord, Théffroi / Polthégeist, Mystigrix…).
 * Pour chaque forme : nom français / anglais (PokéAPI) et son image, l'artwork
 * HOME réduit, embarquée dans public/sprites/forms. Cache : scripts/.cache.
 *
 *   npm run forms
 * ========================================================================== */

import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const CACHE = join(ROOT, 'scripts', '.cache');
const OUT = join(ROOT, 'src', 'home', 'variants.gen.json');
/** Images embarquées (hors ligne) : artwork HOME réduit en webp 96 px. */
const IMG = join(ROOT, 'public', 'sprites', 'forms');
const SIZE = 96;
const API = 'https://pokeapi.co/api/v2';
const SPRITES = 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon';

/**
 * n° → formes. 'all' : toutes les formes cosmétiques de l'espèce (pokemon.forms) ;
 * sinon la liste des variétés / formes PokéAPI (la forme de base d'abord).
 * Un nom terminé par « * » : toutes les formes qui commencent ainsi.
 */
const PICK = {
  25: ['pikachu', 'pikachu-original-cap', 'pikachu-hoenn-cap', 'pikachu-sinnoh-cap', 'pikachu-unova-cap', 'pikachu-kalos-cap', 'pikachu-alola-cap', 'pikachu-partner-cap', 'pikachu-world-cap'],
  201: 'all',
  386: ['deoxys', 'deoxys-attack', 'deoxys-defense', 'deoxys-speed'],
  412: 'all',
  413: ['wormadam', 'wormadam-sandy', 'wormadam-trash'],
  422: 'all', 423: 'all',
  479: ['rotom', 'rotom-heat', 'rotom-wash', 'rotom-frost', 'rotom-fan', 'rotom-mow'],
  550: ['basculin', 'basculin-blue-striped', 'basculin-white-striped'],
  585: 'all', 586: 'all',
  641: ['tornadus', 'tornadus-therian'], 642: ['thundurus', 'thundurus-therian'], 645: ['landorus', 'landorus-therian'],
  666: 'all', 669: 'all', 670: 'all', 671: 'all', 676: 'all',
  710: ['pumpkaboo', 'pumpkaboo-small', 'pumpkaboo-large', 'pumpkaboo-super'],
  711: ['gourgeist', 'gourgeist-small', 'gourgeist-large', 'gourgeist-super'],
  718: ['zygarde', 'zygarde-10'],
  720: ['hoopa', 'hoopa-unbound'],
  741: ['oricorio', 'oricorio-pom-pom', 'oricorio-pau', 'oricorio-sensu'],
  745: ['lycanroc', 'lycanroc-midnight', 'lycanroc-dusk'],
  774: ['minior-red', 'minior-orange', 'minior-yellow', 'minior-green', 'minior-blue', 'minior-indigo', 'minior-violet'],
  801: ['magearna', 'magearna-original'],
  849: ['toxtricity', 'toxtricity-low-key'],
  869: ['alcremie-*-strawberry-sweet'],
  892: ['urshifu', 'urshifu-rapid-strike'],
  893: ['zarude', 'zarude-dada'],
  901: ['ursaluna', 'ursaluna-bloodmoon'],
  905: ['enamorus', 'enamorus-therian'],
  925: ['maushold', 'maushold-family-of-three'],
  931: ['squawkabilly', 'squawkabilly-blue-plumage', 'squawkabilly-yellow-plumage', 'squawkabilly-white-plumage'],
  978: ['tatsugiri', 'tatsugiri-droopy', 'tatsugiri-stretchy'],
  982: ['dudunsparce', 'dudunsparce-three-segment'],
  999: ['gimmighoul', 'gimmighoul-roaming']
};

/** Noms de forme que PokéAPI n'a pas (forme de base) ou écrit mal. */
const LABEL_FIX = {
  pikachu: 'Sans casquette', 'pikachu-world-cap': 'Casquette Monde',
  'deoxys-normal': 'Forme Normale', 'rotom': 'Forme normale', 'basculin-red-striped': 'Motif Rouge',
  'tornadus-incarnate': 'Forme Avatar', 'thundurus-incarnate': 'Forme Avatar', 'landorus-incarnate': 'Forme Avatar', 'enamorus-incarnate': 'Forme Avatar',
  'pumpkaboo-average': 'Taille Normale', 'gourgeist-average': 'Taille Normale',
  'zygarde-50': 'Forme 50 %', 'zygarde-10': 'Forme 10 %', 'hoopa': 'Forme Enchaînée',
  'oricorio-baile': 'Style Flamenco', 'lycanroc-midday': 'Forme Diurne',
  'magearna': 'Forme normale', 'toxtricity-amped': 'Forme Aigüe',
  'urshifu-single-strike': 'Style Poing Final', 'zarude': 'Forme normale', 'ursaluna': 'Forme normale',
  'maushold-family-of-four': 'Famille de Quatre', 'squawkabilly-green-plumage': 'Plumage Vert',
  'tatsugiri-curly': 'Forme Courbée', 'dudunsparce-two-segment': 'Forme Double', 'gimmighoul': 'Forme Coffre'
};

async function cached(file, fetcher) {
  const path = join(CACHE, file);
  if (existsSync(path)) return JSON.parse(await readFile(path, 'utf8'));
  const v = await fetcher();
  await writeFile(path, JSON.stringify(v));
  return v;
}
const getJson = path => cached(path.replace(/[/?=&]/g, '_') + '.json', async () => {
  for (let attempt = 1; ; attempt++) {
    const res = await fetch(`${API}/${path}`, { headers: { 'User-Agent': 'living-dex-data-script' } });
    if (res.ok) return res.json();
    if (attempt >= 4) throw new Error(`${path} : HTTP ${res.status}`);
    await new Promise(r => setTimeout(r, 1000 * attempt));
  }
});
/** L'image existe-t-elle dans le dépôt de sprites ? (réponse en cache) */
const exists = url => cached('head_' + url.slice(SPRITES.length + 1).replace(/[/.]/g, '_') + '.json',
  async () => (await fetch(url, { method: 'HEAD' })).ok);

const fr = names => (names.find(x => x.language.name === 'fr') || {}).name;
const en = names => (names.find(x => x.language.name === 'en') || {}).name;

await mkdir(CACHE, { recursive: true });
await mkdir(IMG, { recursive: true });
/** Artwork HOME de la forme → public/sprites/forms/<id>.webp (une fois). */
async function bundle(id, url) {
  const out = join(IMG, id + '.webp');
  if (existsSync(out)) return;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url} : HTTP ${res.status}`);
  const buf = Buffer.from(await res.arrayBuffer());
  await writeFile(out, await sharp(buf).trim().resize(SIZE, SIZE, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } }).webp({ quality: 84, alphaQuality: 90 }).toBuffer());
}
const species = [];
for (const [n, pick] of Object.entries(PICK)) {
  const p = await getJson(`pokemon/${n}`);
  const s = await getJson(`pokemon-species/${n}`);
  const all = p.forms.map(f => f.name);
  let names;
  if (pick === 'all') names = all;
  else {
    names = [];
    for (const v of pick) {
      if (v.includes('*')) {
        const [a, b] = v.split('*');
        names.push(...all.filter(f => f.startsWith(a) && f.endsWith(b)));
      } else if (all.includes(v)) names.push(v);
      else if (v === s.name) names.push(all[0]); // forme de base
      else names.push((await getJson(`pokemon/${v}`)).forms[0].name); // variété → sa forme
    }
  }
  const forms = [];
  for (const id of names) {
    const f = await getJson(`pokemon-form/${id}`);
    const file = (f.sprites.front_default || '').split('/').pop().replace(/\.png$/, '');
    if (!file) throw new Error(`Pas d'image : ${id}`);
    const home = await exists(`${SPRITES}/other/home/${file}.png`);
    await bundle(id, home ? `${SPRITES}/other/home/${file}.png` : f.sprites.front_default);
    const label = LABEL_FIX[id] || fr(f.form_names) || (f.is_default ? 'Forme normale' : null);
    if (!label) throw new Error(`Nom français manquant : ${id}`);
    forms.push({ id, fr: label.replace(/’/g, "'").replace(/ Fraise en Sucre$/, ''), en: en(f.form_names) || '' });
  }
  species.push({ n: Number(n), name: fr(s.names), forms });
  console.log(`${n} ${fr(s.names)} : ${forms.map(f => f.fr).join(', ')}`);
}
const total = species.reduce((a, b) => a + b.forms.length, 0);
await writeFile(OUT, JSON.stringify({ source: 'PokéAPI', generated: new Date().toISOString().slice(0, 10), species }) + '\n');
console.log(`OK : ${species.length} espèces, ${total} formes → ${OUT}`);
