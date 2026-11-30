/* ==========================================================================
 * games/za/data.ts — Légendes Pokémon : Z-A (Switch, 2025) et son DLC
 * Méga-Dimension (Extra Illumis)
 * --------------------------------------------------------------------------
 * Données seulement. `zaData(dlc)` assemble le module lu par le moteur commun.
 *
 * Particularités : une seule version, tout se passe dans Illumis. Pas de
 * reproduction. Les Pokémon sauvages vivent dans 20 zones sauvages (ouvertes
 * par les missions principales) et dans les rues / sur les toits des cinq
 * quartiers. Le DLC ouvre des failles vers Extra Illumis : des « dimensions
 * sauvages » d'un type (ou deux) et d'un rang (1 à 5 étoiles), au hasard ;
 * on y entre avec un Donut d'Anya.
 *
 * Sources (30/11/2026) :
 *   - Rencontres : Serebii Pokéarth Lumiose City (scripts/fetch-za.mjs →
 *     encounters.gen.json) : tables de chaque point d'apparition et Alphas
 *     garantis, pages des zones sauvages, dimensions sauvages d'Extra Illumis
 *     par type et étoiles, Pokémon du jour / de la nuit, objets.
 *   - Noms français (zones sauvages, quartiers, rues, missions, dons) :
 *     Poképédia (Illumis, Zone sauvage, Extra Illumis, Mission (Légendes
 *     Pokémon : Z-A)).
 *   - Évolutions : PokéAPI (scripts/fetch-evos.mjs za legends-za 1025).
 *   - Légendaires, dons, échanges : Serebii (Legendary, Gift Pokémon,
 *     In-Game Trades).
 *   - Réponses Gemini (guide du 30/11/2026, d'après Pokébip, Poképédia,
 *     Dexerto…) : rangs des failles par mission extradimensionnelle, début
 *     du DLC après la mission 38, missions 22 / 27 / 108 / 122, prix des
 *     fossiles, Zone sauvage n° 20 après le générique, Enfer Embrasé,
 *     Diancite / Mewtwoïtes toujours en ligne, code d'échange à 8 chiffres.
 *   - HOME : Volcanion chromatique (Pokédex d'Illumis, des Méga-Évolutions et
 *     d'Extra Illumis complets dans HOME ; Nintendo Life, avril 2026).
 * ========================================================================== */

import gen from './encounters.gen.json';
import evos from './evolutions.gen.json';
import dexes from '../../home/dexes.gen.json';
import { FORMS, keyByName, nameOf, type FormKey } from '../../home/forms';
import type { Encounter, Evolution, GameData, Link, Milestone, Stone, Zone } from '../types';

export type ZaDlc = 'megadimension';
/** [niv. min, niv. max, rareté max %, chance d'Alpha max %, Alpha seulement (1/0)] */
type Pack = [number, number, number, number, number];
/** Comme Pack + nombre de points d'apparition du quartier. */
type Spot = [number, number, number, number, number, number];
interface AreaGen {
  name: string; mons: Record<FormKey, Pack>; pos: [number, number] | null; points: number;
  alpha: Record<FormKey, [number, number]>; wz?: boolean; spots?: Record<FormKey, Spot>;
}
interface ItemGen { places: [string, string][]; missions: string[]; shops: string[]; other: string }
interface Gen {
  areas: Record<string, AreaGen>; hyperspace: Record<FormKey, { types: string[]; star: number; lv: [number, number] }>;
  day: FormKey[]; night: FormKey[]; shape: [number, number][]; side: Record<string, [number, number]>;
  items: Record<string, ItemGen>;
}
const G = gen as unknown as Gen;

/** Jeu → carte : Illumis fait 4096 × 4096 (ville ronde centrée en 2048, 2048). */
export const zaToMap = (x: number, z: number): [number, number] => [Math.round(90 + x * 0.2), Math.round(25 + z * 0.2)];
export const ZA_CENTRE = zaToMap(2048, 2048);
export const ZA_RADIUS = 392;
export const ZA_SHAPE = G.shape.map(([x, z]) => zaToMap(x, z)).filter(([x, y]) => Math.hypot(x - ZA_CENTRE[0], y - ZA_CENTRE[1]) < ZA_RADIUS - 6);
export const ZA_WILD_ZONES = Object.values(G.areas).filter(a => a.wz && a.pos).map(a => zaToMap(a.pos![0], a.pos![1]));

/* --------------------------------------------------------------------------
 * 1. Pokédex : Illumis (232) + Extra Illumis (132, DLC). Formes régionales
 *    en plus (échanges, dons, Extra Illumis).
 * ------------------------------------------------------------------------ */
const PARTS = (dexes.dexes as { id: string; parts: { name: string; species: number[] }[] }[]).find(d => d.id === 'za')!.parts;
const LUMIOSE_DEX = PARTS[0].species.map(String);
const HYPER_DEX = PARTS[1].species.map(String);
export const VOLCANION_KEYS = new Set([...LUMIOSE_DEX, ...HYPER_DEX]);
const MAIN: FormKey[] = [...new Set([...LUMIOSE_DEX, ...HYPER_DEX])];
const REGIONAL_SEEN = new Set([
  ...Object.values(G.areas).flatMap(a => Object.keys(a.mons)),
  ...Object.keys(G.hyperspace)
].filter(k => k.includes('-') && FORMS[k]));
const EXTRA: FormKey[] = [...new Set(['26-alola', '79-galar', '618-galar', ...REGIONAL_SEEN])].filter(k => FORMS[k] && !MAIN.includes(k)).sort((a, b) => parseInt(a) - parseInt(b));
const ALL_KEYS = new Set([...MAIN, ...EXTRA]);
const inDex = (k: FormKey) => ALL_KEYS.has(k);

/* --------------------------------------------------------------------------
 * 2. Objets d'évolution : lieux de Serebii (en anglais) traduits.
 * ------------------------------------------------------------------------ */
