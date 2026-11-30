/* ==========================================================================
 * games/sv/data.ts — Écarlate / Violet (Switch, 2022) + Le Masque Turquoise,
 * Le Disque Indigo
 * --------------------------------------------------------------------------
 * Données seulement. `svData(version, dlc)` assemble le module lu par le
 * moteur commun pour une version (exclusivités) et les DLC cochés dans la
 * sauvegarde (cartes de Septentria et de la Zone Terarium).
 *
 * Monde ouvert : pas de plafond de capture (un Pokémon trop fort pour tes
 * badges peut désobéir, mais il s'attrape). Les zones s'ouvrent donc dès
 * l'arrivée à l'Académie ; seules l'eau (Nage : 2e Titan), la Zone Zéro
 * (fin de l'histoire) et les DLC demandent un jalon.
 *
 * Sources (29/11/2026) :
 *   - Rencontres : Serebii Pokéarth (scripts/fetch-sv.mjs → encounters.gen.json) :
 *     Pokémon de chaque lieu, tables d'apparition par case de la carte
 *     (niveaux, biomes, terre / eau / vol, heures, exclusivités), Pokémon
 *     fixes, objets au sol, repères (arènes, Titans, pieux, légendaires).
 *     PokéAPI n'a pas les rencontres de la 9e génération. Pas de taux
 *     publiés : la fréquence est la part des cases du lieu où l'espèce
 *     apparaît (affichée en mots).
 *   - Évolutions : PokéAPI (scripts/fetch-evos.mjs sv scarlet-violet 1025),
 *     complétées à la main (Pohmarmotte, Gromago, Scalpereur…).
 *   - Boutiques : Serebii (Rézo Cadoizo de Mesaledo, Levalendura,
 *     Jarramanca ; magasin de l'Académie Myrtille, en PCo).
 *   - HOME : Meloetta chromatique quand Paldea + Septentria + les 240
 *     premiers de Myrtille (sans Serpente-Eau, Vert-de-Fer, Pêchaminus) sont
 *     complets dans HOME avec des Pokémon attrapés / éclos dans Écarlate /
 *     Violet (pokemon.com, Prima Games, Pocket Tactics, octobre 2024).
 *   - Réponses Gemini (30/11/2026, docx « Guide Pokémon Écarlate et Violet »,
 *     d'après Bulbapedia / Poképédia / Serebii), recoupées sur le web pour
 *     les points douteux : 2e Koraidon / Miraidon, quêtes de Lithia (150 au
 *     Pokédex de Septentria, 200 au Pokédex Myrtille), Pêchaminus (Cadeau
 *     Mystère), seuils de badges du Rézo Cadoizo, objets introuvables
 *     (Obsidienne, Bloc de Tourbe), Meloetta, retour de Serpente-Eau /
 *     Vert-de-Fer en raids (4/12/2026 → 7/1/2027, Serebii).
 * ========================================================================== */

import gen from './encounters.gen.json';
import evos from './evolutions.gen.json';
import dexes from '../../home/dexes.gen.json';
import { FORMS, keyByName, nameOf, type FormKey } from '../../home/forms';
import type { EncMode, Encounter, Evolution, GameData, Link, Milestone, Stone, Zone } from '../types';

export type SvVersion = 'ecarlate' | 'violet';
export type SvDlc = 'masque' | 'disque';
type V = 'e' | 'v';
type Region = 'paldea' | 'kitakami' | 'terarium';
/** [niv. min, niv. max, biomes, terre/eau/vol, heures, versions, part des cases %] */
type Info = [number, number, string, string, string, string, number];
interface AreaGen { name: string; species: FormKey[]; fixed: [FormKey, number][]; items: [string, string][]; cells: number; pos?: [number, number]; info: Record<FormKey, Info> }
interface Mark { layer: string; icon: string; x: number; z: number; k: FormKey | null; lv: number | null }
interface RegionGen { areas: Record<string, AreaGen>; marks: Mark[]; chests: [number, number][]; fly: { icon: string; x: number; z: number }[]; versions: Record<FormKey, string>; cells: [number, number, number, string][] }
const REGIONS = gen.regions as unknown as Record<Region, RegionGen>;
export const SV_CELLS = (r: Region) => REGIONS[r].cells;

/* --------------------------------------------------------------------------
 * 1. Pokédex. Principal : les trois Pokédex de HOME (Paldea, Septentria,
 *    Myrtille : 664 espèces). Une espèce qui n'existe dans le jeu que sous sa
 *    forme régionale (Tauros, Axoloto de Paldea…) est représentée par cette
 *    forme. En plus : les autres formes régionales et ce que le jeu offre
 *    hors de ces Pokédex (légendaires du Disque Indigo, Meloetta).
 * ------------------------------------------------------------------------ */
const SV_DEX = (dexes.dexes as { id: string; parts: { name: string; species: number[] }[] }[]).find(d => d.id === 'sv')!;
const PART = (name: string) => SV_DEX.parts.find(p => p.name === name)!.species.map(String);
export const PALDEA_DEX = new Set(PART('Paldea'));
export const KITAKAMI_DEX = new Set(PART('Septentria'));
export const BLUEBERRY_DEX = new Set(PART('Myrtille'));
/** Espèces comptées pour Meloetta chromatique : Paldea, Septentria, et les 240 premiers de Myrtille. */
export const MELOETTA_KEYS = new Set([...PALDEA_DEX, ...KITAKAMI_DEX, ...PART('Myrtille').slice(0, 240)]);
const DEX_SPECIES: FormKey[] = [...new Set([...PALDEA_DEX, ...KITAKAMI_DEX, ...BLUEBERRY_DEX])].sort((a, b) => Number(a) - Number(b));

/** Formes rencontrées dans les données (sauvages, fixes, repères). */
const SEEN = new Set<FormKey>();
for (const R of Object.values(REGIONS)) {
  for (const a of Object.values(R.areas)) { a.species.forEach(k => SEEN.add(k)); a.fixed.forEach(([k]) => SEEN.add(k)); }
  R.marks.forEach(m => { if (m.k) SEEN.add(m.k); });
}
const regionalsOf = (k: FormKey) => [...SEEN].filter(x => x.startsWith(k + '-'));
/** Espèce absente sous sa forme de base mais présente en forme régionale : la forme la remplace. */
const MAIN: FormKey[] = DEX_SPECIES.map(k => (!SEEN.has(k) && regionalsOf(k).length ? regionalsOf(k).sort()[0] : k));

/** Légendaires du Disque Indigo hors Pokédex (Gourmet de l'Académie Myrtille), Meloetta… */
const LEGENDS: FormKey[] = [...new Set(Object.values(REGIONS).flatMap(R => R.marks.filter(m => m.layer === 'Legendary' || m.layer === 'Meloetta').map(m => m.k!)))];
/** Évolutions régionales absentes des rencontres (leur forme de base, elle, est dans le jeu). */
const REGIONAL_EVOS: Record<FormKey, FormKey> = { '28-alola': '27-alola', '38-alola': '37-alola', '76-alola': '75-alola', '53-alola': '52-alola', '80-galar': '79-galar', '199-galar': '79-galar' };
const EXTRA: FormKey[] = [
  ...[...SEEN].filter(k => k.includes('-') && !MAIN.includes(k)),
  ...Object.entries(REGIONAL_EVOS).filter(([k, from]) => FORMS[k] && SEEN.has(from)).map(([k]) => k),
  ...LEGENDS.filter(k => !MAIN.includes(k)),
  '58-hisui' // Caninos de Hisui : cadeau de Lithia (Septentria)
].filter((k, i, a) => a.indexOf(k) === i).sort((a, b) => parseInt(a, 10) - parseInt(b, 10) || a.localeCompare(b));
const ALL_KEYS = new Set([...MAIN, ...EXTRA]);

