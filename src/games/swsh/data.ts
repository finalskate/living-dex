/* ==========================================================================
 * games/swsh/data.ts — Épée / Bouclier (Switch, 2019) + Isolarmure, Couronneige
 * --------------------------------------------------------------------------
 * Données seulement. `swshData(version, dlc)` assemble le module lu par le
 * moteur commun pour une version (exclusivités) et les DLC cochés dans la
 * sauvegarde (cartes, jalons et Pokémon des DLC).
 *
 * Sources (29/11/2026) :
 *   - Rencontres : PokéAPI (sword, shield et les versions des deux DLC) :
 *     herbes, Pokémon visibles et errants, eau, ciel, coins de pêche, arbres
 *     à baies, météo, Raids Dynamax par antre, Aventure Dynamax
 *     (scripts/fetch-swsh.mjs → encounters.gen.json). Dons, fixes, échanges :
 *     PokéAPI aussi, recopiés ici avec leurs conditions.
 *   - Évolutions : PokéAPI (scripts/fetch-evos.mjs swsh sword-shield 898),
 *     corrigées pour les formes de Galar (Miaouss de Galar → Berserkatt,
 *     Smogo → Smogogo de Galar, Darumarond de Galar → Pierre Glace…).
 *   - Plafond de capture par badge (sans badge : niv. 20, puis 25, 30 … 55,
 *     plus de limite au 8e) : Game8, GFinity, Gamer Guides.
 *   - Vélo aquatique : Route 9, après Ludester (Game8, PowerPyx). Canne :
 *     dès le départ (une seule canne dans le jeu).
 *   - HOME : Keldeo chromatique quand Galar + Isolarmure + Couronneige sont
 *     complets dans HOME avec des Pokémon marqués Galar (attrapés / éclos dans
 *     Épée / Bouclier ou leurs DLC), Zarude exclu (pokemon.com, Game8,
 *     Bulbapedia). Récompenses des Taupiqueur d'Alola : PokéAPI, recoupé
 *     avec pokejungle / HyperX.
 *   - Objets, raids, fossiles, cadeaux, Régiona, Regigigas, Spiritomb :
 *     réponses de Gemini (29/11/2026, d'après Poképédia, Serebii,
 *     Bulbapedia) : PCo à Kickenham, Trou Brothers, plus de Rocher Mousse
 *     ni Glacé (Pierres Plante et Glace), seuils des Raids par badge.
 * ========================================================================== */

import gen from './encounters.gen.json';
import evos from './evolutions.gen.json';
import dexes from '../../home/dexes.gen.json';
import { keyByName, nameOf, type FormKey } from '../../home/forms';
import type { EncMode, Encounter, Evolution, GameData, Link, Milestone, Stone, Zone } from '../types';

export type SwshVersion = 'epee' | 'bouclier';
export type SwshDlc = 'isolarmure' | 'couronneige';
type V = 'ep' | 'bo';
type Row = [FormKey, string, number, number, number, number, number, string];
const AREAS = gen.areas as unknown as Record<string, Row[]>;

/* --------------------------------------------------------------------------
 * 1. Pokédex. Principal : les trois Pokédex de HOME (Galar, Isolarmure,
 *    Couronneige : 584 espèces). En plus : les formes régionales et ce que
 *    le jeu offre hors de ces Pokédex (Grand Antre Dynamax, Taupiqueur
 *    d'Alola…).
 * ------------------------------------------------------------------------ */
const SWSH_DEX = (dexes.dexes as { id: string; parts: { name: string; species: number[] }[] }[]).find(d => d.id === 'swsh')!;
const PART = (name: string) => new Set(SWSH_DEX.parts.find(p => p.name === name)!.species.map(String));
export const GALAR_DEX = PART('Galar');
export const ARMOR_DEX = PART('Isolarmure');
export const TUNDRA_DEX = PART('Couronneige');
const MAIN: FormKey[] = [...new Set([...GALAR_DEX, ...ARMOR_DEX, ...TUNDRA_DEX])].sort((a, b) => Number(a) - Number(b));
/** Espèces des trois Pokédex comptées pour Keldeo chromatique (Zarude exclu). */
export const KELDEO_KEYS = new Set(MAIN.filter(k => k !== '893'));

const EXTRA: FormKey[] = [
  // Formes de Galar
  '52-galar', '77-galar', '78-galar', '79-galar', '80-galar', '83-galar', '110-galar', '122-galar', '144-galar', '145-galar', '146-galar',
  '199-galar', '222-galar', '263-galar', '264-galar', '554-galar', '555-galar', '562-galar', '618-galar',
  // Formes d'Alola (Isolarmure : Taupiqueur d'Alola, échanges ; Raids)
  '26-alola', '27-alola', '28-alola', '37-alola', '38-alola', '50-alola', '51-alola', '52-alola', '53-alola', '103-alola', '105-alola',
  // Hors des Pokédex de Galar : Grand Antre Dynamax, starters d'Alola et de Hoenn, Ultra-Chimères…
  ...['150', '243', '244', '245', '249', '250', '253', '254', '256', '257', '259', '260', '380', '381', '382', '383', '384',
    '480', '481', '482', '483', '484', '485', '486', '487', '488', '641', '642', '643', '644', '645', '646', '647', '716', '717', '718',
    '722', '723', '724', '725', '726', '727', '728', '729', '730', '785', '786', '787', '788', '789', '790', '791', '792',
    '793', '794', '795', '796', '797', '798', '799', '800', '803', '804', '805', '806'].filter(k => !MAIN.includes(k))
];

/* --------------------------------------------------------------------------
 * 2. Évolutions : générées, puis formes de Galar et règles d'Épée / Bouclier.
 * ------------------------------------------------------------------------ */
const PCO = 'Centre Pokémon de Kickenham, vendeuse de la Ligue à droite du comptoir : 10 PCo (PCo gagnés à la Tour de Combat, après la Ligue)';
const ITEM_WHERE: Record<string, string> = {
  "Roche Royale":  "pas en vente contre des PCo ; NigoMix 3000 (Dojo, Isolarmure), marchand de Watts de la Pente Enneigée (offre du jour, Couronneige), tenue par des Têtarte / Tartard / Tarpaud / Brutalibré sauvages",
  "Peau Métal":    "pas en vente contre des PCo ; Trou Brothers (Prairie Entre-Ponts, contre des Watts), Bonnes affaires d’Old Chister (5 % des jours), tenue par des Archéodong sauvages (5 %)",
  "Écaille Draco": "pas en vente contre des PCo ; au sol sur la petite île à l’ouest de la Plaine des Efforts (Isolarmure) et à la Croisée Trois-Voies (Couronneige), NigoMix 3000, tenue par des Hypocéan sauvages (5 %)",
  "Améliorator":   "pas en vente contre des PCo ; au sol à la Plaine des Efforts (Isolarmure), NigoMix 3000",
  "Bel’Écaille":   "pas en vente contre des PCo ; dans l’eau du Lac Milobellus Sud (elle réapparaît), sur l’eau de la Route 2, au Lac Poké Ball (Couronneige, au pied d’un arbre à l’ouest de la rivière)",
  "Protecteur":    `${PCO} ; au sol sur la petite île à l’est de la Route 9 (Vélo aquatique) et aux Sables de Kudsac (Isolarmure), Bonnes affaires d’Old Chister (7 % des jours), NigoMix 3000`,
  "Électriseur":   "pas en vente contre des PCo ; au Repos du Géant (Couronneige, au pied d’un arbre devant l’étang du plateau), marchand de Watts de la Pente Enneigée (offre du jour), parfois tenu par des Pokémon sauvages (5 %)",
  "Magmariseur":   "pas en vente contre des PCo ; aux Galeries Monte-Pic (Couronneige, sur la gauche, vers la Pente Enneigée), marchand de Watts de la Pente Enneigée (offre du jour)",
  "CD Douteux":    "pas en vente contre des PCo ; sur une toute petite île de la Mer Eau-Hisse au sud-est de la gare (Isolarmure), NigoMix 3000",
  "Tissu Fauche":  `${PCO} ; quête de la Lettre Jaunie (une fillette de Kickenham), Bonnes affaires d’Old Chister (7 % des jours)`,
  "Sachet Senteur":`${PCO} ; récompense au hasard des Cafés de Combat (Motorby, Kickenham, Winscor : un combat par jour et par café)`,
  "Chantibonbon":  `${PCO} ; récompense au hasard des Cafés de Combat (Motorby, Kickenham, Winscor : un combat par jour et par café)`
};
const tradeItem = (item: string) => `échange en tenant l’objet — ${ITEM_WHERE[item]}`;
const ALL_KEYS = new Set([...MAIN, ...EXTRA]);
const BASE_EVOS = { ...(evos as Record<FormKey, Evolution>) };
// Kanto : en Galar, Smogo et Mime Jr. donnent les formes de Galar ; les formes de Kanto viennent d'échanges.
delete BASE_EVOS['110']; delete BASE_EVOS['122'];
// Espèces absentes d'Épée / Bouclier : pas d'évolution à proposer.
for (const [to, e] of Object.entries(BASE_EVOS)) if (!ALL_KEYS.has(to) || !ALL_KEYS.has(e.from)) delete BASE_EVOS[to];
const EVOLUTIONS: Record<FormKey, Evolution> = {
  ...BASE_EVOS,
  // Formes de Galar
  "863": { from: "52-galar", how: { lvl: 28 } },
  "78-galar": { from: "77-galar", how: { lvl: 40 } },
  "80-galar": { from: "79-galar", how: { item: "Bracelet Galanoa" } },
  "199-galar": { from: "79-galar", how: { item: "Couronne Galanoa" } },
  "865": { from: "83-galar", how: { note: "trois coups critiques dans un même combat (Canarticho de Galar), puis monte d’un niveau ou attends la fin du combat" } },
  "110-galar": { from: "109", how: { lvl: 35, note: "en Galar, Smogo donne Smogogo de Galar" } },
  "122-galar": { from: "439", how: { note: "monte d’un niveau en connaissant Copie (en Galar, Mime Jr. donne M. Mime de Galar)" } },
  "866": { from: "122-galar", how: { lvl: 42 } },
  "864": { from: "222-galar", how: { lvl: 38 } },
  "264-galar": { from: "263-galar", how: { lvl: 20 } },
  "862": { from: "264-galar", how: { lvl: 35, note: "la nuit" } },
  "555": { from: "554", how: { lvl: 35 } },
  "555-galar": { from: "554-galar", how: { item: "Pierre Glace" } },
  "867": { from: "562-galar", how: { note: "perds au moins 49 PV en un combat sans être K.O., puis passe sous l’arche de pierre de la Fosse des Sables (Terres Sauvages)" } },
  // Formes d'Alola (les formes de base évoluent comme à Alola)
  "28-alola": { from: "27-alola", how: { item: "Pierre Glace" } },
  "38-alola": { from: "37-alola", how: { item: "Pierre Glace" } },
  "51-alola": { from: "50-alola", how: { lvl: 26 } },
  "53-alola": { from: "52-alola", how: { friend: true } },
  // Galar (Phyllali / Givrali : pas de Rocher Mousse ni Glacé, Pierres Plante et Glace, déjà générées)
  "869": { from: "868", how: { item: "Fraise en Sucre", note: "tiens un Sucre (Fraise, Baie, Cœur, Fleur, Trèfle, Étoile ou Ruban en Sucre) et fais tourner ton personnage sur lui-même (stick gauche) : la forme dépend du Sucre, de l’heure et du sens" } },
  "892": { from: "891", how: { note: "Tour des Ténèbres (Shifours Poing Final) ou Tour de l’Eau (Shifours Mille Poings), Isolarmure : une seule par partie" } },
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
  "477": { from: "356", how: { trade: true, item: "Tissu Fauche", note: tradeItem("Tissu Fauche") } },
  "683": { from: "682", how: { trade: true, item: "Sachet Senteur", note: tradeItem("Sachet Senteur") } },
  "685": { from: "684", how: { trade: true, item: "Chantibonbon", note: tradeItem("Chantibonbon") } }
};

