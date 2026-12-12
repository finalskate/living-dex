/* ==========================================================================
 * fetch-battles.mjs — Grands combats (arènes, Conseil 4, Maître) → src/games/battles.gen.json
 * --------------------------------------------------------------------------
 * Source : Poképédia (wikitext des pages de personnages, modèle
 * « Tableau Dresseur ») : Pokémon, niveaux, types DU JEU (forme Méga, Alola…)
 * et attaques. Le type de chaque attaque vient de sa page Poképédia.
 * Rien n'est écrit de mémoire : si une page change de forme, le script
 * s'arrête et le dit, plutôt que d'inventer.
 *
 *   node scripts/fetch-battles.mjs
 *
 * Pour ajouter un jeu : une entrée dans BATTLES (page, section, jalon, zone).
 * ========================================================================== */

import { writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'src', 'games', 'battles.gen.json');
const API = 'https://www.pokepedia.fr/api.php';
const UA = { 'User-Agent': 'living-dex-battles (personal offline Pokédex app)' };

/** Code du jeu dans « Tableau Dresseur » (jeu=…) et combats à garder.
 *  `section` : texte du titre de section juste avant le tableau (sinon le 1er
 *  tableau du jeu sur la page, c'est-à-dire avant « Revanche »).
 *  `milestone` : jalon de l'appli que ce combat permet de cocher (ou qu'il précède).
 *  `zone` : où il a lieu (zone de l'appli).
 *  Sans `section`, on prend aussi la « Revanche » (équipe plus forte, après la Ligue).
 *  `cond` : texte du champ « condition » du tableau (« Mission principale 7 ») ;
 *  `all` : garder tous les tableaux trouvés (combat en plusieurs phases) ;
 *  `mission` : mission de l'appli (« p7 », « s89 ») où proposer ce combat ;
 *  `name` : nom affiché (« Aurel / Lucia » : le rival dépend du héros). */
const BATTLES = {
  pla: {
    code: 'LPA',
    versions: {},
    list: [
      { id: 'aurel-5', page: 'Aurel', name: 'Aurel / Lucia', cond: 'Mission principale 5', role: 'Rival, Corps des Chercheurs', milestone: 'kleavor', zone: 'jubilifevillage', mission: 'p5' },
      { id: 'nacchara-7', page: 'Nacchara', cond: 'Mission principale 7', role: 'Cheffe du Clan Perle', milestone: 'kleavor', zone: 'grandtreearena', mission: 'p7' },
      { id: 'aurel-8', page: 'Aurel', name: 'Aurel / Lucia', cond: 'Mission principale 8', role: 'Rival, Corps des Chercheurs', milestone: 'lilligant', zone: 'jubilifevillage', mission: 'p8' },
      { id: 'percupio-8', page: 'Percupio', cond: 'Mission principale 8', role: 'Marchand ambulant', milestone: 'lilligant', zone: 'solaceonruins', mission: 'p8' },
      { id: 'nacchara-10', page: 'Nacchara', cond: 'Mission principale 10', role: 'Cheffe du Clan Perle', milestone: 'arcanin', zone: 'beachsidecamp', mission: 'p10' },
      { id: 'adamantin-11', page: 'Adamantin', cond: 'Mission principale 11', role: 'Chef du Clan Diamant', milestone: 'electrode', zone: 'jubilifevillage', mission: 'p11' },
      { id: 'chammal-11', page: 'Chammal', cond: 'Mission principale 11', role: 'Gardien', milestone: 'electrode', mission: 'p11' },
      { id: 'aurel-12', page: 'Aurel', name: 'Aurel / Lucia', cond: 'Mission principale 12', role: 'Rival, Corps des Chercheurs', milestone: 'seracrawl', zone: 'jubilifevillage', mission: 'p12' },
      { id: 'cormier-17', page: 'Cormier', cond: 'Mission principale 17', role: 'Dirigeant du Groupe Galaxie', milestone: 'fin', zone: 'templeofsinnoh', mission: 'p17' },
      { id: 'cormier-25', page: 'Cormier', cond: 'Mission principale 25', role: 'Dirigeant du Groupe Galaxie', milestone: 'volo', mission: 'p25' },
      { id: 'percupio-fin', page: 'Percupio', name: 'Percupio', section: 'Temple de Sinnoh', all: true, role: 'Percupio, puis Giratina', milestone: 'volo', zone: 'templeofsinnoh', mission: 'p26' },
      { id: 'adamantin-89', page: 'Adamantin', cond: 'Mission secondaire 89', role: 'Chef du Clan Diamant', zone: 'lakevalor', mission: 's89' },
      { id: 'nacchara-90', page: 'Nacchara', cond: 'Mission secondaire 90', role: 'Cheffe du Clan Perle', zone: 'pearlsettlement', mission: 's90' },
      { id: 'adamantin-106', page: 'Adamantin', cond: 'Mission secondaire 106', role: 'Chef du Clan Diamant', mission: 's106' },
      { id: 'nacchara-107', page: 'Nacchara', cond: 'Mission secondaire 107', role: 'Cheffe du Clan Perle', zone: 'diamondsettlement', mission: 's107' }
    ]
  },
  lgpe: {
    code: 'LGPE',
    versions: { lgp: 'pikachu', lge: 'evoli' },
    list: [
      { id: 'pierre', page: 'Pierre (Kanto)', role: 'Champion d’Arène', milestone: 'roche', zone: 'argenta' },
      { id: 'ondine', page: 'Ondine', role: 'Championne d’Arène', milestone: 'cascade', zone: 'azuria' },
      { id: 'major-bob', page: 'Major Bob', role: 'Champion d’Arène', milestone: 'foudre', zone: 'carmin' },
      { id: 'erika', page: 'Erika', role: 'Championne d’Arène', milestone: 'prisme', zone: 'celadopole' },
      { id: 'giovanni-repaire', page: 'Giovanni', section: 'Repaire Rocket', role: 'Chef de la Team Rocket', milestone: 'envol', zone: 'celadopole' },
      { id: 'giovanni-sylphe', page: 'Giovanni', section: 'Safrania', role: 'Chef de la Team Rocket (Sylphe SARL)', milestone: 'sylphe', zone: 'safrania' },
      { id: 'koga', page: 'Koga', role: 'Champion d’Arène', milestone: 'terre', zone: 'parmanie' },
      { id: 'morgane', page: 'Morgane', role: 'Championne d’Arène', milestone: 'terre', zone: 'safrania' },
      { id: 'auguste', page: 'Auguste', role: 'Champion d’Arène', milestone: 'terre', zone: 'cramoisile' },
      { id: 'giovanni', page: 'Giovanni', section: 'Jadielle', role: 'Champion d’Arène', milestone: 'terre', zone: 'jadielle' },
      { id: 'olga', page: 'Olga (Conseil 4)', role: 'Conseil 4 (1)', milestone: 'ligue', zone: 'plateau-indigo' },
      { id: 'aldo', page: 'Aldo', role: 'Conseil 4 (2)', milestone: 'ligue', zone: 'plateau-indigo' },
      { id: 'agatha', page: 'Agatha (Conseil 4)', role: 'Conseil 4 (3)', milestone: 'ligue', zone: 'plateau-indigo' },
      { id: 'peter', page: 'Peter', role: 'Conseil 4 (4)', milestone: 'ligue', zone: 'plateau-indigo' },
      { id: 'trace', page: 'Trace', section: 'Plateau Indigo', role: 'Maître de la Ligue', milestone: 'ligue', zone: 'plateau-indigo' }
    ]
  }
};