/* --------------------------------------------------------------------------
 * 2. Évolutions : générées (PokéAPI), puis cas de la 9e génération et
 *    formes régionales. Objets : où les trouver (Serebii).
 * ------------------------------------------------------------------------ */
const DELIBIRD = 'Rézo Cadoizo (Mesaledo, Levalendura, Jarramanca)';
const BLUEBERRY_SHOP = 'magasin de l’Académie Myrtille (Disque Indigo) : 250 PCo';
const AUCTION = 'enchères de Porto Marinada (offres du jour)';
const ITEM_WHERE: Record<string, string> = {
  "Roche Royale":  `Rézo Cadoizo de Mesaledo, 10 000 ₽ (à partir de 4 badges) ; Alisma après avoir rebattu les 8 Arènes ; ${AUCTION}`,
  "Peau Métal":    `Rézo Cadoizo de Levalendura (au sud du Centre Pokémon nord), 3 000 ₽ (à partir de 3 badges) ; ${AUCTION}`,
  "Écaille Draco": `${BLUEBERRY_SHOP} ; au sol au bord d’une falaise au nord-ouest de la Zone Côtière`,
  "Améliorator":   BLUEBERRY_SHOP,
  "Protecteur":    `${BLUEBERRY_SHOP} ; au sol au sud-ouest de la Zone Savane`,
  "Électriseur":   `${BLUEBERRY_SHOP} ; dans une grotte en haut des falaises nord-ouest de la Zone Canyon`,
  "Magmariseur":   `${BLUEBERRY_SHOP} ; au sol dans la vallée au nord-ouest de la Zone Savane ; récompense pour 140 Pokémon au Pokédex Myrtille ; Imprimante à Objets`,
  "CD Douteux":    `${BLUEBERRY_SHOP} ; au sol à mi-hauteur de la montagne au sud-ouest de la Zone Polaire`,
  "Tissu Fauche":  'au sol dans le parterre de fleurs au sud-ouest de la Forêt Ternelle (Septentria) ; récompense pour 170 Pokémon au Pokédex de Septentria ; mini-jeu Ogre Oustin’ (Septentria) ; Imprimante à Objets (Disque Indigo)',
  "Bel’Écaille":   'au sol sur la côte isolée au sud-est de la Gorge de la Corne (Septentria) ; récompense pour 140 Pokémon au Pokédex de Septentria ; mini-jeu Ogre Oustin’ ; Imprimante à Objets (Disque Indigo)'
};
const tradeItem = (item: string) => `échange en tenant l’objet — ${ITEM_WHERE[item]}`;
const WALK = 'marche 1 000 pas avec lui hors de sa Ball (Pokémon qui te suit, « Let’s go »), puis monte d’un niveau';
const BASE_EVOS = { ...(evos as Record<FormKey, Evolution>) };
for (const [to, e] of Object.entries(BASE_EVOS)) if (!ALL_KEYS.has(to) || !ALL_KEYS.has(e.from)) delete BASE_EVOS[to];
const EVOLUTIONS: Record<FormKey, Evolution> = {
  ...BASE_EVOS,
  "923": { from: "922", how: { note: WALK } },
  "947": { from: "946", how: { note: WALK } },
  "954": { from: "953", how: { note: WALK } },
  "1000": { from: "999", how: { note: "rassemble 999 Pièces de Mordudor (coffres et Mordudor qui errent, à attraper ou battre), puis monte d’un niveau" } },
  "983": { from: "625", how: { note: "bats 3 Scalproie meneurs (ils tiennent un Emblème du Général) avec ton Scalproie, puis monte d’un niveau" } },
  "979": { from: "57", how: { note: "utilise Poing de Colère 20 fois en combat, puis monte d’un niveau" } },
  "899": { from: "234", how: { note: "utilise Sprint Bouclier 20 fois en combat, puis monte d’un niveau" } },
  "964": { from: "963", how: { lvl: 38, note: "monte au niv. 38 dans le Cercle d’Union avec un autre joueur (Superdofin n’évolue pas seul)" } },
  "902": { from: "550", how: { note: "Bargantua à motif blanc : perds au moins 294 PV par contrecoup sans être K.O., puis monte d’un niveau. Le motif blanc ne vit que dans la Forêt Ternelle (Septentria)" } },
  "980": { from: "194-paldea", how: { lvl: 20 } },
  "869": { from: "868", how: { item: "Fraise en Sucre", note: "tiens un Sucre et fais tourner ton personnage sur lui-même (stick gauche)" } },
  "892": { from: "891", how: { item: "Rouleau des Ténèbres", note: "Rouleau des Ténèbres (Shifours Poing Final) ou de l’Eau (Mille Poings) : enchères de Porto Marinada si tu as un Wushours" } },
  // Formes régionales
  "28-alola": { from: "27-alola", how: { item: "Pierre Glace" } },
  "38-alola": { from: "37-alola", how: { item: "Pierre Glace" } },
  "51-alola": { from: "50-alola", how: { lvl: 26 } },
  "53-alola": { from: "52-alola", how: { friend: true } },
  "75-alola": { from: "74-alola", how: { lvl: 25 } },
  "76-alola": { from: "75-alola", how: { trade: true } },
  "89-alola": { from: "88-alola", how: { lvl: 38 } },
  "904": { from: "211-hisui", how: { note: "monte d’un niveau en connaissant Multitoxik" } },
  "80-galar": { from: "79-galar", how: { item: "Bracelet Galanoa" } },
  "199-galar": { from: "79-galar", how: { item: "Couronne Galanoa" } },
  // Échanges en tenant un objet
  "186": { from: "61", how: { trade: true, item: "Roche Royale", note: tradeItem("Roche Royale") } },
  "199": { from: "79", how: { trade: true, item: "Roche Royale", note: tradeItem("Roche Royale") } },
  "208": { from: "95", how: { trade: true, item: "Peau Métal", note: tradeItem("Peau Métal") } },
  "212": { from: "123", how: { trade: true, item: "Peau Métal", note: tradeItem("Peau Métal") } },
  "230": { from: "117", how: { trade: true, item: "Écaille Draco", note: tradeItem("Écaille Draco") } },
  "233": { from: "137", how: { trade: true, item: "Améliorator", note: tradeItem("Améliorator") } },
  "350": { from: "349", how: { trade: true, item: "Bel’Écaille", note: tradeItem("Bel’Écaille") } },
  "464": { from: "112", how: { trade: true, item: "Protecteur", note: tradeItem("Protecteur") } },
  "466": { from: "125", how: { trade: true, item: "Électriseur", note: tradeItem("Électriseur") } },
  "467": { from: "126", how: { trade: true, item: "Magmariseur", note: tradeItem("Magmariseur") } },
  "474": { from: "233", how: { trade: true, item: "CD Douteux", note: tradeItem("CD Douteux") } },
  "477": { from: "356", how: { trade: true, item: "Tissu Fauche", note: tradeItem("Tissu Fauche") } }
};
// Objets absents du jeu : Hachécateur s'attrape dans la Zone Terarium,
// Ursaking seulement en Lune Vermeille (quête de Lithia).
delete EVOLUTIONS['900']; // Obsidienne
delete EVOLUTIONS['901']; // Bloc de Tourbe
for (const [to, e] of Object.entries(EVOLUTIONS)) if (!ALL_KEYS.has(to) || !ALL_KEYS.has(e.from)) delete EVOLUTIONS[to];

/* --------------------------------------------------------------------------
 * 3. Jalons. Ordre libre (monde ouvert) : badges comptés (« 3e badge »),
 *    Titans nommés (chacun donne une capacité à Koraidon / Miraidon).
 * ------------------------------------------------------------------------ */
