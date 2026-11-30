/* ==========================================================================
 * fetch-sprites.mjs — Embarque les images dans l'appli (hors ligne complet)
 * --------------------------------------------------------------------------
 * Télécharge une fois, depuis le dépôt PokeAPI/sprites :
 *   - l'artwork officiel normal et chromatique, réduit à 256 px en WebP ;
 *   - l'icône de boîte Gen VII (40×30, gardée telle quelle en PNG).
 * Pour TOUTES les formes (Pokédex national de HOME) : seulement l'icône de
 * boîte (petite) ; après la Gen VII, PokeAPI n'a plus d'icônes → on rogne le
 * sprite de face (96×96) dans un cadre 40×30.
 * Les fichiers vont dans public/sprites/ (servis et mis en cache par le
 * service worker) ; la liste des formes embarquées va dans
 * src/home/sprites.gen.json (forms.ts s'en sert pour choisir local / réseau).
 * Les téléchargements bruts sont gardés dans scripts/.cache/sprites.
 *
 *   npm run sprites            (jeux listés dans SETS)
 * Pour un nouveau jeu : ajouter sa liste de formes dans SETS et relancer.
 * ========================================================================== */

import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const CACHE = join(ROOT, 'scripts', '.cache', 'sprites');
const OUT = join(ROOT, 'public', 'sprites');
const MANIFEST = join(ROOT, 'src', 'home', 'sprites.gen.json');
const BASE = 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon';
const SIZE = 256;

const ALOLA = [19, 20, 26, 27, 28, 37, 38, 50, 51, 52, 53, 74, 75, 76, 88, 89, 103, 105].map(n => `${n}-alola`);
/** Formes à embarquer, par jeu suivi. */
const SETS = {
  lgpe: [...Array.from({ length: 151 }, (_, i) => String(i + 1)), '808', '809', ...ALOLA],
  // Rouge Feu / Vert Feuille : Kanto (déjà ci-dessus) + le Pokédex national du jeu (src/games/frlg/data.ts).
  frlg: [161, 162, 165, 166, 167, 168, 169, 172, 173, 174, 175, 176, 177, 178, 183, 184, 187, 188, 189, 193, 194, 195,
    198, 200, 201, 202, 206, 211, 214, 215, 218, 219, 220, 221, 223, 224, 225, 226, 227, 231, 232, 236, 237, 238,
    239, 240, 242, 243, 244, 245, 246, 247, 248, 249, 250, 386,
    182, 186, 199, 208, 212, 230, 233].map(String),
  // Diamant Étincelant / Perle Scintillante : tout le Pokédex national jusqu'à 493 (src/games/bdsp/data.ts).
  bdsp: Array.from({ length: 493 }, (_, i) => String(i + 1)),
  // Épée / Bouclier : les trois Pokédex de HOME (Galar, Isolarmure, Couronneige) + le groupe « en plus » (src/games/swsh/data.ts).
  swsh: [
    ...JSON.parse(await readFile(join(ROOT, 'src', 'home', 'dexes.gen.json'), 'utf8')).dexes.find(d => d.id === 'swsh').parts.flatMap(p => p.species).map(String),
    ...['52', '77', '78', '79', '80', '83', '110', '122', '144', '145', '146', '199', '222', '263', '264', '554', '555', '562', '618'].map(n => `${n}-galar`),
    ...['26', '27', '28', '37', '38', '50', '51', '52', '53', '103', '105'].map(n => `${n}-alola`),
    ...[150, 243, 244, 245, 249, 250, 253, 254, 256, 257, 259, 260, 380, 381, 382, 383, 384, 480, 481, 482, 483, 484, 485, 486, 487, 488,
      641, 642, 643, 644, 645, 646, 647, 716, 717, 718, 722, 723, 724, 725, 726, 727, 728, 729, 730, 785, 786, 787, 788, 789, 790, 791, 792,
      793, 794, 795, 796, 797, 798, 799, 800, 803, 804, 805, 806].map(String)
  ],
  // Légendes Arceus : le Pokédex de Hisui (formes de Hisui à la place de l'espèce) + Farfuret de Hisui, Goupix / Feunard d'Alola (src/games/pla/data.ts).
  pla: [
    ...JSON.parse(await readFile(join(ROOT, 'src', 'home', 'dexes.gen.json'), 'utf8')).dexes.find(d => d.id === 'pla').parts.flatMap(p => p.species).map(String),
    ...['58', '59', '100', '101', '157', '211', '215', '503', '549', '570', '571', '628', '705', '706', '713', '724'].map(n => `${n}-hisui`), '37-alola', '38-alola'
  ],
  // Écarlate / Violet : les trois Pokédex de HOME (Paldea, Septentria, Myrtille) + formes régionales et légendaires du groupe « en plus » (src/games/sv/data.ts).
  sv: [
    ...JSON.parse(await readFile(join(ROOT, 'src', 'home', 'dexes.gen.json'), 'utf8')).dexes.find(d => d.id === 'sv').parts.flatMap(p => p.species).map(String),
    '128-paldea-combat', '128-paldea-blaze', '128-paldea-aqua', '194-paldea', '211-hisui',
    ...['27', '28', '37', '38', '50', '51', '74', '75', '76', '88', '89', '103'].map(n => `${n}-alola`), '79-galar', '80-galar', '199-galar',
    ...[144, 145, 146, 243, 244, 245, 249, 250, 380, 381, 382, 383, 384, 638, 639, 640, 643, 644, 646, 648, 791, 792, 800, 891, 896, 897].map(String)
  ],
  // Légendes Z-A : Pokédex d'Illumis et d'Extra Illumis + formes régionales du groupe « en plus » (src/games/za/data.ts).
  za: [
    ...JSON.parse(await readFile(join(ROOT, 'src', 'home', 'dexes.gen.json'), 'utf8')).dexes.find(d => d.id === 'za').parts.flatMap(p => p.species).map(String),
    '26-alola', '52-alola', '53-alola', '105-alola', '52-galar', '79-galar', '80-galar', '83-galar', '122-galar', '199-galar', '562-galar', '618-galar',
    '211-hisui', '705-hisui', '706-hisui', '713-hisui'
  ],
  // Ultra-Soleil / Ultra-Lune : Pokédex d'Alola (formes d'Alola) + le groupe « en plus » (src/games/usum/data.ts, encounters.gen.json).
  usum: await (async () => {
    const enc = JSON.parse(await readFile(join(ROOT, 'src', 'games', 'usum', 'encounters.gen.json'), 'utf8'));
    const main = enc.dex.map(n => (ALOLA.includes(`${n}-alola`) ? `${n}-alola` : String(n)));
    // Groupe « en plus » : tout le national ≤ 807 qui n'est pas dans le Pokédex d'Alola (sur-ensemble, quelques images de trop).
    const extra = Array.from({ length: 807 }, (_, i) => String(i + 1)).filter(k => !enc.dex.includes(Number(k)));
    return [...main, ...extra, '26', '103', '105'];
  })()
};