/* --------------------------------------------------------------------------
 * 3. Jalons. Le badge fixe le niveau maximal qu'on peut attraper : il est
 *    déduit du niveau des Pokémon de chaque zone (CAPS).
 * ------------------------------------------------------------------------ */
const BASE_MILESTONES: Milestone[] = [
  { id:"depart",    label:"Starter reçu (Paddoxton)",                hint:"Route 1, Brasswick, Route 2 (la Canne est là dès le départ)", where:"paddoxton" },
  { id:"sauvages",  label:"Terres Sauvages et Motorby",              hint:"Sans badge : capture jusqu’au niv. 20. Taxi Volant ; Abords de Motorby, Route 3, Mine de Galar, Route 4", where:"plaine-verdoyante" },
  { id:"b1",        label:"Badge Plante (Greenbury)",                hint:"Capture jusqu’au niv. 25 ; Route 5 (Pension, Vélo Rotom), Raids 2★", where:"greenbury" },
  { id:"b2",        label:"Badge Eau (Skifford)",                    hint:"Capture jusqu’au niv. 30 ; Mine de Galar n° 2", where:"skifford" },
  { id:"b3",        label:"Badge Feu (Motorby)",                     hint:"Capture jusqu’au niv. 35 ; nord des Terres Sauvages, Kickenham, Route 6 ; Raids 3★", where:"motorby" },
  { id:"b4",        label:"4e badge : Combat (Épée) ou Spectre (Bouclier), Old Chister", hint:"Capture jusqu’au niv. 40 ; Forêt de Lumirinth", where:"old-chister" },
  { id:"b5",        label:"Badge Fée (Corrifey)",                    hint:"Capture jusqu’au niv. 45 ; Routes 7 et 8", where:"corrifey" },
  { id:"b6",        label:"6e badge : Roche (Épée) ou Glace (Bouclier), Ludester", hint:"Capture jusqu’au niv. 50 ; Route 9 ; Raids 4★ (les 2★ disparaissent ; les 1★ ont disparu au 4e badge)", where:"ludester" },
  { id:"veloeau",   label:"Vélo Rotom aquatique (Route 9)",           hint:"L’eau partout : lacs des Terres Sauvages, Baie de Ludester", where:"route-9" },
  { id:"b7",        label:"Badge Ténèbres (Smashings)",               hint:"Capture jusqu’au niv. 55", where:"smashings" },
  { id:"b8",        label:"Badge Dragon (Kickenham)",                 hint:"Plus de limite de niveau ; Route 10, Winscor ; Raids 5★ (un antre sur trois en 3★, 4★ ou 5★)", where:"kickenham" },
  { id:"ligue",     label:"Maître de la Ligue (Winscor)",             hint:"Éthernatos (fin de l’histoire) ; PCo (Tour de Combat) ; Type:0 (Tour de Combat), Salamèche (chambre de Tarak), Zacian / Zamazenta (après l’histoire de l’après-Ligue)", where:"winscor" }
];
const ARMOR_MILESTONES: Milestone[] = [
  { id:"isolarmure", label:"Arrivée sur l’Isolarmure (train de Brasswick)", hint:"Pass d’extension ; niveaux adaptés à tes badges ; Taupiqueur d’Alola à chercher", where:"plaine-salutation" },
  { id:"dojo1",     label:"Dojo de la Maîtrise : 1re épreuve",        hint:"Bulbizarre ou Carapuce (un seul au choix)", where:"dojo" },
  { id:"dojo3",     label:"Dojo de la Maîtrise : 3e épreuve",         hint:"Wushours ; puis les Tours (Shifours)", where:"dojo" },
  { id:"dojo-fin",  label:"Mustar battu (fin de l’histoire d’Isolarmure)", hint:"Porygon offert par Hortensio au Dojo", where:"dojo" }
];
const TUNDRA_MILESTONES: Milestone[] = [
  { id:"couronneige", label:"Arrivée à Couronneige (train de Brasswick)", hint:"Pass d’extension ; Grand Antre Dynamax (Aventures Dynamax)", where:"plateau-beau-gant" },
  { id:"sylveroy",  label:"Sylveroy capturé (Hameau Gelé sauvé)",      hint:"Cosmog (Hameau Gelé) ; Blizzeval ou Spectreval (un seul au choix)", where:"temple-couronne" },
  { id:"legendes",  label:"Missions légendaires du Pr Pionnier",       hint:"Oiseaux de Galar, Regi (ruines), Ultra-Chimères (Grand Antre)", where:"hameau-gele" }
];

/** Plafond de capture : niveau maximal avec le jalon. */
const CAPS: [string, number][] = [['depart', 20], ['b1', 25], ['b2', 30], ['b3', 35], ['b4', 40], ['b5', 45], ['b6', 50], ['b7', 55], ['b8', 999]];
const capReq = (lv: number) => (CAPS.find(([, c]) => lv <= c) || CAPS[CAPS.length - 1])[0];
/** Raids : badges qui débloquent les antres 1★ à 5★ (1, 3, 6 puis 8 badges). */
const STAR_REQ = ['sauvages', 'b1', 'b3', 'b6', 'b8'];

/* --------------------------------------------------------------------------
 * 4. Zones. x/y : cartes de MapGalar.tsx (0-1000 × 20-850). `areas` = lieux
 *    PokéAPI ; `extra` = cadeaux, échanges, fixes, fossiles. `dlc` = zone
 *    d'un DLC (absente si le DLC n'est pas coché).
 * ------------------------------------------------------------------------ */
interface ZoneDef extends Omit<Zone, 'enc'> { areas: string[]; dlc?: SwshDlc; extra?: (v: V, dlc: Set<SwshDlc>) => Encounter[] }
const only = (v: V, want: V, e: Encounter[]): Encounter[] => (v === want ? e : []);
/** Pokémon très forts visibles qui réapparaissent (rencontres « fixes » de PokéAPI qui n'en sont pas). */
const strong = (name: string, lv: number, more = '', mode: EncMode = 'sol'): Encounter => [name, mode, null, `niv. ${lv} · très fort, visible, il réapparaît${more ? ' · ' + more : ''}`, [capReq(lv)]];
const raids = (id: string) => [`${id}-raids`];
/** Fossiles : Oiseau et Aileron communs dans Épée, Poisson et Dragon communs dans Bouclier (les autres : très rares, Jumeau précis seulement). */
const FOSSIL_COMMON: Record<V, string[]> = { ep: ['Oiseau', 'Aileron'], bo: ['Poisson', 'Dragon'] };
const fossil = (v: V, a: string, b: string) => {
  const rare = [a, b].filter(f => !FOSSIL_COMMON[v].includes(f));
  const how = rare.length
    ? `Fossile${rare.length > 1 ? 's' : ''} ${rare.join(' et ')} très rare${rare.length > 1 ? 's' : ''} dans ta version : Jumeau précis des Trou Brothers (près de la Pension, Prairie Entre-Ponts), un échange avec l’autre version, ou les Raids des antres 196 et 197 de Couronneige`
    : 'les deux sont communs dans ta version : au sol à la Route 6 et à la Fosse des Sables, offerts au Centre Pokémon d’Old Chister, déterrés par les Trou Brothers (Prairie Entre-Ponts)';
  return `Fossile ${a} + Fossile ${b}, assemblés par la scientifique de la Route 6 : ${how}`;
};