const EN_ITEM: Record<string, string> = {
  'Fire Stone': 'Pierre Feu', 'Water Stone': 'Pierre Eau', 'Thunderstone': 'Pierre Foudre', 'Thunder Stone': 'Pierre Foudre', 'Leaf Stone': 'Pierre Plante', 'Moon Stone': 'Pierre Lune',
  'Sun Stone': 'Pierre Soleil', 'Shiny Stone': 'Pierre Éclat', 'Dusk Stone': 'Pierre Nuit', 'Dawn Stone': 'Pierre Aube', 'Ice Stone': 'Pierre Glace',
  'Oval Stone': 'Pierre Ovale', 'Razor Claw': 'Griffe Rasoir', 'Razor Fang': 'Croc Rasoir', 'Sweet Apple': 'Pomme Sucrée', 'Tart Apple': 'Pomme Acidulée',
  'Cracked Pot': 'Théière Fêlée', 'Chipped Pot': 'Théière Ébréchée', 'Metal Alloy': 'Métal Composite', 'Auspicious Armor': 'Armure de la Fortune',
  'Malicious Armor': 'Armure de la Rancune', 'Galarica Cuff': 'Bracelet Galanoa', 'Galarica Wreath': 'Couronne Galanoa', 'Black Augurite': 'Obsidienne',
  'Peat Block': 'Bloc de Tourbe', 'Syrupy Apple': 'Pomme Nectar', 'Unremarkable Teacup': 'Bol Médiocre', 'Masterpiece Teacup': 'Bol Exceptionnel',
  "King's Rock": 'Roche Royale', 'Metal Coat': 'Peau Métal', 'Dragon Scale': 'Écaille Draco', 'Upgrade': 'Améliorator', 'Prism Scale': 'Bel’Écaille',
  'Protector': 'Protecteur', 'Electirizer': 'Électriseur', 'Magmarizer': 'Magmariseur', 'Dubious Disc': 'CD Douteux', 'Reaper Cloth': 'Tissu Fauche',
  'Sachet': 'Sachet Senteur', 'Whipped Dream': 'Chantibonbon', 'Deep Sea Tooth': 'Dent Océan', 'Deep Sea Scale': 'Écaille Océan', 'Strawberry Sweet': 'Fraise en Sucre'
};
const DISTRICT_FR: Record<string, string> = { Bleu: 'Valcyan', Jaune: 'Jaunemont', Magenta: 'Rosavilliers', Rouge: 'Maurouge', Vert: 'Beau-Vert' };
/** « Jaune District (Jaune Sector 5) » → « Jaunemont, 5e arrondissement ». */
function placeFr(label: string): string {
  const m = label.match(/^(\w+) District(?: \(\w+ Sector (\d+)\))?/);
  if (m) return `${DISTRICT_FR[m[1]] || m[1]}${m[2] ? `, ${m[2]}${m[2] === '1' ? 'er' : 'e'} arrondissement` : ''}`;
  const w = label.match(/^Wild Zone (\d+)/);
  if (w) return `Zone sauvage n° ${w[1]}`;
  const base = label.replace(/\s*\(([^)]*)\)$/, '');
  const sub = label.match(/\(([^)]*)\)$/)?.[1];
  const fr = AREA_FR[base.toLowerCase().replace(/[^a-z0-9]/g, '')];
  return fr ? `${fr}${sub ? ` (${sub.replace(/^B(\d)F$/, '$1e sous-sol')})` : ''}` : label;
}
const STAR_TXT = (s: string) => {
  const stars = [...s.matchAll(/(\d) Star Hyperspace Zone/g)].map(m => Number(m[1]));
  return stars.length ? `Poké Balls flottantes des dimensions d’Extra Illumis (dès ${Math.min(...stars)}★, avec un Donut au pouvoir « Objets » adapté)` : '';
};
function itemWhere(en: string): { text: string; spots: Stone['spots'] } {
  const it = G.items[en];
  if (!it) return { text: '', spots: [] };
  const spots = it.places.filter(([a]) => ZONE_ID[a]).map(([a, label]) => ({ zone: ZONE_ID[a], note: `${placeFr(label)} : au sol ou caché` }));
  const bits = [
    it.shops.length ? `boutique ${it.shops.map(s => AREA_FR[s.replace(/[^a-z0-9]/g, '')] ? `de l’${AREA_FR[s.replace(/[^a-z0-9]/g, '')]}` : s).join(', ')}` : '',
    it.places.length ? `au sol : ${[...new Set(it.places.map(([, l]) => placeFr(l)))].slice(0, 5).join(', ')}${it.places.length > 5 ? '…' : ''}` : '',
    it.missions.length ? `missions secondaires ${it.missions.map(m => m.split(':')[0]).join(', ')}` : '',
    /Infinite Royale/.test(it.other) ? 'récompense des matchs du Royale Z-A ∞ (Société Quazar)' : '',
    STAR_TXT(it.other)
  ].filter(Boolean);
  return { text: bits.join(' ; '), spots };
}

/* --------------------------------------------------------------------------
 * 3. Évolutions (PokéAPI), méthodes nouvelles écrites à la main.
 * ------------------------------------------------------------------------ */
const EVOLUTIONS: Record<FormKey, Evolution> = {
  ...(evos as Record<FormKey, Evolution>),
  '80-galar': { from: '79-galar', how: { item: 'Bracelet Galanoa' } },
  '199-galar': { from: '79-galar', how: { item: 'Couronne Galanoa' } },
  '979': { from: '57', how: { note: 'utilise Poing de Colère 20 fois, puis monte d’un niveau' } },
  '1000': { from: '999', how: { note: 'monte d’un niveau avec 999 Pièces de Mordudor dans le sac (l’homme de Maurouge, 1er arrondissement, en donne 413 avec le Mordudor)' } },
  '983': { from: '625', how: { note: 'bats 3 Scalproie qui tiennent un Insigne du Boss, puis monte d’un niveau' } }
};
delete EVOLUTIONS['26-alola']; // Raichu d'Alola : seulement par l'échange de la Société Quazar
for (const [to, e] of Object.entries(EVOLUTIONS)) if (!inDex(to) || !inDex(e.from)) delete EVOLUTIONS[to];

/* --------------------------------------------------------------------------
 * 4. Jalons : missions principales (rangs du Royale Z-A), puis le DLC.
 * ------------------------------------------------------------------------ */
