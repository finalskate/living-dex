/* ==========================================================================
 * games/bdsp/data.ts — Diamant Étincelant / Perle Scintillante (Switch, 2021)
 * --------------------------------------------------------------------------
 * Données seulement. `bdspData(version)` assemble le module lu par le moteur
 * commun, pour l'une ou l'autre version (exclusivités).
 *
 * Sources (28/11/2026) :
 *   - Herbe, surf, cannes, Poké Radar, essaims, Arbres à Miel, Grand Marais,
 *     Jardin Trophée : PokéAPI, tables de Diamant / Perle (DS), que le remake
 *     reprend ; sans la « 2e fente » GBA, absente du remake (ces Pokémon sont
 *     dans les Grands Souterrains). scripts/fetch-bdsp.mjs → encounters.gen.json.
 *   - Évolutions : PokéAPI (scripts/fetch-evos.mjs), corrigées pour Sinnoh
 *     (Magnézone, Phyllali, Givrali : par le lieu, pas par une pierre).
 *   - Grands Souterrains : Poképédia (underground.ts).
 *   - Parc Rosa Rugosa, Tablettes, Charme Chroma, Explorakit : Poképédia.
 *   - Cannes, CT de terrain et badges, Fabuleux (sauvegardes, événements) :
 *     guides web (Game Rant, iMore, Nintendo Life, pokemon.com).
 *   - HOME : le Pokédex « DEPS » de HOME (Sinnoh, 151 dont Manaphy, qui ne
 *     compte pas) se remplit avec des Pokémon ATTRAPÉS (ou éclos) dans DEPS
 *     et déposés dans HOME — un Pokémon venu d'un autre jeu ne compte pas,
 *     un œuf éclos dans DEPS d'un parent importé, si (Nintendo Everything,
 *     janvier 2025). Récompense : Manaphy chromatique.
 *   - Points tranchés le 28/11/2026 (réponses Gemini, recoupées avec Serebii /
 *     Game8 / pokejungle) : Mew et Jirachi, Spiritomb, Heatran, Cresselia,
 *     Baudrive, Nirondelle / Chuchmur, échanges, objets d'évolution, Tablettes.
 * ========================================================================== */

import gen from './encounters.gen.json';
import evos from './evolutions.gen.json';
import { HIDEAWAYS, TIER_LABEL, type Tier } from './underground';
import { nameOf, type FormKey } from '../../home/forms';
import type { EncMode, Encounter, Evolution, GameData, Link, Milestone, Stone, Zone } from '../types';

export type BdspVersion = 'diamant' | 'perle';
type V = 'de' | 'ps';
type Row = [number, string, number, number, number, number, number, string];
const AREAS = gen.areas as unknown as Record<string, Row[]>;

/* --------------------------------------------------------------------------
 * 1. Pokédex. Principal : le Pokédex de Sinnoh (celui de HOME, 151). En plus :
 *    tout le Pokédex national jusqu'à 493, sauf l'impossible dans DEPS
 *    (Celebi, Deoxys).
 * ------------------------------------------------------------------------ */
const SINNOH: FormKey[] = [387,388,389,390,391,392,393,394,395,396,397,398,399,400,401,402,403,404,405,63,64,65,129,130,406,315,407,41,42,169,74,75,76,95,208,408,409,410,411,66,67,68,54,55,412,413,414,265,266,267,268,269,415,416,417,418,419,420,421,422,423,214,190,424,425,426,427,428,92,93,94,200,429,198,430,431,432,118,119,339,340,433,358,434,435,307,308,436,437,77,78,438,185,439,122,440,113,242,173,35,36,441,172,25,26,163,164,442,443,444,445,446,143,201,447,448,194,195,278,279,203,449,450,298,183,184,451,452,453,454,455,223,224,456,457,72,73,349,350,458,226,459,460,215,461,480,481,482,483,484,490].map(String);
const IMPOSSIBLE = new Set(['251', '386']);
const NATIONAL: FormKey[] = Array.from({ length: 493 }, (_, i) => String(i + 1)).filter(k => !SINNOH.includes(k) && !IMPOSSIBLE.has(k));

/* --------------------------------------------------------------------------
 * 2. Évolutions : générées, puis règles de Sinnoh et lieux des objets.
 * ------------------------------------------------------------------------ */
const ITEM_WHERE: Record<string, string> = {
  "Roche Royale": "tenue (5 %) par les Tarpaud sauvages : surf, Routes 225, 227 et 228",
  "Peau Métal":   "une à l’Île de Fer ; sinon tenue (5 %) par Magnéti ou Steelix sauvages",
  "Écaille Draco": "tenue (5 %) par Hypotrempe, Hypocéan, Minidraco ou Draco sauvages",
  "Améliorator":  "Tour de Combat (Parc de Combat, après le Pokédex National) : 5 PCo, sans limite ; une offerte à Vestigion après le Parc Rosa Rugosa",
  "Protecteur":   "un sur la Route 228 ; Tour de Combat (Parc de Combat, après le Pokédex National) : 5 PCo, sans limite",
  "CD Douteux":   "un sur la Route 225 (Surf) ; Tour de Combat (Parc de Combat, après le Pokédex National) : 5 PCo, sans limite",
  "Tissu Fauche": "un sur la Route 229, un autre à la Grotte Retour ; Tour de Combat (Parc de Combat, après le Pokédex National) : 5 PCo, sans limite",
  "Électriseur":  "tenu (5 %) par les Élekid sauvages des Grands Souterrains (Diamant Étincelant seulement)",
  "Magmariseur":  "tenu (5 %) par les Magby sauvages des Grands Souterrains (Perle Scintillante seulement)"
};
const tradeItem = (item: string) => `échange en tenant l’objet — ${ITEM_WHERE[item]}`;
const EVOLUTIONS: Record<FormKey, Evolution> = {
  ...(evos as Record<FormKey, Evolution>),
  "462": { from: "82", how: { note: "monte d’un niveau au Mont Couronné" } },
  "470": { from: "133", how: { note: "monte d’un niveau près du Rocher Mousse (Forêt Vestigion)" } },
  "471": { from: "133", how: { note: "monte d’un niveau près du Rocher Glacé (Route 217)" } },
  "186": { from: "61", how: { trade: true, item: "Roche Royale", note: tradeItem("Roche Royale") } },
  "199": { from: "79", how: { trade: true, item: "Roche Royale", note: tradeItem("Roche Royale") } },
  "208": { from: "95", how: { trade: true, item: "Peau Métal", note: tradeItem("Peau Métal") } },
  "212": { from: "123", how: { trade: true, item: "Peau Métal", note: tradeItem("Peau Métal") } },
  "230": { from: "117", how: { trade: true, item: "Écaille Draco", note: tradeItem("Écaille Draco") } },
  "233": { from: "137", how: { trade: true, item: "Améliorator", note: tradeItem("Améliorator") } },
  "367": { from: "366", how: { trade: true, item: "Dent Océan", note: "Grotte des Eaux Souterraines (Grands Souterrains)" } },
  "368": { from: "366", how: { trade: true, item: "Écaille Océan", note: "Grotte des Stalactites (Grands Souterrains)" } },
  "464": { from: "112", how: { trade: true, item: "Protecteur", note: tradeItem("Protecteur") } },
  "466": { from: "125", how: { trade: true, item: "Électriseur", note: tradeItem("Électriseur") } },
  "467": { from: "126", how: { trade: true, item: "Magmariseur", note: tradeItem("Magmariseur") } },
  "474": { from: "233", how: { trade: true, item: "CD Douteux", note: tradeItem("CD Douteux") } },
  "477": { from: "356", how: { trade: true, item: "Tissu Fauche", note: tradeItem("Tissu Fauche") } }
};