const ZONE_DEFS: ZoneDef[] = [
  /* ===== Galar ============================================================= */
  { id:"paddoxton", name:"Paddoxton", kind:"ville", req:"depart", lp:"r", x:560, y:805, areas:["postwick-area"],
    extra: () => [["Ouistempo","cadeau",null,"Starter (un seul au choix), offert par Tarak",[],"starter"],
                  ["Flambino","cadeau",null,"Starter (un seul au choix), offert par Tarak",[],"starter"],
                  ["Larméléon","cadeau",null,"Starter (un seul au choix), offert par Tarak",[],"starter"],
                  ["Salamèche","cadeau",null,"Dans la chambre de Tarak, après la Ligue (niv. 5, Gigamax)",["ligue"]]] },
  { id:"foret-sleepwood", name:"Forêt de Sleepwood", kind:"route", req:"depart", lp:"l", x:465, y:812, areas:["slumbering-weald-main","slumbering-weald-deep"],
    extra: v => [...only(v,'ep',[["Zacian","fixe",null,"Au fond de la forêt, après l’histoire de l’après-Ligue (niv. 70)",["ligue"]]]),
                 ...only(v,'bo',[["Zamazenta","fixe",null,"Au fond de la forêt, après l’histoire de l’après-Ligue (niv. 70)",["ligue"]]])],
    info:"Au début, seulement pendant l’histoire ; libre après la Ligue." },
  { id:"route-1", name:"Route 1", kind:"route", req:"depart", x:560, y:758, areas:["galar-route-1-area"] },
  { id:"brasswick", name:"Brasswick", kind:"ville", req:"depart", lp:"r", x:560, y:712, areas:[],
    extra: () => [["Ramoloss de Galar","fixe",null,"Sur le quai de la gare, une fois allé dans les Terres Sauvages (jeu à jour, 1.1.0 ou plus : pas besoin du Pass d’extension) ; scène avec Sophora / Saturnin, il revient tant qu’il n’est pas capturé",["sauvages"]]],
    info:"La gare : trains pour les Terres Sauvages, l’Isolarmure et Couronneige." },
  { id:"route-2", name:"Route 2", kind:"route", req:"depart", lp:"r", x:640, y:735, areas:["galar-route-2-main","galar-route-2-lake","galar-route-2-lakeside"],
    extra: () => [strong("Lokhlass",55,"sur le lac","eau"),strong("Torgamord",50,"sur le lac","eau"),strong("Ixon",50)] },
  { id:"motorby", name:"Motorby", kind:"ville", req:"sauvages", lp:"t", x:720, y:600, areas:["motostoke-main","motostoke-gym"],
    extra: () => [["Rongourmand","echange",null,"Tu donnes un Sapereau : Centre Pokémon de Motorby (niv. 10)",[],undefined,"Sapereau"]] },
  { id:"abords-motorby", name:"Abords de Motorby", kind:"route", req:"sauvages", lp:"r", x:760, y:650, areas:["motostoke-outskirts-area"] },
  { id:"route-3", name:"Route 3", kind:"route", req:"sauvages", lp:"r", x:800, y:700, areas:["galar-route-3-east","galar-route-3-west"] },
  { id:"mine-galar", name:"Mine de Galar", kind:"grotte", req:"sauvages", lp:"r", x:830, y:750, areas:["galar-mine-area"] },
  { id:"route-4", name:"Route 4", kind:"route", req:"sauvages", lp:"l", x:760, y:790, areas:["galar-route-4-area"] },
  { id:"greenbury", name:"Greenbury", kind:"ville", req:"sauvages", lp:"l", x:690, y:810, areas:["turffield-area"],
    extra: () => [strong("Colhomard",50),["Miaouss","echange",null,"Tu donnes un Miaouss de Galar : Stade de Greenbury (niv. 18)",[],undefined,"Miaouss de Galar"]] },
  { id:"route-5", name:"Route 5", kind:"route", req:"b1", lp:"r", x:880, y:690, areas:["galar-route-5-area"],
    extra: () => [strong("Blancoton",22),["Toxizap","cadeau",null,"Œuf offert par la gérante de la Pension (niv. 1)"]],
    info:"Pension (œufs) et Vélo Rotom." },
  { id:"skifford", name:"Skifford", kind:"ville", req:"b1", lp:"r", x:900, y:600, areas:["hulbury-area"],
    extra: () => [["Doudouvet","echange",null,"Tu donnes un Chinchidou (niv. 23)",[],undefined,"Chinchidou"]] },
  { id:"mine-galar-2", name:"Mine de Galar n° 2", kind:"grotte", req:"b2", lp:"b", x:815, y:600, areas:["galar-mine-no-2-area"],
    extra: () => [strong("Tritosor",50),strong("Torgamord",24)] },
  { id:"kickenham", name:"Kickenham", kind:"ville", req:"b3", lp:"r", x:560, y:340, areas:["hammerlocke-area"],
    extra: () => [["Togepi","echange",null,"Tu donnes un Toxizap (niv. 25)",[],undefined,"Toxizap"],
                  ["Éthernatos","fixe",null,"Tour Rose de la Centrale, fin de l’histoire (niv. 60, capture assurée)",["ligue"]]] },
  { id:"route-6", name:"Route 6", kind:"route", req:"b3", lp:"t", x:430, y:360, areas:["galar-route-6-area"],
    extra: v => [strong("Rongrigou",28),
      ["Galvagon","fossile",null,fossil(v,'Oiseau','Dragon')],["Galvagla","fossile",null,fossil(v,'Oiseau','Aileron')],
      ["Hydragon","fossile",null,fossil(v,'Poisson','Dragon')],["Hydragla","fossile",null,fossil(v,'Poisson','Aileron')]] },
  { id:"old-chister", name:"Old Chister", kind:"ville", req:"b3", lp:"b", x:330, y:390, areas:["stow-on-side-area"],
    extra: v => [...only(v,'ep',[["Bibichut","echange",null,"Tu donnes un Maracachi (niv. 30)",[],undefined,"Maracachi"]]),
                 ...only(v,'bo',[["Grimalin","echange",null,"Tu donnes un Maracachi (niv. 30)",[],undefined,"Maracachi"]])] },
  { id:"foret-lumirinth", name:"Forêt de Lumirinth", kind:"route", req:"b4", lp:"l", x:250, y:330, areas:["glimwood-tangle-area"], extra: () => [strong("Fourbelin",38)] },
  { id:"corrifey", name:"Corrifey", kind:"ville", req:"b4", lp:"l", x:185, y:270, areas:["ballonlea-area","ballonlea-gym"],
    extra: () => [["Tutafeh","echange",null,"Tu donnes un Tutafeh de Galar : Stade de Corrifey (niv. 36)",[],undefined,"Tutafeh de Galar"]] },
  { id:"route-7", name:"Route 7", kind:"route", req:"b5", lp:"r", x:500, y:285, areas:["galar-route-7-area"] },
  { id:"route-8", name:"Route 8", kind:"route", req:"b5", lp:"r", x:440, y:225, areas:["galar-route-8-main"], extra: () => [strong("Crabaraque",40)] },
  { id:"route-8-nord", name:"Route 8 (nord, enneigée)", kind:"route", req:"b5", lp:"l", x:370, y:190, areas:["galar-route-8-steamdrift-way"] },
  { id:"ludester", name:"Ludester", kind:"ville", req:"b5", lp:"l", x:300, y:150, areas:["circhester-area"],
    extra: v => [...only(v,'ep',[["Judokrak","echange",null,"Tu donnes un Sorbouboul : hôtel de Ludester (niv. 37)",[],undefined,"Sorbouboul"]]),
                 ...only(v,'bo',[["Karaclée","echange",null,"Tu donnes un Sorbouboul : hôtel de Ludester (niv. 37)",[],undefined,"Sorbouboul"]])] },
  { id:"route-9", name:"Route 9", kind:"route", req:"b6", lp:"t", x:390, y:100, areas:["galar-route-9-main"], extra: () => [strong("Oniglali",55)],
    info:"Le Vélo aquatique s’obtient ici, après le Badge de Ludester." },
  { id:"baie-ludester", name:"Baie de Ludester", kind:"mer", req:"veloeau", lp:"t", x:500, y:70, areas:["galar-route-9-circhester-bay"] },
  { id:"route-9-smashings", name:"Route 9 (abords de Smashings)", kind:"route", req:"veloeau", lp:"t", x:760, y:105, areas:["galar-route-9-outer-spikemuth"] },
  { id:"smashings", name:"Smashings", kind:"ville", req:"veloeau", lp:"r", x:860, y:140, areas:["spikemuth-area"],
    extra: () => [["M. Mime","echange",null,"Tu donnes un Ixon : gare de Smashings, M. Mime de Kanto « Kantomime » (niv. 40)",[],undefined,"Ixon"]] },
  { id:"route-10-gare", name:"Route 10 (gare)", kind:"route", req:"b8", lp:"r", x:640, y:270, areas:["galar-route-10-near-station"] },
  { id:"route-10", name:"Route 10", kind:"route", req:"b8", lp:"r", x:650, y:185, areas:["galar-route-10-main"], extra: () => [strong("Blizzaroi",55),strong("Polagriffe",55)] },
  { id:"winscor", name:"Winscor", kind:"ville", req:"b8", lp:"l", x:660, y:95, areas:["wyndon-area"],
    extra: () => [["Duralugon","echange",null,"Tu donnes un Beldeneige (niv. 50)",[],undefined,"Beldeneige"],
                  ["Type:0","cadeau",null,"Tour de Combat, après la Ligue (niv. 50)",["ligue"]]],
    info:"Tour de Combat après la Ligue : on y gagne des PCo (à dépenser au Centre Pokémon de Kickenham)." },

  /* ===== Terres Sauvages ==================================================== */
  { id:"plaine-verdoyante", name:"Plaine Verdoyante", kind:"route", req:"sauvages", map:"sauvages", lp:"l", x:250, y:730, areas:["rolling-fields-main","rolling-fields-area-2",...raids("rolling-fields")],
    extra: () => [["Pikachu","cadeau",null,"Gare des Terres Sauvages : un des deux enfants du hall, si une sauvegarde de Let’s Go Pikachu est sur ton profil Switch (Gigamax)",["sauvages"]],
                  ["Évoli","cadeau",null,"Gare des Terres Sauvages : un des deux enfants du hall, si une sauvegarde de Let’s Go Évoli est sur ton profil Switch (niv. 10, Gigamax)",["sauvages"]]],
    info:"Gare des Terres Sauvages. La météo change chaque jour et d’une zone à l’autre (changer la date de la console la fait changer). Raids : un antre lumineux (pilier de lumière) ; une Pièce Vœu en rallume un." },
  { id:"bois-clairjour", name:"Bois de Clairjour", kind:"route", req:"sauvages", map:"sauvages", lp:"l", x:190, y:580, areas:["dappled-grove-area",...raids("dappled-grove")] },
  { id:"tour-ruines", name:"Tour en ruines", kind:"route", req:"sauvages", map:"sauvages", lp:"l", x:250, y:450, areas:["watchtower-ruins-area",...raids("watchtower-ruins")] },
  { id:"lac-coupenotte-ouest", name:"Lac Coupenotte Ouest", kind:"route", req:"sauvages", map:"sauvages", lp:"b", x:390, y:720, areas:["west-lake-axewell-area",...raids("west-lake-axewell")] },
  { id:"oeil-du-lac", name:"Œil du Lac", kind:"route", req:"sauvages", map:"sauvages", lp:"b", x:480, y:640, areas:["axews-eye-area",...raids("axews-eye")] },
  { id:"lac-coupenotte-est", name:"Lac Coupenotte Est", kind:"route", req:"sauvages", map:"sauvages", lp:"r", x:580, y:730, areas:["east-lake-axewell-area",...raids("east-lake-axewell")] },
  { id:"siege-geant", name:"Siège du Géant", kind:"route", req:"sauvages", map:"sauvages", lp:"l", x:360, y:550, areas:["giants-seat-area",...raids("giants-seat")] },
  { id:"lac-milobellus-sud", name:"Lac Milobellus Sud", kind:"route", req:"sauvages", map:"sauvages", lp:"r", x:500, y:545, areas:["south-lake-miloch-main","south-lake-miloch-area-2",...raids("south-lake-miloch")] },
  { id:"lac-milobellus-nord", name:"Lac Milobellus Nord", kind:"route", req:"sauvages", map:"sauvages", lp:"r", x:500, y:440, areas:["north-lake-miloch-area",...raids("north-lake-miloch")] },
  { id:"berges-motorby", name:"Berges de Motorby", kind:"route", req:"sauvages", map:"sauvages", lp:"r", x:700, y:560, areas:["motostoke-riverbank-area",...raids("motostoke-riverbank")] },
  { id:"prairie-entre-ponts", name:"Prairie Entre-Ponts", kind:"route", req:"sauvages", map:"sauvages", lp:"r", x:650, y:400, areas:["bridge-field-area",...raids("bridge-field")],
    info:"Pension des Terres Sauvages et Trou Brothers (fossiles, pierres, Peau Métal, contre des Watts) : le Jumeau précis est près de la Pension, le Jumeau endurant plus loin." },
  { id:"plaine-rocheuse", name:"Plaine Rocheuse", kind:"route", req:"sauvages", map:"sauvages", lp:"r", x:830, y:300, areas:["stony-wilderness-main","stony-wilderness-area-2","stony-wilderness-area-3",...raids("stony-wilderness")],
    extra: (_v, dlc) => dlc.has('couronneige') ? [["Électhor de Galar","fixe",null,"Erre dans les Terres Sauvages après la scène de la Butte du Dynarbre (Couronneige) ; il fuit à toute vitesse (niv. 70)",["legendes"]]] : [] },
  { id:"fosse-sables", name:"Fosse des Sables", kind:"route", req:"sauvages", map:"sauvages", lp:"b", x:520, y:270, areas:["dusty-bowl-area",...raids("dusty-bowl")] },
  { id:"miroir-geant", name:"Miroir du Géant", kind:"route", req:"sauvages", map:"sauvages", lp:"l", x:330, y:310, areas:["giants-mirror-main","giants-mirror-area-2",...raids("giants-mirror")] },
  { id:"coiffe-geant", name:"Coiffe du Géant", kind:"route", req:"sauvages", map:"sauvages", lp:"l", x:330, y:175, areas:["giants-cap-main","giants-cap-area-2","giants-cap-area-3",...raids("giants-cap")] },
  { id:"plateau-kickenham", name:"Plateau de Kickenham", kind:"route", req:"sauvages", map:"sauvages", lp:"r", x:620, y:150, areas:["hammerlocke-hills-area",...raids("hammerlocke-hills")] },
  { id:"lac-ouragan", name:"Lac Ouragan", kind:"route", req:"sauvages", map:"sauvages", lp:"r", x:170, y:110, areas:["lake-of-outrage-area",...raids("lake-of-outrage")] },

  /* ===== Isolarmure ========================================================= */
  { id:"plaine-salutation", name:"Plaine Salutation", kind:"route", req:"isolarmure", map:"isolarmure", dlc:"isolarmure", lp:"r", x:720, y:640, areas:["fields-of-honor-area",...raids("fields-of-honor")],
    extra: () => [
      ["Miaouss d’Alola","cadeau",null,"Chasseur de Taupiqueur : 5 Taupiqueur d’Alola trouvés"],
      ["Ramoloss","cadeau",null,"Chasseur de Taupiqueur : 10 trouvés"],
      ["Goupix d’Alola","cadeau",null,"Chasseur de Taupiqueur : 20 trouvés"],
      ["Sabelette d’Alola","cadeau",null,"Chasseur de Taupiqueur : 30 trouvés"],
      ["Raichu d’Alola","cadeau",null,"Chasseur de Taupiqueur : 40 trouvés"],
      ["Ossatueur d’Alola","cadeau",null,"Chasseur de Taupiqueur : 50 trouvés"],
      ["Noadkoko d’Alola","cadeau",null,"Chasseur de Taupiqueur : 75 trouvés"],
      ["Brindibou","cadeau",null,"Chasseur de Taupiqueur : 100 trouvés, si ton starter est Ouistempo (choisis celui qui correspond à ton starter)",[],"diglett100"],
      ["Flamiaou","cadeau",null,"Chasseur de Taupiqueur : 100 trouvés, si ton starter est Flambino (choisis celui qui correspond à ton starter)",[],"diglett100"],
      ["Otaquin","cadeau",null,"Chasseur de Taupiqueur : 100 trouvés, si ton starter est Larméléon (choisis celui qui correspond à ton starter)",[],"diglett100"],
      ["Taupiqueur d’Alola","cadeau",null,"Chasseur de Taupiqueur : les 150 trouvés"]],
    info:"Gare de l’Isolarmure. Le Chasseur de Taupiqueur récompense les Taupiqueur d’Alola cachés sur toute l’île (151)." },
  { id:"dojo", name:"Dojo de la Maîtrise", kind:"ville", req:"isolarmure", map:"isolarmure", dlc:"isolarmure", lp:"r", x:770, y:520, areas:["master-dojo-area"],
    extra: v => [
      ["Bulbizarre","cadeau",null,"Après la 1re épreuve (un seul au choix, Gigamax)",["dojo1"],"dojo"],
      ["Carapuce","cadeau",null,"Après la 1re épreuve (un seul au choix, Gigamax)",["dojo1"],"dojo"],
      ["Wushours","cadeau",null,"Après la 3e épreuve (niv. 10)",["dojo3"]],
      ["Porygon","cadeau",null,"Au Dojo, offert par Hortensio après avoir battu Mustar (fin de l’histoire d’Isolarmure, niv. 25)",["dojo-fin"]],
      // Échanges de formes : Régiona, PNJ qui change de place chaque jour sur l'Isolarmure.
      ["Miaouss","echange",null,"Tu donnes un Miaouss de Galar : Régiona (elle change de place chaque jour sur l’Isolarmure ; niv. 15, échange répétable)",[],undefined,"Miaouss de Galar"],
      ["Smogogo","echange",null,"Tu donnes un Smogogo de Galar : Régiona (elle change de place chaque jour sur l’Isolarmure ; niv. 15, échange répétable)",[],undefined,"Smogogo de Galar"],
      ["M. Mime","echange",null,"Tu donnes un M. Mime de Galar : Régiona (elle change de place chaque jour sur l’Isolarmure ; niv. 15, échange répétable)",[],undefined,"M. Mime de Galar"],
      ["Zigzaton","echange",null,"Tu donnes un Zigzaton de Galar : Régiona (elle change de place chaque jour sur l’Isolarmure ; niv. 15, échange répétable)",[],undefined,"Zigzaton de Galar"],
      ["Limonde","echange",null,"Tu donnes un Limonde de Galar : Régiona (elle change de place chaque jour sur l’Isolarmure ; niv. 15, échange répétable)",[],undefined,"Limonde de Galar"],
      ["Noadkoko d’Alola","echange",null,"Tu donnes un Noadkoko : Régiona (elle change de place chaque jour sur l’Isolarmure ; niv. 15, échange répétable)",[],undefined,"Noadkoko"],
      ["Ossatueur d’Alola","echange",null,"Tu donnes un Ossatueur : Régiona (elle change de place chaque jour sur l’Isolarmure ; niv. 15, échange répétable)",[],undefined,"Ossatueur"],
      ...only(v,'bo',[["Ponyta","echange",null,"Tu donnes un Ponyta de Galar : Régiona (elle change de place chaque jour sur l’Isolarmure ; niv. 15, échange répétable)",[],undefined,"Ponyta de Galar"],
                      ["Corayon","echange",null,"Tu donnes un Corayon de Galar : Régiona (elle change de place chaque jour sur l’Isolarmure ; niv. 15, échange répétable)",[],undefined,"Corayon de Galar"]]),
      ...only(v,'ep',[["Canarticho","echange",null,"Tu donnes un Canarticho de Galar : Régiona (elle change de place chaque jour sur l’Isolarmure ; niv. 15, échange répétable)",[],undefined,"Canarticho de Galar"],
                      ["Darumarond","echange",null,"Tu donnes un Darumarond de Galar : Régiona (elle change de place chaque jour sur l’Isolarmure ; niv. 15, échange répétable)",[],undefined,"Darumarond de Galar"]])],
    info:"Tours des Ténèbres et de l’Eau : Wushours y évolue (une seule des deux par partie). Régiona (échanges de formes régionales) se promène sur l’île : elle change de place chaque jour." },
  { id:"lande-boldair", name:"Lande Boldair", kind:"route", req:"isolarmure", map:"isolarmure", dlc:"isolarmure", lp:"b", x:560, y:700, areas:["soothing-wetlands-area",...raids("soothing-wetlands")] },
  { id:"foret-flexion", name:"Forêt Flexion", kind:"route", req:"isolarmure", map:"isolarmure", dlc:"isolarmure", lp:"l", x:380, y:610, areas:["forest-of-focus-area",...raids("forest-of-focus")] },
  { id:"plage-epreuve", name:"Plage de l’Épreuve", kind:"route", req:"isolarmure", map:"isolarmure", dlc:"isolarmure", lp:"l", x:250, y:480, areas:["challenge-beach-area",...raids("challenge-beach")] },
  { id:"grotte-pugilat", name:"Grotte du Pugilat", kind:"grotte", req:"isolarmure", map:"isolarmure", dlc:"isolarmure", lp:"r", x:330, y:400, areas:["brawlers-cave-area",...raids("brawlers-cave")] },
  { id:"route-epreuve", name:"Route de l’Épreuve", kind:"route", req:"isolarmure", map:"isolarmure", dlc:"isolarmure", lp:"l", x:300, y:310, areas:["challenge-road-area",...raids("challenge-road")] },
  { id:"caverne-pugnacite", name:"Caverne Pugnacité", kind:"grotte", req:"isolarmure", map:"isolarmure", dlc:"isolarmure", lp:"l", x:250, y:215, areas:["courageous-cavern-area",...raids("courageous-cavern")] },
  { id:"lagune-circulaire", name:"Lagune Circulaire", kind:"route", req:"isolarmure", map:"isolarmure", dlc:"isolarmure", lp:"t", x:450, y:170, areas:["loop-lagoon-area",...raids("loop-lagoon")] },
  { id:"plaine-efforts", name:"Plaine des Efforts", kind:"route", req:"isolarmure", map:"isolarmure", dlc:"isolarmure", lp:"r", x:530, y:330, areas:["training-lowlands-area",...raids("training-lowlands")] },
  { id:"voie-etirements", name:"Voie des Étirements", kind:"grotte", req:"isolarmure", map:"isolarmure", dlc:"isolarmure", lp:"r", x:630, y:250, areas:["warm-up-tunnel-area"] },
  { id:"sables-kudsac", name:"Sables de Kudsac", kind:"route", req:"isolarmure", map:"isolarmure", dlc:"isolarmure", lp:"r", x:710, y:160, areas:["potbottom-desert-area",...raids("potbottom-desert")] },
  { id:"mer-eau-hisse", name:"Mer Eau-Hisse", kind:"mer", req:"isolarmure", map:"isolarmure", dlc:"isolarmure", lp:"r", x:880, y:560, areas:["workout-sea-area",...raids("workout-sea")] },
  { id:"mer-alignilots", name:"Mer Align’Îlots", kind:"mer", req:"isolarmure", map:"isolarmure", dlc:"isolarmure", lp:"b", x:830, y:90, areas:["stepping-stone-sea-main","stepping-stone-sea-area-2",...raids("stepping-stone-sea")] },
  { id:"mer-isolilots", name:"Mer Isol’Îlots", kind:"mer", req:"isolarmure", map:"isolarmure", dlc:"isolarmure", lp:"b", x:115, y:400, areas:["insular-sea-area",...raids("insular-sea")] },
  { id:"mer-calmeole", name:"Mer Calméole", kind:"mer", req:"isolarmure", map:"isolarmure", dlc:"isolarmure", lp:"b", x:430, y:790, areas:["honeycalm-sea-area",...raids("honeycalm-sea")] },
  { id:"ilot-calmeole", name:"Îlot Calméole", kind:"route", req:"isolarmure", map:"isolarmure", dlc:"isolarmure", lp:"l", x:270, y:780, areas:["honeycalm-island-area",...raids("honeycalm-island")] },

  /* ===== Couronneige ======================================================== */
  { id:"plateau-beau-gant", name:"Plateau Beau-Gant", kind:"route", req:"couronneige", map:"couronneige", dlc:"couronneige", lp:"r", x:500, y:770, areas:["slippery-slope-area",...raids("slippery-slope")],
    info:"Gare de Couronneige." },
  { id:"hameau-gele", name:"Hameau Gelé", kind:"ville", req:"couronneige", map:"couronneige", dlc:"couronneige", lp:"l", x:370, y:720, areas:["freezington-area"],
    extra: () => [["Cosmog","cadeau",null,"Offert après avoir sauvé le hameau (histoire de Sylveroy)",["sylveroy"]]] },
  { id:"plaine-granfroy", name:"Plaine Granfroy", kind:"route", req:"couronneige", map:"couronneige", dlc:"couronneige", lp:"l", x:420, y:620, areas:["frostpoint-field-area",...raids("frostpoint-field")] },
  { id:"repos-geant", name:"Repos du Géant", kind:"route", req:"couronneige", map:"couronneige", dlc:"couronneige", lp:"r", x:540, y:480, areas:["giants-bed-area",...raids("giants-bed")],
    extra: () => [["Viridium","fixe",null,"Après avoir trouvé 50 empreintes de Viridium (mission du Pionnier), niv. 70",["legendes"]],
                  ["Regigigas","fixe",null,"Antre inactif du Repos du Géant, avec Regirock, Regice, Registeel, Regieleki et Regidrago dans l’équipe (le 5e vient d’un échange : un seul des deux aux Ruines du Choix) : Raid en solo, niv. 100",["legendes"]]] },
  { id:"ruines-pic-roche", name:"Ruines Pic Roche", kind:"grotte", req:"couronneige", map:"couronneige", dlc:"couronneige", lp:"r", x:470, y:395, areas:[],
    extra: () => [["Regirock","fixe",null,"Mission « Légende des Géants » du Pionnier, niv. 70",["legendes"]]] },
  { id:"ruines-iceberg", name:"Ruines Iceberg", kind:"grotte", req:"couronneige", map:"couronneige", dlc:"couronneige", lp:"l", x:250, y:560, areas:[],
    extra: () => [["Regice","fixe",null,"Mission « Légende des Géants » du Pionnier, niv. 70",["legendes"]]] },
  { id:"ruines-fer", name:"Ruines de Fer", kind:"grotte", req:"couronneige", map:"couronneige", dlc:"couronneige", lp:"t", x:870, y:270, areas:[],
    extra: () => [["Registeel","fixe",null,"Mission « Légende des Géants » du Pionnier, niv. 70",["legendes"]]] },
  { id:"ruines-choix", name:"Ruines du Choix", kind:"grotte", req:"couronneige", map:"couronneige", dlc:"couronneige", lp:"r", x:640, y:620, areas:[],
    extra: () => [["Regieleki","cadeau",null,"Combat : un seul des deux par partie, choisis le motif électrique (niv. 70)",["legendes"],"regi-choix"],
                  ["Regidrago","cadeau",null,"Combat : un seul des deux par partie, choisis le motif dragon (niv. 70)",["legendes"],"regi-choix"]] },
  { id:"cimetiere-ancien", name:"Cimetière Ancien", kind:"route", req:"couronneige", map:"couronneige", dlc:"couronneige", lp:"l", x:380, y:430, areas:["old-cemetery-area",...raids("old-cemetery")] },
  { id:"pente-enneigee", name:"Pente Enneigée", kind:"route", req:"couronneige", map:"couronneige", dlc:"couronneige", lp:"l", x:330, y:330, areas:["snowslide-slope-area",...raids("snowslide-slope")] },
  { id:"galeries-monte-pic", name:"Galeries Monte-Pic", kind:"grotte", req:"couronneige", map:"couronneige", dlc:"couronneige", lp:"l", x:260, y:230, areas:["tunnel-to-the-top-area"] },
  { id:"sentier-blanche-cime", name:"Sentier Blanche-Cime", kind:"route", req:"couronneige", map:"couronneige", dlc:"couronneige", lp:"r", x:390, y:210, areas:["path-to-the-peak-area",...raids("path-to-the-peak")] },
  { id:"temple-couronne", name:"Temple Couronne", kind:"grotte", req:"couronneige", map:"couronneige", dlc:"couronneige", lp:"r", x:430, y:110, areas:[...raids("crown-shrine")],
    extra: () => [["Sylveroy","fixe",null,"Fin de l’histoire de Couronneige (niv. 80)",["couronneige"]],
                  ["Blizzeval","cadeau",null,"Combat : un seul des deux, plante la Graine de Carotte Givrée (niv. 75)",["sylveroy"],"monture"],
                  ["Spectreval","cadeau",null,"Combat : un seul des deux, plante la Graine de Carotte Sombre (niv. 75)",["sylveroy"],"monture"]] },
  { id:"croisee-trois-voies", name:"Croisée Trois-Voies", kind:"route", req:"couronneige", map:"couronneige", dlc:"couronneige", lp:"r", x:700, y:600, areas:["three-point-pass-area",...raids("three-point-pass")] },
  { id:"lac-pokeball", name:"Lac Poké Ball", kind:"route", req:"couronneige", map:"couronneige", dlc:"couronneige", lp:"r", x:800, y:470, areas:["ballimere-lake-area",...raids("ballimere-lake")],
    extra: () => [["Spiritomb","fixe",null,"Examine la pierre tombale près de la Grotte du Lac, parle à 32 avatars d’autres joueurs dans les Terres Sauvages (en ligne : abonnement Nintendo Switch Online), réexamine la tombe puis recharge la zone ; niv. 72",["couronneige"]],
                  ["Keldeo","fixe",null,"Prépare un curry au camp avec Cobaltium, Terrakium et Viridium dans l’équipe (niv. 65)",["legendes"]]] },
  { id:"grotte-du-lac", name:"Grotte du Lac", kind:"grotte", req:"couronneige", map:"couronneige", dlc:"couronneige", lp:"b", x:885, y:385, areas:["lakeside-cave-area"],
    extra: () => [["Terrakium","fixe",null,"Après avoir trouvé 50 empreintes de Terrakium, niv. 70",["legendes"]]] },
  { id:"butte-dynarbre", name:"Butte du Dynarbre", kind:"route", req:"couronneige", map:"couronneige", dlc:"couronneige", lp:"r", x:760, y:350, areas:["dyna-tree-hill-area",...raids("dyna-tree-hill")],
    info:"La scène des trois oiseaux de Galar : ils partent ensuite errer (Terres Sauvages, Isolarmure, Couronneige)." },
  { id:"empreinte-geant", name:"Empreinte du Géant", kind:"route", req:"couronneige", map:"couronneige", dlc:"couronneige", lp:"r", x:620, y:290, areas:["giants-foot-area",...raids("giants-foot")],
    extra: () => [["Artikodin de Galar","fixe",null,"Erre dans Couronneige après la scène de la Butte du Dynarbre (niv. 70)",["legendes"]]] },
  { id:"grand-antre", name:"Grand Antre Dynamax", kind:"grotte", req:"couronneige", map:"couronneige", dlc:"couronneige", lp:"r", x:640, y:170, areas:["max-lair-area"],
    extra: () => [["Vémini","cadeau",null,"Offert après avoir capturé les Ultra-Chimères de la mission du Pionnier",["legendes"]]],
    info:"Aventures Dynamax : on choisit un des Pokémon rencontrés à la fin ; chaque légendaire ne s’attrape qu’une fois par partie." },
  { id:"mer-banquise", name:"Mer Banquise", kind:"mer", req:"couronneige", map:"couronneige", dlc:"couronneige", lp:"l", x:170, y:470, areas:["frigid-sea-area",...raids("frigid-sea")],
    extra: () => [["Cobaltium","fixe",null,"Après avoir trouvé 50 empreintes de Cobaltium, niv. 70",["legendes"]]] },
  { id:"cavernes-gronde-mer", name:"Cavernes Gronde-Mer", kind:"grotte", req:"couronneige", map:"couronneige", dlc:"couronneige", lp:"b", x:120, y:360, areas:["roaring-sea-caves-area"] }
];
// Sulfura de Galar erre sur l'Isolarmure (il faut aussi Couronneige pour la scène).
ZONE_DEFS.find(z => z.id === 'plaine-efforts')!.extra = (_v, dlc) => dlc.has('couronneige')
  ? [["Sulfura de Galar","fixe",null,"Erre sur l’Isolarmure après la scène de la Butte du Dynarbre (Couronneige), niv. 70",["legendes"]]] : [];