const T = (k: FormKey) => nameOf(k);
const BASE_MILESTONES: Milestone[] = [
  { id:"depart",   label:"Arrivée à l’Académie (Mesaledo)",            hint:"La Chasse au Trésor commence : tout Paldea s’ouvre (pas de limite de capture ; un Pokémon trop fort pour tes badges peut désobéir). Vol vers les lieux déjà visités", where:"mesagoza" },
  { id:"b1",       label:"1er badge d’Arène",                          hint:"Conseil : Sevaro (Insecte, niv. ~15)", where:"cortondo" },
  { id:"sprint",   label:`Titan ${T('950')} (Zone Sud n° 3) : Ruée`,    hint:"Koraidon / Miraidon peut sprinter", where:"southprovinceareathree" },
  { id:"b2",       label:"2e badge d’Arène",                           hint:"Conseil : Cuencia (Plante, niv. ~17)", where:"artazon" },
  { id:"nage",     label:`Titan ${T('962')} (Zone Ouest n° 1) : Nage`,  hint:"Les mers et les lacs (Pokémon sur l’eau)", where:"westprovinceareaone" },
  { id:"b3",       label:"3e badge d’Arène",                           hint:"Conseil : Levalendura (Électrik, niv. ~24)", where:"levincia" },
  { id:"saut",     label:`Titan ${T('968')} (Zone Est n° 3) : Saut`,    hint:"Sauter plus haut", where:"eastprovinceareathree" },
  { id:"b4",       label:"4e badge d’Arène",                           hint:"Conseil : Jarramanca (Eau, niv. ~30)", where:"cascarrafa" },
  { id:"b5",       label:"5e badge d’Arène",                           hint:"Conseil : Mezclamora (Normal, niv. ~36)", where:"medali" },
  { id:"planer",   label:`Titan ${T('984')} / ${T('990')} (Désert Rôtissable) : Vol plané`, hint:"Planer depuis les hauteurs", where:"asadodesert" },
  { id:"b6",       label:"6e badge d’Arène",                           hint:"Conseil : Frigao (Spectre, niv. ~42)", where:"montenevera" },
  { id:"b7",       label:"7e badge d’Arène",                           hint:"Conseil : Mont Nappé (Glace, niv. ~47)", where:"glaseadomountain" },
  { id:"b8",       label:"8e badge d’Arène",                           hint:"Conseil : Alforneira (Psy, niv. ~45)", where:"alfornada" },
  { id:"escalade", label:`Titan ${T('977')} / ${T('978')} (Lac Asrol) : Escalade`, hint:"Grimper aux parois", where:"casseroyalake" },
  { id:"ligue",    label:"Maître de la Ligue (Ligue Pokémon)",          hint:"Après les 8 badges", where:"pokemonleague" },
  { id:"zero",     label:"Zone Zéro : la Voie du Retour (fin de l’histoire)", hint:"Après la Ligue, les 5 Titans et la Team Star : Pokémon Paradoxe de la Zone Zéro, et un 2e Koraidon / Miraidon (celui-là peut aller dans HOME)", where:"areazero" }
];
const TEAL_MILESTONES: Milestone[] = [
  { id:"masque",     label:"Voyage scolaire à Septentria (Le Masque Turquoise)", hint:"Pass d’extension ; dès le début de la Chasse au Trésor, sans badge (M. Jacq t’appelle). Niveaux ~12 tant que l’histoire de Paldea n’est pas finie, 55 et plus après", where:"mossuitown" },
  { id:"masque-fin", label:`${T('1017')} capturé (fin de l’histoire du Masque Turquoise)`, hint:`${T('1014')}, ${T('1015')}, ${T('1016')} (le Trio Fidèle) à capturer ensuite`, where:"kitakamihall" },
  { id:"septentria150", label:"Pokédex de Septentria : 150 Pokémon attrapés", hint:"Les Pokémon seulement vus ne comptent pas. Débloque la quête de Lithia à Jaderaude (Ursaking Lune Vermeille) ; ses combats sont niv. 65-70, mieux vaut avoir fini le Masque Turquoise", where:"mossuitown" }
];
const INDIGO_MILESTONES: Milestone[] = [
  { id:"disque",     label:"Arrivée à l’Académie Myrtille (Le Disque Indigo)", hint:"L’introduction est possible dès celle du Masque Turquoise ; pour continuer, il faut avoir fini l’histoire de Paldea ET celle du Masque Turquoise. Zone Terarium (dresseurs niv. 70-80)", where:"blueberryacademy" },
  { id:"disque-fin", label:`${T('1024')} capturé (fin de l’histoire du Disque Indigo)`, hint:"Pokémon Paradoxe des profondeurs de la Zone Zéro ; légendaires du Gourmet (Club BBQ)", where:"areazero" },
  { id:"myrtille200", label:"Pokédex Myrtille : 200 Pokémon attrapés, puis les photos de Lithia", hint:"Lithia (Aire de Repos 1 de la Zone Savane ; elle n’y est que si sa quête d’Ursaking Lune Vermeille est finie) te montre 2 photos de la Zone Zéro : les 4 nouveaux Pokémon Paradoxe apparaissent", where:"savannabiome" }
];

/* --------------------------------------------------------------------------
 * 4. Zones. Positions : repères de Serebii (Pokémon fixes, arènes, Titans)
 *    convertis vers le repère des cartes (0-1000 × 20-850) ; villes sans
 *    Pokémon placées à la main d'après les arènes et les points de vol.
 * ------------------------------------------------------------------------ */
type Kind = Zone['kind'];
interface Meta { name: string; kind: Kind; req?: string; at?: [number, number]; lp?: Zone['lp']; info?: string; extra?: (v: V, dlc: Set<SvDlc>) => Encounter[] }
const only = (v: V, want: V, e: Encounter[]): Encounter[] => (v === want ? e : []);