const TYPE_ID = {
  normal: 'normal', feu: 'feu', eau: 'eau', plante: 'plante', 'électrik': 'electrik', glace: 'glace',
  combat: 'combat', poison: 'poison', sol: 'sol', vol: 'vol', psy: 'psy', insecte: 'insecte',
  roche: 'roche', spectre: 'spectre', dragon: 'dragon', 'ténèbres': 'tenebres', acier: 'acier', 'fée': 'fee'
};
const typeId = (t) => {
  const id = TYPE_ID[(t || '').trim().toLowerCase()];
  if (!id) throw new Error(`type inconnu : « ${t} »`);
  return id;
};

/** Contenu de plusieurs pages (redirections suivies), 50 par requête. */
async function pages(titles) {
  const out = {};
  for (let i = 0; i < titles.length; i += 50) {
    const batch = titles.slice(i, i + 50);
    const bad = batch.filter(t => t.includes("|")); if (bad.length) throw new Error(`titre invalide : ${bad.join(" ; ")}`);
    const url = `${API}?action=query&prop=revisions&rvprop=content&rvslots=main&redirects=1&format=json&formatversion=2&titles=${encodeURIComponent(batch.join('|'))}`;
    const res = await fetch(url, { headers: UA });
    if (!res.ok) throw new Error(`Poképédia ${res.status}`);
    const j = await res.json();
    if (!j.query) throw new Error(`réponse inattendue : ${JSON.stringify(j).slice(0, 300)}`);
    const norm = Object.fromEntries((j.query.normalized || []).map(n => [n.from, n.to]));
    const red = Object.fromEntries((j.query.redirects || []).map(r => [r.from, r.to]));
    const byTitle = Object.fromEntries((j.query.pages || []).map(p => [p.title, p.revisions?.[0]?.slots?.main?.content]));
    for (const t of batch) {
      const n = norm[t] ?? t;
      out[t] = byTitle[red[n] ?? n];
    }
    await new Promise(r => setTimeout(r, 300));
  }
  return out;
}

/** Tableaux « Tableau Dresseur » d'un jeu, avec le titre de section qui les précède. */
function tables(text, code) {
  const out = [];
  const re = /{{Tableau Dresseur([\s\S]*?)\n}}/g;
  let m;
  while ((m = re.exec(text))) {
    const body = m[1];
    const field = (k) => { const x = body.match(new RegExp(`\\|\\s*${k}\\s*=([^\\n]*)`)); return x ? x[1].trim() : ''; };
    if (field('jeu').toUpperCase() !== code) continue;
    const heads = text.slice(0, m.index).split('\n').filter(l => /^=+[^=]/.test(l));
    out.push({ field, section: heads[heads.length - 1] || '' });
  }
  return out;
}