/* --------------------------------------------------------------------------
 * 5. Passages. Entre deux cartes : train (gare de Brasswick) ou à pied
 *    (Terres Sauvages ↔ Brasswick, Motorby, Kickenham).
 * ------------------------------------------------------------------------ */
const LINKS: Link[] = [
  // Galar
  { a:"paddoxton", b:"route-1" }, { a:"paddoxton", b:"foret-sleepwood" }, { a:"route-1", b:"brasswick" }, { a:"brasswick", b:"route-2" },
  { a:"motorby", b:"abords-motorby" }, { a:"abords-motorby", b:"route-3" }, { a:"route-3", b:"mine-galar" }, { a:"mine-galar", b:"route-4" },
  { a:"route-4", b:"greenbury" }, { a:"greenbury", b:"route-5", note:"Par le nord de Greenbury" }, { a:"route-5", b:"skifford" },
  { a:"skifford", b:"mine-galar-2" }, { a:"mine-galar-2", b:"motorby" },
  { a:"kickenham", b:"route-6" }, { a:"route-6", b:"old-chister" }, { a:"old-chister", b:"foret-lumirinth" }, { a:"foret-lumirinth", b:"corrifey" },
  { a:"kickenham", b:"route-7" }, { a:"route-7", b:"route-8" }, { a:"route-8", b:"route-8-nord" }, { a:"route-8-nord", b:"ludester" },
  { a:"ludester", b:"route-9" }, { a:"route-9", b:"baie-ludester", via:"surf" }, { a:"baie-ludester", b:"route-9-smashings", via:"surf" },
  { a:"route-9-smashings", b:"smashings" },
  { a:"kickenham", b:"route-10-gare", via:"train", req:["b8"], note:"Train de Kickenham vers Winscor (arrêté par la neige)" },
  { a:"route-10-gare", b:"route-10" }, { a:"route-10", b:"winscor" },
  // Terres Sauvages (et sorties vers Galar)
  { a:"brasswick", b:"plaine-verdoyante", via:"train", note:"Train de Brasswick : gare des Terres Sauvages" },
  { a:"plaine-verdoyante", b:"bois-clairjour" }, { a:"plaine-verdoyante", b:"lac-coupenotte-ouest" }, { a:"bois-clairjour", b:"tour-ruines" },
  { a:"bois-clairjour", b:"siege-geant" }, { a:"lac-coupenotte-ouest", b:"lac-coupenotte-est" }, { a:"lac-coupenotte-ouest", b:"oeil-du-lac", via:"surf" },
  { a:"lac-coupenotte-est", b:"lac-milobellus-sud" }, { a:"siege-geant", b:"lac-milobellus-sud" }, { a:"tour-ruines", b:"lac-milobellus-nord" },
  { a:"lac-milobellus-sud", b:"lac-milobellus-nord" }, { a:"lac-milobellus-sud", b:"berges-motorby" }, { a:"berges-motorby", b:"motorby", note:"Escalier de Motorby" },
  { a:"lac-milobellus-nord", b:"prairie-entre-ponts" }, { a:"berges-motorby", b:"prairie-entre-ponts" },
  { a:"prairie-entre-ponts", b:"plaine-rocheuse" }, { a:"prairie-entre-ponts", b:"fosse-sables" }, { a:"fosse-sables", b:"miroir-geant" },
  { a:"miroir-geant", b:"coiffe-geant" }, { a:"fosse-sables", b:"plateau-kickenham" }, { a:"plaine-rocheuse", b:"plateau-kickenham" },
  { a:"coiffe-geant", b:"lac-ouragan" }, { a:"plateau-kickenham", b:"kickenham", req:["b3"], note:"Porte de Kickenham" },
  // Isolarmure
  { a:"brasswick", b:"plaine-salutation", via:"train", note:"Train de l’Isolarmure (gare de Brasswick)" },
  { a:"plaine-salutation", b:"dojo" }, { a:"plaine-salutation", b:"lande-boldair" }, { a:"lande-boldair", b:"foret-flexion" },
  { a:"lande-boldair", b:"mer-calmeole", via:"surf" }, { a:"mer-calmeole", b:"ilot-calmeole", via:"surf" }, { a:"foret-flexion", b:"plage-epreuve" },
  { a:"plage-epreuve", b:"grotte-pugilat" }, { a:"grotte-pugilat", b:"route-epreuve" }, { a:"route-epreuve", b:"caverne-pugnacite" },
  { a:"caverne-pugnacite", b:"lagune-circulaire" }, { a:"lagune-circulaire", b:"plaine-efforts" }, { a:"plaine-salutation", b:"plaine-efforts" },
  { a:"plaine-efforts", b:"voie-etirements" }, { a:"voie-etirements", b:"sables-kudsac" }, { a:"dojo", b:"mer-eau-hisse", via:"surf" },
  { a:"sables-kudsac", b:"mer-alignilots", via:"surf" }, { a:"plage-epreuve", b:"mer-isolilots", via:"surf" },
  // Couronneige
  { a:"brasswick", b:"plateau-beau-gant", via:"train", note:"Train de Couronneige (gare de Brasswick)" },
  { a:"plateau-beau-gant", b:"hameau-gele" }, { a:"plateau-beau-gant", b:"plaine-granfroy" }, { a:"hameau-gele", b:"plaine-granfroy" },
  { a:"plaine-granfroy", b:"repos-geant" }, { a:"plaine-granfroy", b:"ruines-iceberg" }, { a:"repos-geant", b:"ruines-pic-roche" },
  { a:"repos-geant", b:"cimetiere-ancien" }, { a:"cimetiere-ancien", b:"pente-enneigee" }, { a:"pente-enneigee", b:"galeries-monte-pic" },
  { a:"galeries-monte-pic", b:"sentier-blanche-cime" }, { a:"sentier-blanche-cime", b:"temple-couronne" },
  { a:"repos-geant", b:"croisee-trois-voies" }, { a:"croisee-trois-voies", b:"ruines-choix" }, { a:"croisee-trois-voies", b:"lac-pokeball" },
  { a:"lac-pokeball", b:"grotte-du-lac" }, { a:"lac-pokeball", b:"butte-dynarbre" }, { a:"butte-dynarbre", b:"empreinte-geant" },
  { a:"butte-dynarbre", b:"ruines-fer" }, { a:"empreinte-geant", b:"grand-antre" }, { a:"repos-geant", b:"empreinte-geant" },
  { a:"pente-enneigee", b:"mer-banquise", via:"surf" }, { a:"mer-banquise", b:"cavernes-gronde-mer", via:"surf" }
];