/* --------------------------------------------------------------------------
 * 3. Jalons (ordre de l'histoire). Dans le remake, les capacités de terrain
 *    s'utilisent sans Pokémon (Pokémontre) : il faut la CT ET le badge.
 * ------------------------------------------------------------------------ */
const MILESTONES: Milestone[] = [
  { id:"depart",     label:"Starter reçu (Lac Vérité)",                 hint:"Bonaugure, Route 201, Littorella, Route 202", where:"lac-verite" },
  { id:"felicite",   label:"Féli-Cité (Pokémontre)",                    hint:"Routes 203 et 204 sud, Entrée et Mine de Charbourg", where:"felicite" },
  { id:"canne",      label:"Canne (pêcheur à l’ouest de Féli-Cité)",    hint:"Magicarpe partout où il y a de l'eau", where:"felicite" },
  { id:"charbon",    label:"Badge Charbon (Pierrick, Charbourg)",       hint:"Éclate-Roc : Chemin Rocheux, Route 204 nord, Floraville, Les Éoliennes, Route 205, Forêt Vestigion, Arbres à Miel", where:"charbourg" },
  { id:"explorakit", label:"Explorakit (Homme du Souterrain, Vestigion)", hint:"Grands Souterrains : cachettes, fossiles, pierres, statues", where:"vestigion" },
  { id:"foret",      label:"Badge Forêt (Flo, Vestigion)",              hint:"Coupe : Vieux Château (Forêt Vestigion)", where:"vestigion" },
  { id:"velo",       label:"Bicyclette (Vestigion, après la Team Galaxie)", hint:"Route 206 (Piste Cyclable), Grotte Revèche, Route 207, Mont Couronné, Unionpolis, Routes 208-210, Bonville (Pension), Route 215", where:"vestigion" },
  { id:"supercanne", label:"Super Canne (Route 209)",                    hint:"Pêcheur à la sortie est d'Unionpolis", where:"route-209" },
  { id:"force",      label:"CT Force (Tour Perdue, Route 209)",          hint:"Nouveaux Pokémon dans les Grands Souterrains ; utilisable avec le Badge Mine", where:"tour-perdue" },
  { id:"pave",       label:"Badge Pavé (Mélina, Voilaroc) + CT Vol",     hint:"CT Vol dans l'Entrepôt Galaxie de Voilaroc ; Route 214, Lac Courage, Route 213, Verchamps", where:"voilaroc" },
  { id:"palustre",   label:"Badge Palustre (Lovis, Verchamps)",          hint:"Anti-Brume utilisable ; Grand Marais", where:"verchamps" },
  { id:"antibrume",  label:"CT Anti-Brume (Grand Marais)",               hint:"Route 210 nord (brouillard), Célestia, Route 211 est", where:"grand-marais" },
  { id:"fantome",    label:"Badge Fantôme (Kiméra, Unionpolis)",         hint:"Surf utilisable", where:"unionpolis" },
  { id:"surf",       label:"CT Surf (Célestia)",                         hint:"Eau partout, Route 218 → Joliberges, Forge Fuego, Routes 219-221", where:"celestia" },
  { id:"mine",       label:"Badge Mine (Charles, Joliberges)",           hint:"Force utilisable ; Île de Fer (œuf de Riolu), Lac Courage, Routes 216-217", where:"joliberges" },
  { id:"glacon",     label:"Badge Glaçon (Gladys, Frimapic) + CT Escalade", hint:"CT Escalade au nord de la maison du Montagnard (Route 217) ; Lac Savoir", where:"frimapic" },
  { id:"galaxie",    label:"QG Galaxie et Colonnes Lances",              hint:"Dialga / Palkia ; Créhelf et Créfollet au fond de leur lac, Créfadet erre ; Route 222, Rivamar", where:"colonnes-lances" },
  { id:"phare",      label:"Badge Phare (Tanguy, Rivamar) + CT Cascade", hint:"Jasmine donne la CT Cascade sur la plage ; Route 223, Route Victoire, Ligue", where:"rivamar" },
  { id:"ligue",      label:"Maître de la Ligue (Cynthia)",               hint:"Pokédex National ensuite ; Grotte Retour (Giratina), Route 224", where:"ligue" },
  { id:"national",   label:"Pokédex National (Pr Sorbier, Littorella)",  hint:"Poké Radar, essaims, Grand Marais et Jardin Trophée du jour, Zone de Combat, Parc Rosa Rugosa, palier National des Souterrains, fossiles de Kanto et Hoenn", where:"littorella" },
  { id:"megacanne",  label:"Méga Canne (Aire de Combat)",                hint:"Pêcheur de l'Aire de Combat", where:"aire-combat" }
];

/* --------------------------------------------------------------------------
 * 4. Zones. x/y : carte de Sinnoh (MapSinnoh.tsx). `areas` = lieux PokéAPI ;
 *    `extra` = cadeaux, échanges, fixes, fossiles (écrits à la main).
 * ------------------------------------------------------------------------ */
interface ZoneDef extends Omit<Zone, 'enc'> { areas: string[]; extra?: (v: V) => Encounter[] }
const only = (v: V, want: V, e: Encounter[]): Encounter[] => (v === want ? e : []);
const FOSSIL = 'fossile des Grands Souterrains, à ressusciter au Musée de Charbourg';
const COURONNE = ['mt-coronet-1f-route-207','mt-coronet-2f','mt-coronet-3f','mt-coronet-exterior-snowfall','mt-coronet-exterior-blizzard','mt-coronet-4f','mt-coronet-4f-small-room','mt-coronet-5f','mt-coronet-6f','mt-coronet-1f-from-exterior','mt-coronet-1f-route-216','mt-coronet-1f-route-211','mt-coronet-b1f'];
const range = (prefix: string, parts: string[]) => parts.map(p => prefix + p);