const BASE_MILESTONES: Milestone[] = [
  { id: 'm01', label: 'Mission 1 : Récupérez votre sac !', hint: 'Arrivée à Illumis : starter au choix (Germignon, Gruikui, Kaiminus), puis l’Hôtel Z', where: 'hotelz' },
  { id: 'm03', label: 'Mission 3 : Premiers pas à Illumis', hint: 'Première capture dans la Zone sauvage n° 1, puis le Pokédex au Laboratoire Pokémon. Les rues et les toits ont aussi leurs Pokémon', where: 'wildzone1' },
  { id: 'm05', label: 'Mission 5 : La tour surplombant les toits', hint: 'Zones sauvages n° 2 à 6', where: 'wildzone5' },
  { id: 'm09', label: 'Mission 9 : À la poursuite du Pokémon mystérieux', hint: 'Absol Méga-Ferox, puis il te rejoint', where: 'hotelz' },
  { id: 'm10', label: 'Mission 10 : Les secrets de la Méga-Évolution', hint: 'Méga-Anneau. Zones sauvages n° 7 à 10', where: 'wildzone7' },
  { id: 'm15', label: 'Mission 15 : Une mission pour la Team MZ', hint: 'Zones sauvages n° 11 à 13', where: 'wildzone11' },
  { id: 'm19', label: 'Mission 19 : Objectif rang D', hint: 'Les Égouts d’Illumis (entrée près de la Fontaine Gamblast)', where: 'egouts' },
  { id: 'm20', label: 'Mission 20 : La requête du Clan Dérouillard', hint: 'Zones sauvages n° 14 et 15', where: 'wildzone14' },
  { id: 'm25', label: 'Mission 25 : Affrontements sur le terrain de combat', hint: 'Zones sauvages n° 16 et 17', where: 'wildzone16' },
  { id: 'm30', label: 'Mission 30 : Objectif rang B', hint: 'Zones sauvages n° 18 et 19', where: 'wildzone18' },
  { id: 'm35', label: 'Mission 35 : Objectif rang A', hint: 'Les Labos Lysandre (sous-sols)', where: 'lysandrelabs' },
  { id: 'fin', label: 'Missions 36 à 38 : la Tour Prismatique (générique)', hint: 'Après le générique : le Lucario d’A.Z. à l’Hôtel Z ; la Zone sauvage n° 20 (Place Centrale) s’ouvre, avec les starters que tu n’as pas choisis', where: 'hotelz' },
  { id: 'm39', label: 'Mission 39 : Le Royale Z-A ∞', hint: 'Zone sauvage n° 20 (Place Centrale, pleine d’Alphas)', where: 'wildzone20' },
  { id: 'm40', label: 'Mission 40 : Celui qui donne', hint: 'Bats les Alphas anormaux des zones 3, 5 et 9 : Xerneas apparaît dans la Zone sauvage n° 11', where: 'wildzone11' },
  { id: 'm41', label: 'Mission 41 : Celui qui prend', hint: 'Simulations de Méga-Ferox (Société Quazar) : Yveltal sur le toit de la Galerie Clair de Lune (Maurouge, 2e arrondissement)', where: 'rougedistrict' },
  { id: 'm42', label: 'Mission 42 : Préserver l’équilibre du monde…', hint: 'Combat contre L, puis Zygarde à la Tour Prismatique', where: 'wildzone20' }
];
const DLC_MILESTONES: Milestone[] = [
  { id: 'extra', label: 'Méga-Dimension : mission 120 « Des Donuts au goût extraordinaire ! »', hint: 'Après la mission 38 (« L’avenir d’Illumis ») : Anya et Hoopa sur le toit de l’Hôtel Z, premier Donut, premières failles vers Extra Illumis (dimensions 1★)', where: 'hotelz' },
  { id: 'e06', label: 'Extra Illumis : mission de recherches 3', hint: 'Mission extradimensionnelle 6 : failles 2★', where: 'hotelz' },
  { id: 'e08', label: 'Extra Illumis : mission de recherches 4', hint: 'Mission extradimensionnelle 8 : failles 3★', where: 'hotelz' },
  { id: 'e09', label: 'Extra Illumis : mission de recherches 5', hint: 'Mission extradimensionnelle 9 : Heatran (Méga-Heatran) à l’Enfer Embrasé ; failles 4★', where: 'dim-arena-inferno' },
  { id: 'e11', label: 'Extra Illumis : mission de recherches 6', hint: 'Darkrai, au Cauchemar de Nouvellune (au-dessus de la Tour Prismatique)', where: 'dim-nouvellune' },
  { id: 'e12', label: 'Mission extradimensionnelle 12 : Le plus beau des cadeaux', hint: 'Rayquaza (Pilier des Cieux). Ensuite : missions des fabuleux (Meltan, Magearna, Volcanion, Genesect, Marshadow, Hoopa, Zeraora)', where: 'dim-pilier' },
  { id: 'e13', label: 'Mission extradimensionnelle 13 : La légende couleur rubis', hint: 'Groudon (Terre Finale, Donut Oméga ouvert à Jaunemont, 11e arrondissement)', where: 'dim-terre' },
  { id: 'e14', label: 'Mission extradimensionnelle 14 : La légende couleur saphir', hint: 'Kyogre (Mer Primaire, Donut Alpha ouvert dans la Zone sauvage n° 5)', where: 'dim-mer' },
  { id: 'recherche', label: 'Mission 188 : L’extra recherche est prête !', hint: 'Après Rayquaza (mission extradimensionnelle 12) : 25 000 points de recherche à Gypso (Agence Dérouillard). Seule façon d’avoir des failles 5★ ; parfois une dimension inconnue avec un légendaire', where: 'hotelz' }
];

/* --------------------------------------------------------------------------
 * 5. Zones : 20 zones sauvages, les rues et toits des 5 quartiers, Égouts,
 *    Labos Lysandre ; une carte Extra Illumis (DLC).
 * ------------------------------------------------------------------------ */
