/* ==========================================================================
 * games/pla/data.ts — Légendes Pokémon : Arceus (Switch, 2022)
 * --------------------------------------------------------------------------
 * Données seulement. `plaData()` assemble le module lu par le moteur commun.
 *
 * Particularités : une seule version, pas de reproduction, pas d'échange
 * nécessaire pour évoluer (le Fil de Liaison remplace l'échange, les objets
 * tenus s'utilisent comme des pierres). Cinq grandes zones ouvertes une à
 * une par les missions (rangs du Groupe Galaxie) ; Rusti-Cité au centre.
 * Les taux d'apparition sont publiés (par moment de la journée et météo) :
 * on garde le meilleur.
 *
 * Sources (30/11/2026) :
 *   - Rencontres : Serebii Pokéarth Hisui (scripts/fetch-pla.mjs →
 *     encounters.gen.json) : tables de chaque sous-lieu, Alphas, arbres et
 *     gisements qui tremblent, distorsions, apparitions massives, Zarbi.
 *   - Noms français des lieux : PokéAPI (region/hisui) ; zones : Poképédia.
 *   - Évolutions : PokéAPI (scripts/fetch-evos.mjs pla legends-arceus 905),
 *     formes de Hisui et nouvelles méthodes écrites à la main (Serebii).
 *   - Missions : pokemondb ; légendaires, dons, objets (Étal d'Échanges,
 *     Compagnie Ginkgo) : Serebii.
 *   - HOME : Amovénus chromatique pour le Pokédex de Hisui complet dans HOME
 *     (pokemon.com, 28/01/2025, HOME 3.2.2).
 * ========================================================================== */

import gen from './encounters.gen.json';
import evos from './evolutions.gen.json';
import dexes from '../../home/dexes.gen.json';
import { FORMS, keyByName, nameOf, type FormKey } from '../../home/forms';
import type { EncMode, Encounter, Evolution, GameData, Link, Milestone, Stone, Zone } from '../types';

export type Region = 'obsidianfieldlands' | 'crimsonmirelands' | 'cobaltcoastlands' | 'coronethighlands' | 'alabastericelands';
/** [niv. min, niv. max, taux max % (au point d'apparition), taux Alpha max %, moments (M J S N), météos si restreint] */
type Info = [number, number, number, number, string, string];
type Cat = 'sol' | 'ciel' | 'eau' | 'arbre' | 'minerai' | 'alpha' | 'event' | 'unown';
/** [niv. min, niv. max, taux max %, taux Alpha max %, moments, météos, nombre de points] */
type LayerInfo = [number, number, number, number, string, string, number];
interface AreaGen { name: string; fr: string | null; pos: [number, number] | null; points: number; info: Partial<Record<Cat, Record<FormKey, Info>>> }
interface RegionGen {
  name: string; areas: Record<string, AreaGen>; layers: Record<string, Record<string, Record<FormKey, LayerInfo>>>;
  centres: Record<string, [number, number, number]>; shape: [number, number, number][]; spiritomb: number;
}
const REGIONS = gen.regions as unknown as Record<Region, RegionGen>;
export const REGION_IDS = Object.keys(REGIONS) as Region[];
export const PLA_SHAPE = (r: Region) => REGIONS[r].shape;
/** Jeu → carte : chaque grande zone fait ~1000 × 1000. */
export const plaToMap = (x: number, z: number): [number, number] => [Math.round(30 + x * 0.94), Math.round(15 + z * 0.84)];

/* --------------------------------------------------------------------------
 * 1. Pokédex de Hisui (242). Une espèce qui n'existe ici que sous sa forme
 *    de Hisui est représentée par cette forme. En plus : Farfuret de Hisui
 *    (les deux formes existent), Goupix et Feunard d'Alola (don).
 * ------------------------------------------------------------------------ */
const HISUI_DEX = (dexes.dexes as { id: string; parts: { name: string; species: number[] }[] }[]).find(d => d.id === 'pla')!.parts[0].species.map(String);
export const ENAMORUS_KEYS = new Set(HISUI_DEX);
const HISUI_ONLY = new Set(['58', '59', '100', '101', '157', '211', '503', '549', '570', '571', '628', '705', '706', '713', '724']);
const MAIN: FormKey[] = HISUI_DEX.map(k => (HISUI_ONLY.has(k) && FORMS[`${k}-hisui`] ? `${k}-hisui` : k));
const EXTRA: FormKey[] = ['37-alola', '38-alola', '215-hisui'];
const ALL_KEYS = new Set([...MAIN, ...EXTRA]);

/* --------------------------------------------------------------------------
 * 2. Évolutions. Pas d'objet tenu : on « utilise » l'objet comme une pierre
 *    (menu du Pokémon) ; le Fil de Liaison remplace l'échange.
 * ------------------------------------------------------------------------ */