const clean = (s) => s.replace(/{{!}}/g, '|').replace(/<br\s*\/?>/gi, ' ').replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, '$1').replace(/'''?/g, '').replace(/\s+/g, ' ').trim();

async function main() {
  const result = { source: 'Poképédia (pokepedia.fr), modèle « Tableau Dresseur »', generated: new Date().toISOString().slice(0, 10), games: {} };
  for (const [game, conf] of Object.entries(BATTLES)) {
    const txt = await pages([...new Set(conf.list.map(b => b.page))]);
    const battles = [];
    const moves = new Set();
    /** Page Poképédia de chaque attaque (nom affiché → page). */
    const pageOf = {};
    for (const b of conf.list) {
      const t = txt[b.page];
      if (!t) throw new Error(`page introuvable : ${b.page}`);
      const all = tables(t, conf.code);
      const picked = b.cond || b.section;
      let found = b.cond ? all.filter(x => x.field('condition').replace(/[«»"]/g, '').includes(b.cond))
        : b.section ? all.filter(x => x.section.includes(b.section)) : all.slice(0, 1);
      if (b.cond) found = found.slice(0, 1);
      // Revanche (après la Ligue) : le 1er tableau sous un titre « Revanche ».
      const again = picked ? [] : all.filter(x => /revanche/i.test(x.section)).slice(0, 1).map(x => ({ ...x, rematch: true }));
      // Deux tableaux pour un même combat = un par version (condition lgp / lge), sauf combat en plusieurs phases.
      if (b.section && !b.all) found = found.filter((x, i, a) => x.field('type-condition') ? a.findIndex(y => y.field('type-condition') === x.field('type-condition')) === i : i === 0);
      if (!found.length) throw new Error(`aucun tableau ${conf.code} pour ${b.id} (${b.page}${picked ? ' / ' + picked : ''})`);
      for (const f of [...found, ...again]) {
        const team = [];
        for (let n = 1; n <= 6; n++) {
          const name = f.field(`p${n}-nom`);
          if (!name) continue;
          // Une attaque peut être un lien vers une autre page : [[Vol (capacité)|Vol]].
          const mv = [1, 2, 3, 4].map(c => f.field(`p${n}-capacité${c}`)).filter(Boolean).map(raw => {
            // Le modèle fait lui-même le lien : « Vol (capacité){{!}}Vol » = page | nom affiché.
            const [page, label] = raw.replace(/{{!}}/g, '|').replace(/^\[\[|\]\]$/g, '').split('|');
            const name = clean(label ?? page);
            pageOf[name] = clean(page);
            return name;
          });
          mv.forEach(x => moves.add(x));
          team.push({
            name: clean(name),
            form: f.field(`p${n}-forme`) || undefined,
            level: Number(f.field(`p${n}-niveau`)) || undefined,
            types: [f.field(`p${n}-type1`), f.field(`p${n}-type2`)].filter(Boolean).map(typeId),
            moves: mv
          });
        }
        if (!team.length) throw new Error(`équipe vide pour ${b.id}`);
        const cond = f.field('type-condition');
        // Combat en plusieurs phases : la phase dans le nom (« Percupio · Seconde phase »).
        const phase = b.all && found.length > 1 ? clean(f.field('condition')) : '';
        battles.push({
          id: b.id, name: (b.name || clean(f.field('d-nom')).replace(/ (du|de la|le|la) .*$/, '')) + (phase ? ` · ${phase}` : ''), role: b.role,
          ...(b.milestone ? { milestone: b.milestone } : {}), ...(b.zone ? { zone: b.zone } : {}), ...(b.mission ? { mission: b.mission } : {}),
          version: cond ? conf.versions[cond] : undefined,
          ...(f.rematch ? { rematch: true } : {}), team
        });
      }
    }
    // Types des attaques (page de chaque attaque).
    const mt = await pages([...new Set(Object.values(pageOf))]);
    const moveType = {};
    /** Attaques de statut (Abri, Mur Lumière…) : pas de dégâts, pas une menace de type. */
    const status = new Set();
    for (const mvName of moves) {
      const page = mt[pageOf[mvName]];
      const ty = page?.match(/\|\s*type\s*=\s*([^\n|]*)/);
      const cat = page?.match(/\|\s*catégorie\s*=\s*([^\n|]*)/);
      if (!ty || !cat) throw new Error(`type ou catégorie introuvable pour l'attaque « ${mvName} »`);
      moveType[mvName] = typeId(ty[1]);
      if (/statut/i.test(cat[1])) status.add(mvName);
    }
    battles.forEach(b => b.team.forEach(p => {
      p.moves = p.moves.map(name => ({ name, type: moveType[name], ...(status.has(name) ? { status: true } : {}) }));
    }));
    result.games[game] = battles;
    console.log(`${game} : ${battles.length} combats, ${moves.size} attaques`);
  }
  await writeFile(OUT, JSON.stringify(result, null, 1) + '\n');
  console.log('→', OUT);
}

main().catch(e => { console.error('Échec :', e.message); process.exit(1); });