const AREA_FR: Record<string, string> = {
  centricoplaza: 'Place Centrale', northboulevard: 'Rue Septentrionale', southboulevard: 'Rue Méridionale',
  lysandrelabs: 'Labos Lysandre', vernalavenue: 'Avenue Floréal', estivalavenue: 'Avenue Thermidor', autumnalavenue: 'Avenue Vendémiaire',
  hibernalavenue: 'Avenue Ventôse', quasarticoinc: 'Société Quazar', hotelz: 'Hôtel Z', racineconstruction: 'Bâti-Racines',
  rustsyndicateoffice: 'Agence Dérouillard', pokemonresearchlab: 'Laboratoire Pokémon', lookerbureau: 'Agence Beladonis',
  hotelrichissime: 'Grand Hôtel Le Crésus', thesewersmainaccess: 'Égouts d’Illumis', thesewerscanalaccess: 'Égouts d’Illumis (canal)'
};
const WZ_REQ = ['m03', 'm05', 'm05', 'm05', 'm05', 'm05', 'm10', 'm10', 'm10', 'm10', 'm15', 'm15', 'm15', 'm20', 'm20', 'm25', 'm25', 'm30', 'm30', 'fin'];
const DISTRICTS: Record<string, string> = { bleudistrict: 'Valcyan', jaunedistrict: 'Jaunemont', magentadistrict: 'Rosavilliers', rougedistrict: 'Maurouge', vertdistrict: 'Beau-Vert' };
const DISTRICT_WHERE: Record<string, string> = { bleudistrict: 'sud-ouest', jaunedistrict: 'est', magentadistrict: 'ouest', rougedistrict: 'nord', vertdistrict: 'sud-est' };
/** Serebii (id de page) → zone de l'appli. */
const ZONE_ID: Record<string, string> = {
  ...Object.fromEntries(Array.from({ length: 20 }, (_, i) => [`wildzone${i + 1}`, `wildzone${i + 1}`])),
  ...Object.fromEntries(Object.keys(DISTRICTS).map(d => [d, d])),
  'thesewers-mainaccess': 'egouts', 'thesewers-canalaccess': 'egouts', lysandrelabs: 'lysandrelabs'
};

const TIME_NOTE = (k: FormKey) => G.day.includes(k) ? 'le jour seulement (un banc fait passer à la journée)' : G.night.includes(k) ? 'la nuit seulement (un banc fait passer à la nuit)' : '';
const lvTxt = (a: number, b: number) => (b ? (a === b ? `niv. ${a}` : `niv. ${a}-${b}`) : '');
const pct = (r: number) => (r >= 10 ? Math.round(r) : Math.round(r * 10) / 10);
/** Présents dans les tables mais obtenus par une mission (légendaires, fabuleux) : voir SPECIALS. */
const NO_WILD = new Set(['716', '717', '718', '719', '150', '485', '491', '382', '383', '384', '808', '809', '801', '720', '721', '649', '802', '807', '380', '381', '638', '639', '640', '647', '648']);

function wildEncounters(id: string, a: AreaGen): Encounter[] {
  const out: Encounter[] = [];
  const street = !!DISTRICTS[id];
  const list = street ? (a.spots || {}) : a.mons;
  for (const [k, p] of Object.entries(list)) {
    if (!inDex(k) || NO_WILD.has(k)) continue;
    const [lv0, lv1, rate, alpha, alphaOnly] = p;
    const n = (p as Spot)[5];
    const bits = [lvTxt(lv0, lv1), TIME_NOTE(k), street && n ? `${n} point${n > 1 ? 's' : ''} d’apparition dans le quartier (rues, toits, parcs)` : '', alpha && !alphaOnly && alpha < 100 ? `Alpha ${pct(alpha)} %` : ''].filter(Boolean);
    if (alphaOnly) out.push([nameOf(k), 'alpha', null, ['seulement en Alpha ici', ...bits].join(' · ')]);
    else out.push([nameOf(k), 'sol', rate > 0 ? pct(rate) : null, bits.join(' · ')]);
  }
  for (const [k, [lv0, lv1]] of Object.entries(a.alpha)) {
    if (!inDex(k) || NO_WILD.has(k) || out.some(e => e[0] === nameOf(k) && e[1] === 'alpha')) continue;
    out.push([nameOf(k), 'alpha', null, ['Alpha garanti à un point fixe (il revient après un temps)', lvTxt(lv0, lv1)].filter(Boolean).join(' · ')]);
  }
  if (id === 'egouts' || id === 'lysandrelabs') return out.map(e => [e[0], e[1], e[2], [e[3], 'liste de Serebii (sans les points exacts)'].filter(Boolean).join(' · ')] as Encounter);
  return out;
}

/* Extra Illumis : une zone par type de dimension sauvage. */
const TYPE_FR: Record<string, string> = {
  normal: 'Normal', fighting: 'Combat', flying: 'Vol', poison: 'Poison', ground: 'Sol', rock: 'Roche', bug: 'Insecte', ghost: 'Spectre',
  steel: 'Acier', fire: 'Feu', water: 'Eau', grass: 'Plante', electric: 'Électrik', psychic: 'Psy', ice: 'Glace', dragon: 'Dragon',
  dark: 'Ténèbres', fairy: 'Fée', special: 'spéciale'
};
const HYPER_TYPES = Object.keys(TYPE_FR);
/** Rangs des failles (Pokébip) : 1★ dès le DLC, 2★ mission 6, 3★ mission 8, 4★ mission 9, 5★ extra recherche (mission 188). */
const starReq = (s: number) => ['extra', 'extra', 'e06', 'e08', 'e09', 'recherche'][Math.min(Math.max(s, 1), 5)];
function dimensionEncounters(type: string): Encounter[] {
  return Object.entries(G.hyperspace).filter(([k, h]) => h.types.includes(type) && inDex(k) && !NO_WILD.has(k)).map(([k, h]) => [
    nameOf(k), 'dimension', null,
    [`dimension sauvage ${type === 'special' ? 'spéciale' : `de type ${TYPE_FR[type]}`} (ou mixte), dès ${h.star}★`, lvTxt(h.lv[0], h.lv[1]), 'faille au hasard dans la ville, ouverte avec un Donut d’Anya ; elle change au passage jour / nuit'].filter(Boolean).join(' · '),
    [starReq(h.star)]
  ] as Encounter);
}
/** Plateformes de la carte Extra Illumis : dimensions sauvages en cercle, lieux de l'histoire au centre. */
const HYPER_STORY: { id: string; name: string; info: string }[] = [
  { id: 'dim-arena-inferno', name: 'Enfer Embrasé', info: 'Dimension de Méga-Heatran (anglais : Hyperspace Infernal Arena).' },
  { id: 'dim-nouvellune', name: 'Cauchemar de Nouvellune', info: 'Rêve de Darkrai, au-dessus de la Tour Prismatique (Donut Cauchemar).' },
  { id: 'dim-pilier', name: 'Pilier des Cieux', info: 'Faille émeraude au-dessus de l’Hôtel Z (Donut Delta).' },
  { id: 'dim-terre', name: 'Terre Finale', info: 'Faille rubis à Jaunemont, 11e arrondissement (Donut Oméga).' },
  { id: 'dim-mer', name: 'Mer Primaire', info: 'Faille saphir dans la Zone sauvage n° 5 (Donut Alpha).' },
  { id: 'dim-inconnue', name: 'Dimension inconnue (extra recherche)', info: 'Failles 5★ « ? » de l’extra recherche (25 000 points) : un légendaire possible ; après 5 failles sans légendaire, le suivant est garanti.' },
  { id: 'dim-extra', name: 'Extra Illumis', info: 'Les autres failles de l’histoire (Meltan, Hoopa, Zeraora, Genesect…).' }
];
/** Carte Extra Illumis (symbolique) : les dimensions par type en grille de 3 colonnes, les lieux de l'histoire dessous. */
export const ZA_HYPER_SPOTS: [number, number][] = [
  ...HYPER_TYPES.map((_, i) => [70 + (i % 3) * 320, 70 + Math.floor(i / 3) * 82] as [number, number]),
  ...HYPER_STORY.map((_, i) => [70 + (i % 3) * 320, 680 + Math.floor(i / 3) * 70] as [number, number])
];