const ACCESS_TEXT: Record<string, string> = {
  depart:"Starter reçu", sauvages:"Terres Sauvages (niv. 20 max)", b1:"Badge Plante (niv. 25 max)", b2:"Badge Eau (niv. 30 max)", b3:"Badge Feu (niv. 35 max)",
  b4:"4e badge (niv. 40 max)", b5:"Badge Fée (niv. 45 max)", b6:"6e badge (niv. 50 max)", veloeau:"Vélo Rotom aquatique", b7:"Badge Ténèbres (niv. 55 max)",
  b8:"Badge Dragon (plus de limite)", ligue:"Maître de la Ligue", isolarmure:"DLC Isolarmure", dojo1:"1re épreuve du Dojo", dojo3:"3e épreuve du Dojo", "dojo-fin":"Fin de l’histoire d’Isolarmure",
  couronneige:"DLC Couronneige", sylveroy:"Sylveroy capturé", legendes:"Missions légendaires du Pionnier"
};
const ZONE_ACCESS_TEXT: Record<string, Record<string, string>> = {
  "foret-sleepwood": { depart: "Pendant l’histoire au début ; librement après la Ligue" }
};

/* --------------------------------------------------------------------------
 * 6. Cas particuliers, pierres et objets d'évolution.
 * ------------------------------------------------------------------------ */