const PALDEA_META: Record<string, Meta> = {
  cabopoco:   { name:"Cuchalaga", kind:"ville", at:[2311,4755], lp:"b",
    extra: () => [["Poussacha","cadeau",null,"Starter (un seul au choix), offert par le directeur",[],"starter"],
                  ["Chochodile","cadeau",null,"Starter (un seul au choix), offert par le directeur",[],"starter"],
                  ["Coiffeton","cadeau",null,"Starter (un seul au choix), offert par le directeur",[],"starter"]] },
  pocopath:   { name:"Route de Cuchalaga", kind:"route", at:[2420,4560], lp:"l" },
  inletgrotto:{ name:"Caverne de la Crique", kind:"grotte", at:[2620,4700], lp:"r" },
  losplatos:  { name:"Plato Real", kind:"ville", at:[2470,4330], lp:"l" },
  mesagoza:   { name:"Mesaledo", kind:"ville", at:[2450,3750], lp:"r", info:"L’Académie (Orange / Raisin), Rézo Cadoizo (pierres, Griffe Rasoir, Roche Royale), Centre Pokémon." },
  southprovinceareaone:   { name:"Zone Sud n° 1", kind:"route", lp:"r" },
  southprovinceareatwo:   { name:"Zone Sud n° 2", kind:"route", lp:"l" },
  southprovinceareathree: { name:"Zone Sud n° 3", kind:"route", lp:"r" },
  southprovinceareafour:  { name:"Zone Sud n° 4", kind:"route", lp:"l" },
  southprovinceareafive:  { name:"Zone Sud n° 5", kind:"route", lp:"r" },
  southprovinceareasix:   { name:"Zone Sud n° 6", kind:"route", lp:"l" },
  eastprovinceareaone:    { name:"Zone Est n° 1", kind:"route", lp:"r" },
  eastprovinceareatwo:    { name:"Zone Est n° 2", kind:"route", lp:"l" },
  eastprovinceareathree:  { name:"Zone Est n° 3", kind:"route", lp:"r" },
  westprovinceareaone:    { name:"Zone Ouest n° 1", kind:"route", lp:"l" },
  westprovinceareatwo:    { name:"Zone Ouest n° 2", kind:"route", lp:"l" },
  westprovinceareathree:  { name:"Zone Ouest n° 3", kind:"route", lp:"r" },
  northprovinceareaone:   { name:"Zone Nord n° 1", kind:"route", lp:"r" },
  northprovinceareatwo:   { name:"Zone Nord n° 2", kind:"route", lp:"r" },
  northprovinceareathree: { name:"Zone Nord n° 3", kind:"route", lp:"t" },
  southpaldeansea: { name:"Mer du Sud de Paldea", kind:"mer", req:"nage", at:[2050,4870], lp:"t" },
  eastpaldeansea:  { name:"Mer de l’Est de Paldea", kind:"mer", req:"nage", at:[4800,3300], lp:"l" },
  westpaldeansea:  { name:"Mer de l’Ouest de Paldea", kind:"mer", req:"nage", at:[200,3700], lp:"r" },
  northpaldeansea: { name:"Mer du Nord de Paldea", kind:"mer", req:"nage", at:[1800,250], lp:"b" },
  cortondo:   { name:"Sevaro", kind:"ville", at:[1426,3868], lp:"l" },
  artazon:    { name:"Cuencia", kind:"ville", at:[3728,3786], lp:"r" },
  levincia:   { name:"Levalendura", kind:"ville", at:[4068,2957], lp:"r", info:"Rézo Cadoizo (pierres, Peau Métal)." },
  cascarrafa: { name:"Jarramanca", kind:"ville", at:[1525,2709], lp:"l", info:"Rézo Cadoizo (pierres)." },
  portomarinada: { name:"Porto Marinada", kind:"ville", at:[780,3500], lp:"l", info:"Enchères (objets d’évolution du jour : pierres, Griffe Rasoir, Roche Royale, Théières…)." },
  medali:     { name:"Mezclamora", kind:"ville", at:[1988,2267], lp:"l" },
  montenevera:{ name:"Frigao", kind:"ville", at:[2778,1461], lp:"r" },
  alfornada:  { name:"Alforneira", kind:"ville", at:[911,4401], lp:"l" },
  zapapico:   { name:"Pinchoria", kind:"ville", at:[3700,2640], lp:"b", info:"Armure de la Fortune (Écarlate, contre 10 Fragments d’Archéomire) ou de la Rancune (Violet, contre 10 Éclats de Théffroi)." },
  pokemonleague: { name:"Ligue Pokémon", kind:"ville", at:[1931,3369], lp:"l" },
  asadodesert:     { name:"Désert Rôtissable", kind:"route", lp:"l" },
  casseroyalake:   { name:"Lac Asrol", kind:"route", lp:"r" },
  glaseadomountain:{ name:"Mont Nappé", kind:"route", lp:"r" },
  socarrattrail:   { name:"Forêt Toastée", kind:"route", lp:"l" },
  tagtreethicket:  { name:"Bosquet Tagué", kind:"route", lp:"r" },
  dalizapapassage: { name:"Tunnel Mezcla-Pincho", kind:"grotte", lp:"b" },
  alfornadacavern: { name:"Grotte d’Alforneira", kind:"grotte", at:[1080,4230], lp:"r" },
  greatcraterofpaldea: { name:"Grand Cratère de Paldea", kind:"route", req:"zero", at:[2400,3060], lp:"l" },
  areazero:   { name:"Zone Zéro", kind:"grotte", req:"zero", at:[2450,2760], lp:"r", info:"Au fond du Grand Cratère : Pokémon Paradoxe (anciens dans Écarlate, futurs dans Violet)." },
  grasswither:{ name:"Sanctuaire du Bois Mourant", kind:"grotte", at:[3080,4567], lp:"b" },
  icerend:    { name:"Sanctuaire du Froid Cruel", kind:"grotte", at:[385,3225], lp:"r" },
  groundblight:{ name:"Sanctuaire du Sol Corrompu", kind:"grotte", at:[1146,992], lp:"l" },
  firescourge:{ name:"Sanctuaire du Feu Ravageur", kind:"grotte", at:[4048,1915], lp:"r" }
};
const KITAKAMI_META: Record<string, Meta> = {
  mossuitown:        { name:"Jaderaude", kind:"ville", at:[1080,1460], lp:"b", info:"Village de Septentria : arrivée du voyage scolaire." },
  loyaltyplaza:      { name:"Parc Adorami", kind:"ville", at:[1300,1520], lp:"r" },
  kitakamihall:      { name:"Septemplion", kind:"ville", at:[1250,1290], lp:"r" },
  kitakamiroad:      { name:"Route de Septentria", kind:"route", lp:"l" },
  applehills:        { name:"Coteau Pommes", kind:"route", lp:"r" },
  wistfulfields:     { name:"Plaine des Glycines", kind:"route", lp:"r" },
  mossfellconfluence:{ name:"Rives du Confluent", kind:"route", lp:"r" },
  fellhorngorge:     { name:"Gorge de la Corne", kind:"route", lp:"r" },
  paradisebarrens:   { name:"Lande de la Quiétude", kind:"route", lp:"l" },
  kitakamiwilds:     { name:"Terres Vierges de Septentria", kind:"route", lp:"t" },
  timelesswoods:     { name:"Forêt Ternelle", kind:"route", lp:"r" },
  onimountain:       { name:"Mont Strueux", kind:"route", at:[1000,760], lp:"t" },
  infernalpass:      { name:"Val Infernal", kind:"grotte", lp:"l" },
  chillingwaterhead: { name:"Grotte Douche Froide", kind:"grotte", lp:"r" },
  crystalpool:       { name:"Lac Cristallin", kind:"grotte", lp:"b" },
  dreadedden:        { name:"Antre Interdit", kind:"grotte", at:[900,1150], lp:"l" }
};
const TERARIUM_META: Record<string, Meta> = {
  blueberryacademy: { name:"Académie Myrtille", kind:"ville", at:[1000,1000], lp:"b", info:"Magasin de l’Académie (objets d’évolution contre des PCo) ; Club BBQ et le Gourmet (légendaires, après l’histoire)." },
  centralplaza:     { name:"Poste Central", kind:"ville", at:[1000,1180], lp:"t" },
  savannabiome:     { name:"Zone Savane", kind:"route", lp:"r" },
  coastalbiome:     { name:"Zone Côtière", kind:"route", lp:"r" },
  canyonbiome:      { name:"Zone Canyon", kind:"route", lp:"l" },
  polarbiome:       { name:"Zone Polaire", kind:"route", lp:"l" },
  chargestonecavern:{ name:"Caverne Électrolithe", kind:"grotte", lp:"l" },
  torchlitlabyrinth:{ name:"Dédale des Torches", kind:"grotte", lp:"r" }
};
const MAP_OF: Record<Region, string> = { paldea: 'paldea', kitakami: 'septentria', terarium: 'terarium' };
const REQ_OF: Record<Region, string> = { paldea: 'depart', kitakami: 'masque', terarium: 'disque' };
const DLC_OF: Record<Region, SvDlc | undefined> = { paldea: undefined, kitakami: 'masque', terarium: 'disque' };
const META: Record<Region, Record<string, Meta>> = { paldea: PALDEA_META, kitakami: KITAKAMI_META, terarium: TERARIUM_META };
/** Jeu → carte : Paldea 5000 × 5000 ; Septentria et Zone Terarium ~ 2000 × 2000. */
export function svToMap(r: Region, x: number, z: number): [number, number] {
  return r === 'paldea' ? [Math.round(90 + x * 0.164), Math.round(22 + z * 0.165)]
    : [Math.round(100 + (x - 150) * 0.5), Math.round(25 + (z - 150) * 0.48)];
}

