/* ==========================================================================
 * fetch-events.mjs — Événements en cours et à venir → public/events.json
 * --------------------------------------------------------------------------
 * Sources (pages publiques, lues une fois par lancement ou par jour) :
 *   - Serebii, pages « Events » par année : distributions des jeux et de
 *     HOME (Pokémon, chromatique, dates, région, jeux, code ou Internet) ;
 *   - LeekDuck via ScrapedDuck (JSON public) : événements Pokémon GO.
 * On garde : Monde + Europe, ce qui n'est pas fini, et ce qui commence dans
 * les 4 prochains mois. Si une source échoue, on garde ses événements de la
 * fois précédente (et on le dit dans `sources`) : l'appli n'est jamais vide.
 *
 *   npm run events            (aussi lancé par le raccourci, et chaque jour
 *                              par .github/workflows/events.yml si hébergé)
 * ========================================================================== */

import { readFile, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'public', 'events.json');
const UA = { 'User-Agent': 'living-dex-events (personal offline Pokédex app)' };
const NOW = new Date();
const TODAY = NOW.toISOString().slice(0, 10);
const HORIZON = new Date(NOW.getTime() + 120 * 864e5).toISOString().slice(0, 10);

const GAMES_FR = [
  [/legends:? ?z-a|z-a/i, 'Légendes Z-A'], [/scarlet|violet/i, 'Écarlate / Violet'], [/sword|shield/i, 'Épée / Bouclier'],
  [/brilliant|shining/i, 'Diamant Étincelant / Perle Scintillante'], [/arceus/i, 'Légendes Arceus'],
  [/let'?s go/i, "Let's Go Pikachu / Évoli"], [/firered|leafgreen/i, 'Rouge Feu / Vert Feuille'],
  [/\bhome\b/i, 'Pokémon HOME'], [/champions/i, 'Pokémon Champions'], [/\bgo\b/i, 'Pokémon GO']
];
const METHOD_FR = [[/serial|code/i, 'Code'], [/internet|wi-?fi|online/i, 'Internet'], [/in-?life|local|store|event/i, 'Sur place'], [/password/i, 'Code']];
const MONTHS = { january: 1, february: 2, march: 3, april: 4, may: 5, june: 6, july: 7, august: 8, september: 9, october: 10, november: 11, december: 12 };
const REGION_SUFFIX = { a: 'alola', g: 'galar', h: 'hisui', p: 'paldea' };

const strip = s => s.replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&#039;|&#39;/g, "'").replace(/&eacute;/g, 'é').replace(/&#9733;/g, '★').replace(/\s+/g, ' ').trim();
function isoDate(s) {
  const t = strip(s).toLowerCase();
  if (!t || /no end|tba|tbd|unknown|\?/.test(t)) return null;
  let m = t.match(/(\d{1,2})(?:st|nd|rd|th)? (\w+) (\d{4})/);
  if (m && MONTHS[m[2]]) return `${m[3]}-${String(MONTHS[m[2]]).padStart(2, '0')}-${m[1].padStart(2, '0')}`;
  m = t.match(/(\w+) (\d{4})/);
  if (m && MONTHS[m[1]]) return `${m[2]}-${String(MONTHS[m[1]]).padStart(2, '0')}-01`;
  return null;
}
const hash = s => { let h = 0; for (const c of s) h = (h * 31 + c.charCodeAt(0)) | 0; return (h >>> 0).toString(36); };
const mapGames = s => [...new Set(s.split(/,|&|\//).map(x => x.trim()).filter(Boolean).map(x => GAMES_FR.find(([re]) => re.test(x))?.[1] || x))];

/* ----- Serebii ------------------------------------------------------------ */
async function serebiiYear(year) {
  const res = await fetch(`https://www.serebii.net/events/${year}.shtml`, { headers: UA });
  if (res.status === 404) return [];
  if (!res.ok) throw new Error(`Serebii ${year} : HTTP ${res.status}`);
  const html = new TextDecoder('latin1').decode(await res.arrayBuffer());
  const anchors = [...html.matchAll(/<a name="(global|america|japan|europe|korea|china|taiwan)"/gi)].map(m => ({ at: m.index, region: m[1].toLowerCase() }));
  const out = [];
  const blocks = html.split('<table class="eventpoke">').slice(1);
  let pos = html.indexOf('<table class="eventpoke">');
  for (const b of blocks) {
    const region = anchors.filter(a => a.at < pos).pop()?.region || 'global';
    pos += b.length + '<table class="eventpoke">'.length;
    if (region !== 'global' && region !== 'europe') continue;
    const label = strip(b.match(/<td class="label">([\s\S]*?)<\/td>/)?.[1] || '');
    const img = b.match(/<td class="pkmn">[\s\S]*?<img src="([^"]+)"/)?.[1] || '';
    const num = img.match(/\/(\d{1,4})(?:-([a-z]))?\.png/);
    const lvl = Number(strip(b.match(/Level (\d+)/)?.[1] || '')) || undefined;
    const cells = [...b.matchAll(/<td(?: [^>]*)?>([\s\S]*?)<\/td>/g)].map(m => strip(m[1]));
    const after = h => { const i = cells.findIndex(c => c === h); return i >= 0 ? cells[i] : ''; };
    const di = cells.indexOf('Description');
    const desc = di >= 0 ? cells[di + 3] || '' : '';
    const type = di >= 0 ? cells[di + 4] || '' : '';
    const loc = di >= 0 ? cells[di + 5] || '' : '';
    const si = cells.indexOf('Start Date');
    const start = si >= 0 ? isoDate(cells[si + 2] || '') : null;
    const end = si >= 0 ? isoDate(cells[si + 3] || '') : null;
    const gi = cells.indexOf('Games Available');
    const games = gi >= 0 ? mapGames(cells[gi + 1] || '') : [];
    void after;
    if (!num || !desc) continue;
    const n = Number(num[1]);
    const form = num[2] && REGION_SUFFIX[num[2]] ? `${n}-${REGION_SUFFIX[num[2]]}` : undefined;
    const code = desc.match(/code:\s*([A-Z0-9]{4,})/i)?.[1];
    out.push({
      id: 'sb-' + hash(`${desc}|${label}|${start}|${region}`),
      kind: games.length === 1 && games[0] === 'Pokémon HOME' ? 'home' : 'gift',
      title: desc.replace(/\s*-\s*Code:\s*[A-Z0-9]*\s*$/i, ''),
      en: label.replace(/[★♂♀/]/g, '').trim(),
      mons: [{ n, ...(form && { form }), ...(/\/shiny\//i.test(img) || /★/.test(label) ? { shiny: true } : {}), ...(lvl && { lvl }) }],
      games, start, end, method: METHOD_FR.find(([re]) => re.test(type))?.[1] || type, ...(code && { code }),
      region: region === 'europe' ? 'europe' : 'global',
      link: `https://www.serebii.net/events/${year}.shtml`
    });
  }
  return out;
}

/* ----- Pokémon GO (LeekDuck / ScrapedDuck) -------------------------------- */
const GO_TYPES = {
  'community-day': 'Journée Communauté', 'pokemon-spotlight-hour': 'Heure Vedette', 'raid-hour': 'Heure de Raids',
  'raid-day': 'Journée Raids', 'raid-battles': 'Raids', 'research': 'Études', 'event': 'Événement', 'go-battle-league': 'Ligue de Combat GO',
  'pokemon-go-fest': 'Pokémon GO Fest', 'season': 'Saison', 'max-mondays': 'Lundi Dynamax', 'research-breakthrough': 'Percée',
  'special-research': 'Étude spéciale', 'timed-research': 'Étude temporaire', 'live-event': 'Événement sur place', 'elite-raids': 'Raids d’élite'
};
const goNum = img => { const m = String(img || '').match(/pokemon_icon_(?:pm)?(\d{1,4})_/i) || String(img || '').match(/\bpm(\d{1,4})\b/i); return m ? Number(m[1]) : null; };
async function goEvents() {
  const res = await fetch('https://raw.githubusercontent.com/bigfoott/ScrapedDuck/data/events.json', { headers: UA });
  if (!res.ok) throw new Error(`ScrapedDuck : HTTP ${res.status}`);
  const list = await res.json();
  return list.map(e => {
    const x = e.extraData || {};
    const pools = [x.spotlight?.list, x.communityday?.spawns, x.communityday?.shinies, x.raidbattles?.bosses, x.breakthrough?.list, x.spawns].filter(Array.isArray).flat();
    const mons = [];
    for (const p of pools) {
      const n = goNum(p.image);
      if (n && !mons.some(m => m.n === n)) mons.push({ n, ...(p.canBeShiny && { shiny: true }) });
    }
    const day = s => s ? String(s).slice(0, 10) : null;
    return {
      id: 'go-' + e.eventID, kind: 'go', title: e.name, type: GO_TYPES[e.eventType] || e.heading,
      mons, games: ['Pokémon GO'], start: day(e.start), end: day(e.end), startAt: e.start || null, endAt: e.end || null,
      method: 'En jeu', region: 'global', link: e.link, ...(x.spotlight?.bonus && { note: x.spotlight.bonus }), ...(x.communityday?.bonuses?.length && { note: x.communityday.bonuses.map(b => b.text).join(' · ') })
    };
  });
}

/* ----- Assemblage ---------------------------------------------------------- */
const previous = existsSync(OUT) ? JSON.parse(await readFile(OUT, 'utf8')) : { events: [], sources: [] };
const sources = [];
async function source(id, name, fn) {
  try {
    const events = await fn();
    sources.push({ id, name, ok: true, at: NOW.toISOString(), n: events.length });
    return events;
  } catch (e) {
    const old = previous.sources?.find(s => s.id === id);
    sources.push({ id, name, ok: false, at: old?.at || null, error: String(e.message || e) });
    console.warn(`${name} : ${e.message || e} (on garde les données précédentes)`);
    return previous.events.filter(ev => ev.source === id);
  }
}
const year = NOW.getFullYear();
const serebii = await source('serebii', 'Serebii (jeux & HOME)', async () =>
  (await Promise.all([year - 1, year, year + 1].map(serebiiYear))).flat());
const go = await source('leekduck', 'LeekDuck (Pokémon GO)', goEvents);

const keep = e => (!e.end || e.end >= TODAY) && (!e.start || e.start <= HORIZON)
  // « Sans date de fin » : seulement si commencé il y a moins de 18 mois.
  && (e.end || !e.start || e.start >= new Date(NOW.getTime() - 540 * 864e5).toISOString().slice(0, 10));
const seen = new Set();
const events = [...serebii.map(e => ({ ...e, source: 'serebii' })), ...go.map(e => ({ ...e, source: 'leekduck' }))]
  .filter(keep).filter(e => !seen.has(e.id) && seen.add(e.id))
  .sort((a, b) => (a.start || '0').localeCompare(b.start || '0'));

await writeFile(OUT, JSON.stringify({ generated: NOW.toISOString(), sources, events }, null, 1) + '\n');
console.log(`OK : ${events.length} événements (${sources.map(s => `${s.name} ${s.ok ? '✓' : '✗'}`).join(', ')}) → ${OUT}`);
