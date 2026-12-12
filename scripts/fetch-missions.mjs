/* ==========================================================================
 * fetch-missions.mjs — Missions principales et secondaires → src/games/missions.gen.json
 * --------------------------------------------------------------------------
 * Source : Poképédia, page des missions du jeu (tableaux « enroulé », un par
 * mission : Description, Confiée par, Objectif(s), Récompenses).
 * Rien n'est écrit de mémoire : si la page change de forme, le script
 * s'arrête et le dit.
 *
 *   node scripts/fetch-missions.mjs        (npm run missions)
 *
 * Pour ajouter un jeu (Z-A, ses DLC) : une entrée dans PAGES.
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
    expect: { main: 27, side: 122 }
  }
};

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
    .replace(/{{[^{}]*}}/g, '')
    .replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, '$1')
    .replace(/'''?/g, '')
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/<[^>]+>/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Cibles des liens d'une ligne (pour reconnaître objets et Pokémon). */
const links = (s) => [...s.matchAll(/\[\[(?!Fichier:)([^\]|]*)/g)].map(m => m[1].trim());

/** Lignes « * … » d'un champ. */
const bullets = (s) => s.split('\n').filter(l => /^\*/.test(l.trim())).map(l => l.replace(/^\s*\*+\s*/, ''));

function parse(text, conf) {
  const out = { main: [], side: [] };
  // Sections du niveau 2 (== … ==).
  const parts = text.split(/\n(?===[^=])/);
  for (const part of parts) {
    const head = (part.match(/^==\s*([^=]+?)\s*==/) || [])[1];
    const kind = head && conf.sections[head];
    if (!kind) continue;
    for (const m of part.matchAll(/! colspan="2" id="[^"]*" \| (\d+) : ([^\n]+)\n([\s\S]*?)\n\|}/g)) {
      const [, n, title, body] = m;
      // Champs : « ! Nom » puis « | valeur » (sur une ou plusieurs lignes).
      const fields = {};
      for (const f of body.replace(/^\|-\n/, '').split(/\n\|-\n/)) {
        const fm = f.match(/^!\s*(?:width="[^"]*"\s*\|\s*)?([^\n|]+?)\s*\n\|\s*(?:style="[^"]*"\s*\|)?([\s\S]*)$/);
        if (fm) fields[fm[1].trim()] = fm[2].trim();
      }
      const objectives = fields['Objectif'] ?? fields['Objectifs'];
      if (fields['Description'] === undefined || objectives === undefined) throw new Error(`${kind} ${n} « ${title} » : champs introuvables`);
      const rew = fields['Récompenses'] ?? '';
      const rewards = (bullets(rew).length ? bullets(rew) : [rew]).map(r => ({ text: clean(r), links: links(r) })).filter(r => r.text && !/^aucune$/i.test(r.text));
      out[kind].push({
        n: Number(n),
        title: clean(title),
        desc: clean(fields['Description']),
        giver: clean(fields['Confiée par'] ?? ''),
        objectives: (bullets(objectives).length ? bullets(objectives) : [objectives]).map(clean).filter(Boolean),        rewards
      });
    }
  }
  for (const k of ['main', 'side']) {
    if (out[k].length !== conf.expect[k]) throw new Error(`${k} : ${out[k].length} missions lues, ${conf.expect[k]} attendues`);
  }
  return out;
}

async function main() {
  const result = { source: 'Poképédia (pokepedia.fr), pages des missions', generated: new Date().toISOString().slice(0, 10), games: {} };
  for (const [game, conf] of Object.entries(PAGES)) {
    result.games[game] = { page: conf.page, ...parse(await raw(conf.page), conf) };
    console.log(`${game} : ${result.games[game].main.length} principales, ${result.games[game].side.length} secondaires`);
  }
  await writeFile(OUT, JSON.stringify(result, null, 1) + '\n');
  console.log('→', OUT);
}

main().catch(e => { console.error('Échec :', e.message); process.exit(1); });