const ZONE_DEFS: ZoneDef[] = [
  // ---- sud-ouest : départ ----------------------------------------------------
  { id:"bonaugure", name:"Bonaugure", kind:"ville", req:"depart", lp:"l", x:150, y:770, areas:["twinleaf-town-area"] },
  { id:"lac-verite", name:"Lac Vérité", kind:"route", req:"depart", lp:"l", x:120, y:700, areas:["lake-verity-before-galactic-intervention","lake-verity-after-galactic-intervention"],
    extra: () => [["Tortipouss","cadeau",null,"Starter (un seul au choix), dans la mallette",[],"starter"],
                  ["Ouisticram","cadeau",null,"Starter (un seul au choix), dans la mallette",[],"starter"],
                  ["Tiplouf","cadeau",null,"Starter (un seul au choix), dans la mallette",[],"starter"],
                  ["Créfadet","fixe",null,"Apparaît au lac puis erre dans Sinnoh (Pokémontre : traceur ; une Sombre Ball / Bis Ball l'arrête)",["galaxie"]]] },
  { id:"route-201", name:"Route 201", kind:"route", req:"depart", x:215, y:745, areas:["sinnoh-route-201-area"] },
  { id:"littorella", name:"Littorella", kind:"ville", req:"depart", lp:"b", x:290, y:770, areas:[] , info:"Laboratoire du Pr Sorbier : le Pokédex National et le Poké Radar après la Ligue." },
  { id:"route-202", name:"Route 202", kind:"route", req:"depart", x:290, y:705, areas:["sinnoh-route-202-area"] },
  { id:"felicite", name:"Féli-Cité", kind:"ville", req:"depart", lp:"r", x:290, y:640, areas:[], info:"La Canne : pêcheur à l'ouest de la ville, vers la Route 218. Station MEM (Échange miracle)." },
  { id:"route-219", name:"Route 219", kind:"mer", req:"surf", x:300, y:815, areas:[] },
  { id:"route-220", name:"Route 220", kind:"mer", req:"surf", x:380, y:830, areas:["sinnoh-sea-route-220-area"] },
  { id:"route-221", name:"Route 221", kind:"route", req:"surf", x:460, y:805, areas:["sinnoh-route-221-area"] },
  { id:"parc-rosa", name:"Parc Rosa Rugosa", kind:"route", req:"national", lp:"r", x:540, y:800, areas:[],
    extra: v => [
      ...only(v,'ps',[["Artikodin","fixe",null,"Salle de Kanto (Tablette Kanto), niv. 70"],["Électhor","fixe",null,"Salle de Kanto (Tablette Kanto), niv. 70"],["Sulfura","fixe",null,"Salle de Kanto (Tablette Kanto), niv. 70"],
                      ["Lugia","fixe",null,"Salle de la Tempête (Tablette Tempête : après le trio de Kanto), niv. 70"]]),
      ...only(v,'de',[["Raikou","fixe",null,"Salle de Johto (Tablette Johto), niv. 70"],["Entei","fixe",null,"Salle de Johto (Tablette Johto), niv. 70"],["Suicune","fixe",null,"Salle de Johto (Tablette Johto), niv. 70"],
                      ["Ho-Oh","fixe",null,"Salle de l'Arc-en-ciel (Tablette Arc-en-ciel : après le trio de Johto), niv. 70"]]),
      ["Regirock","fixe",null,"Salle des Guides (Tablette Guides, à la 1re visite), niv. 70"],["Regice","fixe",null,"Salle des Guides (Tablette Guides), niv. 70"],["Registeel","fixe",null,"Salle des Guides (Tablette Guides), niv. 70"],
      ["Latias","fixe",null,"Salle du Cœur (Tablette Cœur : après les trois Regi), niv. 70"],["Latios","fixe",null,"Salle du Cœur (Tablette Cœur), niv. 70"],
      ["Kyogre","fixe",null,"Salle des Océans (Tablette Océans), niv. 70"],["Groudon","fixe",null,"Salle des Continents (Tablette Continents), niv. 70"],
      ["Rayquaza","fixe",null,"Salle des Cieux (Tablette Cieux), niv. 70"],["Mewtwo","fixe",null,"Salle Génétique (Tablette Génétique), niv. 70"]],
    info:"Au bout de la Route 221. Tablettes : 1 Éclat Étrange L ou 3 Éclats Étranges S chacune (fouilles des Grands Souterrains), chez le premier vendeur du parc. Ordre : d'abord Regirock, Regice et Registeel ; puis Raikou, Entei et Suicune (Diamant Étincelant) ou Artikodin, Électhor et Sulfura (Perle Scintillante) ; ensuite Océans, Continents, Cieux et Génétique. Une tablette est consommée même si le Pokémon n'est pas capturé." },
  // ---- ouest : Féli-Cité, Joliberges ----------------------------------------------
  { id:"route-218", name:"Route 218", kind:"route", req:"surf", x:195, y:640, areas:["sinnoh-route-218-area"] },
  { id:"joliberges", name:"Joliberges", kind:"ville", req:"surf", lp:"l", x:95, y:625, areas:["canalave-city-area"] },
  { id:"ile-de-fer", name:"Île de Fer", kind:"grotte", req:"mine", lp:"r", x:40, y:545, areas:["iron-island-area","iron-island-1f","iron-island-b1f-left","iron-island-b1f-right","iron-island-b2f-right","iron-island-b2f-left","iron-island-b3f"],
    extra: () => [["Riolu","cadeau",null,"Œuf offert par Armand après la Team Galaxie (fond de l'île)"]] },
  { id:"pleine-lune", name:"Île Pleine Lune", kind:"route", req:"national", lp:"r", x:45, y:455, areas:[],
    extra: () => [["Cresselia","fixe",null,"Au cœur de l'île (bateau de Joliberges) : elle s'enfuit, puis erre dans Sinnoh au niv. 50 (suis-la avec la Pokémontre)"]] },
  // ---- Charbourg ---------------------------------------------------------------
  { id:"route-203", name:"Route 203", kind:"route", req:"felicite", x:365, y:640, areas:["sinnoh-route-203-area"] },
  { id:"entree-charbourg", name:"Entrée Charbourg", kind:"grotte", req:"felicite", lp:"t", x:420, y:640, areas:["oreburgh-gate-1f","oreburgh-gate-b1f"], info:"CT Éclate-Roc ici (utilisable avec le Badge Charbon)." },
  { id:"charbourg", name:"Charbourg", kind:"ville", req:"felicite", lp:"r", x:480, y:640, areas:[],
    extra: v => [
      ...only(v,'de',[["Kranidos","fossile",null,`Fossile Crâne (${FOSSIL})`,["explorakit"]]]),
      ...only(v,'ps',[["Dinoclier","fossile",null,`Fossile Armure (${FOSSIL})`,["explorakit"]]]),
      ["Amonita","fossile",null,`Nautile (${FOSSIL})`,["explorakit","national"]],["Kabuto","fossile",null,`Dôme (${FOSSIL})`,["explorakit","national"]],
      ["Ptéra","fossile",null,`Vieil Ambre (${FOSSIL})`,["explorakit","national"]],["Lilia","fossile",null,`Fossile Racine (${FOSSIL})`,["explorakit","national"]],
      ["Anorith","fossile",null,`Fossile Griffe (${FOSSIL})`,["explorakit","national"]],
      ["Abra","echange",null,"Tu donnes un Machoc : jeune fille de l'immeuble à l'ouest de la Boutique, Abra niv. 9 (Baie Oran)",[],undefined,"Machoc"]] },
  { id:"mine-charbourg", name:"Mine de Charbourg", kind:"grotte", req:"felicite", lp:"b", x:525, y:680, areas:["oreburgh-mine-1f","oreburgh-mine-b1f"] },
  // ---- Floraville, Vestigion ----------------------------------------------------
  { id:"route-204-sud", name:"Route 204 (sud)", kind:"route", req:"felicite", x:290, y:580, areas:["sinnoh-route-204-south-towards-jubilife-city"] },
  { id:"chemin-rocheux", name:"Chemin Rocheux", kind:"grotte", req:"charbon", lp:"l", x:240, y:550, areas:["ravaged-path-area"] },
  { id:"route-204-nord", name:"Route 204 (nord)", kind:"route", req:"charbon", x:290, y:525, areas:["sinnoh-route-204-north-towards-floaroma-town"] },
  { id:"floraville", name:"Floraville", kind:"ville", req:"charbon", lp:"l", x:290, y:480, areas:[], info:"Miel : la boutique de fleurs et le Pré de Floraville (Arbres à Miel).",
    extra: () => [["Mew","cadeau",null,"Dame âgée au sud-ouest, si une sauvegarde de Let’s Go Pikachu / Évoli est sur la console (niv. 1, jamais chromatique)"],
      ["Jirachi","cadeau",null,"Vieil homme au même endroit, si une sauvegarde d’Épée / Bouclier est sur la console (niv. 5, jamais chromatique)"]] },
  { id:"pre-floraville", name:"Pré de Floraville", kind:"route", req:"charbon", lp:"l", x:235, y:470, areas:["floaroma-meadow-area"] },
  { id:"route-205-sud", name:"Route 205 (sud)", kind:"route", req:"charbon", x:345, y:490, areas:["sinnoh-route-205-south-towards-floaroma-town"] },
  { id:"eoliennes", name:"Les Éoliennes", kind:"route", req:"charbon", lp:"b", x:400, y:520, areas:["valley-windworks-area"],
    extra: () => [["Baudrive","fixe",null,"Devant le bâtiment, le vendredi seulement (niv. 22), à partir du vendredi qui suit la victoire contre Mars"]] },
  { id:"forge-fuego", name:"Forge Fuego", kind:"route", req:"surf", lp:"l", x:300, y:430, areas:["fuego-ironworks-area"] },
  { id:"foret-vestigion", name:"Forêt Vestigion", kind:"route", req:"charbon", lp:"t", x:395, y:430, areas:["eterna-forest-area"], info:"Rocher Mousse : Évoli y évolue en Phyllali." },
  { id:"vieux-chateau", name:"Vieux Château", kind:"grotte", req:"foret", lp:"l", x:350, y:395, areas:["old-chateau-entrance","old-chateau-dining-room","old-chateau-2f-private-room","old-chateau-2f","old-chateau-2f-leftmost-room","old-chateau-2f-left-room","old-chateau-2f-middle-room","old-chateau-2f-right-room","old-chateau-2f-rightmost-room"],
    extra: () => [["Motisma","fixe",null,"La nuit, dans la télé (étage, pièce du centre gauche)",["national"]]] },
  { id:"route-205-est", name:"Route 205 (est)", kind:"route", req:"charbon", x:435, y:385, areas:["sinnoh-route-205-east-towards-eterna-city"] },
  { id:"vestigion", name:"Vestigion", kind:"ville", req:"charbon", lp:"t", x:475, y:370, areas:["eterna-city-area"],
    extra: () => [["Pijako","echange",null,"Tu donnes un Mustébouée : rez-de-chaussée de l'immeuble à l'est de la Boutique, Pijako niv. 15",[],undefined,"Mustébouée"]] },
  { id:"route-211-ouest", name:"Route 211 (ouest)", kind:"route", req:"charbon", x:525, y:360, areas:["sinnoh-route-211-west-towards-eterna-city"] },
  { id:"route-206", name:"Route 206", kind:"route", req:"velo", x:475, y:455, areas:["sinnoh-route-206-area"] },
  { id:"grotte-reveche", name:"Grotte Revèche", kind:"grotte", req:"velo", lp:"l", x:430, y:470, areas:["wayward-cave-1f","wayward-cave-b1f"] },
  { id:"route-207", name:"Route 207", kind:"route", req:"velo", x:520, y:520, areas:["sinnoh-route-207-area"] },
  { id:"mont-couronne", name:"Mont Couronné", kind:"grotte", req:"velo", lp:"r", x:580, y:430, areas:COURONNE,
    info:"Sous-sol : Barpau (quelques cases précises du lac). Magnéton et Tarinor y évoluent. Sommet : Colonnes Lances." },
  { id:"colonnes-lances", name:"Colonnes Lances", kind:"grotte", req:"galaxie", lp:"t", x:575, y:300, areas:[],
    extra: v => [...only(v,'de',[["Dialga","fixe",null,"Après la Team Galaxie (il revient après la Ligue si on l'a mis K.O.)"]]),
                 ...only(v,'ps',[["Palkia","fixe",null,"Après la Team Galaxie (il revient après la Ligue si on l'a mis K.O.)"]]),
                 ["Arceus","fixe",null,"Salle de l'Origine (Flûte Azur) : sauvegarde de Légendes Arceus (histoire finie) + Panthéon + Pokédex National, version 1.3.0",["national"]]] },
  // ---- centre : Unionpolis, Bonville -------------------------------------------
  { id:"route-208", name:"Route 208", kind:"route", req:"velo", x:635, y:520, areas:["sinnoh-route-208-area"] },
  { id:"unionpolis", name:"Unionpolis", kind:"ville", req:"velo", lp:"b", x:695, y:525, areas:[],
    extra: () => [["Évoli","cadeau",null,"Offert par Bonnie (maison à côté du Centre Pokémon)",["national"]],
                  ["Ptiravi","cadeau",null,"Œuf offert par un Montagnard (porte ouest)"]] },
  { id:"route-209", name:"Route 209", kind:"route", req:"velo", x:700, y:465, areas:["sinnoh-route-209-area"],
    extra: () => [["Spiritomb","fixe",null,"Tour de Méditation : remets la Clé de Voûte (Route 208, Bonaugure par Surf, ou fouilles), puis parle à 32 personnes différentes dans les Grands Souterrains (hors Montagnards ; faisable seul), niv. 25. Sinon : un Spiritomb venu de HOME pond à la Pension, l'œuf éclos ici compte"]] },
  { id:"tour-perdue", name:"Tour Perdue", kind:"grotte", req:"velo", lp:"b", x:650, y:455, areas:["lost-tower-1f","lost-tower-2f","lost-tower-3f","lost-tower-4f","lost-tower-5f"] },
  { id:"bonville", name:"Bonville", kind:"ville", req:"velo", lp:"r", x:720, y:405, areas:[], info:"Pension (œufs)." },
  { id:"ruines-bonville", name:"Ruines de Bonville", kind:"grotte", req:"velo", lp:"l", x:670, y:395, areas:range('solaceon-ruins-',['2f','1f','b1f-a','b1f-b','b1f-c','b2f-a','b2f-b','b2f-c','b3f-a','b3f-b','b3f-c','b3f-d','b3f-e','b4f-a','b4f-b','b4f-c','b4f-d','b5f']) },
  { id:"route-210-sud", name:"Route 210 (sud)", kind:"route", req:"velo", x:720, y:345, areas:["sinnoh-route-210-south-towards-solaceon-town"] },
  { id:"route-215", name:"Route 215", kind:"route", req:"velo", x:800, y:345, areas:["sinnoh-route-215-area"] },
  { id:"voilaroc", name:"Voilaroc", kind:"ville", req:"velo", lp:"t", x:880, y:345, areas:[] },
  { id:"route-210-ouest", name:"Route 210 (nord)", kind:"route", req:"antibrume", x:690, y:290, areas:["sinnoh-route-210-west-towards-celestic-town"] },
  { id:"celestia", name:"Célestia", kind:"ville", req:"antibrume", lp:"t", x:640, y:270, areas:["celestic-town-area"] },
  { id:"route-211-est", name:"Route 211 (est)", kind:"route", req:"antibrume", x:610, y:330, areas:["sinnoh-route-211-east-towards-celestic-town"] },
  // ---- sud-est : Verchamps, Lac Courage ---------------------------------------------
  { id:"route-212-nord", name:"Route 212 (nord)", kind:"route", req:"velo", x:690, y:590, areas:["sinnoh-route-212-north-towards-hearthome-city"] },
  { id:"jardin-trophee", name:"Jardin Trophée", kind:"route", req:"velo", lp:"l", x:625, y:600, areas:["trophy-garden-area"], info:"Manoir Pokémon : M. Jardin parle chaque jour d'un Pokémon qui apparaît alors dans le jardin (après le Pokédex National)." },
  { id:"route-212-est", name:"Route 212 (est)", kind:"route", req:"pave", x:760, y:650, areas:["sinnoh-route-212-east-towards-pastoria-city"] },
  { id:"verchamps", name:"Verchamps", kind:"ville", req:"pave", lp:"b", x:830, y:660, areas:["pastoria-city-area"] },
  { id:"grand-marais", name:"Grand Marais", kind:"route", req:"pave", lp:"b", x:830, y:715, areas:range('great-marsh-area-',['1','2','3','4','5','6']), info:"Safari : CT Anti-Brume. Après le Pokédex National, des Pokémon du jour changent chaque jour." },
  { id:"route-213", name:"Route 213", kind:"route", req:"pave", x:910, y:690, areas:["sinnoh-route-213-area"] },
  { id:"rive-lac-courage", name:"Rive du Lac Courage", kind:"route", req:"pave", lp:"l", x:870, y:610, areas:["valor-lakefront-area"], info:"Une des maisons : le Charme Chroma (Pokédex National complet, fabuleux exclus)." },
  { id:"lac-courage", name:"Lac Courage", kind:"route", req:"mine", lp:"t", x:860, y:555, areas:["lake-valor-area"],
    extra: () => [["Créfollet","fixe",null,"Au fond du lac, niv. 50",["galaxie"]]] },
  { id:"route-214", name:"Route 214", kind:"route", req:"pave", x:900, y:465, areas:["sinnoh-route-214-area","ruin-maniac-cave-0-9-different-unown-caught","ruin-maniac-cave-10-25-different-unown-caught","maniac-tunnel-26-plus-different-unown-caught"], info:"Grotte Ruinemaniac : Zarbi." },
  { id:"source-adieu", name:"Source Adieu", kind:"route", req:"glacon", lp:"t", x:845, y:420, areas:["sendoff-spring-area"] },
  { id:"grotte-retour", name:"Grotte Retour", kind:"grotte", req:"ligue", lp:"t", x:790, y:400, areas:range('turnback-cave-',['pillar-1','pillar-2','pillar-3','before-pillar-1','between-pillars-1-and-2','between-pillars-2-and-3','after-pillar-3']),
    extra: () => [["Giratina","fixe",null,"Au fond (Monde Distorsion), niv. 70"]] },
  { id:"route-222", name:"Route 222", kind:"route", req:"galaxie", x:935, y:585, areas:["sinnoh-route-222-area"] },
  { id:"rivamar", name:"Rivamar", kind:"ville", req:"galaxie", lp:"r", x:960, y:520, areas:["sunyshore-city-area"] },
  { id:"route-223", name:"Route 223", kind:"mer", req:"phare", x:965, y:430, areas:["sinnoh-sea-route-223-area"] },
  { id:"route-victoire", name:"Route Victoire", kind:"grotte", req:"phare", lp:"b", x:950, y:355, areas:range('sinnoh-victory-road-',['1f','2f','b1f','inside-b1f','inside','inside-exit']) },
  { id:"ligue", name:"Ligue Pokémon", kind:"ville", req:"phare", lp:"t", x:945, y:290, areas:["sinnoh-pokemon-league-area"] },
  { id:"route-224", name:"Route 224", kind:"route", req:"ligue", x:985, y:255, areas:["sinnoh-route-224-area"] },
  // ---- nord : Frimapic -------------------------------------------------------------
  { id:"route-216", name:"Route 216", kind:"route", req:"mine", x:520, y:220, areas:["sinnoh-route-216-area"] },
  { id:"route-217", name:"Route 217", kind:"route", req:"mine", x:440, y:170, areas:["sinnoh-route-217-area"], info:"Rocher Glacé : Évoli y évolue en Givrali." },
  { id:"rive-lac-savoir", name:"Rive du Lac Savoir", kind:"route", req:"mine", lp:"b", x:395, y:120, areas:["acuity-lakefront-area"] },
  { id:"lac-savoir", name:"Lac Savoir", kind:"route", req:"glacon", lp:"t", x:470, y:85, areas:["lake-acuity-area"],
    extra: () => [["Créhelf","fixe",null,"Au fond du lac, niv. 50",["galaxie"]]] },
  { id:"frimapic", name:"Frimapic", kind:"ville", req:"mine", lp:"l", x:320, y:95, areas:["snowpoint-city-area"],
    extra: () => [["Spectrum","echange",null,"Tu donnes un Charmina : Marlène, maison au nord-ouest, Spectrum niv. 33 (il tient une Pierre Stase : retire-la pour qu'il évolue à l'échange)",[],undefined,"Charmina"]] },
  { id:"temple-frimapic", name:"Temple Frimapic", kind:"grotte", req:"national", lp:"l", x:255, y:70, areas:range('snowpoint-temple-',['1f','b1f','b2f','b3f','b4f','b5f']),
    extra: () => [["Regigigas","fixe",null,"Au fond, avec Regirock, Regice et Registeel dans l'équipe (Parc Rosa Rugosa)"]] },
  // ---- Zone de Combat (après le Pokédex National, bateau de Frimapic) ------------
  { id:"aire-combat", name:"Aire de Combat", kind:"ville", req:"national", lp:"b", x:770, y:190, areas:[], info:"Méga Canne : pêcheur de l'Aire de Combat." },
  { id:"route-225", name:"Route 225", kind:"route", req:"national", x:800, y:125, areas:["sinnoh-route-225-area"] },
  { id:"route-226", name:"Route 226", kind:"route", req:"national", x:930, y:95, areas:["sinnoh-sea-route-226-area"],
    extra: () => [["Magicarpe","echange",null,"Tu donnes un Écayon : maison de l'îlot central (Surf), Magicarpe niv. 45 (Baie Prine)",[],undefined,"Écayon"]] },
  { id:"zone-survie", name:"Zone de Survie", kind:"ville", req:"national", lp:"t", x:865, y:75, areas:[] },
  { id:"route-227", name:"Route 227", kind:"route", req:"national", x:725, y:125, areas:["sinnoh-route-227-area"] },
  { id:"mont-abrupt", name:"Mont Abrupt", kind:"grotte", req:"national", lp:"t", x:700, y:65, areas:["stark-mountain-area","stark-mountain-entrance","stark-mountain-inside"],
    extra: () => [["Heatran","fixe",null,"Accompagne Cornil au fond du mont (Pierre Magma), parle-lui à la Zone de Survie, puis reviens dans la dernière salle, niv. 70"]] },
  { id:"route-228", name:"Route 228", kind:"route", req:"national", x:850, y:170, areas:["sinnoh-route-228-area"] },
  { id:"route-229", name:"Route 229", kind:"route", req:"national", x:915, y:165, areas:["sinnoh-route-229-area"] },
  { id:"aire-detente", name:"Aire de Détente", kind:"ville", req:"national", lp:"t", x:965, y:140, areas:["resort-area-area"] },
  { id:"route-230", name:"Route 230", kind:"mer", req:"national", x:860, y:220, areas:["sinnoh-sea-route-230-area"] }
];