/* --------------------------------------------------------------------------
 * 6. Dons, échanges, fossiles, légendaires, fabuleux. Lieu : la zone la plus
 *    proche du repère de la mission secondaire (Serebii), sinon à la main.
 * ------------------------------------------------------------------------ */
const sidePos = (n: number) => G.side[String(n)];
const START = (n: string) => [n, 'cadeau', null, 'Mission 1 : à ton arrivée, au choix pour battre le Pandespiègle qui a volé ton sac (un seul)', [], 'starter'] as Encounter;
const KANTO = (n: string) => [n, 'cadeau', null, 'Mission secondaire 22 « La requête de Myosotis » : un au choix, au Laboratoire Pokémon (Avenue Floréal). Myosotis t’appelle quand tu as le ticket défi du rang V et que tu passes dans un Centre Pokémon (vers la mission 8). Les deux autres : Zone sauvage n° 20 après le générique', ['m09'], 'kanto'] as Encounter;
const SIDE_GIFTS: { n: number; enc: Encounter }[] = [
  { n: 2, enc: ['Scarhino', 'echange', null, 'Mission secondaire 2 : Tracie, centre commercial de l’Avenue Rouge, veut un Pikachu (qu’elle fait évoluer avec sa Pierre Foudre)', [], undefined, 'Pikachu'] },
  { n: 7, enc: ['Marisson', 'cadeau', null, 'Mission secondaire 7 « Un Marisson plein d’entrain » (Institut Nivers) : bats-le 3 fois, il te rejoint'] },
  { n: 8, enc: ['Feunnec', 'cadeau', null, 'Mission secondaire 8 « Un remède pour Feunnec » (Rosavilliers, 2e arr.) : rapporte le Rameau de Vie trouvé dans la Zone sauvage n° 5'] },
  { n: 9, enc: ['Grenousse', 'cadeau', null, 'Mission secondaire 9 « Le défi de Grenousse » (Jaunemont, 8e arr.) : bats son temps sur 3 parcours d’échafaudages'] },
  { n: 21, enc: ['Pérégrain', 'cadeau', null, 'Mission secondaire 21 (Musée d’Illumis) : trouve les 12 Pérégrain cachés, un 13e te rejoint (il deviendra un Prismillon Motif Océan)'] },
  { n: 24, enc: ['Riolu', 'echange', null, 'Mission secondaire 24 (Institut Nivers) : Bond veut un Abra', [], undefined, 'Abra'] },
  { n: 27, enc: ['Ptyranidur', 'fossile', null, 'Mission secondaire 27 « De fossile à Pokémon » (après le début des missions 11 à 13) : Fossile Mâchoire à 20 000 ₽ au Joyau de Kalos (Avenue Floréal), Vestigo le ranime au Laboratoire Pokémon (à volonté ensuite)', ['m10']] },
  { n: 27, enc: ['Amagara', 'fossile', null, 'Mission secondaire 27 : Fossile Nageoire à 20 000 ₽ au Joyau de Kalos (Avenue Floréal), ranimé au Laboratoire Pokémon (à volonté)', ['m10']] },
  { n: 27, enc: ['Ptéra', 'fossile', null, 'Mission secondaire 27 : Vieil Ambre à 30 000 ₽ au Joyau de Kalos (Avenue Floréal), ranimé au Laboratoire Pokémon (à volonté)', ['m10']] },
  { n: 39, enc: ['Ramoloss de Galar', 'echange', null, 'Mission secondaire 39 « Échange de Ramoloss » (Rue Méridionale, près du Café Soleil) : Quille veut un Ramoloss', [], undefined, 'Ramoloss'] },
  { n: 72, enc: ['Limonde de Galar', 'cadeau', null, 'Mission secondaire 72 « Retrouvez le Limonde de Galar ! » : il se cache en Poké Ball sur la côte sud de la Zone sauvage n° 11, niv. 38'] },
  { n: 108, enc: ['Raichu d’Alola', 'echange', null, 'Mission secondaire 108 « Raichu d’Alola » (Société Quazar) : bats Griddella, puis échange-lui un Raichu. La mission apparaît tard dans l’histoire (moment exact inconnu)', ['fin'], undefined, 'Raichu'] },
  { n: 142, enc: ['Selutin', 'cadeau', null, 'Mission secondaire 142 « Un café Selutin » (café Les Timides) : le Pokémon du toit', ['extra']] },
  { n: 159, enc: ['Goupilou', 'cadeau', null, 'Mission secondaire 159 « Où est le filou voleur de galettes ? » (Valcyan, 8e arr., Avenue Cyan)', ['extra']] },
  { n: 167, enc: ['Porygon2', 'echange', null, 'Mission secondaire 167 (Valcyan, 6e arr.) : Trian échange son Porygon (avec un Améliorator, il évolue aussitôt) contre le tien ; ensuite une faille vers un vieil immeuble de Valcyan (8e arr., près de l’entrée des égouts ; nom français inconnu), où il donne un CD Douteux', ['extra'], undefined, 'Porygon'] },
  { n: 191, enc: ['Genesect', 'fixe', null, 'Mission secondaire 191 « Échange de Modules » : achète les 4 Modules (540 Méga-Fragments chacun) au marchand de CT de Beau-Vert (7e arr.), puis examine le mur de la Zone sauvage n° 13 : faille, Genesect niv. 60', ['e12']] },
  { n: 192, enc: ['Marshadow', 'fixe', null, 'Mission secondaire 192 « Un être tapi dans l’ombre » : quand l’ombre de la Tour Prismatique touche la Poké Ball du terrain de Maurouge (1er arr.), examine le sol : Marshadow niv. 80', ['e12']] },
  { n: 193, enc: ['Meltan', 'fixe', null, 'Mission secondaire 193 « Le rêve de Meltan » : devant la Banque de Kalos (Maurouge, 1er arr.), niv. 70 ; ensuite une faille où une fillette te donne Melmetal', ['e12']] },
  { n: 193, enc: ['Melmetal', 'cadeau', null, 'Après Meltan (mission 193) : la faille qui apparaît mène à une fillette ; réponds oui deux fois, elle te donne Melmetal niv. 80', ['e12']] },
  { n: 194, enc: ['Volcanion', 'fixe', null, 'Mission secondaire 194 « La libération de Volcanion » (Laboratoire Pokémon) : Myosotis ouvre la Ball, combat puis capture, niv. 80', ['e12']] },
  { n: 195, enc: ['Magearna', 'cadeau', null, 'Mission secondaire 195 « Magearna, réveille-toi ! » (Société Quazar) : apporte 999 Méga-Fragments à Jett, active la Magearnite : Magearna te rejoint (niv. 80)', ['e12']] }
];
const SPECIALS: Record<string, Encounter[]> = {
  hotelz: [
    START('Germignon'), START('Gruikui'), START('Kaiminus'),
    ['Absol', 'cadeau', null, 'Mission 9 : après le combat contre Absol Méga-Ferox, il te rejoint (niv. 30)', ['m09']],
    ['Lucario', 'cadeau', null, 'Après le générique : la Poké Ball laissée par A.Z. sur la table de ta chambre (niv. 50)', ['fin']],
    ['Floette', 'cadeau', null, 'Après le générique et 15 combats du Royale Z-A ∞ : bats Boro / Cety, Jett lui donne la direction de Quazar et Floette (Fleur Éternelle) te rejoint avec la Floettite (niv. 72)', ['m39']],
    ['Hoopa', 'fixe', null, 'Après Rayquaza : Boro / Cety trouvent le Vase Scellé dans la chambre d’A.Z. ; une faille s’ouvre, bats Hoopa Déchaîné, il te rejoint (niv. 80)', ['e12']],
    ['Étouraptor', 'cadeau', null, 'Extra Illumis : mission de recherches 2 (récompense)', ['extra']]
  ],
  wildzone11: [['Xerneas', 'fixe', null, 'Mission 40 « Celui qui donne » : niv. 75', ['m40']]],
  rougedistrict: [
    ['Yveltal', 'fixe', null, 'Mission 41 « Celui qui prend » : sur le toit de la Galerie Clair de Lune (2e arrondissement), niv. 75', ['m41']],
    ['Mordudor', 'cadeau', null, 'Mission secondaire 122 « Un dresseur mordu d’or » (dès la mission extradimensionnelle 1) : Thélo, Maurouge 1er arr., veut voir un Gromago (tu peux le garder) ; il te confie son Mordudor et 413 Pièces', ['extra']]
  ],
  wildzone20: [['Zygarde', 'fixe', null, 'Mission 42 : après le combat contre L, Zygarde (10 %, 50 %, puis Forme Parfaite) à la Tour Prismatique, niv. 84', ['m42']]],
  magentadistrict: [['Diancie', 'fixe', null, 'Mission EX-1 « Un scintillement sans pareil » : il faut la Diancite (menu X → Jeu en ligne → Cadeau Mystère → Via Internet, sans code ; toujours disponible fin novembre 2026, sans date de fin annoncée) ; suis Gribouille jusqu’au toit de Rosavilliers 8e arr., niv. 70', ['fin']]],
  lysandrelabs: [['Mewtwo', 'fixe', null, 'Mission EX-2 « Le projet M » : il faut les Mewtwoïtes X et Y (Cadeau Mystère → Via Internet, sans code ; toujours disponibles fin novembre 2026, sans date de fin annoncée). La mission se lance au Café Lysandre ; Mewtwo au 3e sous-sol des Labos Lysandre, niv. 70', ['fin']]],
  'dim-arena-inferno': [['Heatran', 'fixe', null, 'Extra Illumis : mission de recherches 5 — Méga-Heatran à vaincre, puis à capturer (niv. 80)', ['e09']]],
  'dim-nouvellune': [['Darkrai', 'fixe', null, 'Extra Illumis : mission de recherches 6 — Donut Cauchemar ; Darkrai puis Méga-Darkrai, niv. 85', ['e11']]],
  'dim-pilier': [['Rayquaza', 'fixe', null, 'Mission extradimensionnelle 12 : Donut Delta, faille au-dessus de l’Hôtel Z ; Rayquaza puis Méga-Rayquaza, niv. 85', ['e12']]],
  'dim-terre': [['Groudon', 'fixe', null, 'Mission extradimensionnelle 13 : Donut Oméga (Gros Sel de Hoenn), faille de Jaunemont 11e arr. ; Groudon puis Primo-Groudon, niv. 80', ['e13']]],
  'dim-mer': [['Kyogre', 'fixe', null, 'Mission extradimensionnelle 14 : Donut Alpha (Gros Sel de Hoenn), faille de la Zone sauvage n° 5 ; Kyogre puis Primo-Kyogre, niv. 80', ['e14']]],
  'dim-extra': [['Zeraora', 'fixe', null, 'Mission EX-3 « Vif comme l’éclair » (après Rayquaza, Diancie, Mewtwo et des missions secondaires) : échange un Pain Canari contre un Bonbon Pétillant (toit de Beau-Vert 3e arr.), Anya en fait un Donut Plasma ; faille devant la gare, Méga-Zeraora, niv. 85', ['e12']]],
  'dim-inconnue': ['Latias', 'Latios', 'Cobaltium', 'Terrakium', 'Viridium', 'Keldeo', 'Meloetta'].map(n =>
    [n, 'fixe', null, 'Extra recherche (mission 188) : dimension inconnue 5★, au hasard parmi Latias, Latios, Cobaltium, Terrakium, Viridium, Keldeo et Meloetta ; niv. 60 (Keldeo et Meloetta jamais chromatiques)', ['recherche']] as Encounter)
};
SPECIALS.pokemonlab = [KANTO('Bulbizarre'), KANTO('Salamèche'), KANTO('Carapuce')];