const SPECIAL: Record<FormKey, string> = {
  "893": "Zarude : distribué par code (2020-2021), événement terminé. Il ne compte pas pour Keldeo chromatique (HOME)."
};
/** Trou Brothers : le Jumeau endurant (loin de la Pension) déterre les dix pierres, le Jumeau précis (près de la Pension) seulement Aube, Éclat, Glace, Lune, Nuit et Soleil, plus souvent. */
const DIG_EASY = 'Trou Brothers (Prairie Entre-Ponts, 500 Watts la fouille) : le Jumeau endurant, le plus loin de la Pension, la déterre souvent';
const DIG_RARE = 'Trou Brothers (Prairie Entre-Ponts, 500 Watts la fouille) : plutôt le Jumeau précis, près de la Pension (chez l’endurant elle est rare)';
const OUTRAGE = { zone: 'lac-ouragan', note: 'au sol dans le cercle de pierres dressées à gauche du lac (des pierres cachées y réapparaissent)' };
const DIG_SPOT = { zone: 'prairie-entre-ponts', note: 'Trou Brothers, contre des Watts' };
const stone = (dig: string, more = '', spots: Stone['spots'] = []): Stone =>
  ({ price: null, req: 'sauvages', free: `${dig}${more ? ' ; ' + more : ''} ; pas en vente`, spots: [DIG_SPOT, OUTRAGE, ...spots] });
const item = (req: string, free: string, spots: Stone['spots'] = []): Stone => ({ price: null, req, free, spots });
/** Zones où l'on croise des Ptiravi (50 % tiennent une Pierre Ovale). */
const HAPPINY = ['plaine-salutation', 'lande-boldair', 'foret-flexion', 'plage-epreuve', 'route-epreuve', 'lagune-circulaire', 'ilot-calmeole', 'mer-isolilots'];
/* Objets à tenir pendant un échange (réponses Gemini du 30/11/2026) : lieux
 * fréquents, sans ce que Gemini lui-même ne garantissait pas. */