/* ----- Grands Souterrains (2e carte) : une zone par cachette ------------------- */
const UG_TIER_REQ: Record<Tier, string[]> = {
  explorakit: [], force: ['force'], antibrume: ['antibrume'], glacon: ['glacon'], cascade: ['phare'], national: ['national']
};
function hideawayEncounters(h: typeof HIDEAWAYS[number], v: V): Encounter[] {
  const tag = v === 'de' ? 'DE' : 'PS';
  const out: Encounter[] = [];
  const seen = new Set<string>();
  // Paliers : le plus tôt d'abord, une espèce n'est gardée qu'une fois.
  (Object.keys(UG_TIER_REQ) as Tier[]).forEach(t => {
    const list = h.tiers[t];
    if (!list) return;
    for (const raw of list.split(', ')) {
      const m = raw.match(/^(.+?)(?: \((DE|PS)\))?$/)!;
      if (m[2] && m[2] !== tag) continue;
      if (seen.has(m[1])) continue;
      seen.add(m[1]);
      out.push([m[1], 'souterrain', t === 'national' ? 5 : 10, TIER_LABEL[t], UG_TIER_REQ[t]]);
    }
  });
  // Apparitions rares : « Nom 20 % (DE) / 25 % (PS) », « Nom 80 % (DE) », « Nom 5 % ».
  for (const raw of h.rare.split(/, (?=[A-ZÉ])/)) {
    const name = raw.match(/^(.+?) \d/)![1];
    const per: Partial<Record<string, number>> = {};
    for (const [, p, t] of raw.matchAll(/(\d+) %(?: \((DE|PS)\))?/g)) {
      if (t) per[t] = Number(p); else { per.DE = Number(p); per.PS = Number(p); }
    }
    const p = per[tag];
    if (!p || seen.has(name)) continue;
    seen.add(name);
    out.push([name, 'souterrain', 2, `apparition rare (grand Pokémon : ${p} % de ces apparitions)`, []]);
  }
  return out;
}
const UG_HUB = 'gs-galeries';
const UG_ZONES: ZoneDef[] = [
  { id: UG_HUB, name: 'Grands Souterrains (galeries)', kind: 'grotte', req: 'explorakit', map: 'souterrains', lp: 'b', x: 560, y: 500, areas: [],
    info: 'On y descend de n’importe où dehors avec l’Explorakit. Fouilles : fossiles, pierres d’évolution, Éclats Étranges (Parc Rosa Rugosa), statues (Base Secrète : plus de Pokémon d’un type).' },
  ...HIDEAWAYS.map(h => ({ id: h.id, name: h.name, kind: 'grotte' as const, req: 'explorakit', map: 'souterrains', x: h.x, y: h.y, lp: h.lp, areas: [],
    extra: (v: V) => hideawayEncounters(h, v),
    info: 'Cachette : 5 à 10 Pokémon visibles à la fois, renouvelés en ressortant. Taux indiqués : estimation (commun 10 %, palier National 5 %, apparition rare 2 %).' }))
];