/* Zones : positions. */
interface ZoneDef { zone: Omit<Zone, 'enc'>; area?: AreaGen; dlc?: boolean; type?: string }
const ZONE_DEFS: ZoneDef[] = [];
for (const [raw, a] of Object.entries(G.areas)) {
  const id = ZONE_ID[raw];
  if (!id || ZONE_DEFS.some(d => d.zone.id === id)) continue;
  const n = raw.match(/^wildzone(\d+)$/)?.[1];
  const manual: Record<string, [number, number]> = { egouts: [2060, 2700], lysandrelabs: [1520, 1560] };
  const p = a.pos || manual[id];
  if (!p) continue;
  const [x, y] = zaToMap(p[0], p[1]);
  ZONE_DEFS.push({ area: id === 'egouts' ? { ...a, mons: { ...a.mons, ...G.areas['thesewers-canalaccess']?.mons } } : a, zone: {
    id, x, y, map: 'illumis',
    name: n ? `Zone sauvage n° ${n}` : DISTRICTS[id] ? `${DISTRICTS[id]} (rues et toits)` : id === 'egouts' ? 'Égouts d’Illumis' : 'Labos Lysandre',
    kind: n ? 'route' : id === 'egouts' || id === 'lysandrelabs' ? 'grotte' : 'ville',
    req: n ? WZ_REQ[Number(n) - 1] : id === 'egouts' ? 'm19' : id === 'lysandrelabs' ? 'm35' : 'm03',
    ...(DISTRICTS[id] ? { info: `Quartier ${DISTRICT_WHERE[id]} d’Illumis : Pokémon des rues, des toits et des parcs, hors des zones sauvages.` } : {}),
    ...(manual[id] && !a.pos ? { info: 'Position approximative (entrée).' } : {})
  } });
}
// Lieux de l'histoire (sans Pokémon sauvage) : repères des missions secondaires.
{
  const at = (n: number, dx = 0, dz = 0): [number, number] => { const p = sidePos(n) || [2048, 2048]; return zaToMap(p[0] + dx, p[1] + dz); };
  const [hx, hy] = at(22, 160, -120);
  ZONE_DEFS.unshift({ zone: { id: 'hotelz', name: 'Hôtel Z', kind: 'ville', req: 'm01', x: hx, y: hy, map: 'illumis', lp: 'b',
    info: 'Ta chambre (202), la cour, Anya et Hoopa (DLC). Position approximative.' } });
  const [lx, ly] = at(22);
  ZONE_DEFS.push({ zone: { id: 'pokemonlab', name: 'Laboratoire Pokémon', kind: 'ville', req: 'm03', x: lx, y: ly, map: 'illumis',
    info: 'Avenue Floréal. Myosotis (Pokédex, starters de Kanto), Vestigo (fossiles).' } });
}
// Extra Illumis (DLC).
HYPER_TYPES.forEach((t, i) => {
  const [x, y] = ZA_HYPER_SPOTS[i];
  ZONE_DEFS.push({ dlc: true, type: t, zone: { id: `dim-${t}`, name: t === 'special' ? 'Dimension sauvage spéciale' : `Dimension sauvage ${TYPE_FR[t]}`, kind: 'route', req: 'extra', x, y, map: 'extra',
    info: 'Les failles sont tirées au hasard (type, étoiles) et changent au passage jour / nuit ; une dimension à deux types mélange les Pokémon des deux. Position symbolique.' } });
});
HYPER_STORY.forEach((s, i) => {
  const [x, y] = ZA_HYPER_SPOTS[HYPER_TYPES.length + i];
  ZONE_DEFS.push({ dlc: true, zone: { id: s.id, name: s.name, kind: 'grotte', req: 'extra', x, y, map: 'extra', info: s.info } });
});