/* --------------------------------------------------------------------------
 * 5. Rencontres sauvages d'un lieu.
 * ------------------------------------------------------------------------ */
const BIOME_FR: Record<string, string> = {
  Grass: 'prairie', Prairie: 'prairie', Forest: 'forêt', ForestTown: 'forêt', Mountain: 'montagne', Rock: 'rochers', Rocky: 'rochers', 'Rocky Area': 'rochers',
  Cave: 'grotte', CaveWater: 'grotte (eau)', Mine: 'mine', Underground: 'souterrain', Lake: 'lac', River: 'rivière', Riverside: 'berges',
  Swamp: 'marais', Ocean: 'mer', Beach: 'plage', Coast: 'côte', Desert: 'désert', Sand: 'sable', Snow: 'neige', Snowfield: 'neige',
  Flower: 'fleurs', Bamboo: 'bambous', Ruins: 'ruines', Olive: 'oliveraie', Town: 'ville', Wasteland: 'friche', Chargestone: 'Électrolithe'
};
const TIME_FR: Record<string, string> = { Morning: 'matin', Day: 'jour', Evening: 'soir', Night: 'nuit' };
/** Versions d'une forme sur tout le jeu (cases Écarlate / Violet de Serebii). */
const VERSIONS: Record<FormKey, Set<V>> = {};
for (const R of Object.values(REGIONS)) for (const [k, s] of Object.entries(R.versions)) {
  const set = (VERSIONS[k] ||= new Set());
  for (const c of s) if (c === 'e' || c === 'v') set.add(c);
}
const inVersion = (k: FormKey, v: V, local?: string) => {
  const s = local && !local.includes('ev') && (local === 'e' || local === 'v') ? new Set([local]) : VERSIONS[k];
  return !s || !s.size || s.has(v);
};

function wildEncounters(a: AreaGen, v: V): Encounter[] {
  const out: Encounter[] = [];
  const fixedLv: Record<FormKey, number[]> = {};
  for (const [k, lv] of a.fixed) (fixedLv[k] ||= []).push(lv);
  // Liste du lieu, plus les Pokémon qu'on n'y voit qu'à un endroit fixe.
  for (const k of [...new Set([...a.species, ...a.fixed.map(([f]) => f)])]) {
    const i = a.info[k];
    if (!inVersion(k, v, i?.[5])) continue;
    const bits: string[] = [];
    let mode: EncMode = 'sol';
    if (i) {
      const locs = i[3].split(',').filter(Boolean);
      if (locs.length && !locs.includes('Land')) mode = locs.includes('Water') ? 'eau' : locs.includes('Flying') ? 'ciel' : 'sol';
      if (i[0]) bits.push(i[0] === i[1] ? `niv. ${i[0]}` : `niv. ${i[0]}-${i[1]}`);
      const bio = [...new Set(i[2].split(',').filter(Boolean).map(b => BIOME_FR[b] || b.toLowerCase()))];
      if (bio.length) bits.push(bio.slice(0, 3).join(', '));
      if (locs.includes('Water') && mode === 'sol') bits.push('aussi sur l’eau');
      const times = i[4].split(',').filter(Boolean);
      if (times.length && times.length < 4) bits.push(times.map(t => TIME_FR[t] || t).join(' / ') + ' seulement');
    } else if (fixedLv[k]) {
      bits.push(`niv. ${Math.min(...fixedLv[k])}`, 'à un endroit fixe');
    }
    // Fréquence : part des cases du lieu ; sans case rattachée, « peu fréquent ».
    const rate = i ? Math.max(3, Math.round(i[6] * 0.45)) : 8;
    out.push([nameOf(k), mode, rate, bits.join(' · ')]);
  }
  return out;
}

/* --------------------------------------------------------------------------
 * 6. Rencontres uniques : légendaires, Pokémon Paradoxe des DLC, Fléaux…
 *    placées dans le lieu le plus proche de leur repère sur la carte.
 * ------------------------------------------------------------------------ */
interface Placed { region: Region; id: string; x: number; z: number }
function zonePoints(): Placed[] {
  const pts: Placed[] = [];
  for (const r of Object.keys(REGIONS) as Region[]) {
    for (const [id, a] of Object.entries(REGIONS[r].areas)) {
      const m = META[r][id];
      const p = m?.at || a.pos;
      if (m && p && m.kind !== 'mer') pts.push({ region: r, id, x: p[0], z: p[1] });
    }
    for (const [id, m] of Object.entries(META[r])) if (!REGIONS[r].areas[id] && m.at) pts.push({ region: r, id, x: m.at[0], z: m.at[1] });
  }
  return pts;
}
const POINTS = zonePoints();
const nearest = (r: Region, x: number, z: number) =>
  POINTS.filter(p => p.region === r).sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z))[0]?.id;

