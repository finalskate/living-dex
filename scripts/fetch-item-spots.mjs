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

/**
 * Les objets suivis : ceux du plan du jeu, lus dans data.ts. `blocks` : objets
 * dont on prend les clés (Arceus : ITEM_WHERE, STONE_PM) ; `values` : objets dont
 * on prend les valeurs (Z-A : EN_ITEM, anglais → français).
 */
async function planItems(file, blocks = ['ITEM_WHERE', 'STONE_PM'], values = []) {
  const src = await readFile(join(ROOT, file), 'utf8');
  const names = new Set();
  for (const block of [...blocks, ...values]) {
    const m = src.match(new RegExp(`const ${block}[^=]*=\\s*{([\\s\\S]*?)\\n};`));
    if (!m) throw new Error(`${block} introuvable dans ${file}`);
    const re = values.includes(block) ? /:\s*'([^']+)'/g : /'([^']+)'\s*:/g;
    for (const k of m[1].matchAll(re)) names.add(k[1]);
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
  },
  // Z-A : les quartiers ont un tableau par arrondissement (`sub` : le titre de
  // section devient « Maurouge, 1er arrondissement »).
  za: {
    code: 'LPZA',
    data: 'src/games/za/data.ts',
    values: ['EN_ITEM'],
    sub: true,
    pages: {
      Maurouge: 'rougedistrict', Jaunemont: 'jaunedistrict', 'Beau-Vert': 'vertdistrict', Valcyan: 'bleudistrict', Rosavilliers: 'magentadistrict',
      ...Object.fromEntries(Array.from({ length: 20 }, (_, i) => [`Zone sauvage n° ${i + 1}`, `wildzone${i + 1}`])),
      "Égouts d'Illumis": 'egouts'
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
  .replace(/{{[Mm]ission\|S0*(\d+)[^}]*}}/g, 'mission secondaire $1')
  .replace(/{{[Mm]ission\|P0*(\d+)[^}]*}}/g, 'mission $1')
  .replace(/{{[Mm]ission\|E0*(\d+)[^}]*}}/g, 'mission extradimensionnelle $1')
  .replace(/{{[Mm]ission\|EX0*(\d+)[^}]*}}/g, 'mission secondaire EX-$1')
  .replace(/{{(?:Jeu|jeu)\|([^}|]*)[^}]*}}/g, '$1')
  .replace(/{{[^{}]*}}/g, '')
  .replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, '$1')
  .replace(/'''?/g, '').replace(/<br\s*\/?>/gi, ' ').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();

async function main() {
  for (const [game, conf] of Object.entries(GAMES)) {
    const wanted = await planItems(conf.data, conf.values ? [] : undefined, conf.values);
    const q = await api({ action: 'query', prop: 'revisions', rvprop: 'content', rvslots: 'main', redirects: '1', titles: Object.keys(conf.pages).join('|') });
    const spots = {};
    const files = new Set();
    for (const p of q.pages) {
      const text = p.revisions?.[0]?.slots?.main?.content;
      // Page pas encore écrite sur Poképédia (Z-A : Jaunemont) : on le dit, on continue.
      if (!text && p.missing && conf.sub) { console.log(`  page pas encore écrite sur Poképédia : ${p.title}`); continue; }
      if (!text) throw new Error(`page introuvable : ${p.title}`);
      // Lignes d'un tableau : séparées par « |- », trois cellules. Une cellule
      // « rowspan » (Z-A : même mission pour deux objets) vaut aussi pour les lignes suivantes.
      let span = { left: 0, how: '', img: undefined };
      let heading = '';
      let pending = null;
      for (const chunk of text.split(/\n\|-\s*\n/)) {
        // Un titre de section vaut pour les lignes qui le suivent : la ligne d'objet
        // de ce morceau (avant le titre) garde l'ancien.
        if (pending !== null) heading = pending;
        const heads = chunk.split('\n').filter(l => /^==[^=]|^===[^=]/.test(l));
        const last = heads[heads.length - 1];
        pending = last ? (/^===[^=]/.test(last) ? clean(last.replace(/=/g, '')) : '') : null;
        const row = chunk.split(/\n(?===)/)[0];
        const cells = row.split('\n').filter(l => l.startsWith('|') && !l.startsWith('|}') && !l.startsWith('|-')).map(l => l.slice(1).trim());
        const obj = cells.find(c => new RegExp(`{{Objet\\|[^}]*jeu=${conf.code}`).test(c));
        if (!obj) continue;
        const rest = cells.filter(c => c !== obj);
        const spanN = Math.max(0, ...rest.map(c => Number((c.match(/^rowspan="(\d+)"\s*\|/) || [])[1] || 0)));
        const noRowspan = (c) => c.replace(/^rowspan="\d+"\s*\|\s*/, '');
        let img = rest.map(c => noRowspan(c).match(/\[\[Fichier:([^\]|]+)/)).find(Boolean)?.[1].trim();
        let how = rest.filter(c => !/\[\[Fichier:/.test(c)).map(c => clean(noRowspan(c))).filter(Boolean).join(' ');
        if (!rest.length && span.left > 0) { how = span.how; img = span.img; }
        span = spanN > 1 ? { left: spanN - 1, how, img } : { ...span, left: rest.length ? 0 : span.left - 1 };
        const item = obj.match(/{{Objet\|([^}|]*)/)[1].trim();
        if (!wanted.has(item)) continue;
        const qty = clean(obj.replace(/{{Objet[^}]*}}/, '')).replace(/^×\s*/, '') || undefined;
        const place = conf.sub && heading && !/^Objets?$/.test(heading) ? `${p.title}, ${heading}` : p.title;
        (spots[item] ||= []).push({ place, zone: conf.pages[p.title], how, ...(qty ? { qty } : {}), ...(img ? { file: img } : {}) });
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