const POST = 'Étal d’Échanges de Rusti-Cité (Points de Bonne Action ou PBA, gagnés en rapportant les sacoches perdues d’autres joueurs ; ouvert après la mission 4)';
const GINKGO = 'Compagnie Ginkgo devant le siège du Groupe Galaxie (offre du jour, change toutes les 20 captures)';
const ITEM_WHERE: Record<string, string> = {
  'Fil de Liaison': `${POST} : 1 000 PBA ; ${GINKGO} : 8 000 ₽`,
  'Obsidienne':     `en creusant avec Ursaking (monture) ; parfois en frappant un gisement ou sur un Gravalanch vaincu ; au sol des distorsions ; requête 68 (donner un Tarinor) ; ${GINKGO} : 8 000 ₽ (après la mission 10)`,
  'Bloc de Tourbe': `en creusant avec Ursaking (monture), surtout au Marais Carmin, là où il renifle quelque chose ; parfois au sol des distorsions ; requête 86 « Perdue dans la neige ? » ; ${GINKGO} : 10 000 ₽`,
  'Griffe Rasoir':  `${POST} : 1 400 PBA ; ${GINKGO} : 10 000 ₽`,
  'Croc Rasoir':    `${POST} : 1 400 PBA ; ${GINKGO} : 10 000 ₽`,
  'Tissu Fauche':   `${POST} : 1 400 PBA ; récompense des Flammes étranges (70) ; ${GINKGO} : 10 000 ₽`,
  'Peau Métal':     `${POST} : 1 000 PBA ; ${GINKGO} : 8 000 ₽`,
  'Protecteur':     `${POST} : 1 400 PBA ; ${GINKGO} : 10 000 ₽`,
  'Électriseur':    `${POST} : 1 400 PBA ; ${GINKGO} : 10 000 ₽`,
  'Magmariseur':    `${POST} : 1 400 PBA ; ${GINKGO} : 10 000 ₽`,
  'Améliorator':    `${POST} : 1 000 PBA ; ${GINKGO} : 8 000 ₽`,
  'CD Douteux':     `${POST} : 1 400 PBA ; ${GINKGO} : 10 000 ₽`,
  'Pierre Ovale':   `${POST} : 400 PBA ; ${GINKGO} : 2 000 ₽`
};
const BASE_EVOS = { ...(evos as Record<FormKey, Evolution>) };
const EVOLUTIONS: Record<FormKey, Evolution> = {
  ...BASE_EVOS,
  // Formes de Hisui
  '59-hisui':  { from: '58-hisui', how: { item: 'Pierre Feu' } },
  '101-hisui': { from: '100-hisui', how: { item: 'Pierre Plante' } },
  '157-hisui': { from: '156', how: { lvl: 36 } },
  '503-hisui': { from: '502', how: { lvl: 36 } },
  '724-hisui': { from: '723', how: { lvl: 36 } },
  '549-hisui': { from: '548', how: { item: 'Pierre Soleil' } },
  '571-hisui': { from: '570-hisui', how: { lvl: 30 } },
  '628-hisui': { from: '627', how: { lvl: 54 } },
  '705-hisui': { from: '704', how: { lvl: 40 } },
  '706-hisui': { from: '705-hisui', how: { lvl: 50, note: 'sous la pluie (ou l’orage)' } },
  '713-hisui': { from: '712', how: { lvl: 37 } },
  '38-alola':  { from: '37-alola', how: { item: 'Pierre Glace' } },
  // Nouvelles méthodes
  '899': { from: '234', how: { note: 'utilise Sprint Bouclier 20 fois en Style Rapide, puis monte d’un niveau' } },
  '904': { from: '211-hisui', how: { note: 'utilise Multitoxik 20 fois en Style Puissant, puis monte d’un niveau' } },
  '902': { from: '550', how: { note: 'Bargantua Rayé Blanc seulement (Côte Lazuli, Contrefort Couronné…) : perds au moins 294 PV par contrecoup sans être K.O. (Double Contrecoup, Bélier), puis monte d’un niveau' } },
  '903': { from: '215-hisui', how: { item: 'Griffe Rasoir', note: 'le jour' } },
  '461': { from: '215', how: { item: 'Griffe Rasoir', note: 'la nuit' } },
  '901': { from: '217', how: { item: 'Bloc de Tourbe', note: 'une nuit de pleine lune' } },
  '476': { from: '299', how: { item: 'Pierre Foudre', note: 'ou monte d’un niveau au Contrefort Couronné' } }
};
for (const [to, e] of Object.entries(EVOLUTIONS)) {
  if (!ALL_KEYS.has(to) || !ALL_KEYS.has(e.from)) { delete EVOLUTIONS[to]; continue; }
  const it = e.how.item;
  if (it && ITEM_WHERE[it]) e.how = { ...e.how, note: [e.how.note, ITEM_WHERE[it]].filter(Boolean).join(' — ') };
}

/* --------------------------------------------------------------------------
 * 3. Jalons : missions principales (rangs du Groupe Galaxie), montures,
 *    après l'histoire.
 * ------------------------------------------------------------------------ */