/* --------------------------------------------------------------------------
 * 5. Passages.
 * ------------------------------------------------------------------------ */
const UG_ENTRANCES = ['felicite', 'charbourg', 'vestigion', 'unionpolis', 'voilaroc', 'verchamps', 'joliberges', 'frimapic', 'rivamar', 'aire-combat'];
const LINKS: Link[] = [
  { a:"bonaugure", b:"route-201" }, { a:"route-201", b:"lac-verite" }, { a:"route-201", b:"littorella" },
  { a:"littorella", b:"route-202" }, { a:"route-202", b:"felicite" },
  { a:"littorella", b:"route-219", via:"surf" }, { a:"route-219", b:"route-220", via:"surf" }, { a:"route-220", b:"route-221", via:"surf" },
  { a:"route-221", b:"parc-rosa", req:["ligue"] },
  { a:"felicite", b:"route-218" }, { a:"route-218", b:"joliberges", via:"surf" },
  { a:"joliberges", b:"ile-de-fer", via:"boat", note:"Bateau du port de Joliberges" },
  { a:"joliberges", b:"pleine-lune", via:"boat", note:"Bateau du port de Joliberges (après le Pokédex National)" },
  { a:"felicite", b:"route-203" }, { a:"route-203", b:"entree-charbourg" }, { a:"entree-charbourg", b:"charbourg" },
  { a:"charbourg", b:"mine-charbourg" },
  { a:"felicite", b:"route-204-sud" }, { a:"route-204-sud", b:"chemin-rocheux" },
  { a:"chemin-rocheux", b:"route-204-nord", note:"Rochers à briser (Éclate-Roc)" }, { a:"route-204-nord", b:"floraville" },
  { a:"floraville", b:"pre-floraville" }, { a:"floraville", b:"route-205-sud" }, { a:"route-205-sud", b:"eoliennes" },
  { a:"route-205-sud", b:"forge-fuego", via:"surf" }, { a:"route-205-sud", b:"foret-vestigion" },
  { a:"foret-vestigion", b:"vieux-chateau", req:["foret"], note:"Arbre à couper (Coupe)" },
  { a:"foret-vestigion", b:"route-205-est" }, { a:"route-205-est", b:"vestigion" },
  { a:"vestigion", b:"route-211-ouest" }, { a:"route-211-ouest", b:"mont-couronne" },
  { a:"vestigion", b:"route-206", req:["velo"], note:"Piste Cyclable" }, { a:"route-206", b:"grotte-reveche" }, { a:"route-206", b:"route-207" },
  { a:"charbourg", b:"route-207", req:["velo"], note:"Pente à monter à vélo" },
  { a:"route-207", b:"mont-couronne" }, { a:"mont-couronne", b:"route-208" }, { a:"route-208", b:"unionpolis" },
  { a:"mont-couronne", b:"colonnes-lances", req:["glacon"], note:"Sommet (Escalade)" },
  { a:"unionpolis", b:"route-209" }, { a:"route-209", b:"tour-perdue" }, { a:"route-209", b:"bonville" },
  { a:"bonville", b:"ruines-bonville" }, { a:"bonville", b:"route-210-sud" }, { a:"route-210-sud", b:"route-215" },
  { a:"route-215", b:"voilaroc" }, { a:"route-210-sud", b:"route-210-ouest", req:["antibrume"], note:"Brouillard (Anti-Brume)" },
  { a:"route-210-ouest", b:"celestia" }, { a:"celestia", b:"route-211-est" }, { a:"route-211-est", b:"mont-couronne" },
  { a:"unionpolis", b:"route-212-nord" }, { a:"route-212-nord", b:"jardin-trophee" }, { a:"route-212-nord", b:"route-212-est" },
  { a:"route-212-est", b:"verchamps" }, { a:"verchamps", b:"grand-marais" }, { a:"verchamps", b:"route-213" },
  { a:"route-213", b:"rive-lac-courage" }, { a:"rive-lac-courage", b:"lac-courage" }, { a:"rive-lac-courage", b:"route-214" },
  { a:"route-214", b:"voilaroc" }, { a:"route-214", b:"source-adieu", req:["glacon"], note:"Escalade" },
  { a:"source-adieu", b:"grotte-retour" }, { a:"rive-lac-courage", b:"route-222" }, { a:"route-222", b:"rivamar" },
  { a:"rivamar", b:"route-223", via:"surf" }, { a:"route-223", b:"route-victoire", via:"surf", note:"Cascade au bout" },
  { a:"route-victoire", b:"ligue" }, { a:"ligue", b:"route-224" },
  { a:"mont-couronne", b:"route-216", req:["mine"], note:"Sortie nord du Mont Couronné" }, { a:"route-216", b:"route-217" },
  { a:"route-217", b:"rive-lac-savoir" }, { a:"rive-lac-savoir", b:"frimapic" }, { a:"rive-lac-savoir", b:"lac-savoir" },
  { a:"frimapic", b:"temple-frimapic" },
  { a:"frimapic", b:"aire-combat", via:"boat", req:["national"], note:"Bateau du port de Frimapic" },
  { a:"aire-combat", b:"route-225" }, { a:"route-225", b:"zone-survie" }, { a:"zone-survie", b:"route-226", via:"surf" },
  { a:"aire-combat", b:"route-227" }, { a:"route-227", b:"mont-abrupt" }, { a:"aire-combat", b:"route-230", via:"surf" },
  { a:"route-230", b:"route-229", via:"surf" }, { a:"route-229", b:"aire-detente" }, { a:"route-229", b:"route-228" },
  { a:"route-228", b:"aire-combat" },
  // Grands Souterrains
  ...UG_ENTRANCES.map(t => ({ a: t, b: UG_HUB, via: 'descente' as const, note: 'Explorakit : on descend de n’importe où dehors' })),
  ...HIDEAWAYS.map(h => ({ a: UG_HUB, b: h.id, via: 'tunnel' as const }))
];