const SPECIALS: Record<string, (v: V, dlc: Set<SvDlc>) => Encounter[]> = {};
const addTo = (id: string, f: (v: V, dlc: Set<SvDlc>) => Encounter[]) => {
  const prev = SPECIALS[id];
  SPECIALS[id] = prev ? (v, d) => [...prev(v, d), ...f(v, d)] : f;
};
// Fléaux : arracher les 8 pieux d'une couleur, puis ouvrir le sanctuaire.
const STAKES: [string, FormKey, string, string][] = [
  ['wochien', '1001', 'grasswither', 'violets'], ['chienpao', '1002', 'icerend', 'jaunes'],
  ['tinglu', '1003', 'groundblight', 'verts'], ['chiyu', '1004', 'firescourge', 'bleus']
];
for (const [layer, k, shrine, color] of STAKES) {
  const zones = [...new Set(REGIONS.paldea.marks.filter(m => m.layer === layer && !m.k).map(m => nearest('paldea', m.x, m.z)))]
    .map(id => PALDEA_META[id!]?.name).filter(Boolean);
  addTo(shrine, () => [[nameOf(k), 'fixe', null, `Arrache les 8 pieux ${color} (${zones.join(', ')}), puis ouvre le sanctuaire ; niv. 60, jamais chromatique. Astuce : suis tous les cours d’histoire de Mme Mora à l’Académie, les 4 sanctuaires deviennent des points de vol`]]);
}
// Légendaires du Gourmet (Club BBQ de l'Académie Myrtille, après Le Disque Indigo).
for (const r of Object.keys(REGIONS) as Region[]) for (const m of REGIONS[r].marks) {
  if (m.layer !== 'Legendary' || !m.k) continue;
  const id = nearest(r, m.x, m.z);
  if (id) addTo(id, (_v, dlc) => dlc.has('disque') ? [[nameOf(m.k!), 'fixe', null,
    `Niv. ${m.lv ?? 70} : le Gourmet de l’Académie Myrtille donne l’indice contre des défis BBQ (après l’histoire du Disque Indigo), puis il apparaît ici`, ['disque-fin']]] : []);
}
// Septentria : Ogerpon et le Trio Fidèle.
for (const m of REGIONS.kitakami.marks) {
  if (!m.k || !['Ogerpon', 'Okidogi', 'Munkidori', 'Fezandipiti'].includes(m.layer)) continue;
  const id = nearest('kitakami', m.x, m.z)!;
  addTo(id, () => [[nameOf(m.k!), 'fixe', null, m.layer === 'Ogerpon'
    ? `Fin de l’histoire du Masque Turquoise (niv. ${m.lv})`
    : `Après l’histoire du Masque Turquoise (niv. ${m.lv}) ; position approximative`, m.layer === 'Ogerpon' ? [] : ['masque-fin']]]);
}
// Meloetta : Zone Côtière, rituel caché (pas besoin de finir le Disque Indigo).
for (const m of REGIONS.terarium.marks) {
  if (m.layer !== 'Meloetta' || !m.k) continue;
  addTo('coastalbiome', () => [[nameOf(m.k!), 'fixe', null, `Niv. ${m.lv ?? 70}, une seule. Vol : Classe en plein air côtière (près du Dédale des Torches), rive herbeuse près de l’eau : mets-toi au centre du petit tourbillon de feuilles, tourne sur toi-même (sens des aiguilles d’une montre) 10 s, puis ouvre l’Appareil Photo (flèche Bas), filtre Sépia, et balaie l’horizon : la musique change et Meloetta apparaît (souvent dans ton dos). Sauvegarde avant de lui parler`]]);
}
// Mordudor (forme Coffre) : un par coffre.
{
  const chests = [...new Set(REGIONS.paldea.chests.map(([x, z]) => nearest('paldea', x, z)))];
  for (const id of chests) if (id) addTo(id, () => [["Mordudor", 'sol', 4, 'forme Coffre : dans un coffre (un Mordudor par coffre, il revient) ; la forme Marche erre partout (Pièces de Mordudor)']]);
}
const SECOND_LEGEND = (n: string) => `2e ${n}, niv. 72 (celui de l’histoire, ta monture, ne peut jamais aller dans HOME ; celui-ci oui). Après le générique : vol au Poste d’Observation n° 4, descends au Labo Zéro, n’entre pas, contourne-le par l’extérieur côté eau et cristaux : il attend au bout d’une rampe de terre contre un pilier de cristal`;
const PERRIN = 'Après les photos de Lithia (200 au Pokédex Myrtille) ; niv. 75, un seul. ';
addTo('areazero', (v, dlc) => [
  ...only(v, 'e', [["Koraidon", "fixe", null, SECOND_LEGEND('Koraidon'), ["zero"]]]),
  ...only(v, 'v', [["Miraidon", "fixe", null, SECOND_LEGEND('Miraidon'), ["zero"]]]),
  ...(dlc.has('disque') ? [
    ["Terapagos", "fixe", null, "Fin de l’histoire du Disque Indigo (profondeurs de la Zone Zéro, niv. 85)", ["disque"]] as Encounter,
    ...only(v, 'e', [["Feu-Perçant", "fixe", null, PERRIN + "Tout en haut : depuis le Poste d’Observation n° 2, à droite vers la cascade centrale, au sommet près d’une antenne parabolique", ["zero", "myrtille200"]],
                     ["Ire-Foudre", "fixe", null, PERRIN + "En bas : depuis le Poste n° 3, à droite par l’herbe jusqu’à la rivière, puis à droite au pied de la cascade (bassin peu profond)", ["zero", "myrtille200"]]]),
    ...only(v, 'v', [["Roc-de-Fer", "fixe", null, PERRIN + "Niveaux inférieurs : depuis le Poste n° 2, droit devant, descends la grande dalle rocheuse inclinée et contourne-la par derrière", ["zero", "myrtille200"]],
                     ["Chef-de-Fer", "fixe", null, PERRIN + "En hauteur : depuis le Poste n° 1, vise la gauche de la cascade d’en face, dans une alcôve juste sous le rebord de la falaise", ["zero", "myrtille200"]]])
  ] : [])
]);
addTo('timelesswoods', () => [["Ursaking", "fixe", null, "Ursaking Lune Vermeille (la seule façon d’avoir Ursaking ici : le Bloc de Tourbe n’existe pas). Quête de Lithia : bats-la à l’ouest du Centre Culturel de Jaderaude, rejoins-la dans la Forêt Ternelle (Migalos sauvage), photographie 10 espèces de nuit dans la brume, puis bats Ursaking niv. 70 : capture garantie, jamais chromatique", ["septentria150"]]]);
addTo('mossuitown', () => [["Caninos de Hisui", "cadeau", null, "Offert par Lithia à Jaderaude après Ursaking Lune Vermeille (avec un Mouchoir Choix) ; niv. 15, jamais chromatique", ["septentria150"]]]);
addTo('mossuitown', (_v, dlc) => dlc.has('disque') ? [["Pêchaminus", "fixe", null, "Épilogue « Panique au Mochi », niv. 88. 1) Cadeau Mystère « Baie Pêcha Fabuleuse » : Poké Portail → Cadeau Mystère → Via Internet (toujours disponible, sans abonnement). 2) Histoire de Paldea finie + Tournoi de l’Académie fait une fois + Terapagos capturé. 3) À Jaderaude, Boutique Pêcha : examine la décoration rose du comptoir", ["masque-fin", "disque-fin"]]] : []);

/* --------------------------------------------------------------------------
 * 7. Assemblage des zones.
 * ------------------------------------------------------------------------ */
interface ZoneDef { region: Region; zone: Omit<Zone, 'enc'>; area?: AreaGen; extra?: Meta['extra'] }
const ZONE_DEFS: ZoneDef[] = [];
for (const r of Object.keys(REGIONS) as Region[]) {
  const add = (id: string, m: Meta, a?: AreaGen) => {
    const p = m.at || a?.pos;
    if (!p) return;
    const [x, y] = svToMap(r, p[0], p[1]);
    ZONE_DEFS.push({ region: r, area: a, extra: m.extra, zone: {
      id, name: m.name, kind: m.kind, req: m.req || REQ_OF[r], x, y, lp: m.lp, map: MAP_OF[r],
      ...(m.info ? { info: m.info } : {}) } });
  };
  // Dans l'ordre des tables META (la première zone est le point de départ : Cuchalaga).
  for (const [id, m] of Object.entries(META[r])) add(id, m, REGIONS[r].areas[id]);
}

/** Passages : chaque lieu relié à ses 3 plus proches voisins de la même carte
 *  (monde ouvert) ; la mer se rejoint à la nage. Entre les cartes : le voyage
 *  depuis la carte (Septentria : car scolaire ; Myrtille : avion). */
function buildLinks(): Link[] {
  const out: Link[] = [];
  const has = new Set<string>();
  const push = (l: Link) => { const k = [l.a, l.b].sort().join('|'); if (!has.has(k)) { has.add(k); out.push(l); } };
  for (const d of ZONE_DEFS) {
    const same = ZONE_DEFS.filter(o => o !== d && o.zone.map === d.zone.map);
    const near = same.sort((a, b) => Math.hypot(a.zone.x - d.zone.x, a.zone.y - d.zone.y) - Math.hypot(b.zone.x - d.zone.x, b.zone.y - d.zone.y)).slice(0, 3);
    for (const o of near) {
      const sea = d.zone.kind === 'mer' || o.zone.kind === 'mer';
      push({ a: d.zone.id, b: o.zone.id, ...(sea ? { via: 'surf' as const } : {}) });
    }
  }
  push({ a: 'mesagoza', b: 'mossuitown', via: 'train', note: 'Voyage vers Septentria : depuis la carte, une fois le voyage scolaire commencé' });
  push({ a: 'mesagoza', b: 'blueberryacademy', via: 'train', note: 'Voyage vers l’Académie Myrtille : depuis la carte, une fois l’échange scolaire commencé' });
  return out;
}
const LINKS = buildLinks();