/** Passages : chaque lieu relié à ses 3 plus proches voisins de la même carte ;
 *  Extra Illumis par les failles (depuis l'Hôtel Z, où sont Anya et Hoopa). */
function buildLinks(defs: ZoneDef[]): Link[] {
  const out: Link[] = [];
  const has = new Set<string>();
  const push = (l: Link) => { const k = [l.a, l.b].sort().join('|'); if (!has.has(k) && l.a !== l.b) { has.add(k); out.push(l); } };
  for (const d of defs) {
    if (d.zone.map !== 'illumis') continue;
    const near = defs.filter(o => o !== d && o.zone.map === 'illumis')
      .sort((a, b) => Math.hypot(a.zone.x - d.zone.x, a.zone.y - d.zone.y) - Math.hypot(b.zone.x - d.zone.x, b.zone.y - d.zone.y)).slice(0, 3);
    for (const o of near) push({ a: d.zone.id, b: o.zone.id });
  }
  for (const d of defs) if (d.zone.map === 'extra')
    push({ a: 'hotelz', b: d.zone.id, via: 'descente', note: 'Par une faille, avec un Donut d’Anya (Hôtel Z)' });
  return out;
}

const ACCESS_TEXT: Record<string, string> = {
  m01: 'Arrivée à Illumis (mission 1)', m03: 'Premiers pas à Illumis (mission 3)', m05: 'Mission 5', m09: 'Absol (mission 9)', m10: 'Méga-Évolution (mission 10)', m15: 'Mission 15',
  m19: 'Rang D (mission 19)', m20: 'Mission 20', m25: 'Mission 25', m30: 'Rang B (mission 30)', m35: 'Rang A (mission 35)', fin: 'Fin de l’histoire (générique)',
  m39: 'Royale Z-A ∞ (mission 39)', m40: 'Celui qui donne (mission 40)', m41: 'Celui qui prend (mission 41)', m42: 'Zygarde (mission 42)',
  extra: 'DLC Méga-Dimension (failles 1★)', e06: 'Recherches 3 (failles 2★)', e08: 'Recherches 4 (failles 3★)', e09: 'Recherches 5 (failles 4★)', e11: 'Darkrai', e12: 'Rayquaza',
  e13: 'Groudon', e14: 'Kyogre', recherche: 'Extra recherche (failles 5★, mission 188)'
};