const ACCESS_TEXT: Record<string, string> = {
  depart:"Starter reçu", felicite:"Arriver à Féli-Cité", canne:"Canne", charbon:"Badge Charbon (Éclate-Roc)", explorakit:"Explorakit",
  foret:"Badge Forêt (Coupe)", velo:"Bicyclette", supercanne:"Super Canne", force:"CT Force", pave:"Badge Pavé (Vol)",
  palustre:"Badge Palustre", antibrume:"Anti-Brume (CT + Badge Palustre)", fantome:"Badge Fantôme", surf:"CT Surf + Badge Fantôme",
  mine:"Badge Mine (Force)", glacon:"Badge Glaçon + CT Escalade", galaxie:"Team Galaxie vaincue (Colonnes Lances)",
  phare:"Badge Phare + CT Cascade", ligue:"Maître de la Ligue", national:"Pokédex National", megacanne:"Méga Canne"
};
const ZONE_ACCESS_TEXT: Record<string, Record<string, string>> = {
  "parc-rosa": { national: "Pokédex National + Ligue (mise à jour 1.1.0)" },
  "pleine-lune": { national: "Pokédex National (bateau de Joliberges)" },
  "colonnes-lances": { galaxie: "Au sommet du Mont Couronné, pendant l'histoire (Team Galaxie)" }
};