const gen = JSON.parse(await readFile(join(ROOT, 'src', 'home', 'pokemon.gen.json'), 'utf8'));
const keys = [...new Set(Object.values(SETS).flat())];
const iconOnly = Object.keys(gen.forms).filter(k => !keys.includes(k));

async function fetchCached(url, name) {
  const file = join(CACHE, name);
  if (existsSync(file)) return readFile(file);
  const res = await fetch(url);
  if (!res.ok) return null;
  const buf = Buffer.from(await res.arrayBuffer());
  await writeFile(file, buf);
  return buf;
}

for (const d of [CACHE, join(OUT, 'art'), join(OUT, 'art-shiny'), join(OUT, 'icon')]) await mkdir(d, { recursive: true });

const ok = [];
const icons = [];
const missing = [];
let i = 0;
async function one(k) {
  const art = gen.forms[k]?.art ?? Number.parseInt(k, 10);
  const normal = await fetchCached(`${BASE}/other/official-artwork/${art}.png`, `art-${art}.png`);
  const shiny = await fetchCached(`${BASE}/other/official-artwork/shiny/${art}.png`, `shiny-${art}.png`);
  const icon = await iconFor(art);
  if (!normal || !shiny || !icon) { missing.push(k); return; }
  const webp = img => sharp(img).resize(SIZE, SIZE, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } }).webp({ quality: 84, alphaQuality: 90 }).toBuffer();
  await writeFile(join(OUT, 'art', `${k}.webp`), await webp(normal));
  await writeFile(join(OUT, 'art-shiny', `${k}.webp`), await webp(shiny));
  await writeFile(join(OUT, 'icon', `${k}.png`), icon);
  ok.push(k);
  icons.push(k);
  if (++i % 25 === 0) console.log(`${i} / ${keys.length + iconOnly.length}`);
}
/** Icône de boîte Gen VII ; après la Gen VII, sprite de face rogné dans un cadre 40×30. */
async function iconFor(art) {
  const icon = await fetchCached(`${BASE}/versions/generation-vii/icons/${art}.png`, `icon-${art}.png`);
  if (icon) return icon;
  const front = await fetchCached(`${BASE}/${art}.png`, `front-${art}.png`);
  return front ? sharp(front).trim().resize(40, 30, { fit: 'contain', kernel: 'nearest', background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toBuffer() : null;
}
/** Icône seule (formes des autres jeux, pour le Pokédex national de HOME). */
async function iconOne(k) {
  const art = gen.forms[k]?.art ?? Number.parseInt(k, 10);
  const icon = await iconFor(art);
  if (!icon) { missing.push(k); return; }
  await writeFile(join(OUT, 'icon', `${k}.png`), icon);
  icons.push(k);
  if (++i % 25 === 0) console.log(`${i} / ${keys.length + iconOnly.length}`);
}
// 6 téléchargements en parallèle, pas plus (dépôt public).
const queue = [...keys];
await Promise.all(Array.from({ length: 6 }, async () => { while (queue.length) await one(queue.shift()); }));

const queue2 = [...iconOnly];
await Promise.all(Array.from({ length: 6 }, async () => { while (queue2.length) await iconOne(queue2.shift()); }));

const byDex = (a, b) => Number.parseInt(a, 10) - Number.parseInt(b, 10) || a.localeCompare(b);
ok.sort(byDex);
icons.sort(byDex);
await writeFile(MANIFEST, JSON.stringify({ art: ok, icon: icons }) + '\n');
console.log(`${ok.length} artworks et ${icons.length} icônes embarqués.` + (missing.length ? ` Manquantes (restent en ligne) : ${missing.join(', ')}` : ''));