const BASE_MILESTONES: Milestone[] = [
  { id: 'depart',    label: 'Mission 2 : entrée dans le Groupe Galaxie', hint: 'Starter au choix (Brindibou, Héricendre, Moustillon), puis les Plaines Obsidiennes. Voyage rapide vers les bivouacs déjà découverts depuis la Porte Principale de Rusti-Cité', where: 'jubilifevillage' },
  { id: 'kleavor',   label: 'Mission 7 : Hachécateur, Seigneur de la Forêt', hint: 'Arène du Grand Arbre. Monture Cerbyllin (galop) à ce moment de l’histoire. Les apparitions massives ont commencé dès la mission 5 « La requête de Ryza »', where: 'grandtreearena' },
  { id: 'marais',    label: 'Mission 8 : le Marais Carmin (rang 2 étoiles)', hint: 'Monture Ursaking (creuser, renifler les objets). Les distorsions spatio-temporelles commencent à apparaître', where: 'solaceonruins' },
  { id: 'lilligant', label: 'Mission 8 : Fragilady, Dame des Hauteurs', hint: 'Arène du Théâtre', where: 'bravaarena' },
  { id: 'cote',      label: 'Mission 10 : la Côte Lazuli (rang 3 étoiles)', hint: 'Iscan (Mont des Capumain) demande un Téraclope : on le trouve la nuit à la Rive des Revenants', where: 'aipomhill' },
  { id: 'nage',      label: 'Mission 10 : monture Paragruel (nage)', hint: 'Place Ginkgo : les mers et les lacs se traversent', where: 'ginkgolanding' },
  { id: 'arcanin',   label: 'Mission 10 : Arcanin, Seigneur de l’Île', hint: 'Arène de la Lave (Île Crache-Feu)', where: 'moltenarena' },
  { id: 'montagne',  label: 'Mission 11 : le Contrefort Couronné (rang 4 étoiles)', hint: 'Avec Chammal : Grotte des Égarés, Ancienne Carrière', where: 'waywardcave' },
  { id: 'escalade',  label: 'Mission 11 : monture Farfurex (escalade)', hint: 'Les falaises se grimpent', where: 'clamberclawcliffs' },
  { id: 'electrode', label: 'Mission 11 : Électrode, Seigneur de la Caverne', hint: 'Arène de la Lune', where: 'moonviewarena' },
  { id: 'glace',     label: 'Mission 12 : les Terres Immaculées (rang 5 étoiles)', hint: 'Temple de Frimapic : énigmes des statues', where: 'snowpointtemple' },
  { id: 'vol',       label: 'Mission 12 : monture Gueriaigle (vol plané)', hint: 'Sur le toit du Temple de Frimapic', where: 'snowpointtemple' },
  { id: 'seracrawl', label: 'Mission 12 : Séracrawl, Seigneur de la Toundra', hint: 'Arène de l’Iceberg', where: 'icepeakarena' },
  { id: 'lacs',      label: 'Missions 13 à 16 : épreuves des trois lacs', hint: 'Banni de Rusti-Cité : Hameau Oublié, puis Lac Vérité, Lac Courage, Lac Savoir (la Chaîne Rouge)', where: 'lakeverity' },
  { id: 'fin',       label: 'Missions 17-18 : Dialga et Palkia (générique)', hint: 'Temple de Sinnoh. Après le générique : les 2 autres starters (Professeur Lavande), distorsions avec starters', where: 'templeofsinnoh' },
  { id: 'mythes',    label: 'Mission 20 : le chercheur de mythes (Percupio)', hint: 'Les Plaques : trio des lacs, Heatran, Cresselia, Regigigas', where: 'heightscamp' },
  { id: 'volo',      label: 'Mission 26 : Percupio vaincu au Temple de Sinnoh', hint: 'Giratina (requête 91), puis Arceus quand le Pokédex est complet', where: 'templeofsinnoh' },
  { id: 'aube',      label: 'Requêtes 95 à 101 : les Mégapparitions', hint: 'Après Dialga et Palkia : requête 95 « De nouveaux brusques changements » au Bivouac du Plateau, puis une requête par zone (96 à 101) ; la 102 « L’Éveil de Hisui » clôt la série. Ryza et son Goinfrex révèlent les Mégapparitions contre 5 Baies Goyar', where: 'heightscamp' }
];

/* --------------------------------------------------------------------------
 * 4. Zones : sous-lieux de Serebii, position = centre de leurs points
 *    d'apparition. Noms français : PokéAPI, sinon ci-dessous.
 * ------------------------------------------------------------------------ */