/* --------------------------------------------------------------------------
 * 6. Cas particuliers, pierres et objets d'évolution.
 * ------------------------------------------------------------------------ */
const SPECIAL: Record<FormKey, string> = {
  "491": "Darkrai : Carte Membre (Cadeau Mystère d’avril 2022), événement terminé. Un Darkrai venu d’un autre jeu ne compte pas pour ce jeu.",
  "492": "Shaymin : Lettre du Prof (Cadeau Mystère de 2022), événement terminé. Un Shaymin venu d’un autre jeu ne compte pas pour ce jeu.",
  "490": "Manaphy : l’œuf offert au lancement n’est plus distribué. Il ne compte pas pour la récompense de HOME (Manaphy chromatique), qui ne demande que les 150 autres.",
  "276": "Nirondelle : jamais sauvage dans ce jeu. Attrape un Hélédelle (Poké Radar, Route 213) et fais-le pondre à la Pension : l’œuf donne Nirondelle.",
  "293": "Chuchmur : jamais sauvage dans ce jeu. Attrape un Ramboum (Poké Radar, Mont Couronné extérieur) et fais-le pondre à la Pension : l’œuf donne Chuchmur.",
  "489": "Phione : fais pondre à la Pension un Manaphy venu de HOME (de Légendes Arceus, par exemple) : l’œuf éclos dans ce jeu donne Phione, et il compte."
};
const DIG = 'fouilles des Grands Souterrains (murs scintillants)';
const STONES: Record<string, Stone> = {
  "Pierre Feu":    { price:null, req:"explorakit", free:DIG, spots:[] },
  "Pierre Eau":    { price:null, req:"explorakit", free:DIG, spots:[] },
  "Pierre Foudre": { price:null, req:"explorakit", free:DIG, spots:[] },
  "Pierre Plante": { price:null, req:"explorakit", free:DIG, spots:[] },
  "Pierre Lune":   { price:null, req:"explorakit", free:DIG, spots:[] },
  "Pierre Soleil": { price:null, req:"explorakit", free:DIG, spots:[] },
  "Pierre Éclat":  { price:null, req:"explorakit", free:"pas dans les fouilles : une au sol dans la Grotte Spacieuse (nord-est), deux en surface (Île de Fer, Route 228) ; sans limite : talent Ramassage", spots:[{ zone:"gs-spacieuse", note:"au sol, au nord-est de la cachette" },{ zone:"ile-de-fer", note:"au sol" },{ zone:"route-228", note:"au sol" }] },
  "Pierre Nuit":   { price:null, req:"explorakit", free:"pas dans les fouilles : une au sol dans la Caverne du Marais Sans Fond, deux en surface (Hangar Galaxie, Route Victoire après la Ligue) ; sans limite : talent Ramassage", spots:[{ zone:"gs-marais", note:"au sol, dans la cachette" },{ zone:"route-victoire", note:"au sol, après la Ligue" }] },
  "Pierre Aube":   { price:null, req:"explorakit", free:"pas dans les fouilles : une au sol dans la Grotte du Blizzard, deux en surface (Mont Couronné par Surf depuis Unionpolis, Route 225 par Escalade) ; sans limite : talent Ramassage", spots:[{ zone:"gs-blizzard", note:"au sol, dans la cachette" },{ zone:"route-225", note:"au sol, Escalade" }] },
  "Pierre Ovale":  { price:null, req:"explorakit", free:`une à la Tour Perdue ; sans limite : ${DIG}`, spots:[{ zone:"tour-perdue", note:"au sol" }] },
  "Griffe Rasoir": { price:null, req:"ligue", free:"une sur la Route 224 (Surf), deux sur la Route Victoire ; Tour de Combat (Parc de Combat, après le Pokédex National) : 5 PCo, sans limite", spots:[{ zone:"route-224", note:"au sol, Surf" },{ zone:"route-victoire", note:"au sol" },{ zone:"aire-combat", note:"Tour de Combat, 5 PCo" }] },
  "Croc Rasoir":   { price:null, req:"national", free:"un au sol au Parc de Combat ; Tour de Combat (Parc de Combat, après le Pokédex National) : 5 PCo, sans limite", spots:[{ zone:"aire-combat", note:"Parc de Combat : un au sol, puis 5 PCo à la Tour de Combat" }] },
  /* Objets à tenir pendant un échange (réponses Gemini du 30/11/2026, sans
   * ce que Gemini lui-même ne garantissait pas). Larcin prend l'objet tenu. */
  "Roche Royale":  { price:null, req:"explorakit", free:"tenue par 5 % des Ramoloss (Grands Souterrains, Perle Scintillante), Têtarte, Tartard, Tarpaud et Hariyama sauvages (Routes 225, 227, 228 après le Pokédex National ; Larcin) ; talent Ramassage (niv. 11 à 30) ; pas en vente", spots:[] },
  "Peau Métal":    { price:null, req:"national", free:"Armand te la donne dans sa maison à l'entrée de l'Île de Fer (après le Pokédex National) ; tenue par 5 % des Archéomire, Archéodong, Steelix, Magnéti, Airmure et Terhal sauvages (Route 206, Mont Couronné, Île de Fer, Grands Souterrains ; Larcin)", spots:[{ zone:"ile-de-fer", note:"Armand te la donne, dans sa maison à l'entrée de l'île (après le Pokédex National)" }] },
  "Écaille Draco": { price:null, req:"national", free:"tenue par 5 % des Hypotrempe et Hypocéan (Méga Canne, Route 226) et des Draby (Diamant Étincelant, Grands Souterrains) ; Larcin ; pas en vente", spots:[] },
  "Améliorator":   { price:null, req:"national", free:"le Pr Chen te le donne dans sa maison au sud de Vestigion, après le Pokédex National (parle-lui d'abord à Littorella)", spots:[{ zone:"vestigion", note:"le Pr Chen te le donne (sa maison au sud), après le Pokédex National" }] },
  "Dent Océan":    { price:null, req:"megacanne", free:"tenue par 5 % des Carvanha, Sharpedo et Coquiperl pêchés à la Méga Canne (Routes 213, 219, 221, 222) ; Larcin ; pas en vente", spots:[] },
  "Écaille Océan": { price:null, req:"megacanne", free:"tenue par 5 % des Loupio, Lanturn et Relicanth pêchés à la Méga Canne (Routes 220, 226) ; Larcin ; pas en vente", spots:[] },
  "Protecteur":    { price:null, req:"national", free:"un au sol sur la Route 228 (dans la tempête de sable à l'est, derrière des rochers : Éclate-Roc)", spots:[{ zone:"route-228", note:"au sol, dans la tempête de sable à l'est, derrière des rochers (Éclate-Roc)" }] },
  "Électriseur":   { price:null, req:"explorakit", free:"tenu par les Élekid des Grands Souterrains (cachettes Électrik : un sur deux dans Diamant Étincelant, 5 % dans Perle Scintillante ; Larcin)", spots:[] },
  "Magmariseur":   { price:null, req:"explorakit", free:"tenu par les Magby des Grands Souterrains (cachettes volcaniques : un sur deux dans Perle Scintillante, 5 % dans Diamant Étincelant ; Larcin)", spots:[] },
  "CD Douteux":    { price:null, req:"national", free:"un au sol sur la Route 225 (parcelle à atteindre en Surf)", spots:[{ zone:"route-225", note:"au sol, sur une parcelle à atteindre en Surf" }] },
  "Tissu Fauche":  { price:null, req:"national", free:"un au sol sur la Route 229 (coin nord-est, derrière un arbuste : Coupe)", spots:[{ zone:"route-229", note:"au sol, coin nord-est, derrière un arbuste (Coupe)" }] }
};