const ACCESS_TEXT: Record<string, string> = {
  depart: "Arrivée à l’Académie", b1: "1 badge", b2: "2 badges", b3: "3 badges", b4: "4 badges", b5: "5 badges", b6: "6 badges", b7: "7 badges", b8: "8 badges",
  sprint: "Ruée (1er Titan)", nage: "Nage (Titan de la Zone Ouest n° 1)", saut: "Saut", planer: "Vol plané", escalade: "Escalade",
  ligue: "Maître de la Ligue", zero: "Fin de l’histoire (Zone Zéro)",
  masque: "DLC Le Masque Turquoise", "masque-fin": "Fin du Masque Turquoise", disque: "DLC Le Disque Indigo", "disque-fin": "Fin du Disque Indigo",
  septentria150: "150 au Pokédex de Septentria", myrtille200: "200 au Pokédex Myrtille (photos de Lithia)"
};

/* --------------------------------------------------------------------------
 * 8. Pierres et objets d'évolution : boutiques et objets au sol (Serebii).
 * ------------------------------------------------------------------------ */
const EN_ITEM: Record<string, string> = {
  'Fire Stone': 'Pierre Feu', 'Water Stone': 'Pierre Eau', 'Thunder Stone': 'Pierre Foudre', 'Leaf Stone': 'Pierre Plante', 'Moon Stone': 'Pierre Lune',
  'Sun Stone': 'Pierre Soleil', 'Shiny Stone': 'Pierre Éclat', 'Dusk Stone': 'Pierre Nuit', 'Dawn Stone': 'Pierre Aube', 'Ice Stone': 'Pierre Glace',
  'Oval Stone': 'Pierre Ovale', 'Razor Claw': 'Griffe Rasoir', 'Razor Fang': 'Croc Rasoir', 'Sweet Apple': 'Pomme Sucrée', 'Tart Apple': 'Pomme Acidulée',
  'Cracked Pot': 'Théière Fêlée', 'Chipped Pot': 'Théière Ébréchée', 'Unremarkable Teacup': 'Bol Médiocre', 'Masterpiece Teacup': 'Bol Exceptionnel',
  'Metal Alloy': 'Métal Composite', 'Auspicious Armor': 'Armure de la Fortune', 'Malicious Armor': 'Armure de la Rancune',
  'Galarica Cuff': 'Bracelet Galanoa', 'Galarica Wreath': 'Couronne Galanoa', 'Strawberry Sweet': 'Fraise en Sucre',
  // Objets à tenir pendant un échange : lieux de Serebii, complétés par Gemini (EXTRA).
  "King's Rock": 'Roche Royale', 'Metal Coat': 'Peau Métal', 'Dragon Scale': 'Écaille Draco', 'Upgrade': 'Améliorator',
  'Prism Scale': 'Bel’Écaille', 'Protector': 'Protecteur', 'Electirizer': 'Électriseur', 'Magmarizer': 'Magmariseur',
  'Dubious Disc': 'CD Douteux', 'Reaper Cloth': 'Tissu Fauche'
};
const METHOD_FR = (s: string) => s.replace(/Hidden in (the )?ground/i, 'caché dans le sol').replace(/Auction/i, 'enchères')
  .replace(/Hidden item in (a |the )?/i, 'caché : ').replace(/ - (\d+(\.\d+)?)% chance/i, ' ($1 %)');
const SPOTS: Record<string, Stone['spots']> = {};
for (const r of Object.keys(REGIONS) as Region[]) for (const [id, a] of Object.entries(REGIONS[r].areas)) {
  if (!META[r][id]) continue;
  for (const [it, how] of a.items) {
    const fr = EN_ITEM[it.replace(/’/g, "'")];
    if (fr) (SPOTS[fr] ||= []).push({ zone: id, note: `${META[r][id].name} : ${METHOD_FR(how)} (texte de Serebii, en anglais)` });
  }
}
const SHOP: Record<string, string> = {
  'Pierre Feu': `${DELIBIRD}, 3 000 ₽`, 'Pierre Eau': `${DELIBIRD}, 3 000 ₽`, 'Pierre Foudre': `${DELIBIRD}, 3 000 ₽`, 'Pierre Plante': `${DELIBIRD}, 3 000 ₽`,
  'Pomme Sucrée': `${DELIBIRD}, 2 200 ₽`, 'Pomme Acidulée': `${DELIBIRD}, 2 200 ₽`, 'Griffe Rasoir': 'Rézo Cadoizo de Mesaledo, 15 000 ₽ (à partir de 4 badges)',
  'Métal Composite': 'magasin de l’Académie Myrtille, 300 PCo'
};
const PRICE: Record<string, number> = { 'Pierre Feu': 3000, 'Pierre Eau': 3000, 'Pierre Foudre': 3000, 'Pierre Plante': 3000, 'Pomme Sucrée': 2200, 'Pomme Acidulée': 2200, 'Griffe Rasoir': 15000 };
/* Réponses Gemini du 30/11/2026 (objets à tenir pendant un échange). Les
 * sans ce que Gemini lui-même ne garantissait pas (prix, boutique Myrtille). */
const BLUEBERRY = 'Le Disque Indigo : Imprimante à Objets du Club de la Ligue (au hasard)';
const ITEM_EXTRA: Record<string, string> = {
  'Roche Royale': 'tenue par 5 % des Ramoloss, Flagadoss, Roigada, Hariyama, Têtarte, Tartard et Tarpaud sauvages (Larcin) ; talent Ramassage ; Imprimante à Objets du Club de la Ligue (Le Disque Indigo, au hasard)',
  'Peau Métal': 'tenue par 5 % des Magnéti, Magnéton, Archéomire, Archéodong, Airmure et Terhal sauvages (Larcin) ; Imprimante à Objets du Club de la Ligue (Le Disque Indigo, au hasard)',
  'Écaille Draco': `${BLUEBERRY} ; tenue par 5 % des Hypotrempe, Hypocéan, Hyporoi, Minidraco, Draco, Dracolosse et Draby sauvages (Larcin)`,
  'Améliorator': BLUEBERRY,
  'Bel’Écaille': `${BLUEBERRY}`,
  'Protecteur': BLUEBERRY,
  'Électriseur': `${BLUEBERRY} ; tenu par 5 % des Élekid et Élektek du Terra-Dôme (Larcin)`,
  'Magmariseur': `${BLUEBERRY} ; tenu par 5 % des Magby et Magmar du Terra-Dôme (Larcin)`,
  'CD Douteux': BLUEBERRY,
  'Tissu Fauche': `${BLUEBERRY}`
};
function stones(): Record<string, Stone> {
  const out: Record<string, Stone> = {};
  for (const fr of new Set([...Object.values(EN_ITEM), ...Object.keys(SHOP)])) {
    const spots = SPOTS[fr] || [];
    const auction = spots.some(s => /enchères/.test(s.note));
    const ground = [...new Set(spots.filter(s => !/enchères/.test(s.note)).map(s => s.note.split(' : ')[0]))];
    const where = [SHOP[fr], ground.length ? `au sol ou cachée : ${ground.slice(0, 6).join(', ')}${ground.length > 6 ? '…' : ''}` : '', auction ? AUCTION : '', ITEM_EXTRA[fr] || ''].filter(Boolean);
    out[fr] = { price: PRICE[fr] ?? null, req: 'depart', free: where.length ? where.join(' ; ') : 'à vérifier : où l’obtenir', spots };
  }
  out['Rouleau des Ténèbres'] = { price: null, req: 'disque-fin', free: 'enchères de Porto Marinada si tu as un Wushours dans tes boîtes (Rouleau des Ténèbres ou de l’Eau)', spots: [{ zone: 'portomarinada', note: 'enchères (si tu as un Wushours)' }] };
  out['Griffe Rasoir'].req = 'b4';
  // Obsidienne et Bloc de Tourbe n'existent pas dans Écarlate / Violet (évolutions retirées plus haut).
  out['Pomme Nectar'] = { price: null, req: 'masque', free: 'étal de pommes sans vendeur des Rives du Confluent (Septentria), 500 ₽, à volonté', spots: [{ zone: 'mossfellconfluence', note: 'Rives du Confluent : étal de pommes sans vendeur, 500 ₽' }] };
  return out;
}
const STONES = stones();

