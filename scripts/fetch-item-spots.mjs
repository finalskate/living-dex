/* ==========================================================================
 * fetch-item-spots.mjs — Où ramasser les objets du plan, avec la capture
 *                        d'écran de l'endroit → src/games/guides/<jeu>-items.gen.json
 * --------------------------------------------------------------------------
 * Source : Poképédia, pages des lieux (section « Objets » : tableau
 * {{Objet|Nom|jeu=…}} | comment l'avoir | [[Fichier:capture]]). Les images
 * restent sur Poképédia (affichées depuis leur site, avec crédit), elles ne
 * sont jamais copiées dans l'appli.
 *
 *   node scripts/fetch-item-spots.mjs      (npm run item-spots)
 *
 * Pour un autre jeu : une entrée dans GAMES (code du jeu, pages, objets).
 * ========================================================================== */

import { readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const API = 'https://www.pokepedia.fr/api.php';
const UA = { 'User-Agent': 'living-dex-item-spots (personal offline Pokédex app)' };

/** Les objets suivis : ceux du plan du jeu (clés de ITEM_WHERE et STONE_PM dans data.ts). */
async function planItems(file) {
  const src = await readFile(join(ROOT, file), 'utf8');
  const names = new Set();
  for (const block of ['ITEM_WHERE', 'STONE_PM']) {
    const m = src.match(new RegExp(`const ${block}[^=]*=\\s*{([\\s\\S]*?)\\n};`));
    if (!m) throw new Error(`${block} introuvable dans ${file}`);
    for (const k of m[1].matchAll(/'([^']+)'\s*:/g)) names.add(k[1]);
  }
  return names;
}

const GAMES = {
  pla: {
    code: 'LPA',
    data: 'src/games/pla/data.ts',
    /** Page Poképédia → zone de l'appli. */
    pages: {
      'Rusti-Cité': 'jubilifevillage',
      'Plaines Obsidiennes': 'obsidianfieldlands-toute',
      'Marais Carmin': 'crimsonmirelands-toute',
      'Côte Lazuli': 'cobaltcoastlands-toute',
      'Contrefort Couronné': 'coronethighlands-toute',
      'Terres Immaculées': 'alabastericelands-toute'
    }
  }
};

async function api(params) {
  const res = await fetch(`${API}?${new URLSearchParams({ format: 'json', formatversion: '2', ...params })}`, { headers: UA });
  if (!res.ok) throw new Error(`Poképédia ${res.status}`);
  const j = await res.json();
  if (!j.query) throw new Error(`réponse inattendue : ${JSON.stringify(j).slice(0, 200)}`);
  await new Promise(r => setTimeout(r, 300));
  return j.query;
}

const clean = (s) => s
  .replace(/{{Objet\|([^}|]*)[^}]*}}/g, '$1')
  .replace(/{{Mission\|S0*(\d+)[^}]*}}/g, 'mission secondaire $1')
  .replace(/{{Mission\|P0*(\d+)[^}]*}}/g, 'mission $1')
  .replace(/{{(?:Jeu|jeu)\|([^}|]*)[^}]*}}/g, '$1')
  .replace(/{{[^{}]*}}/g, '')
  .replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, '$1')
  .replace(/'''?/g, '').replace(/<br\s*\/?>/gi, ' ').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();

async function main() {
  for (const [game, conf] of Object.entries(GAMES)) {
    const wanted = await planItems(conf.data);
    const q = await api({ action: 'query', prop: 'revisions', rvprop: 'content', rvslots: 'main', redirects: '1', titles: Object.keys(conf.pages).join('|') });
    const spots = {};
    const files = new Set();
    for (const p of q.pages) {
      const text = p.revisions?.[0]?.slots?.main?.content;
      if (!text) throw new Error(`page introuvable : ${p.title}`);
      // Lignes d'un tableau : séparées par « |- », trois cellules.
      for (const row of text.split(/\n\|-\s*\n/)) {
        const cells = row.split('\n').filter(l => l.startsWith('|') && !l.startsWith('|}') && !l.startsWith('|-')).map(l => l.slice(1).trim());
        const obj = cells.find(c => new RegExp(`{{Objet\\|[^}]*jeu=${conf.code}`).test(c));
        if (!obj) continue;
        const item = obj.match(/{{Objet\|([^}|]*)/)[1].trim();
        if (!wanted.has(item)) continue;
        const img = cells.map(c => c.match(/\[\[Fichier:([^\]|]+)/)).find(Boolean)?.[1].trim();
        const how = cells.filter(c => c !== obj && !/\[\[Fichier:/.test(c)).map(clean).filter(Boolean).join(' ');
        const qty = clean(obj.replace(/{{Objet[^}]*}}/, '')).replace(/^×\s*/, '') || undefined;
        (spots[item] ||= []).push({ place: p.title, zone: conf.pages[p.title], how, ...(qty ? { qty } : {}), ...(img ? { file: img } : {}) });
        if (img) files.add(img);
      }
    }
    // Adresse de chaque image (chemin « a/ab » de Poképédia).
    const url = {};
    const list = [...files];
    for (let i = 0; i < list.length; i += 50) {
      const r = await api({ action: 'query', prop: 'imageinfo', iiprop: 'url', titles: list.slice(i, i + 50).map(f => `Fichier:${f}`).join('|') });
      for (const p of r.pages) if (p.imageinfo?.[0]?.url) url[p.title.replace(/^Fichier:/, '')] = p.imageinfo[0].url;
    }
    for (const arr of Object.values(spots)) for (const s of arr) {
      if (!s.file) continue;
      const u = url[s.file.replace(/_/g, ' ')] || url[s.file];
      if (u) { s.src = u; s.page = `https://www.pokepedia.fr/Fichier:${encodeURIComponent(s.file.replace(/ /g, '_'))}`; }
      delete s.file;
    }
    const out = join(ROOT, 'src', 'games', 'guides', `${game}-items.gen.json`);
    await writeFile(out, JSON.stringify({ source: 'Poképédia (pokepedia.fr), pages des lieux', generated: new Date().toISOString().slice(0, 10), spots }, null, 1) + '\n');
    const n = Object.values(spots).reduce((a, b) => a + b.length, 0);
    console.log(`${game} : ${Object.keys(spots).length} objets du plan, ${n} endroits, ${Object.keys(url).length} images → ${out}`);
    const missingImg = Object.values(spots).flat().filter(s => !s.src).length;
    if (missingImg) console.log(`  (${missingImg} endroits sans image)`);
    const none = [...wanted].filter(w => !spots[w]);
    if (none.length) console.log(`  pas d'endroit noté pour : ${none.join(', ')}`);
  }
}

main().catch(e => { console.error('Échec :', e.message); process.exit(1); });