/* --------------------------------------------------------------------------
 * 7. Objets.
 * ------------------------------------------------------------------------ */
/** Boutique de l'Avenue Floréal (Serebii, page du lieu) : 3 000 ₽ la pierre. */
const SHOP_PRICE: Record<string, number> = Object.fromEntries(['Fire Stone', 'Water Stone', 'Leaf Stone', 'Sun Stone', 'Moon Stone', 'Shiny Stone', 'Dusk Stone', 'Dawn Stone', 'Ice Stone'].map(s => [s, 3000]));
function stones(): Record<string, Stone> {
  const out: Record<string, Stone> = {};
  for (const [en, fr] of Object.entries(EN_ITEM)) {
    const { text, spots } = itemWhere(en);
    if (!text && !spots.length) continue;
    out[fr] = { price: G.items[en]?.shops.includes('vernalavenue') ? SHOP_PRICE[en] ?? null : null, req: /Extra Illumis/.test(text) && !/boutique|au sol|missions secondaires|Royale/.test(text) ? 'extra' : 'm03', free: text, spots };
  }
  return out;
}

/* --------------------------------------------------------------------------
 * 8. Assemblage (avec ou sans le DLC).
 * ------------------------------------------------------------------------ */
const keyOf = (name: string) => { const k = keyByName(name); return k && ALL_KEYS.has(k) ? k : undefined; };
function placeSideGifts(): void {
  // Les missions se passent dans les rues : le quartier le plus proche du repère.
  const city = ZONE_DEFS.filter(d => DISTRICTS[d.zone.id]);
  for (const g of SIDE_GIFTS) {
    const p = sidePos(g.n);
    const [x, y] = p ? zaToMap(p[0], p[1]) : ZA_CENTRE;
    const z = g.n === 27 || g.n === 194 ? 'pokemonlab' : g.n === 72 ? 'wildzone11' : city.sort((a, b) => Math.hypot(a.zone.x - x, a.zone.y - y) - Math.hypot(b.zone.x - x, b.zone.y - y))[0].zone.id;
    (SPECIALS[z] ||= []).push(g.enc);
  }
}
placeSideGifts();

const ZONE_ENC = (d: ZoneDef): Encounter[] => [
  ...(d.area ? wildEncounters(d.zone.id, d.area) : []),
  ...(d.type ? dimensionEncounters(d.type) : []),
  ...(SPECIALS[d.zone.id] || [])
];
const DLC_REQ = new Set(DLC_MILESTONES.map(m => m.id));
const isDlcEnc = (e: Encounter) => (e[4] || []).some(r => DLC_REQ.has(r));

const CACHE: Record<string, GameData> = {};
export function zaData(dlcList: string[] = []): GameData {
  const dlc = dlcList.includes('megadimension');
  const id = dlc ? 'md' : 'base';
  if (CACHE[id]) return CACHE[id];
  const defs = ZONE_DEFS.filter(d => dlc || !d.dlc);
  const ZONES: Zone[] = defs.map(d => ({ ...d.zone, enc: ZONE_ENC(d).filter(e => dlc || !isDlcEnc(e)) }));
  const found = new Set(ZONES.flatMap(z => z.enc.map(e => keyOf(e[0]))).filter(Boolean) as string[]);
  const AWAY_REASON: Record<FormKey, string> = {};
  if (!dlc) {
    const all = ZONE_DEFS.flatMap(d => ZONE_ENC(d).map(e => keyOf(e[0]))).filter(Boolean) as string[];
    for (const k of all) if (!found.has(k)) AWAY_REASON[k] ||= 'Dans le DLC Méga-Dimension (pas coché pour cette sauvegarde)';
  }
  const evolvable = (k: FormKey): boolean => found.has(k) || (!!EVOLUTIONS[k] && evolvable(EVOLUTIONS[k].from));
  for (const k of ALL_KEYS) if (!evolvable(k)) AWAY_REASON[k] ||= 'Introuvable dans Légendes Z-A d’après Serebii (transfert depuis HOME seulement ?)';
  for (const k of ['152', '498', '158']) delete AWAY_REASON[k];
  const MILESTONES = [...BASE_MILESTONES, ...(dlc ? DLC_MILESTONES : [])];
  const data: GameData = {
    game: 'za', version: 'za', title: 'Légendes Z-A',
    SPECIES_KEYS: MAIN, EXTRA_KEYS: EXTRA, mainLabel: 'Illumis, Extra Illumis',
    extra: { label: 'Formes régionales', short: 'En plus', hint: 'Raichu d’Alola, Ramoloss et Limonde de Galar (échanges et dons), formes vues dans Extra Illumis' },
    EVOLUTIONS,
    MILESTONES,
    ZONES,
    LINKS: buildLinks(defs),
    ACCESS_TEXT, ZONE_ACCESS_TEXT: {}, AWAY_REASON, SPECIAL: {}, STONES: stones(),
    shop: { zone: 'pokemonlab', text: 'magasin de l’Avenue Floréal' },
    MODE_REQ: { dimension: ['extra'] },
    flyMilestone: 'm03', surfMilestone: 'm03',
    away: {
      method: 'Avec un ami (échange)', badge: 'Avec un ami', reason: 'Pas faisable seul dans Légendes Z-A',
      steps: () => ['Échange : menu X → Jeu en ligne → Échange, en local ou « joueurs à distance » avec le même code à 8 chiffres (Nintendo Switch Online)']
    },
    tradeEvoFriend: true,
    tradePlace: z => `à ${z}`,
    maps: [
      { id: 'illumis', name: 'Illumis', terrain: 'illumis' },
      ...(dlc ? [{ id: 'extra', name: 'Extra Illumis', terrain: 'extra-illumis' }] : [])
    ],
    goal: 'living',
    askChoice: ['starter', 'kanto'],
    hunt: false
  };
  CACHE[id] = data;
  return data;
}