/* --------------------------------------------------------------------------
 * 9. Assemblage par version et DLC.
 * ------------------------------------------------------------------------ */
const SPECIAL: Record<FormKey, string> = {
  "1009": "Serpente-Eau : seulement en Raid Téracristal d’événement (Écarlate ; dans Violet, rejoins en ligne le raid d’un joueur Écarlate). Prochain : raids 5★ du 4 décembre 2026 au 7 janvier 2027. Un seul par sauvegarde. Il ne compte pas pour Meloetta chromatique (HOME).",
  "1010": "Vert-de-Fer : seulement en Raid Téracristal d’événement (Violet ; dans Écarlate, rejoins en ligne le raid d’un joueur Violet). Prochain : raids 5★ du 4 décembre 2026 au 7 janvier 2027. Un seul par sauvegarde. Il ne compte pas pour Meloetta chromatique (HOME)."
};
const keyOf = (name: string) => { const k = keyByName(name); return k && ALL_KEYS.has(k) ? k : undefined; };

function zonesFor(v: V, dlc: Set<SvDlc>): Zone[] {
  return ZONE_DEFS.filter(d => !DLC_OF[d.region] || dlc.has(DLC_OF[d.region]!)).map(d => ({
    ...d.zone,
    enc: [...(d.area ? wildEncounters(d.area, v) : []), ...(d.extra ? d.extra(v, dlc) : []), ...(SPECIALS[d.zone.id]?.(v, dlc) || [])]
  }));
}

/** Exclusivités : formes trouvables dans une version et pas dans l'autre (DLC compris). */
function exclusives(): Record<SvVersion, Set<string>> {
  const all = new Set<SvDlc>(['masque', 'disque']);
  const has: Record<V, Set<string>> = { e: new Set(), v: new Set() };
  for (const v of ['e', 'v'] as V[]) for (const z of zonesFor(v, all)) for (const e of z.enc) { const k = keyOf(e[0]); if (k) has[v].add(k); }
  return { ecarlate: new Set([...has.v].filter(n => !has.e.has(n))), violet: new Set([...has.e].filter(n => !has.v.has(n))) };
}

const CACHE: Record<string, GameData> = {};
const DLC_NAME: Record<SvDlc, string> = { masque: 'Le Masque Turquoise', disque: 'Le Disque Indigo' };

export function svData(version: SvVersion, dlcList: string[] = []): GameData {
  const dlc = new Set(dlcList.filter((d): d is SvDlc => d === 'masque' || d === 'disque'));
  const id = `${version}:${[...dlc].sort().join('+')}`;
  if (CACHE[id]) return CACHE[id];
  const v: V = version === 'ecarlate' ? 'e' : 'v';
  const title = version === 'ecarlate' ? 'Écarlate' : 'Violet';
  const other = version === 'ecarlate' ? 'Violet' : 'Écarlate';
  const ZONES = zonesFor(v, dlc);
  const owned = new Set(ZONES.flatMap(z => z.enc.map(e => keyOf(e[0]))).filter(Boolean) as string[]);
  const AWAY_REASON: Record<FormKey, string> = {};
  exclusives()[version].forEach(k => { AWAY_REASON[k] = `Exclusif ${other}`; });
  // Sans un DLC : ses Pokémon sont listés (ils comptent pour HOME) mais hors d'atteinte.
  for (const d of ['masque', 'disque'] as SvDlc[]) {
    if (dlc.has(d)) continue;
    for (const z of zonesFor(v, new Set([...dlc, d]))) for (const e of z.enc) {
      const k = keyOf(e[0]);
      if (k && !owned.has(k)) AWAY_REASON[k] ||= `Dans le DLC ${DLC_NAME[d]} (pas coché pour cette sauvegarde)`;
    }
  }
  ['906', '909', '912'].forEach(k => { AWAY_REASON[k] ||= 'Starter non choisi (pas de 2e chance dans le jeu, même dans les DLC). Seul : Pokémon HOME offre les 3 starters de Paldea (niv. 5, talent caché) une fois un Pokémon d’Écarlate / Violet déposé dans HOME — récupère-les dans HOME puis ramène-les dans ta partie. Sinon échange'; });
  const MILESTONES = [...BASE_MILESTONES, ...(dlc.has('masque') ? TEAL_MILESTONES : []), ...(dlc.has('disque') ? INDIGO_MILESTONES : [])];
  const known = new Set(MILESTONES.map(m => m.id));
  const data: GameData = {
    game: 'sv', version, title,
    SPECIES_KEYS: MAIN, EXTRA_KEYS: EXTRA, mainLabel: 'Paldea, Septentria, Myrtille',
    extra: { label: 'Formes régionales et hors Pokédex', short: 'En plus', hint: 'Formes d’Alola, de Galar et de Hisui, Tauros de Paldea des autres races, légendaires du Gourmet (Disque Indigo), Meloetta' },
    EVOLUTIONS,
    MILESTONES,
    // Une rencontre qui demande un jalon d'un DLC absent disparaît avec lui.
    ZONES: ZONES.map(z => ({ ...z, enc: z.enc.filter(e => (e[4] || []).every(r => known.has(r))) })),
    LINKS: LINKS.filter(l => ZONES.some(z => z.id === l.a) && ZONES.some(z => z.id === l.b)),
    ACCESS_TEXT, ZONE_ACCESS_TEXT: {}, AWAY_REASON, SPECIAL, STONES,
    shop: { zone: 'mesagoza', text: 'Rézo Cadoizo (Mesaledo)' },
    MODE_REQ: { eau: ['nage'] },
    flyMilestone: 'depart', surfMilestone: 'nage',
    away: {
      method: 'Avec un ami (échange)', badge: 'Avec un ami', reason: `Pas faisable seul dans ${title}`,
      steps: () => [
        'Échange avec un ami : Poké Portail → Échange par code (8 chiffres), en local ou en ligne',
        `Ou attrape-le dans une sauvegarde ${other} et fais-le passer par HOME : il est marqué Paldea, il compte`
      ]
    },
    tradeEvoFriend: true,
    breeding: {
      req: 'depart', zone: 'mesagoza', where: 'Pique-nique (n’importe où) : deux Pokémon compatibles dans l’équipe, les œufs apparaissent dans le panier', regionalEggs: true,
      // Ne pondent pas : légendaires, fabuleux, Paradoxe, Fléaux, Mordudor, Métamorph (parent)…
      noEgg: ['132', '144', '145', '146', '243', '244', '245', '249', '250', '380', '381', '382', '383', '384', '638', '639', '640', '643', '644', '646', '648', '791', '792', '800', '891', '892', '896', '897',
        '984', '985', '986', '987', '988', '989', '990', '991', '992', '993', '994', '995', '999', '1000', '1001', '1002', '1003', '1004', '1005', '1006', '1007', '1008', '1009', '1010',
        '1014', '1015', '1016', '1017', '1020', '1021', '1022', '1023', '1024', '1025', '30', '31']
    },
    tradePlace: z => `à ${z}`,
    maps: [
      { id: 'paldea', name: 'Paldea', terrain: 'paldea' },
      ...(dlc.has('masque') ? [{ id: 'septentria', name: 'Septentria', terrain: 'septentria' }] : []),
      ...(dlc.has('disque') ? [{ id: 'terarium', name: 'Zone Terarium', terrain: 'terarium' }] : [])
    ],
    goal: 'living',
    askChoice: ['starter'],
    hunt: false,
    rateWords: true
  };
  CACHE[id] = data;
  return data;
}