const BARGAIN = 'Bonnes affaires d’Old Chister (3 000 ₽, certains jours seulement)';
const PCO_SPOT = { zone: 'kickenham', note: 'Centre Pokémon : vendeuse de la Ligue, 10 PCo (après la Ligue)' };
const BARGAIN_SPOT = { zone: 'old-chister', note: 'Bonnes affaires : 3 000 ₽, certains jours seulement' };
const nigo = (type: string) => `NigoMix 3000 (Dojo, Isolarmure) : recette de type ${type}`;
const stonesFor = (v: V): Record<string, Stone> => ({
  "Pierre Feu": stone(DIG_EASY, 'une au sol aux Berges de Motorby', [{ zone: 'berges-motorby', note: 'au sol' }]),
  "Pierre Eau": stone(DIG_EASY, 'une au sol sur la Route 2', [{ zone: 'route-2', note: 'au sol' }]),
  "Pierre Foudre": stone(DIG_EASY, 'une au sol à la Croisée Trois-Voies (Couronneige)', [{ zone: 'croisee-trois-voies', note: 'au sol' }]),
  "Pierre Plante": stone(DIG_EASY, 'au sol à Greenbury et dans la Forêt Flexion (Isolarmure)', [{ zone: 'greenbury', note: 'au sol' }, { zone: 'foret-flexion', note: 'au sol' }]),
  "Pierre Soleil": stone('Trou Brothers (Prairie Entre-Ponts, 500 Watts la fouille) : les deux jumeaux la déterrent'),
  "Pierre Lune": stone(DIG_RARE), "Pierre Éclat": stone(DIG_RARE),
  "Pierre Glace": stone(DIG_RARE),
  "Pierre Nuit": stone(DIG_RARE, 'une au sol près des Ruines Iceberg, sur la Pente Enneigée (Couronneige)', [{ zone: 'pente-enneigee', note: 'au sol, près des Ruines Iceberg' }]),
  "Pierre Aube": stone(DIG_RARE, 'une au sol à la Coiffe du Géant', [{ zone: 'coiffe-geant', note: 'au sol' }]),
  "Pierre Ovale": item('isolarmure', 'tenue par la moitié des Ptiravi sauvages (Isolarmure : attrape-en un, ou utilise Larcin) ; NigoMix 3000 (Dojo) ; pas en vente',
    HAPPINY.map(zone => ({ zone, note: 'tenue par un Ptiravi sauvage sur deux' }))),
  "Griffe Rasoir": item('sauvages', `une au sol à la Fosse des Sables ; ${PCO} ; Bonnes affaires d’Old Chister (3 000 ₽, 7 % des jours) ; tenue par des Bébécaille / Écaïd / Ékaïser sauvages ; au Repos du Géant (Couronneige)`,
    [{ zone: 'fosse-sables', note: 'une au sol' }, { zone: 'repos-geant', note: 'au sol, au pied d’un arbre à gauche de la sortie est du cimetière' }]),
  ...(v === 'ep'
    ? { "Pomme Acidulée": item('b3', 'un jeune homme à l’ouest de Kickenham (près de la sortie) te la donne si tu lui montres un Verpom ; au pied de l’arbre de l’Œil du Lac (Terres Sauvages), de l’îlot de la Lagune Circulaire et d’un arbre au sud-est de la Lande Boldair (Isolarmure)',
        [{ zone: 'kickenham', note: 'un jeune homme à l’ouest, montre-lui un Verpom' }, { zone: 'oeil-du-lac', note: 'au pied de l’arbre' }]) }
    : { "Pomme Sucrée": item('b3', `un jeune homme à l’ouest de Kickenham (près de la sortie) te la donne si tu lui montres un Verpom ; cachée au pied de l’arbre de l’Œil du Lac (Terres Sauvages, Vélo aquatique) et au pied des arbres de la Forêt Flexion (Isolarmure), elle y réapparaît ; parfois en récompense des Cafés de Combat (un combat par jour) ; ${nigo('Plante')}`,
        [{ zone: 'kickenham', note: 'un jeune homme à l’ouest, montre-lui un Verpom' },
         { zone: 'oeil-du-lac', note: 'cachée au pied de l’arbre central (Vélo aquatique)', daily: true },
         { zone: 'foret-flexion', note: 'cachée au pied des arbres', daily: true }]) }),
  "Roche Royale": item('b3', `une au sol sur la Route 8 (partie enneigée avant Ludester, chemin à droite) ; ${PCO} ; tenue par 5 % des Brutalibré, Tartard, Tarpaud et Roigada sauvages (Route 6, Terres Sauvages, Isolarmure ; Larcin) ; ${nigo('Roche')}`,
    [{ zone: 'route-8-nord', note: 'au sol, partie enneigée avant Ludester, chemin latéral à droite' }, PCO_SPOT]),
  "Peau Métal": item('b1', `${PCO} ; ${BARGAIN} ; Trou Brothers (Prairie Entre-Ponts, 500 Watts) ; tenue par 5 % des Miaouss de Galar, Berserkatt, Archéomire et Archéodong sauvages (Route 4, Terres Sauvages ; Larcin) ; ${nigo('Acier')}`,
    [BARGAIN_SPOT, PCO_SPOT]),
  "Écaille Draco": item('b4', `${PCO} ; ${BARGAIN} ; tenue par 5 % des Hypotrempe, Hypocéan et Hyporoi des mers d’Isolarmure (Larcin) ; ${nigo('Dragon')}`,
    [BARGAIN_SPOT, PCO_SPOT]),
  "Améliorator": item('isolarmure', `donné au Dojo une fois Porygon retrouvé, après la fin de l’histoire d’Isolarmure ; ${PCO} ; ${nigo('Normal')}`,
    [{ zone: 'dojo', note: 'donné au Dojo après la fin de l’histoire d’Isolarmure (Porygon retrouvé)' }, PCO_SPOT]),
  "Bel’Écaille": item('veloeau', 'une au sol sur la Route 2 (dans l’eau à droite de chez la Pr Magnolia, Vélo aquatique) ; cachée au Lac Milobellus Sud (Terres Sauvages, Vélo aquatique), elle y réapparaît ; pas en vente',
    [{ zone: 'route-2', note: 'au sol, dans l’eau à droite de chez la Pr Magnolia (Vélo aquatique)' },
     { zone: 'lac-milobellus-sud', note: 'cachée dans l’eau (Vélo aquatique)', daily: true }]),
  "Protecteur": item('b3', `un au sol dans la Baie de Ludester (plage ou îlot, Vélo aquatique) ; ${PCO} ; ${BARGAIN} ; ${nigo('Roche')}`,
    [{ zone: 'baie-ludester', note: 'au sol, sur une plage ou un îlot (Vélo aquatique)' }, BARGAIN_SPOT, PCO_SPOT]),
  "Électriseur": item('b3', `un au sol au Repos du Géant (Couronneige) ; ${PCO} ; ${BARGAIN} ; tenu par les Élekid (${v === 'ep' ? 'un sur deux dans Épée' : '5 % dans Bouclier'}), Élektek et Élekable sauvages de Couronneige (Larcin) ; ${nigo('Électrik')}`,
    [{ zone: 'repos-geant', note: 'au sol, près des ruines' }, BARGAIN_SPOT, PCO_SPOT]),
  "Magmariseur": item('b3', `un au sol à la Croisée Trois-Voies (Couronneige) ; ${PCO} ; ${BARGAIN} ; tenu par les Magby (${v === 'bo' ? 'un sur deux dans Bouclier' : '5 % dans Épée'}), Magmar et Maganon sauvages de Couronneige (Larcin) ; ${nigo('Feu')}`,
    [{ zone: 'croisee-trois-voies', note: 'au sol' }, BARGAIN_SPOT, PCO_SPOT]),
  "CD Douteux": item('isolarmure', `un au sol sur un îlot rocheux de la Mer Eau-Hisse (Vélo aquatique) ; donné au Dojo après l’Améliorator ; ${nigo('Normal')}`,
    [{ zone: 'mer-eau-hisse', note: 'au sol, sur un petit îlot rocheux (Vélo aquatique)' }, { zone: 'dojo', note: 'donné au Dojo après l’Améliorator' }]),
  "Tissu Fauche": item('b3', `un au sol à Old Chister (sur les toits à gauche du marché, par l’échelle) ; ${PCO} ; ${BARGAIN} ; ${nigo('Spectre')}`,
    [{ zone: 'old-chister', note: 'au sol sur les toits à gauche du marché (échelle) ; et parfois aux Bonnes affaires, 3 000 ₽' }, PCO_SPOT]),
  "Sachet Senteur": item('b3', `un au sol dans la Forêt de Lumirinth ; ${PCO} ; ${BARGAIN}`,
    [{ zone: 'foret-lumirinth', note: 'au sol dans la forêt' }, BARGAIN_SPOT, PCO_SPOT]),
  "Chantibonbon": item('b3', `un au sol à Kickenham (balcon à l’est, par les escaliers près de la sortie est) ; ${PCO} ; ${BARGAIN}`,
    [{ zone: 'kickenham', note: 'au sol sur un balcon à l’est (escaliers près de la sortie est) ; et la vendeuse de la Ligue, 10 PCo (après la Ligue)' }, BARGAIN_SPOT]),
  "Théière Fêlée": item('b3', 'une au sol à Old Chister (en haut d’une échelle derrière un bâtiment, près des escaliers de l’Arène) ; Bonnes affaires d’Old Chister (3 000 ₽, 20 % des jours) ; Raids Théffroi ; au Repos du Géant (Couronneige). Théffroi Authentique : Théière Ébréchée (très rare aux Bonnes affaires, Raids, Lac Poké Ball)',
    [{ zone: 'old-chister', note: 'une au sol (échelle derrière un bâtiment) et parfois aux Bonnes affaires, 3 000 ₽' }]),
  "Fraise en Sucre": item('sauvages', 'Sucres (Fraise, Baie, Cœur, Fleur, Trèfle) : récompense au hasard des Cafés de Combat de Motorby, Kickenham et Winscor (un combat par jour et par café) ; une Fraise en Sucre au sol à Kickenham ; Étoile et Ruban en Sucre : seulement des anciens événements (Ruban : marchand de Watts de Couronneige)',
    [{ zone: 'motorby', note: 'Café de Combat : un combat par jour, un Sucre au hasard', daily: true },
     { zone: 'kickenham', note: 'une Fraise en Sucre au sol (plateau du fond, devant un portail) et le Café de Combat' }]),
  "Bracelet Galanoa": item('isolarmure', 'une femme sur un îlot rocheux à l’ouest de la Mer Eau-Hisse le fabrique contre 8 Branches Galanoa (ramassées partout sur l’Isolarmure et Couronneige)',
    [{ zone: 'mer-eau-hisse', note: 'îlot rocheux à l’ouest : une femme fabrique le Bracelet contre 8 Branches Galanoa' }]),
  "Couronne Galanoa": item('couronneige', 'une vieille femme dans une grotte de la Mer Banquise la fabrique contre 15 Branches Galanoa (ramassées partout sur l’Isolarmure et Couronneige)',
    [{ zone: 'mer-banquise', note: 'dans une grotte : une vieille femme fabrique la Couronne contre 15 Branches Galanoa' }])
});

/* --------------------------------------------------------------------------
 * 7. Assemblage par version et DLC.
 * ------------------------------------------------------------------------ */
const MODES: Record<string, EncMode> = { sol: 'sol', eau: 'eau', ciel: 'ciel', canne: 'canne', baie: 'baie', raid: 'raid', aventure: 'aventure' };
const WEATHER_FR = ['temps clair', 'nuageux', 'pluie', 'orage', 'neige', 'blizzard', 'grand soleil', 'tempête de sable', 'brouillard'];
const SUB_TEXT: Record<string, string> = { herbes: 'dans les hautes herbes (« ! »)', errant: 'errant, visible', creuse: 'sort d’un trou de terre', poursuite: 'te poursuit dans l’eau' };
const bitsList = (bits: number, names: string[]) => names.filter((_, i) => bits & (1 << i));