const REGION_FR: Record<Region, string> = {
  obsidianfieldlands: 'Plaines Obsidiennes', crimsonmirelands: 'Marais Carmin', cobaltcoastlands: 'Côte Lazuli',
  coronethighlands: 'Contrefort Couronné', alabastericelands: 'Terres Immaculées'
};
const REQ_OF: Record<Region, string> = { obsidianfieldlands: 'depart', crimsonmirelands: 'marais', cobaltcoastlands: 'cote', coronethighlands: 'montagne', alabastericelands: 'glace' };
const MAP_OF: Record<Region, string> = { obsidianfieldlands: 'obsidienne', crimsonmirelands: 'carmin', cobaltcoastlands: 'lazuli', coronethighlands: 'couronne', alabastericelands: 'immaculees' };
/** Noms absents de PokéAPI (bivouacs, lieux secondaires) : Poképédia et guides français (réponses Gemini, 30/11/2026). */
const FR_EXTRA: Record<string, string> = {
  heartwood: 'Forêt Lointaine', // PokéAPI : « The Heartwood »
  fieldlandscamp: 'Bivouac des Plaines', heightscamp: 'Bivouac du Plateau', mirelandscamp: 'Bivouac du Marais', bogboundcamp: 'Bivouac de la Friche',
  beachsidecamp: 'Bivouac des Plages', coastlandscamp: 'Bivouac Côtier', highlandscamp: 'Bivouac Contrefort', mountaincamp: 'Bivouac des Montagnes',
  summitcamp: 'Bivouac des Cimes', icepeakcamp: 'Bivouac du Glacier', snowfieldscamp: 'Bivouac des Neiges',
  mossrock: 'Rocher couvert de mousse', icerock: 'Pierre Glace (rocher couvert de glace)', secrethollow: 'Grotte Secrète', stoneportal: 'Porte de Pierre', spearpillar: 'Colonnes Lances',
  hibernalcave: 'Grotte d’Hibernation', lavadomesanctum: 'Autel de la Caldeira', crevassepassage: 'Voie de Glace', tidalpassage: 'Passage des Marées',
  icepeakcavern: 'Souterrain de Givre', seasidehollow: 'Creux du Cap'
};
/** Noms non confirmés par une source française : signalés « à vérifier » sur la carte. */
const UNSURE_FR = new Set(['mossrock', 'hibernalcave', 'spearpillar', 'stoneportal', 'crevassepassage']);
const slug = (s: string) => s.replace(/['’]/g, '');
/** Lieux sans Pokémon sauvage (bivouacs, arènes, temples…) : placés à la main
 *  près de leurs voisins (repère du jeu, approximatif). */
const MANUAL_POS: Record<string, [number, number]> = {
  fieldlandscamp: [470, 290], heightscamp: [700, 410], grandtreearena: [935, 115], mossrock: [770, 880],
  mirelandscamp: [430, 420], bogboundcamp: [320, 770], diamondsettlement: [520, 250], bravaarena: [330, 160], sludgemound: [770, 750],
  coastlandscamp: [250, 560], beachsidecamp: [470, 800], moltenarena: [880, 175], sandsreach: [860, 560], tidalpassage: [880, 790], turnbackcave: [190, 240],
  highlandscamp: [300, 720], mountaincamp: [600, 480], summitcamp: [500, 300], templeofsinnoh: [500, 170], spearpillar: [520, 220], stoneportal: [560, 560], waywardcave: [250, 500],
  snowfieldscamp: [240, 700], icepeakcamp: [650, 560], icepeakarena: [720, 500], hibernalcave: [430, 700], icerock: [460, 600], crevassepassage: [500, 360], secrethollow: [800, 300]
};
type Kind = Zone['kind'];
const kindOf = (id: string, name: string): Kind =>
  /camp|settlement/.test(id) ? 'ville'
    : /cave|cavern|tunnel|grotto|hollow|sanctum|chamber|temple|passage/.test(id) ? 'grotte'
      : /lagoon|bay|cove|haven/.test(id) && !/beach/i.test(name) ? 'mer' : 'route';

/* --------------------------------------------------------------------------
 * 5. Rencontres sauvages d'un sous-lieu, et des couches de la carte.
 * ------------------------------------------------------------------------ */
const TIME_FR: Record<string, string> = { M: 'matin', D: 'jour', E: 'soir', N: 'nuit' };
const WEATHER_FR: Record<string, string> = { Sunny: 'beau temps', Cloudy: 'nuageux', Rain: 'pluie', Snow: 'neige', Drought: 'grand soleil', Fog: 'brouillard', Rainstorm: 'averse', Snowstorm: 'tempête de neige' };
function bits(lv0: number, lv1: number, times: string, weathers: string): string[] {
  const out: string[] = [];
  if (lv1) out.push(lv0 === lv1 ? `niv. ${lv0}` : `niv. ${lv0}-${lv1}`);
  if (times && times.length < 4) out.push(times.split('').map(t => TIME_FR[t]).join(' / ') + ' seulement');
  const w = weathers.split(',').filter(Boolean);
  if (w.length && w.length <= 3) out.push(`météo : ${w.map(x => WEATHER_FR[x] || x).join(', ')}`);
  return out;
}
const pct = (r: number) => (r >= 10 ? Math.round(r) : Math.round(r * 10) / 10);

const CAT_MODE: Record<Cat, EncMode> = { sol: 'sol', ciel: 'ciel', eau: 'eau', arbre: 'arbre', minerai: 'minerai', alpha: 'alpha', event: 'sol', unown: 'fixe' };
const CAT_NOTE: Partial<Record<Cat, string>> = {
  eau: 'dans l’eau (à portée depuis la rive, ou à dos de Paragruel)',
  arbre: 'frappe un arbre qui tremble (lance un Pokémon dessus) : un Pokémon en tombe',
  minerai: 'frappe un gisement qui tremble : un Pokémon en sort',
  alpha: 'Pokémon Alpha à un point fixe (puissant, yeux rouges) ; il revient après un temps',
  event: 'apparition particulière (mission ou requête)',
  unown: 'Zarbi : une forme par emplacement (28 formes ; une seule compte pour le Pokédex et HOME)'
};
/** Présents dans les tables de Serebii mais obtenus par une mission / requête
 *  (légendaires, Spiritomb, Phione, Goupix d'Alola) : placés dans SPECIALS avec leur jalon. */
const NO_WILD = new Set(['480', '481', '482', '483', '484', '485', '486', '487', '488', '489', '490', '491', '492', '493', '641', '642', '645', '905', '442', '37-alola']);
/** Rencontres d'un sous-lieu (Pokémon qui y reçoivent la mention « Rencontré à … »).
 *  Taux = chance au point d'apparition (une table par point), pas sur toute la zone. */
function wildEncounters(a: AreaGen): Encounter[] {
  const out: Encounter[] = [];
  for (const [cat, list] of Object.entries(a.info) as [Cat, Record<FormKey, Info>][]) {
    if (cat === 'event') continue; // légendaires, mission : voir SPECIALS
    for (const [k, i] of Object.entries(list)) {
      if (!ALL_KEYS.has(k) || NO_WILD.has(k)) continue;
      const [lv0, lv1, rate, alpha, times, weathers] = i;
      const b = [CAT_NOTE[cat], ...bits(lv0, lv1, times, weathers)].filter(Boolean) as string[];
      if (cat === 'alpha' || (rate === 0 && alpha > 0)) {
        out.push([nameOf(k), 'alpha', null, [cat === 'alpha' ? '' : 'seulement en Alpha ici', ...b].filter(Boolean).join(' · ')]);
        continue;
      }
      if (alpha > 0) b.push(`Alpha ${pct(alpha)} %`);
      out.push([nameOf(k), CAT_MODE[cat], cat === 'unown' ? null : pct(rate), b.join(' · ')]);
    }
  }
  return out;
}

/** Zarbi : points de la carte rattachés au sous-lieu le plus proche (si sa page n'en parle pas). */
function unownEncounters(r: Region, area: string, a?: AreaGen): Encounter[] {
  if (a?.info.unown) return [];
  const L = REGIONS[r].layers.Unown?.[area];
  return L && L['201'] ? [['Zarbi', 'fixe', null, CAT_NOTE.unown!]] : [];
}

/** Couches « toute la zone » : distorsions, apparitions massives. Les starters
 *  n'apparaissent dans les distorsions qu'après l'histoire. */
const STARTER_LINES = new Set(['722', '723', '724-hisui', '155', '156', '157-hisui', '501', '502', '503-hisui']);
function regionEncounters(r: Region, layer: 'Dist' | 'Swarm' | 'MassiveMass'): Encounter[] {
  const L = REGIONS[r].layers[layer]?.['*'];
  if (!L) return [];
  const mode: EncMode = layer === 'Dist' ? 'distorsion' : layer === 'Swarm' ? 'apparition' : 'mega-apparition';
  const note = layer === 'Dist'
    ? 'dans une distorsion spatio-temporelle (aléatoire, annoncée à l’écran ; dure ~5 min ; pas pendant grand soleil, orage ou tempête de neige)'
    : layer === 'Swarm' ? 'apparition massive (dès la mission 5 ; au retour à Rusti-Cité, 20 % par zone ; visible sur la carte) — chances de chromatique accrues'
      : 'Mégapparition (plusieurs apparitions massives à la fois, parfois une 2e vague d’évolutions ou d’Alphas) — Ryza et son Goinfrex les révèlent contre 5 Baies Goyar';
  return Object.entries(L).filter(([k]) => ALL_KEYS.has(k)).map(([k, i]) => {
    const [lv0, lv1, rate, alpha] = i;
    const extra = layer === 'Dist' && STARTER_LINES.has(k) ? ['fin'] : layer === 'MassiveMass' ? ['aube'] : layer === 'Dist' ? ['marais'] : [];
    const rr = layer === 'Dist' ? pct(Math.max(rate, alpha)) : null;
    return [nameOf(k), mode, rr, [note, ...bits(lv0, lv1, '', '')].join(' · '), extra] as Encounter;
  });
}

/* --------------------------------------------------------------------------
 * 6. Dons, légendaires, fabuleux (Serebii, pokemondb).
 * ------------------------------------------------------------------------ */
const STARTER = (n: string) => [n, 'cadeau', null, 'Starter (un seul au choix), offert par le Professeur Lavande au siège du Groupe Galaxie. Après le générique, il offre aussi les 2 autres (et on les trouve dans les distorsions)', [], 'starter'] as Encounter;
const SPECIALS: Record<string, Encounter[]> = {
  jubilifevillage: [
    STARTER('Brindibou'), STARTER('Héricendre'), STARTER('Moustillon')
  ],
  snowfieldscamp: [['Goupix d’Alola', 'cadeau', null, 'Requête 83 (rang 5 étoiles, après avoir attrapé un Goupix au Cap du Voile) : une recrue venue d’Alola a perdu ses 5 Goupix d’Alola sur la Pente de l’Avalanche ; retrouve-les, l’un d’eux te rejoint (niv. 40). Un seul par partie : pour avoir aussi Feunard d’Alola, il faut un 2e Goupix d’Alola par échange avec un autre joueur', ['seracrawl']]],
  shroudedruins: [['Spiritomb', 'fixe', null, 'Requête 22 : trouve les 107 Flammes étranges (une par point de la carte, la nuit), puis reviens ici la nuit : la dernière Flamme devient Spiritomb', ['marais']]],
  templeofsinnoh: [
    ['Dialga', 'fixe', null, 'Mission 17 (si tu choisis Adamantin) ou 18 : capture imposée par l’histoire, niv. 65', ['lacs']],
    ['Palkia', 'fixe', null, 'Mission 17 (si tu choisis Nacchara) ou 18 : capture imposée par l’histoire, niv. 65', ['lacs']],
    ['Arceus', 'fixe', null, 'Mission 27 : joue de la Flûte Azur sur l’autel, Pokédex complet (sauf Phione, Manaphy, Darkrai, Shaymin et Arceus), niv. 75', ['volo']]
  ],
  lakeverity: [['Créfollet', 'fixe', null, 'Mission 21 « La Plaque des lacs » (Caverne Vérité), niv. 70', ['mythes']]],
  lakevalor: [['Créfadet', 'fixe', null, 'Mission 21 « La Plaque des lacs » (Caverne Courage), niv. 70', ['mythes']]],
  lakeacuity: [['Créhelf', 'fixe', null, 'Mission 21 « La Plaque des lacs » (Caverne Savoir), niv. 70', ['mythes']]],
  firespitisland: [['Heatran', 'fixe', null, 'Mission 22 : Autel de la Caldeira, niv. 70', ['mythes']]],
  moonviewarena: [['Cresselia', 'fixe', null, 'Mission 23, niv. 70', ['mythes']]],
  snowpointtemple: [['Regigigas', 'fixe', null, 'Mission 24 : sous-sol du Temple (Plaques Fer, Glace et Roc), niv. 70', ['mythes']]],
  springpath: [['Giratina', 'fixe', null, 'Requête 91 « Sur la piste de Giratina » (après Percupio) : Grotte du Retour, au bout du Chemin de la Source, forme Originelle, niv. 70', ['volo']]],
  bonechillwastes: [['Boréas', 'fixe', null, 'Requête 94 « Les avatars de Hisui » (Penséa, après la fin de l’histoire) : Étendue Polaire, seulement pendant une tempête de neige, niv. 70 ; lance des objets pour briser sa barrière (2 fois)', ['fin']]],
  sandsreach: [['Fulguris', 'fixe', null, 'Requête 94 « Les avatars de Hisui » : au nord de la Main de Sable, seulement par orage, niv. 70 (sur Paragruel)', ['fin', 'nage']]],
  ramanasisland: [['Démétéros', 'fixe', null, 'Requête 94 « Les avatars de Hisui » : Île Rosa Rugosa, niv. 70 ; barrière à briser 3 fois', ['fin']]],
  scarletbog: [['Amovénus', 'fixe', null, 'Requête 94, après avoir attrapé Boréas, Fulguris et Démétéros et fait ton rapport à Penséa (Hameau Oublié) : Marais Carlate, niv. 70 ; elle te donne le Miroir Sacré', ['fin']]],
  seasidehollow: [
    ['Manaphy', 'fixe', null, 'Requête 66 « La légende des mers » (tableau du Professeur Lavande, après la mission 11) : avec Babimanta, Mustébouée et Qwilpik dans l’équipe, le soir, passe sur Paragruel entre les deux rochers en forme de doigts au niveau du majeur de la Main de Sable : le Creux du Cap s’ouvre. Manaphy niv. 50 (et 3 Phione niv. 35)', ['electrode', 'nage']],
    ['Phione', 'fixe', null, 'Après la requête de Manaphy, Phione revient parfois au Creux du Cap (ni Alpha ni chromatique), autant que tu veux', ['electrode', 'nage']]
  ],
  floarogardens: [['Shaymin', 'fixe', null, 'Requête 92 (après la mission 19), seulement avec une sauvegarde d’Épée / Bouclier sur la console : fleurs Gracidée du Champ Flora, niv. 70', ['fin']]],
  clamberclawcliffs: [['Darkrai', 'fixe', null, 'Requête 93 (après la mission 19), seulement avec une sauvegarde de Diamant Étincelant / Perle Scintillante sur la console : la nuit, Falaise Cascade, niv. 70', ['fin']]]
};

/* --------------------------------------------------------------------------
 * 7. Assemblage des zones et des passages.
 * ------------------------------------------------------------------------ */
interface ZoneDef { region: Region; zone: Omit<Zone, 'enc'>; area?: AreaGen }
const ZONE_DEFS: ZoneDef[] = [];
for (const r of REGION_IDS) {
  const R = REGIONS[r];
  for (const [raw, a] of Object.entries(R.areas)) {
    const id = slug(raw);
    const p = a.pos || MANUAL_POS[id];
    if (!p) continue;
    const [x, y] = plaToMap(p[0], p[1]);
    const fr = a.fr || FR_EXTRA[id] || a.name;
    const notes = [UNSURE_FR.has(id) && !a.fr ? `Nom français à vérifier (anglais : ${a.name}).` : '', a.pos ? '' : 'Position approximative.'].filter(Boolean);
    ZONE_DEFS.push({ region: r, area: a, zone: {
      id, name: fr, kind: kindOf(id, a.name), req: REQ_OF[r], x, y, map: MAP_OF[r],
      ...(notes.length ? { info: notes.join(' ') } : {})
    } });
  }
  // Distorsions et apparitions massives : une « zone » par grande zone, au centre de leurs points.
  const c = R.centres.Dist || R.centres.Swarm;
  if (c) {
    const [x, y] = plaToMap(c[0], c[1]);
    ZONE_DEFS.push({ region: r, zone: { id: `${r}-toute`, name: `${REGION_FR[r]} (toute la zone)`, kind: 'route', req: REQ_OF[r], x, y, map: MAP_OF[r],
      info: 'Distorsions spatio-temporelles et apparitions massives : elles surgissent n’importe où dans la zone (position indicative).' } });
  }
}
// Rusti-Cité : à côté du bivouac des Plaines (on part de sa Porte Principale).
{
  const camp = ZONE_DEFS.find(d => d.zone.id === 'fieldlandscamp') || ZONE_DEFS[0];
  ZONE_DEFS.unshift({ region: 'obsidianfieldlands', zone: { id: 'jubilifevillage', name: 'Rusti-Cité', kind: 'ville', req: 'depart', x: Math.max(40, camp.zone.x - 70), y: Math.min(830, camp.zone.y + 40), map: 'obsidienne', lp: 'b',
    info: 'Siège du Groupe Galaxie (Professeur Lavande), Étal d’Échanges (objets d’évolution contre des Points de Bonne Action, échanges), Compagnie Ginkgo, Porte Principale (départ vers les zones).' } });
}

/** Passages : chaque lieu relié à ses 3 plus proches voisins de la même carte ;
 *  les bivouacs à Rusti-Cité (départ par la Porte Principale). */
function buildLinks(): Link[] {
  const out: Link[] = [];
  const has = new Set<string>();
  const push = (l: Link) => { const k = [l.a, l.b].sort().join('|'); if (!has.has(k) && l.a !== l.b) { has.add(k); out.push(l); } };
  for (const d of ZONE_DEFS) {
    if (d.zone.id.endsWith('-toute')) continue;
    const same = ZONE_DEFS.filter(o => o !== d && o.zone.map === d.zone.map && !o.zone.id.endsWith('-toute'));
    const near = same.sort((a, b) => Math.hypot(a.zone.x - d.zone.x, a.zone.y - d.zone.y) - Math.hypot(b.zone.x - d.zone.x, b.zone.y - d.zone.y)).slice(0, 3);
    for (const o of near) push({ a: d.zone.id, b: o.zone.id, ...(d.zone.kind === 'mer' || o.zone.kind === 'mer' ? { via: 'surf' as const } : {}) });
  }
  for (const d of ZONE_DEFS) {
    if (d.zone.id.endsWith('-toute')) {
      const camp = ZONE_DEFS.filter(o => o.region === d.region && /camp/.test(o.zone.id))[0];
      if (camp) push({ a: camp.zone.id, b: d.zone.id });
    } else if (/camp$/.test(d.zone.id) && d.zone.id !== 'jubilifevillage') {
      push({ a: 'jubilifevillage', b: d.zone.id, via: 'train', note: 'Départ par la Porte Principale de Rusti-Cité vers n’importe quel bivouac déjà découvert' });
    }
  }
  return out;
}

const ACCESS_TEXT: Record<string, string> = {
  depart: 'Groupe Galaxie (mission 2)', kleavor: 'Hachécateur apaisé', marais: 'Marais Carmin (mission 8)', lilligant: 'Fragilady apaisée',
  cote: 'Côte Lazuli (mission 10)', nage: 'Paragruel (nage)', arcanin: 'Arcanin apaisé', montagne: 'Contrefort Couronné (mission 11)',
  escalade: 'Farfurex (escalade)', electrode: 'Électrode apaisé', glace: 'Terres Immaculées (mission 12)', vol: 'Gueriaigle (vol plané)',
  seracrawl: 'Séracrawl apaisé', lacs: 'Épreuves des lacs', fin: 'Fin de l’histoire (générique)', mythes: 'Mission 20 (Plaques)',
  volo: 'Percupio vaincu', aube: 'Requêtes des Mégapparitions (95 à 101)'
};

/* --------------------------------------------------------------------------
 * 8. Pierres et objets : Étal d'Échanges (Points de Bonne Action) et Compagnie Ginkgo.
 * ------------------------------------------------------------------------ */
const STONE_PM: Record<string, number> = {
  'Pierre Feu': 1000, 'Pierre Eau': 1000, 'Pierre Foudre': 1000, 'Pierre Plante': 1000, 'Pierre Glace': 1000, 'Pierre Lune': 1000, 'Pierre Soleil': 1000,
  'Pierre Éclat': 1200, 'Pierre Nuit': 1200, 'Pierre Aube': 1200
};
function stones(): Record<string, Stone> {
  const out: Record<string, Stone> = {};
  for (const [s, pm] of Object.entries(STONE_PM))
    out[s] = { price: null, req: 'depart', free: `${POST} : ${pm.toLocaleString('fr-FR')} PBA ; ${GINKGO} : 5 000 ₽ ; parfois en frappant les gisements et dans les distorsions`, spots: [] };
  for (const [s, where] of Object.entries(ITEM_WHERE))
    out[s] = { price: null, req: s === 'Obsidienne' || s === 'Bloc de Tourbe' ? 'marais' : 'depart', free: where, spots: [] };
  return out;
}

/* --------------------------------------------------------------------------
 * 9. Assemblage.
 * ------------------------------------------------------------------------ */
const keyOf = (name: string) => { const k = keyByName(name); return k && ALL_KEYS.has(k) ? k : undefined; };
let CACHE: GameData | null = null;

export function plaData(): GameData {
  if (CACHE) return CACHE;
  const ZONES: Zone[] = ZONE_DEFS.map(d => {
    const id = d.zone.id;
    const enc: Encounter[] = [];
    if (id.endsWith('-toute')) enc.push(...regionEncounters(d.region, 'Dist'), ...regionEncounters(d.region, 'Swarm'), ...regionEncounters(d.region, 'MassiveMass'));
    else {
      const raw = Object.keys(REGIONS[d.region].areas).find(k => slug(k) === id);
      if (d.area) enc.push(...wildEncounters(d.area));
      if (raw) enc.push(...unownEncounters(d.region, raw, d.area));
    }
    enc.push(...(SPECIALS[id] || []));
    return { ...d.zone, enc };
  });
  const LINKS = buildLinks();
  const found = new Set(ZONES.flatMap(z => z.enc.map(e => keyOf(e[0]))).filter(Boolean) as string[]);
  const AWAY_REASON: Record<FormKey, string> = {};
  for (const k of ALL_KEYS) if (!found.has(k) && !EVOLUTIONS[k]) AWAY_REASON[k] = 'Source introuvable dans les données (à vérifier)';
  const data: GameData = {
    game: 'pla', version: 'arceus', title: 'Légendes Arceus',
    SPECIES_KEYS: MAIN, EXTRA_KEYS: EXTRA, mainLabel: 'Hisui',
    extra: { label: 'Formes en plus', short: 'En plus', hint: 'Farfuret de Hisui (les deux Farfuret existent), Goupix et Feunard d’Alola (un seul Goupix d’Alola offert : le 2e vient d’un échange)' },
    EVOLUTIONS,
    MILESTONES: BASE_MILESTONES,
    ZONES, LINKS,
    ACCESS_TEXT, ZONE_ACCESS_TEXT: {}, AWAY_REASON, SPECIAL: {}, STONES: stones(),
    shop: { zone: 'jubilifevillage', text: 'Étal d’Échanges de Rusti-Cité (Points de Bonne Action)' },
    MODE_REQ: {},
    flyMilestone: 'depart', surfMilestone: 'nage',
    away: {
      method: 'Avec un ami (échange)', badge: 'Avec un ami', reason: 'Pas faisable seul dans Légendes Arceus',
      steps: () => ['Échange à l’Étal d’Échanges de Rusti-Cité, en local ou en ligne avec un code']
    },
    tradeEvoFriend: true,
    tradePlace: z => `à ${z}`,
    maps: REGION_IDS.map(r => ({ id: MAP_OF[r], name: REGION_FR[r], terrain: `hisui-${r}` })),
    goal: 'living',
    askChoice: ['starter'],
    hunt: false
  };
  CACHE = data;
  return data;
}