/* --------------------------------------------------------------------------
 * 7. Assemblage par version.
 * ------------------------------------------------------------------------ */
const MODES: Record<string, EncMode> = {
  sol:'sol', eau:'eau', canne:'canne', 'super-canne':'super-canne', 'mega-canne':'mega-canne', radar:'radar', essaim:'essaim', miel:'miel', barpau:'canne'
};
const TIME_TEXT = ['', 'le matin', 'le jour', 'matin et jour', 'la nuit', 'matin et nuit', 'jour et nuit', ''];

function wildEncounters(areas: string[], v: V): Encounter[] {
  const best = new Map<string, { n: number; m: EncMode; rate: number; lv: [number, number]; mask: number; tag: string; feebas: boolean }>();
  for (const a of areas) {
    for (const [n, m0, de, ps, lo, hi, mask, tag0] of AREAS[a] || []) {
      let m = MODES[m0];
      const rate = v === 'de' ? de : ps;
      if (!m || !rate) continue;
      const tag = tag0.startsWith('miel') ? '' : tag0;
      if (tag === 'marais' || tag === 'jardin') m = 'quotidien';
      const k = `${n}|${m}|${tag}`;
      const cur = best.get(k);
      if (!cur) best.set(k, { n, m, rate, lv: [lo, hi], mask, tag, feebas: m0 === 'barpau' });
      else {
        cur.lv = [Math.min(cur.lv[0], lo), Math.max(cur.lv[1], hi)];
        cur.rate = Math.max(cur.rate, rate);
        cur.mask = cur.mask && mask ? cur.mask | mask : 0;
      }
    }
  }
  return [...best.values()].map(b => {
    const bits = [b.lv[0] === b.lv[1] ? `niv. ${b.lv[0]}` : `niv. ${b.lv[0]}-${b.lv[1]}`];
    if (b.mask && TIME_TEXT[b.mask]) bits.push(TIME_TEXT[b.mask]);
    if (b.feebas) bits.push('Barpau : quelques cases précises du lac, n’importe quelle canne');
    if (b.m === 'miel') bits.push('étale du Miel sur un Arbre à Miel, reviens 6 h après');
    if (b.tag === 'marais') bits.push('Pokémon du jour (change chaque jour)');
    if (b.tag === 'jardin') bits.push('quand M. Jardin en parle (un par jour)');
    if (b.tag === 'avnat') bits.push('avant le Pokédex National');
    if (b.tag === 'nat') bits.push('après le Pokédex National');
    const req = b.tag === 'nat' || b.m === 'quotidien' ? ['national'] : [];
    return [nameOf(String(b.n)), b.m, b.rate, bits.join(' · '), req] as Encounter;
  });
}

/** Exclusivités : espèces trouvables dans une version et pas dans l'autre. */
function exclusives(): Record<BdspVersion, Set<string>> {
  const has: Record<V, Set<string>> = { de: new Set(), ps: new Set() };
  for (const d of ZONE_DEFS) {
    for (const a of d.areas) for (const [n, m, de, ps] of AREAS[a] || []) {
      if (!MODES[m]) continue;
      if (de) has.de.add(String(n));
      if (ps) has.ps.add(String(n));
    }
  }
  for (const v of ['de', 'ps'] as V[]) {
    for (const d of [...ZONE_DEFS, ...UG_ZONES]) for (const e of d.extra?.(v) || []) {
      if (e[1] === 'echange') continue;
      const k = Object.entries(NAME_KEY).find(([nm]) => nm === e[0])?.[1];
      if (k) has[v].add(k);
    }
  }
  return {
    diamant: new Set([...has.ps].filter(n => !has.de.has(n))),
    perle: new Set([...has.de].filter(n => !has.ps.has(n)))
  };
}
const NAME_KEY: Record<string, string> = Object.fromEntries(Array.from({ length: 493 }, (_, i) => [nameOf(String(i + 1)), String(i + 1)]));

const CACHE: Partial<Record<BdspVersion, GameData>> = {};

export function bdspData(version: BdspVersion): GameData {
  if (CACHE[version]) return CACHE[version]!;
  const v: V = version === 'diamant' ? 'de' : 'ps';
  const title = version === 'diamant' ? 'Diamant Étincelant' : 'Perle Scintillante';
  const other = version === 'diamant' ? 'Perle Scintillante' : 'Diamant Étincelant';
  const ZONES: Zone[] = [...ZONE_DEFS, ...UG_ZONES].map(({ areas, extra, ...z }) => ({ ...z, enc: [...wildEncounters(areas, v), ...(extra ? extra(v) : [])] }));
  const AWAY_REASON: Record<FormKey, string> = {};
  exclusives()[version].forEach(k => { AWAY_REASON[k] = `Exclusif ${other}`; });
  ['387', '390', '393'].forEach(k => { AWAY_REASON[k] ||= 'Starter non choisi'; });
  const data: GameData = {
    game: 'bdsp', version, title,
    SPECIES_KEYS: SINNOH, EXTRA_KEYS: NATIONAL, mainLabel: 'Sinnoh',
    extra: { label: 'Pokédex National (Kanto, Johto, Hoenn…)', short: 'National', hint: 'Ce que le jeu offre en plus pour le Pokédex national de HOME' },
    EVOLUTIONS, MILESTONES, ZONES, LINKS, ACCESS_TEXT, ZONE_ACCESS_TEXT, AWAY_REASON, SPECIAL, STONES,
    shop: { zone: 'voilaroc', text: 'Centre Commercial de Voilaroc' },
    MODE_REQ: { eau: ['surf'], canne: ['canne'], 'super-canne': ['supercanne'], 'mega-canne': ['megacanne'], radar: ['national'], essaim: ['national'], miel: ['charbon'], souterrain: ['explorakit'], quotidien: ['national'] },
    flyMilestone: 'pave', surfMilestone: 'surf',
    away: {
      method: 'Avec un ami (échange)', badge: 'Avec un ami', reason: `Pas faisable seul dans ${title}`,
      steps: () => [
        'Échange avec un ami : Salle Union (Centre Pokémon), en local ou en ligne avec un code de 8 chiffres à convenir',
        `Ou attrape-le dans une sauvegarde ${other} et fais-le passer par HOME : il vient du même jeu, il compte`
      ]
    },
    tradeEvoFriend: true,
    breeding: {
      req: 'velo', zone: 'bonville', where: 'Pension de Bonville',
      // Ne pondent pas : légendaires et fabuleux (sauf Manaphy → Phione), Métamorph (parent), Zarbi.
      noEgg: ['132','144','145','146','150','151','201','243','244','245','249','250','377','378','379','380','381','382','383','384','385',
              '480','481','482','483','484','485','486','487','488','491','492','493','30','31']
    },
    tradePlace: z => `à ${z}`,
    maps: [{ id: 'sinnoh', name: 'Sinnoh', terrain: 'sinnoh' }, { id: 'souterrains', name: 'Grands Souterrains', terrain: 'souterrains' }],
    goal: 'living',
    askChoice: ['starter'],
    hunt: false
  };
  CACHE[version] = data;
  return data;
}
