/* ==========================================================================
 * fetch-missions.mjs — Missions principales et secondaires → src/games/missions.gen.json
 * --------------------------------------------------------------------------
 * Source : Poképédia, page des missions du jeu (tableaux « enroulé », un par
 * mission : Description, Confiée par, Objectif(s), Récompenses).
 * Où trouver la personne qui confie une mission secondaire, et quand elle
 * apparaît : Pokébip (tableau « Localisation / Déblocage » de sa page des
 * missions). On ne reprend QUE ces deux faits courts, avec le lien : ses
 * textes (solutions) restent chez lui.
 * Rien n'est écrit de mémoire : si une page change de forme, le script
 * s'arrête et le dit.
 *
 *   node scripts/fetch-missions.mjs        (npm run missions)
 *
 * Pour ajouter un jeu : une entrée dans PAGES.
 * Z-A : la page donne aussi le lieu (« Lieu ») ; les missions secondaires EX
 * (EX-1…) sont rangées après les autres (n = exBase + 1…), et celles du DLC
 * (celles de la page Pokébip du DLC, et toutes les extradimensionnelles)
 * portent `dlc`.
 * ========================================================================== */

import { writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'src', 'games', 'missions.gen.json');
const API = 'https://www.pokepedia.fr/api.php';
const UA = { 'User-Agent': 'living-dex-missions (personal offline Pokédex app)' };

/** Jeu → page Poképédia, et titres de section → genre de mission. */
const PAGES = {
  pla: {
    page: 'Mission (Légendes Pokémon : Arceus)',
    sections: { 'Missions principales': 'main', 'Missions secondaires': 'side' },
    expect: { main: 27, side: 122 },
    where: ['https://www.pokebip.com/page/jeux-video/legendes-pokemon-arceus/missions-secondaires'],
    cols: { where: 1, unlock: 2 }
  },
  za: {
    page: 'Mission (Légendes Pokémon : Z-A)',
    sections: { 'Missions principales': 'main', 'Missions extradimensionnelles': 'extra', 'Missions secondaires': 'side' },
    expect: { main: 42, extra: 14, side: 203 },
    exBase: 200,
    where: ['https://www.pokebip.com/page/jeux-video/legendes-pokemon-z-a/missions-secondaires'],
    dlc: { megadimension: 'https://www.pokebip.com/page/jeux-video/legendes-pokemon-z-a/contenu-additionnel/missions-secondaires' },
    cols: { unlock: 3 }
  }
};

// Les infobulles de Pokébip (attribut title, avec du HTML dedans) sont ses conseils : on les retire.
const text = (h) => h.replace(/<span class="sr-only">[\s\S]*?<\/span>/g, '').replace(/\s(?:title|data-[a-z-]+)="[^"]*"/g, '').replace(/<br\s*\/?>/gi, ' ').replace(/<[^>]+>/g, '').replace(/&#0?39;/g, "'").replace(/&amp;/g, '&').replace(/&nbsp;/g, ' ').replace(/&quot;/g, '"').replace(/\s+/g, ' ').trim();

/**
 * Pokébip : n° de mission secondaire → { where?, unlock }. `cols` : colonnes du
 * lieu et du déblocage. N° « 12 », « 12. » ou « EX-1 » / « EX-01 » (→ exBase + 1).
 */