function wildEncounters(areas: string[], v: V, dlcZone: boolean): Encounter[] {
  const rows: Row[] = areas.flatMap(a => AREAS[a] || []);
  // Météos possibles dans la zone (union des Pokémon) : une espèce présente par toutes n'a pas de note.
  const zoneBits = rows.reduce((b, r) => r[1] !== 'raid' && r[1] !== 'aventure' ? b | (r[6] || 0) : b, 0);
  const best = new Map<string, { k: FormKey; m: EncMode; rate: number; lv: [number, number]; bits: number; all: boolean; hof: boolean; subs: Set<string> }>();
  for (const [k, m0, ep, bo, lo, hi, bits, tag] of rows) {
    const m = MODES[m0];
    const rate = v === 'ep' ? ep : bo;
    if (!m || !rate) continue;
    const parts = tag.split(' ').filter(Boolean);
    const key = `${k}|${m}`;
    const cur = best.get(key);
    const hof = parts.includes('hof');
    const sub = parts.find(p => p !== 'hof') || (m === 'sol' ? 'visible' : '');
    if (!cur) best.set(key, { k, m, rate, lv: [lo, hi], bits, all: bits === 0, hof, subs: new Set([sub]) });
    else {
      cur.rate = Math.max(cur.rate, rate);
      if (!hof && cur.hof) cur.lv = [lo, hi];
      else if (hof === cur.hof) cur.lv = [Math.min(cur.lv[0], lo), Math.max(cur.lv[1], hi)];
      cur.hof = cur.hof && hof;
      cur.all = cur.all || bits === 0;
      cur.bits |= bits;
      cur.subs.add(sub);
    }
  }
  return [...best.values()].map(b => {
    const bits = [b.lv[0] === b.lv[1] ? `niv. ${b.lv[0]}` : `niv. ${b.lv[0]}-${b.lv[1]}`];
    const req: string[] = [];
    if (b.m === 'raid') {
      const stars = bitsList(b.bits, ['1', '2', '3', '4', '5']);
      bits.push(`Raid ${stars.length > 1 ? `${stars[0]}-${stars[stars.length - 1]}` : stars[0]}★`);
      if (stars.length) req.push(STAR_REQ[Number(stars[0]) - 1]);
    } else if (b.m === 'aventure') {
      bits.push('Aventure Dynamax');
    } else {
      const subs = [...b.subs].filter(s => s && s !== 'visible').map(s => SUB_TEXT[s]).filter(Boolean);
      if (b.m === 'sol' && b.subs.has('visible') && !subs.length) subs.push('visible');
      bits.push(...subs);
      if (!b.all && b.bits && b.bits !== zoneBits) {
        const yes = bitsList(b.bits, WEATHER_FR), no = bitsList(zoneBits & ~b.bits, WEATHER_FR);
        bits.push(no.length < yes.length ? `toute météo sauf ${no.join(', ')}` : `météo : ${yes.join(', ')}`);
      }
      // Plafond de capture : les zones des DLC suivent tes badges, pas celles de Galar.
      if (!dlcZone && !b.hof) req.push(capReq(b.lv[0]));
    }
    if (b.hof) { bits.push('après la Ligue'); req.push('ligue'); }
    return [nameOf(b.k), b.m, b.rate, bits.join(' · '), [...new Set(req)]] as Encounter;
  });
}

const IN_GAME = new Set([...MAIN, ...EXTRA]);
/** Nom écrit dans les données → forme du jeu (tolère ’ / ', accents). */
const keyOf = (name: string) => { const k = keyByName(name); return k && IN_GAME.has(k) ? k : undefined; };

/** Exclusivités : formes trouvables dans une version et pas dans l'autre (DLC compris). */
function exclusives(): Record<SwshVersion, Set<string>> {
  const all = new Set<SwshDlc>(['isolarmure', 'couronneige']);
  const has: Record<V, Set<string>> = { ep: new Set(), bo: new Set() };
  for (const d of ZONE_DEFS) {
    for (const a of d.areas) for (const [k, m, ep, bo] of AREAS[a] || []) {
      if (!MODES[m]) continue;
      if (ep) has.ep.add(k);
      if (bo) has.bo.add(k);
    }
    // Échanges compris : la forme de Kanto d'un échange d'Isolarmure n'existe que dans cette version.
    for (const v of ['ep', 'bo'] as V[]) for (const e of d.extra?.(v, all) || []) {
      const k = keyOf(e[0]);
      if (k) has[v].add(k);
    }
  }
  return { epee: new Set([...has.bo].filter(n => !has.ep.has(n))), bouclier: new Set([...has.ep].filter(n => !has.bo.has(n))) };
}

function zonesFor(v: V, dlc: Set<SwshDlc>): Zone[] {
  return ZONE_DEFS.filter(z => !z.dlc || dlc.has(z.dlc))
    .map(({ areas, extra, dlc: zd, ...z }) => ({ ...z, enc: [...wildEncounters(areas, v, !!zd), ...(extra ? extra(v, dlc) : [])] }));
}

const CACHE: Record<string, GameData> = {};
const DLC_NAME: Record<SwshDlc, string> = { isolarmure: 'L’Île Solitaire de l’Armure', couronneige: 'Les Terres Enneigées de la Couronne' };

export function swshData(version: SwshVersion, dlcList: string[] = []): GameData {
  const dlc = new Set(dlcList.filter((d): d is SwshDlc => d === 'isolarmure' || d === 'couronneige'));
  const id = `${version}:${[...dlc].sort().join('+')}`;
  if (CACHE[id]) return CACHE[id];
  const v: V = version === 'epee' ? 'ep' : 'bo';
  const title = version === 'epee' ? 'Épée' : 'Bouclier';
  const other = version === 'epee' ? 'Bouclier' : 'Épée';
  const ZONES = zonesFor(v, dlc);
  const owned = new Set(ZONES.flatMap(z => z.enc.map(e => keyOf(e[0]))).filter(Boolean) as string[]);
  const AWAY_REASON: Record<FormKey, string> = {};
  exclusives()[version].forEach(k => { AWAY_REASON[k] = `Exclusif ${other}`; });
  // Sans un DLC : ses Pokémon sont listés (ils comptent pour HOME) mais hors d'atteinte.
  for (const d of ['isolarmure', 'couronneige'] as SwshDlc[]) {
    if (dlc.has(d)) continue;
    const withIt = zonesFor(v, new Set([...dlc, d]));
    for (const z of withIt) for (const e of z.enc) {
      const k = keyOf(e[0]);
      if (k && !owned.has(k)) AWAY_REASON[k] ||= `Dans le DLC ${DLC_NAME[d]} (pas coché pour cette sauvegarde)`;
    }
  }
  ['810', '813', '816'].forEach(k => { AWAY_REASON[k] ||= 'Starter non choisi'; });
  ['1', '7'].forEach(k => { AWAY_REASON[k] ||= 'Un seul des deux au Dojo (Isolarmure)'; });
  ['722', '725', '728'].forEach(k => { AWAY_REASON[k] ||= 'Selon ton starter (Chasseur de Taupiqueur, Isolarmure)'; });
  ['894', '895'].forEach(k => { AWAY_REASON[k] ||= 'Un seul des deux (Ruines du Choix)'; });
  ['896', '897'].forEach(k => { AWAY_REASON[k] ||= 'Un seul des deux (Sylveroy)'; });
  const data: GameData = {
    game: 'swsh', version, title,
    SPECIES_KEYS: MAIN, EXTRA_KEYS: EXTRA, mainLabel: 'Galar, Isolarmure, Couronneige',
    extra: { label: 'Formes régionales et hors Pokédex de Galar', short: 'En plus', hint: 'Formes de Galar et d’Alola, légendaires du Grand Antre Dynamax, starters d’Alola…' },
    EVOLUTIONS,
    MILESTONES: [...BASE_MILESTONES, ...(dlc.has('isolarmure') ? ARMOR_MILESTONES : []), ...(dlc.has('couronneige') ? TUNDRA_MILESTONES : [])],
    ZONES,
    LINKS: LINKS.filter(l => ZONES.some(z => z.id === l.a) && ZONES.some(z => z.id === l.b)),
    ACCESS_TEXT, ZONE_ACCESS_TEXT, AWAY_REASON, SPECIAL, STONES: stonesFor(v),
    shop: { zone: 'prairie-entre-ponts', text: 'Trou Brothers (Prairie Entre-Ponts)' },
    MODE_REQ: { eau: ['veloeau'], raid: ['sauvages'], aventure: ['couronneige'] },
    flyMilestone: 'sauvages', surfMilestone: 'veloeau',
    away: {
      method: 'Avec un ami (échange)', badge: 'Avec un ami', reason: `Pas faisable seul dans ${title}`,
      steps: () => [
        'Échange avec un ami : menu Y (Y-Comm), échange par code de 8 chiffres, en local ou en ligne',
        `Ou attrape-le dans une sauvegarde ${other} et fais-le passer par HOME : il est marqué Galar, il compte`
      ]
    },
    tradeEvoFriend: true,
    breeding: {
      req: 'b1', zone: 'route-5', where: 'Pension de la Route 5 (ou de la Prairie Entre-Ponts)', regionalEggs: true,
      // Ne pondent pas : légendaires, fabuleux, Ultra-Chimères, Métamorph (parent), fossiles de Galar, Nidorine / Nidoqueen…
      noEgg: ['132','144','145','146','150','151','243','244','245','249','250','251','377','378','379','380','381','382','383','384','385','386',
              '480','481','482','483','484','485','486','487','488','489','490','491','492','493','494','638','639','640','641','642','643','644','645','646','647',
              '716','717','718','772','773','785','786','787','788','789','790','791','792','793','794','795','796','797','798','799','800','801','802','803','804','805','806','807','808','809',
              '880','881','882','883','888','889','890','891','892','893','894','895','896','897','898',
              '144-galar','145-galar','146-galar','30','31']
    },
    tradePlace: z => `à ${z}`,
    maps: [
      { id: 'galar', name: 'Galar', terrain: 'galar' },
      { id: 'sauvages', name: 'Terres Sauvages', terrain: 'sauvages' },
      ...(dlc.has('isolarmure') ? [{ id: 'isolarmure', name: 'Isolarmure', terrain: 'isolarmure' }] : []),
      ...(dlc.has('couronneige') ? [{ id: 'couronneige', name: 'Couronneige', terrain: 'couronneige' }] : [])
    ],
    goal: 'living',
    askChoice: ['starter', 'dojo', 'diglett100', 'monture', 'regi-choix'],
    hunt: false
  };
  CACHE[id] = data;
  return data;
}
