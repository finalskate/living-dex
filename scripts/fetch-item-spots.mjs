/* ==========================================================================
 * fetch-item-spots.mjs — Où ramasser les objets du plan, avec la capture
 *                        d'écran de l'endroit → src/games/guides/<jeu>-items.gen.json
 * --------------------------------------------------------------------------
 * Source : Poképédia, pages des lieux (section « Objets » : tableau
 * {{Objet|Nom|jeu=…}} | comment l'avoir | [[Fichier:capture]]). Les images
 * restent sur Poképédia (affichées depuis leur site, avec crédit), elles ne
 * sont jamais copiées dans l'appli.
 *
 *   node scripts/fetch-item-spots.mjs            (npm run item-spots : tous les jeux)
 *   node scripts/fetch-item-spots.mjs xy oras    (seulement ces jeux)
 *
 * Objets suivis : ceux du plan du jeu (pierres et objets d'évolution), lus
 * dans son data.ts. Pages : `pages` (page → zone) ou, à défaut, une page par
 * zone de la carte (ZONE_DEFS : « Route 8 » → « Route 8 (Kalos) » ou
 * « Route 8 »). Pour un autre jeu : une entrée dans GAMES.
 * ========================================================================== */

import { readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const API = 'https://www.pokepedia.fr/api.php';
const UA = { 'User-Agent': 'living-dex-item-spots (personal offline Pokédex app)' };

/** Objets du plan : clés des blocs (« "Pierre Feu": … ») ou valeurs (Z-A : EN_ITEM). */
async function planItems(file, blocks, values = []) {
  const src = await readFile(join(ROOT, file), 'utf8');
  const names = new Set();
  for (const block of [...blocks, ...values]) {
    const m = src.match(new RegExp(`const ${block}\\b[^=]*=[^{]*{([\\s\\S]*?)\\n}\\)?;`));
    if (!m) throw new Error(`${block} introuvable dans ${file}`);
    const re = values.includes(block) ? /:\s*['"]([^'"]+)['"]/g : /(?:^|[{,])\s*['"]([^'"]+)['"]\s*:/gm;
    for (const k of m[1].matchAll(re)) names.add(k[1]);
  }
  return names;
}

/** Zones de la carte : nom affiché → id (ZONE_DEFS du data.ts). */
async function mapZones(file) {
  const src = await readFile(join(ROOT, file), 'utf8');
  const pairs = [
    ...[...src.matchAll(/id:\s*"([^"]+)",\s*name:\s*"([^"]+)"/g)].map(m => [m[2], m[1]]),
    // Écarlate / Violet : « southprovinceareaone: { name:"Zone Sud n° 1", … } ».
    ...[...src.matchAll(/^\s*(\w+):\s*{\s*name:\s*"([^"]+)"/gm)].map(m => [m[2], m[1]])
  ];
  return Object.fromEntries(pairs.map(([n, id]) => [n.replace(/’/g, "'"), id]));
}

/** Nom comparable : « Pierreplante » (2e génération) = « Pierre Plante ». */
const norm = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[\s'’-]/g, '').toLowerCase();

/*
 * codes   : jeux du modèle {{Objet|…|jeu=CODE}} retenus ;
 * only    : marques {{sup|…}} gardées (une ligne marquée d'une autre version est
 *           écartée ; sans marque, elle vaut pour toutes) ; la marque est notée
 *           dans `only` quand le jeu a plusieurs versions (Jaune / Rouge / Bleu) ;
 * regions : suffixes des pages homonymes (« Route 8 (Kalos) »).
 */
const KIT = ['ITEM_WHERE', 'STONES'];
const GAMES = {
  pla: {
    codes: ['LPA'], data: 'src/games/pla/data.ts', blocks: ['ITEM_WHERE', 'STONE_PM'],
    pages: {
      'Rusti-Cité': 'jubilifevillage',
      'Plaines Obsidiennes': 'obsidianfieldlands-toute',
      'Marais Carmin': 'crimsonmirelands-toute',
      'Côte Lazuli': 'cobaltcoastlands-toute',
      'Contrefort Couronné': 'coronethighlands-toute',
      'Terres Immaculées': 'alabastericelands-toute'
    }
  },
  // Z-A : les quartiers ont un tableau par arrondissement (titre de section →
  // « Maurouge, 1er arrondissement »).
  za: {
    codes: ['LPZA'], data: 'src/games/za/data.ts', blocks: [], values: ['EN_ITEM'],
    pages: {
      Maurouge: 'rougedistrict', Jaunemont: 'jaunedistrict', 'Beau-Vert': 'vertdistrict', Valcyan: 'bleudistrict', Rosavilliers: 'magentadistrict',
      ...Object.fromEntries(Array.from({ length: 20 }, (_, i) => [`Zone sauvage n° ${i + 1}`, `wildzone${i + 1}`])),
      "Égouts d'Illumis": 'egouts'
    }
  },
  vc1: { codes: ['RB', 'J', 'RBJ'], only: ['j', 'rb', 'r', 'b'], keepOnly: true, data: 'src/games/vc1/data.ts', blocks: ['STONES'], regions: ['Kanto'] },
  vc2: { codes: ['OA', 'C', 'OAC'], only: ['c'], data: 'src/games/vc2/data.ts', blocks: ['stones'], regions: ['Johto', 'Kanto'] },
  xy: { codes: ['XY'], data: 'src/games/xy/data.ts', blocks: KIT, regions: ['Kalos'] },
  oras: { codes: ['ROSA'], only: ['ro', 'sa'], keepOnly: true, data: 'src/games/oras/data.ts', blocks: KIT, regions: ['Hoenn'] },
  sm: { codes: ['SL', 'USUL'], only: ['sl'], heads: ['sl'], data: 'src/games/sm/data.ts', blocks: ['ITEM_WHERE', 'stones'], regions: ['Alola'] },
  usum: { codes: ['USUL'], only: ['usul'], heads: ['usul'], data: 'src/games/usum/data.ts', blocks: ['ITEM_WHERE', 'stones'], regions: ['Alola'] },
  bdsp: { codes: ['DEPS'], only: ['de', 'ps'], keepOnly: true, data: 'src/games/bdsp/data.ts', blocks: KIT, regions: ['Sinnoh'] },
  swsh: { codes: ['EB'], only: ['e', 'b'], keepOnly: true, data: 'src/games/swsh/data.ts', blocks: ['ITEM_WHERE', 'stonesFor'], regions: ['Galar'] },
  sv: { codes: ['EV'], only: ['e', 'v'], keepOnly: true, data: 'src/games/sv/data.ts', blocks: ['ITEM_WHERE', 'SHOP'], values: ['EN_ITEM'], regions: ['Paldea'] }
};

async function api(params) {
  const res = await fetch(`${API}?${new URLSearchParams({ format: 'json', formatversion: '2', ...params })}`, { headers: UA });
  if (!res.ok) throw new Error(`Poképédia ${res.status}`);
  const j = await res.json();
  if (!j.query) throw new Error(`réponse inattendue : ${JSON.stringify(j).slice(0, 200)}`);
  await new Promise(r => setTimeout(r, 300));
  return j.query;
}

/** Texte source de pages (50 par requête), redirections suivies : titre demandé → { title, text }. */
async function pagesText(titles) {
  const out = {};
  for (let i = 0; i < titles.length; i += 50) {
    const q = await api({ action: 'query', prop: 'revisions', rvprop: 'content', rvslots: 'main', redirects: '1', titles: titles.slice(i, i + 50).join('|') });
    const to = {};
    for (const r of [...(q.normalized || []), ...(q.redirects || [])]) to[r.from] = r.to;
    const byTitle = Object.fromEntries(q.pages.map(p => [p.title, p]));
    for (const t of titles.slice(i, i + 50)) {
      let x = t.replace(/_/g, ' ');
      for (let n = 0; n < 3 && to[x]; n++) x = to[x];
      const p = byTitle[x];
      out[t] = { title: x, text: p?.revisions?.[0]?.slots?.main?.content || '' };
    }
  }
  return out;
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
  .replace(/'''?/g, '').replace(/<br\s*\/?>/gi, ' ').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim()
  .replace(/^\.$/, '');

/** Titre de section qui n'est qu'un nom de version (« usul », « SL et USUL »). */
const VERSIONS = ['rb', 'j', 'oa', 'c', 'xy', 'rosa', 'sl', 'usul', 'deps', 'eb', 'ev'];
const isVersionHead = (h) => h.toLowerCase().split(/\s*(?:et|,|\/)\s*/).every(w => VERSIONS.includes(w));
/** Titres de section qui ne sont pas un endroit (génération, jeu, « Objets »). */
const notPlace = (h) => !h || isVersionHead(h) || /g[ée]n[ée]ration|^Objets?$|^Objets (fixes|ramassables|donnés)$|^Points lumineux$|^[A-Z0-9]{1,5}$|^Pokémon |^Version/.test(h);

/**
 * Lignes d'objets d'une page. Une ligne : cellules « | … » jusqu'au « |- ».
 * Une cellule « rowspan » vaut aussi pour les lignes suivantes ; l'en-tête
 * « ! Objets cachés… » qui précède dit si l'objet est caché.
 */
function rowsOf(text, conf) {
  const rows = [];
  const heads = [];
  let header = '';
  let cells = [];
  let inline = false;
  let span = { left: 0, how: '', img: undefined };
  const codeRe = new RegExp(`{{Objet\\|[^}]*jeu=(?:${conf.codes.join('|')})[|}]`);
  const heads_ok = conf.heads || conf.codes.map(c => c.toLowerCase());
  const flush = () => {
    const row = cells; const wasInline = inline;
    cells = []; inline = false;
    const noRowspan = (c) => c.replace(/^(?:(?:rowspan|style|colspan)=(?:"[^"]*"|\d+)\s*)+\|\s*/, '');
    const objCell = row.find(c => codeRe.test(c));
    // Plusieurs objets sur une ligne : simple liste (Écarlate / Violet « Objets fixes »), sans endroit.
    if (row.filter(c => codeRe.test(c)).length > 1) return;
    // Récompenses (Combats Inversés…), boutiques, Poké Loisir : pas un endroit.
    if (!objCell || wasInline || heads.some(h => /^Récompense|Boutique|Bonnes Affaires|Magasin|Objets trouvables|Poké Loisir/i.test(h || ''))) return;
    // Section propre à une version (Alola : « usul », « sl et usul ») : gardée si c'est la nôtre.
    const verHead = heads.find(h => h && isVersionHead(h));
    if (verHead && !verHead.toLowerCase().split(/\s*(?:et|,|\/)\s*/).some(w => heads_ok.includes(w))) return;
    const obj = noRowspan(objCell);
    const rest = row.filter(c => c !== objCell);
    const spanN = Math.max(0, ...rest.map(c => Number((c.match(/^rowspan="?(\d+)/) || [])[1] || 0)));
    let img = rest.map(c => noRowspan(c).match(/\[\[Fichier:([^\]|]+)/)).find(Boolean)?.[1].trim();
    // « — » : pas de capture.
    let how = rest.filter(c => !/^\s*\[\[Fichier:/.test(noRowspan(c))).map(c => clean(noRowspan(c)).replace(/^-\s*/, '').replace(/^—$/, '')).filter(Boolean).join(' ');
    // Texte en « rowspan » au-dessus : il vaut pour cette ligne (qui garde sa propre image).
    if (!how && span.left > 0) { how = span.how; img ||= span.img; span.left--; }
    else span = spanN > 1 ? { left: spanN - 1, how, img } : { left: 0, how: '', img: undefined };
    // Ni texte ni photo (objet caché sans précision) : rien à montrer.
    if (!how && !img) return;
    const sup = (obj.match(/{{sup\|([^}]*)}}/i) || [])[1]?.toLowerCase();
    if (sup && !(conf.only || []).includes(sup)) return;
    const sub = [...heads].reverse().find(h => h && !notPlace(h));
    // Écarlate / Violet : « Points lumineux » = objet tiré au hasard, avec son taux.
    if (heads.some(h => h === 'Points lumineux') && /^[\d,]+ ?%$/.test(how)) how = `Dans les points lumineux de la zone : objet tiré au hasard (${how.replace(/ ?%/, ' %')} de chances), il réapparaît.`;
    rows.push({
      item: obj.match(/{{Objet\|([^}|]*)/)[1].trim(),
      qty: clean(obj.replace(/{{Objet[^}]*}}/, '').replace(/{{sup\|[^}]*}}/gi, '')).replace(/^×\s*/, '') || undefined,
      how, img, sub,
      hidden: /cach/i.test(header) || undefined,
      only: conf.keepOnly && sup ? sup : undefined
    });
  };
  for (const line of text.split('\n')) {
    const h = line.match(/^(={2,6})\s*(.*?)\s*\1\s*$/);
    if (h) { flush(); const lv = h[1].length; heads.length = lv - 1; heads[lv - 2] = clean(h[2]); header = ''; span.left = 0; continue; }
    if (/^\s*\|-/.test(line) || /^\s*\|}/.test(line) || /^\s*{\|/.test(line)) { flush(); if (/^\s*\|}/.test(line)) { header = ''; span.left = 0; } continue; }
    if (/^\s*!/.test(line)) { flush(); header = clean(line.replace(/^\s*!\s*(?:[a-z]+="[^"]*"\s*)*\|?/, '')); continue; }
    if (/^\s*\|/.test(line)) {
      const parts = line.replace(/^\s*\|/, '').split('||');
      if (parts.length > 1) inline = true;
      cells.push(...parts.map(p => p.trim()));
    } else if (cells.length && line.trim()) cells[cells.length - 1] += ' ' + line.trim();
  }
  flush();
  return rows;
}

async function main() {
  const only = process.argv.slice(2);
  for (const [game, conf] of Object.entries(GAMES)) {
    if (only.length && !only.includes(game)) continue;
    const wanted = await planItems(conf.data, conf.blocks, conf.values);
    const byNorm = Object.fromEntries([...wanted].map(w => [norm(w), w]));

    // Pages à lire : la liste donnée, sinon une par zone de la carte.
    let pages = conf.pages;
    if (!pages) {
      const zones = await mapZones(conf.data);
      // « Route 204 (sud) » : une zone de la carte, mais une seule page « Route 204 ».
      const titlesOf = (n) => [...new Set([n, n.replace(/ \([^)]*\)$/, '')])].flatMap(b => [...conf.regions.map(r => `${b} (${r})`), b]);
      const got = await pagesText([...new Set(Object.keys(zones).flatMap(titlesOf))]);
      pages = {};
      const seen = new Set();
      for (const [name, zone] of Object.entries(zones)) {
        const hit = titlesOf(name).map(t => got[t]).find(p => p?.text && !/{{Homonymie/i.test(p.text));
        if (!hit) { console.log(`  pas de page pour la zone « ${name} »`); continue; }
        if (seen.has(hit.title)) continue;
        seen.add(hit.title);
        pages[hit.title] = zone;
      }
    }
    const texts = await pagesText(Object.keys(pages));
    const spots = {};
    const files = new Set();
    for (const [asked, zone] of Object.entries(pages)) {
      const { title, text } = texts[asked];
      // Page pas encore écrite sur Poképédia (Z-A : Jaunemont) : on le dit, on continue.
      if (!text) { console.log(`  page pas encore écrite sur Poképédia : ${asked}`); continue; }
      for (const r of rowsOf(text, conf)) {
        const item = byNorm[norm(r.item)];
        if (!item) continue;
        const place = r.sub ? `${title.replace(/ \([^)]*\)$/, '')}, ${r.sub}` : title.replace(/ \([^)]*\)$/, '');
        // Même ligne pour deux versions (Or/Argent et Cristal) : une seule fois.
        if ((spots[item] || []).some(s => s.place === place && s.how === r.how)) continue;
        (spots[item] ||= []).push({
          place, zone, how: r.how, page: undefined,
          ...(r.qty ? { qty: r.qty } : {}), ...(r.hidden ? { hidden: true } : {}), ...(r.only ? { only: r.only } : {}),
          ...(r.img ? { file: r.img } : {}),
          // Page homonyme (« Route 8 (Kalos) ») : son vrai titre, pour le lien.
          ...(title !== place.split(', ')[0] ? { pageTitle: title } : {})
        });
        if (r.img) files.add(r.img);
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
      delete s.page;
      if (s.file) {
        const u = url[s.file.replace(/_/g, ' ')] || url[s.file];
        if (u) { s.src = u; s.page = `https://www.pokepedia.fr/Fichier:${encodeURIComponent(s.file.replace(/ /g, '_'))}`; }
        delete s.file;
      }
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