async function places(url, cols, exBase) {
  const res = await fetch(url, { headers: UA });
  if (!res.ok) throw new Error(`Pokébip ${res.status}`);
  const html = await res.text();
  const head = html.match(/<tr[^>]*>(?:<th[^>]*>N°<\/th>)?<th[^>]*>Mission<\/th><th[^>]*>Localisation<\/th><th[^>]*>Déblocage<\/th>/);
  if (!head) throw new Error('Pokébip : tableau des missions introuvable (colonnes Mission / Localisation / Déblocage)');
  const out = {};
  for (const row of html.slice(head.index).matchAll(/<tr[^>]*>((?:\s*<td[^>]*>[\s\S]*?<\/td>)+)\s*<\/tr>/g)) {
    const td = [...row[1].matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map(m => text(m[1]));
    const m = td[0]?.match(/^(?:(\d+)\.?|EX-0?(\d+))(?:\s|$)/);
    if (!m || td.length <= cols.unlock) continue;
    const n = m[1] ? Number(m[1]) : exBase + Number(m[2]);
    if (out[n]) continue;
    out[n] = { ...(cols.where !== undefined ? { where: td[cols.where] } : {}), unlock: td[cols.unlock] };
  }
  return out;
}

async function raw(title) {
  const url = `${API}?action=query&prop=revisions&rvprop=content&rvslots=main&redirects=1&format=json&formatversion=2&titles=${encodeURIComponent(title)}`;
  const res = await fetch(url, { headers: UA });
  if (!res.ok) throw new Error(`Poképédia ${res.status}`);
  const j = await res.json();
  const text = j.query?.pages?.[0]?.revisions?.[0]?.slots?.main?.content;
  if (!text) throw new Error(`page introuvable : ${title}`);
  return text;
}

/** Texte lisible : liens, gras, modèles simples, images retirées. */
function clean(s) {
  return s
    .replace(/\[\[Fichier:[^\]]*\]\]/g, '')
    .replace(/{{!}}/g, '|')
    .replace(/{{(?:Jeu|jeu|Abréviation)\|([^}|]*)[^}]*}}/g, '$1')
    // {{Objet|Eau Fraîche|nom=Eaux Fraîches|x=2|jeu=LPZA}} → « Eaux Fraîches × 2 »
    .replace(/{{Objet\|([^}|]*)([^}]*)}}/g, (_, it, opt) => {
      const nom = (opt.match(/\|nom=([^|}]*)/) || [])[1] || it, x = (opt.match(/\|x=(\d+)/) || [])[1];
      return x ? `${nom} × ${x}` : nom;
    })
    .replace(/{{P}}/g, '₽')
    .replace(/{{[^{}]*}}/g, '')
    .replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, '$1')
    .replace(/'''?/g, '')
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/<[^>]+>/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Cibles des liens d'une ligne (pour reconnaître objets et Pokémon). */
const links = (s) => [...s.matchAll(/\[\[(?!Fichier:)([^\]|]*)|{{Objet\|([^}|]*)/g)].map(m => (m[1] ?? m[2]).trim());

/** Lignes « * … » d'un champ. */
const bullets = (s) => s.split('\n').filter(l => /^\*/.test(l.trim())).map(l => l.replace(/^\s*\*+\s*/, ''));

function parse(text, conf) {
  const out = Object.fromEntries(Object.keys(conf.expect).map(k => [k, []]));
  // Sections du niveau 2 (== … ==).
  const parts = text.split(/\n(?===[^=])/);
  for (const part of parts) {
    const head = (part.match(/^==\s*([^=]+?)\s*==/) || [])[1];
    const kind = head && conf.sections[head];
    if (!kind) continue;
    for (const m of part.matchAll(/! colspan="2" id="[^"]*" \| (\d+|EX-\d+) : ([^\n]+)\n([\s\S]*?)\n\|}/g)) {
      const [, n, title, body] = m;
      // Champs : « ! Nom » puis « | valeur » (sur une ou plusieurs lignes).
      const fields = {};
      for (const f of body.replace(/^\|-\n/, '').split(/\n\|-\n/)) {
        const fm = f.match(/^!\s*(?:width="[^"]*"\s*\|\s*)?([^\n|]+?)\s*\n\|\s*(?:style="[^"]*"\s*\|)?([\s\S]*)$/);
        if (fm) fields[fm[1].trim()] = fm[2].trim();
      }
      const objectives = fields['Objectif'] ?? fields['Objectifs'];
      // Sans objectif (Z-A, n° 135 : un sondage), il reste la description et les récompenses.
      if (fields['Description'] === undefined || (objectives === undefined && fields['Récompenses'] === undefined)) throw new Error(`${kind} ${n} « ${title} » : champs introuvables`);
      const rew = fields['Récompenses'] ?? '';
      const rewards = (bullets(rew).length ? bullets(rew) : [rew]).map(r => ({ text: clean(r), links: links(r) })).filter(r => r.text && !/^aucune$/i.test(r.text));
      const ex = n.match(/^EX-(\d+)$/);
      out[kind].push({
        n: ex ? conf.exBase + Number(ex[1]) : Number(n),
        ...(ex ? { tag: n } : {}),
        ...(kind === 'extra' && conf.dlc ? { dlc: Object.keys(conf.dlc)[0] } : {}),
        title: clean(title),
        desc: clean(fields['Description']),
        giver: clean(fields['Confiée par'] ?? ''),
        ...(fields['Lieu'] ? { where: clean(fields['Lieu']) } : {}),
        objectives: objectives === undefined ? [] : (bullets(objectives).length ? bullets(objectives) : [objectives]).map(clean).filter(Boolean),
        rewards
      });
    }
  }
  for (const k of Object.keys(conf.expect)) {
    if (out[k].length !== conf.expect[k]) throw new Error(`${k} : ${out[k].length} missions lues, ${conf.expect[k]} attendues`);
  }
  return out;
}

async function main() {
  const result = { source: 'Poképédia (pokepedia.fr), pages des missions ; lieux et déblocage : Pokébip (pokebip.com)', generated: new Date().toISOString().slice(0, 10), games: {} };
  for (const [game, conf] of Object.entries(PAGES)) {
    result.games[game] = { page: conf.page, ...parse(await raw(conf.page), conf) };
    const g = result.games[game];
    if (conf.where) {
      const p = {};
      for (const url of conf.where) Object.assign(p, await places(url, conf.cols, conf.exBase));
      for (const [dlc, url] of Object.entries(conf.dlc || {})) {
        const d = await places(url, conf.cols, conf.exBase);
        for (const n of Object.keys(d)) d[n].dlc = dlc;
        Object.assign(p, d);
      }
      g.where = conf.where[0];
      if (conf.dlc) g.whereDlc = Object.values(conf.dlc)[0];
      const miss = g.side.filter(m => !p[m.n]).map(m => m.tag || m.n);
      if (miss.length) throw new Error(`Pokébip : missions sans déblocage : ${miss.join(', ')}`);
      // Le lieu de Poképédia (plus précis) l'emporte s'il y en a un.
      g.side.forEach(m => Object.assign(m, { ...p[m.n], ...(m.where ? { where: m.where } : {}) }));
    }
    console.log(`${game} : ${Object.keys(conf.expect).map(k => `${g[k].length} ${k}`).join(', ')}`);
  }
  await writeFile(OUT, JSON.stringify(result, null, 1) + '\n');
  console.log('→', OUT);
}

main().catch(e => { console.error('Échec :', e.message); process.exit(1); });
