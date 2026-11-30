/* ==========================================================================
 * games/frlg/data.ts — Données de Rouge Feu / Vert Feuille (Switch, 2026)
 * --------------------------------------------------------------------------
 * Ce fichier ne contient que des données. `frlgData(version)` assemble le
 * module lu par le moteur commun, pour Rouge Feu OU Vert Feuille : les tables
 * de rencontre diffèrent (exclusivités), le reste est commun.
 *
 * Sources (28/11/2026) :
 *   - Rencontres sauvages (herbe, surf, cannes, Éclate-Roc), taux et niveaux
 *     par version : PokéAPI (versions firered / leafgreen), générées par
 *     scripts/fetch-frlg.mjs → encounters.gen.json. Une zone de l'appli
 *     regroupe plusieurs lieux PokéAPI (étages) : on garde le meilleur taux.
 *   - Cadeaux, échanges internes, rencontres fixes, Casino : PokéAPI (lieux,
 *     versions) + Poképédia (noms français, prix du Casino, CS, cannes,
 *     accès aux Îles Sevii, Caverne Azurée, Méga Canne Route 12).
 *   - Version Switch : Ticketmystik (Lugia, Ho-Oh) et Ticketaurora (Deoxys)
 *     reçus après le Panthéon (Nintendo Life, VGC, février 2026).
 *   - HOME (4.1.0, octobre 2026) : transfert sans retour ; Celebi offert
 *     quand les 150 de Kanto (sans Mew) sont au Pokédex « RFVF » de HOME, qui
 *     se remplit avec les Pokémon TRANSFÉRÉS depuis le jeu (HOME ne lit pas
 *     le Pokédex de la partie ; les deux versions comptent).
 *   - Pierres, objets d'évolution, Insolourdo, Tanoby, Togepi, Agualcanal :
 *     Poképédia, recoupé avec une recherche Gemini (28/11/2026).
 *
 * Conventions : comme Let's Go (games/lgpe/data.ts). Clés = n° national.
 * ========================================================================== */

import gen from './encounters.gen.json';
import { nameOf, type FormKey } from '../../home/forms';
import type { EncMode, Encounter, Evolution, GameData, Link, Milestone, Stone, Zone } from '../types';

export type FrlgVersion = 'rouge-feu' | 'vert-feuille';
const AREAS = gen.areas as unknown as Record<string, [number, string, number, number, number, number][]>;

/* --------------------------------------------------------------------------
 * 1. Pokédex : les 151 de Kanto, puis ce que le jeu offre en plus pour le
 *    Pokédex national de HOME (Johto des Îles Sevii, bébés à faire éclore,
 *    légendaires des tickets, évolutions par échange + objet, Joliflor).
 *    Impossibles dans RFVF, donc absents : Mew (aucune distribution sur
 *    Switch, inutile pour Celebi), Mentali et Noctali (pas d'horloge),
 *    Héliatronc (pas de Tournegrin). Sur Switch, aucun jeu de 3e génération
 *    à relier, et HOME ne renvoie rien dans RFVF.
 * ------------------------------------------------------------------------ */
const KANTO: FormKey[] = Array.from({ length: 151 }, (_, i) => String(i + 1));
const NATIONAL: FormKey[] = [
  161, 162, 165, 166, 167, 168, 169, 172, 173, 174, 175, 176, 177, 178, 183, 184, 187, 188, 189, 193, 194, 195,
  198, 200, 201, 202, 206, 211, 214, 215, 218, 219, 220, 221, 223, 224, 225, 226, 227, 231, 232, 236, 237, 238,
  239, 240, 242, 243, 244, 245, 246, 247, 248, 249, 250, 386,
  182, 186, 199, 208, 212, 230, 233
].map(String);

/* --------------------------------------------------------------------------
 * 2. Évolutions (3e génération). Échange : avec un ami (aller-retour).
 * ------------------------------------------------------------------------ */
const EVOLUTIONS: Record<FormKey, Evolution> = {
  "2":{from:"1",how:{lvl:16}},   "3":{from:"2",how:{lvl:32}},
  "5":{from:"4",how:{lvl:16}},   "6":{from:"5",how:{lvl:36}},
  "8":{from:"7",how:{lvl:16}},   "9":{from:"8",how:{lvl:36}},
  "11":{from:"10",how:{lvl:7}},  "12":{from:"11",how:{lvl:10}},
  "14":{from:"13",how:{lvl:7}},  "15":{from:"14",how:{lvl:10}},
  "17":{from:"16",how:{lvl:18}}, "18":{from:"17",how:{lvl:36}},
  "20":{from:"19",how:{lvl:20}}, "22":{from:"21",how:{lvl:20}},
  "24":{from:"23",how:{lvl:22}}, "25":{from:"172",how:{friend:true}}, "26":{from:"25",how:{item:"Pierre Foudre"}},
  "28":{from:"27",how:{lvl:22}},
  "30":{from:"29",how:{lvl:16}}, "31":{from:"30",how:{item:"Pierre Lune"}},
  "33":{from:"32",how:{lvl:16}}, "34":{from:"33",how:{item:"Pierre Lune"}},
  "35":{from:"173",how:{friend:true}}, "36":{from:"35",how:{item:"Pierre Lune"}}, "38":{from:"37",how:{item:"Pierre Feu"}},
  "39":{from:"174",how:{friend:true}}, "40":{from:"39",how:{item:"Pierre Lune"}}, "42":{from:"41",how:{lvl:22}},
  "44":{from:"43",how:{lvl:21}}, "45":{from:"44",how:{item:"Pierre Plante"}},
  "47":{from:"46",how:{lvl:24}}, "49":{from:"48",how:{lvl:31}},
  "51":{from:"50",how:{lvl:26}}, "53":{from:"52",how:{lvl:28}},
  "55":{from:"54",how:{lvl:33}}, "57":{from:"56",how:{lvl:28}},
  "59":{from:"58",how:{item:"Pierre Feu"}},
  "61":{from:"60",how:{lvl:25}}, "62":{from:"61",how:{item:"Pierre Eau"}},
  "64":{from:"63",how:{lvl:16}}, "65":{from:"64",how:{trade:true}},
  "67":{from:"66",how:{lvl:28}}, "68":{from:"67",how:{trade:true}},
  "70":{from:"69",how:{lvl:21}}, "71":{from:"70",how:{item:"Pierre Plante"}},
  "73":{from:"72",how:{lvl:30}},
  "75":{from:"74",how:{lvl:25}}, "76":{from:"75",how:{trade:true}},
  "78":{from:"77",how:{lvl:40}}, "80":{from:"79",how:{lvl:37}},
  "82":{from:"81",how:{lvl:30}}, "85":{from:"84",how:{lvl:31}},
  "87":{from:"86",how:{lvl:34}}, "89":{from:"88",how:{lvl:38}},
  "91":{from:"90",how:{item:"Pierre Eau"}},
  "93":{from:"92",how:{lvl:25}}, "94":{from:"93",how:{trade:true}},
  "97":{from:"96",how:{lvl:26}}, "99":{from:"98",how:{lvl:28}},
  "101":{from:"100",how:{lvl:30}}, "103":{from:"102",how:{item:"Pierre Plante"}},
  "105":{from:"104",how:{lvl:28}},
  "106":{from:"236",how:{lvl:20,note:"Attaque > Défense"}}, "107":{from:"236",how:{lvl:20,note:"Attaque < Défense"}},
  "110":{from:"109",how:{lvl:35}},
  "112":{from:"111",how:{lvl:42}}, "117":{from:"116",how:{lvl:32}},
  "119":{from:"118",how:{lvl:33}}, "121":{from:"120",how:{item:"Pierre Eau"}},
  "124":{from:"238",how:{lvl:30}}, "125":{from:"239",how:{lvl:30}}, "126":{from:"240",how:{lvl:30}},
  "130":{from:"129",how:{lvl:20}},
  "134":{from:"133",how:{item:"Pierre Eau"}}, "135":{from:"133",how:{item:"Pierre Foudre"}},
  "136":{from:"133",how:{item:"Pierre Feu"}},
  "139":{from:"138",how:{lvl:40}}, "141":{from:"140",how:{lvl:40}},
  "148":{from:"147",how:{lvl:30}}, "149":{from:"148",how:{lvl:55}},
  // Pokédex national (Îles Sevii, bébés)
  "162":{from:"161",how:{lvl:15}}, "166":{from:"165",how:{lvl:18}}, "168":{from:"167",how:{lvl:22}},
  "169":{from:"42",how:{friend:true}}, "176":{from:"175",how:{friend:true}}, "178":{from:"177",how:{lvl:25}},
  "184":{from:"183",how:{lvl:18}}, "188":{from:"187",how:{lvl:18}}, "189":{from:"188",how:{lvl:27}},
  "195":{from:"194",how:{lvl:20}}, "219":{from:"218",how:{lvl:38}}, "221":{from:"220",how:{lvl:33}},
  "224":{from:"223",how:{lvl:25}}, "232":{from:"231",how:{lvl:25}},
  "237":{from:"236",how:{lvl:20,note:"Attaque = Défense"}}, "242":{from:"113",how:{friend:true}},
  "247":{from:"246",how:{lvl:30}}, "248":{from:"247",how:{lvl:55}},
  // Pokédex National exigé. Objets : un exemplaire fixe + la Tour Dresseurs (Île 7, répétable).
  "182":{from:"44",how:{item:"Pierre Soleil"}},
  "186":{from:"61",how:{trade:true,item:"Roche Royale",note:"Canyon Sesor (Île 7, Éclate-Roc + Force) ou Tour Dresseurs"}},
  "199":{from:"79",how:{trade:true,item:"Roche Royale",note:"Canyon Sesor (Île 7, Éclate-Roc + Force) ou Tour Dresseurs"}},
  "208":{from:"95",how:{trade:true,item:"Peau Métal",note:"Mémorial (Île 5), Tour Dresseurs, ou tenue par un Magnéti sauvage (5 %)"}},
  "212":{from:"123",how:{trade:true,item:"Peau Métal",note:"Mémorial (Île 5), Tour Dresseurs, ou tenue par un Magnéti sauvage (5 %)"}},
  "230":{from:"117",how:{trade:true,item:"Écaille Draco",note:"Agualcanal (Île 6, Surf), Tour Dresseurs, ou tenue par un Hypotrempe (5 %)"}},
  "233":{from:"137",how:{trade:true,item:"Améliorator",note:"Entrepôt Rocket (Pré Île 5) ou Tour Dresseurs"}}
};

/* --------------------------------------------------------------------------
 * 3. Jalons (ordre de l'histoire). Les CS se servent hors combat avec un
 *    badge : Coupe (Cascade), Vol (Foudre), Surf (Âme), Force (Prisme),
 *    Éclate-Roc (Marais) — on coche le jalon quand on peut s'en servir.
 * ------------------------------------------------------------------------ */
const MILESTONES: Milestone[] = [
  { id:"depart",  label:"Départ de Bourg Palette",            hint:"Routes 1, 2, 22, Forêt de Jade", where:"bourg-palette" },
  { id:"roche",   label:"Badge Roche (Pierre)",               hint:"Route 3, Mont Sélénite, Route 4 → Azuria, Routes 24-25", where:"argenta" },
  { id:"cascade", label:"Badge Cascade (Ondine)",             hint:"Routes 5-6, Souterrain, Carmin sur Mer, Route 11, Cave Taupiqueur", where:"azuria" },
  { id:"canne",   label:"Canne (Maître Pêcheur, Carmin)",     hint:"Magicarpe partout où il y a de l'eau", where:"carmin" },
  { id:"billet",  label:"Passe Bateau (Léo, Route 25)",       hint:"Permet de monter sur l'Océane", where:"route-25" },
  { id:"coupe",   label:"CS Coupe (Océane)",                  hint:"Buissons : Routes 9-10, Grotte, Route 2 est ; Vieil Ambre au Musée d'Argenta", where:"carmin" },
  { id:"foudre",  label:"Badge Foudre (Major Bob)",           hint:"Permet d'utiliser Vol hors combat", where:"carmin" },
  { id:"grotte",  label:"Grotte traversée",                   hint:"Lavanville, Routes 7-8, Céladopole (Casino, Grand Magasin)", where:"grotte-sombre" },
  { id:"prisme",  label:"Badge Prisme (Érika) + Thé",         hint:"Thé (Manoir de Céladopole) → gardes de Safrania ; Force utilisable", where:"celadopole" },
  { id:"rocket",  label:"Repaire Rocket (Scope Sylphe)",      hint:"Voir les fantômes de la Tour Pokémon", where:"celadopole" },
  { id:"flute",   label:"Poké Flûte (Tour Pokémon)",          hint:"Réveiller les Ronflex → Routes 12-18, Parmanie, Parc Safari", where:"tour-pokemon" },
  { id:"cannes",  label:"Super Canne (Parmanie) + Méga Canne (Route 12)", hint:"Pêche de tous les Pokémon d'eau", where:"parmanie" },
  { id:"vol",     label:"CS Vol (Route 16)",                  hint:"Maison cachée (Coupe) : vol vers les villes visitées", where:"route-16" },
  { id:"ame",     label:"Badge Âme (Koga)",                   hint:"Permet d'utiliser Surf hors combat", where:"parmanie" },
  { id:"surf",    label:"CS Surf (Parc Safari)",              hint:"Eau de toutes les routes, Centrale, Chenaux 19-21, Îles Écume, Cramois'Île", where:"parc-safari" },
  { id:"force",   label:"CS Force (Gardien de Parmanie)",     hint:"Dent d'Or du Parc Safari → Force : Îles Écume (courants), Route Victoire", where:"parmanie" },
  { id:"sylphe",  label:"Sylphe SARL libérée",                hint:"Lokhlass offert au 7e étage", where:"safrania" },
  { id:"marais",  label:"Badge Marais (Morgane)",             hint:"Permet d'utiliser Éclate-Roc hors combat", where:"safrania" },
  { id:"volcan",  label:"Badge Volcan (Auguste)",             hint:"Léo t'emmène aux Îles 1 à 3", where:"cramoisile" },
  { id:"eclate",  label:"CS Éclate-Roc (Île 1)",              hint:"Rochers à briser : Grotte, Mont Braise, Caverne Azurée…", where:"ile-1" },
  { id:"terre",   label:"Badge Terre (Giovanni)",             hint:"Route 23, Route Victoire, Plateau Indigo", where:"jadielle" },
  { id:"ligue",   label:"Maître de la Ligue (Panthéon)",      hint:"Ticketmystik et Ticketaurora (Lugia, Ho-Oh, Deoxys) ; Pokédex National", where:"plateau-indigo" },
  { id:"rubis",   label:"Rubis rapporté (Mont Braise)",       hint:"60 espèces attrapées + Pokédex National → Îles 4 à 7, Pension de l'Île 4 (œufs)", where:"mont-braise" },
  { id:"saphir",  label:"Saphir rapporté (Trou Percé, Île 6)", hint:"Caverne Azurée ouverte ; un chien légendaire se met à errer dans Kanto", where:"vallee-ruine" }
];

/* --------------------------------------------------------------------------
 * 4. Zones. x/y : carte de Kanto (mêmes positions que Let's Go) ou carte des
 *    Îles Sevii (map: 'sevii'). `areas` = lieux PokéAPI regroupés ; `extra`
 *    = cadeaux, échanges, fixes, achats écrits à la main (par version : rf / vf).
 * ------------------------------------------------------------------------ */
type V = 'rf' | 'vf';
interface ZoneDef extends Omit<Zone, 'enc'> { areas: string[]; extra?: (v: V) => Encounter[] }
const pick = (v: V, rf: Encounter[], vf: Encounter[]) => (v === 'rf' ? rf : vf);
const FOSSIL = "à ressusciter au Labo de Cramois'Île";

const ZONE_DEFS: ZoneDef[] = [
  // ---- Kanto : ouest / départ ---------------------------------------------
  { id:"bourg-palette", name:"Bourg Palette", kind:"ville", req:"depart", lp:"r", x:250, y:625, areas:["pallet-town-area"],
    extra: () => [["Bulbizarre","cadeau",null,"Starter (un seul au choix)",[],"starter"],
                  ["Salamèche","cadeau",null,"Starter (un seul au choix)",[],"starter"],
                  ["Carapuce","cadeau",null,"Starter (un seul au choix)",[],"starter"]],
    info:"Ton starter décide aussi du chien légendaire qui errera plus tard (Bulbizarre → Entei, Salamèche → Suicune, Carapuce → Raikou)." },
  { id:"route-1", name:"Route 1", kind:"route", req:"depart", lp:"r", x:250, y:548, areas:["kanto-route-1-area"] },
  { id:"jadielle", name:"Jadielle", kind:"ville", req:"depart", lp:"r", x:250, y:470, areas:["viridian-city-area"],
    info:"8e Arène (Giovanni) ouverte en fin de jeu." },
  { id:"route-22", name:"Route 22", kind:"route", req:"depart", lp:"t", x:158, y:470, areas:["kanto-route-22-area"] },
  { id:"route-2", name:"Route 2", kind:"route", req:"depart", lp:"l", x:250, y:390, areas:["kanto-route-2-south-towards-viridian-city"],
    extra: () => [["M. Mime","echange",null,"Maison au nord de la route : donne un Abra",[],undefined,"Abra"]],
    info:"CS Flash : assistant du Prof. Chen à l'est (Coupe), si tu as attrapé 10 espèces." },
  { id:"foret-de-jade", name:"Forêt de Jade", kind:"grotte", req:"depart", lp:"l", x:250, y:300, areas:["viridian-forest-area"] },
  { id:"argenta", name:"Argenta", kind:"ville", req:"depart", lp:"l", x:250, y:205, areas:[],
    extra: () => [["Ptéra","cadeau",null,`Vieil Ambre au Musée (entrée arrière, Coupe), ${FOSSIL}`,["coupe","surf"]]] },

  // ---- Nord ------------------------------------------------------------------
  { id:"route-3", name:"Route 3", kind:"route", req:"roche", lp:"b", x:345, y:205, areas:["kanto-route-3-area"] },
  { id:"mont-selenite", name:"Mont Sélénite", kind:"grotte", req:"roche", lp:"t", x:445, y:170, areas:["mt-moon-1f","mt-moon-b1f","mt-moon-b2f"],
    extra: () => [["Amonita","cadeau",null,`Fossile Nautile, ${FOSSIL}. Un seul fossile au choix (Nautile OU Dôme)`,["surf"],"fossile-ms"],
                  ["Kabuto","cadeau",null,`Fossile Dôme, ${FOSSIL}. Un seul fossile au choix (Nautile OU Dôme)`,["surf"],"fossile-ms"]],
    info:"Pierres Lune à ramasser (au sol et cachées)." },
  { id:"route-4", name:"Route 4", kind:"route", req:"roche", lp:"b", x:545, y:200, areas:["kanto-route-4-area"],
    extra: () => [["Magicarpe","cadeau",null,"Centre Pokémon au pied du Mont Sélénite : vendu 500 ₽, une seule fois"]] },
  { id:"azuria", name:"Azuria", kind:"ville", req:"roche", lp:"t", x:648, y:205, areas:["cerulean-city-area"],
    extra: () => [["Lippoutou","echange",null,"Maison près du magasin vélo : donne un Têtarte",[],undefined,"Têtarte"]] },
  { id:"route-24", name:"Route 24", kind:"route", req:"roche", lp:"r", x:648, y:120, areas:["kanto-route-24-area"], info:"Pont Pépite." },
  { id:"route-25", name:"Route 25", kind:"route", req:"roche", lp:"b", x:755, y:72, areas:["kanto-route-25-area"], info:"Maison de Léo : Passe Bateau." },
  { id:"caverne-azuree", name:"Caverne Azurée", kind:"grotte", req:"saphir", lp:"l", x:568, y:118,
    areas:["cerulean-cave-1f","cerulean-cave-2f","cerulean-cave-b1f"],
    extra: () => [["Mewtwo","fixe",null,"Sous-sol, niv. 70"]],
    info:"Ouverte après la Ligue ET le Saphir rapporté à Ciléo (Île 1). En surfant depuis Azuria." },

  // ---- Centre / est ----------------------------------------------------------
  { id:"route-5", name:"Route 5", kind:"route", req:"cascade", lp:"r", x:648, y:292, areas:["kanto-route-5-area"],
    extra: v => pick(v, [["Nidoran♀","echange",null,"Souterrain (entrée Route 5) : donne un Nidoran♂",[],undefined,"Nidoran♂"]],
                        [["Nidoran♂","echange",null,"Souterrain (entrée Route 5) : donne un Nidoran♀",[],undefined,"Nidoran♀"]]),
    info:"La Pension de la Route 5 garde un Pokémon mais ne donne pas d'œuf (œufs : Île 4)." },
  { id:"route-6", name:"Route 6", kind:"route", req:"cascade", lp:"r", x:648, y:490, areas:["kanto-route-6-area"] },
  { id:"carmin", name:"Carmin sur Mer", kind:"ville", req:"cascade", lp:"l", x:648, y:572, areas:["vermilion-city-area","ss-anne-area"],
    extra: () => [["Canarticho","echange",null,"Maison du port : donne un Piafabec",[],undefined,"Piafabec"]],
    info:"Canne : Maître Pêcheur, maison à l'ouest du Centre Pokémon. Port de la Flèche des Mers (Îles Sevii)." },
  { id:"route-11", name:"Route 11", kind:"route", req:"cascade", lp:"t", x:765, y:572, areas:["kanto-route-11-area"],
    extra: v => pick(v, [["Nidorina","echange",null,"Poste de garde (étage) : donne un Nidorino",[],undefined,"Nidorino"]],
                        [["Nidorino","echange",null,"Poste de garde (étage) : donne un Nidorina",[],undefined,"Nidorina"]]) },
  { id:"cave-taupiqueur", name:"Cave Taupiqueur", kind:"grotte", req:"cascade", lp:"t", x:812, y:525, areas:["digletts-cave-area"] },
  { id:"route-9", name:"Route 9", kind:"route", req:"coupe", lp:"t", x:760, y:205, areas:["kanto-route-9-area"] },
  { id:"route-10", name:"Route 10", kind:"route", req:"coupe", lp:"r", x:872, y:225, areas:["kanto-route-10-area"] },
  { id:"centrale", name:"Centrale", kind:"grotte", req:"surf", lp:"b", x:940, y:272, areas:["kanto-power-plant-area"],
    extra: () => [["Électhor","fixe",null,"Fond de la Centrale, niv. 50"],["Électrode","fixe",null,"Deux Électrode déguisés en objets, niv. 34"]],
    info:"En surfant sur la rivière de la Route 10." },
  { id:"grotte-sombre", name:"Grotte", kind:"grotte", req:"coupe", lp:"l", x:872, y:312, areas:["rock-tunnel-1f","rock-tunnel-b1f"],
    info:"Flash conseillé (Route 2 est). Éclate-Roc : rochers du sous-sol." },
  { id:"lavanville", name:"Lavanville", kind:"ville", req:"grotte", lp:"b", x:872, y:400, areas:[] },
  { id:"tour-pokemon", name:"Tour Pokémon", kind:"grotte", req:"rocket", lp:"t", x:926, y:382,
    areas:["pokemon-tower-3f","pokemon-tower-4f","pokemon-tower-5f","pokemon-tower-6f","pokemon-tower-7f"] },
  { id:"route-8", name:"Route 8", kind:"route", req:"grotte", lp:"t", x:762, y:400, areas:["kanto-route-8-area"] },
  { id:"safrania", name:"Safrania", kind:"ville", req:"prisme", lp:"t", x:648, y:400, areas:[],
    extra: () => [["Kicklee","cadeau",null,"Dojo (après avoir battu le Karatéka) : Kicklee OU Tygnon",[],"dojo"],
                  ["Tygnon","cadeau",null,"Dojo (après avoir battu le Karatéka) : Kicklee OU Tygnon",[],"dojo"],
                  ["Lokhlass","cadeau",null,"Sylphe SARL, 7e étage, pendant la libération",["sylphe"]]] },
  { id:"route-7", name:"Route 7", kind:"route", req:"grotte", lp:"t", x:545, y:400, areas:["kanto-route-7-area"] },
  { id:"celadopole", name:"Céladopole", kind:"ville", req:"grotte", lp:"t", x:440, y:400, areas:["celadon-city-area"],
    extra: v => [["Évoli","cadeau",null,"Manoir de Céladopole : entrée arrière, dernier étage"],
                 ...pick(v,
                   [["Abra","achat",null,"Casino : 180 jetons"],["Mélofée","achat",null,"Casino : 500 jetons"],["Minidraco","achat",null,"Casino : 2 800 jetons"],
                    ["Insécateur","achat",null,"Casino : 5 500 jetons"],["Porygon","achat",null,"Casino : 9 999 jetons"]],
                   [["Abra","achat",null,"Casino : 120 jetons"],["Mélofée","achat",null,"Casino : 750 jetons"],["Scarabrute","achat",null,"Casino : 2 500 jetons"],
                    ["Minidraco","achat",null,"Casino : 4 600 jetons"],["Porygon","achat",null,"Casino : 6 500 jetons"]])],
    info:"Casino : jetons achetés (50 pour 1 000 ₽) ou gagnés aux machines ; il faut la Boîte Jetons. Grand Magasin : pierres évolutives." },
  { id:"route-12", name:"Route 12", kind:"route", req:"flute", lp:"r", x:905, y:505, areas:["kanto-route-12-area"],
    extra: () => [["Ronflex","fixe",null,"Endormi sur la route : réveille-le avec la Poké Flûte, niv. 30"]],
    info:"Méga Canne : pêcheur de l'unique maison de la route." },
  { id:"route-13", name:"Route 13", kind:"route", req:"flute", lp:"b", x:850, y:686, areas:["kanto-route-13-area"] },
  { id:"route-14", name:"Route 14", kind:"route", req:"flute", lp:"b", x:762, y:708, areas:["kanto-route-14-area"] },
  { id:"route-15", name:"Route 15", kind:"route", req:"flute", lp:"b", x:655, y:722, areas:["kanto-route-15-area"] },
  { id:"route-16", name:"Route 16", kind:"route", req:"flute", lp:"t", x:340, y:400, areas:["kanto-route-16-area"],
    extra: () => [["Ronflex","fixe",null,"Endormi sur la route : réveille-le avec la Poké Flûte, niv. 30"]],
    info:"CS Vol : maison cachée derrière un buisson (Coupe)." },
  { id:"route-17", name:"Route 17", kind:"route", req:"flute", lp:"r", x:340, y:545, areas:["kanto-route-17-area"], info:"Piste Cyclable." },
  { id:"route-18", name:"Route 18", kind:"route", req:"flute", lp:"b", x:430, y:700, areas:["kanto-route-18-area"],
    extra: v => [["Excelangue","echange",null,`Poste de garde (étage) : donne un ${v === 'rf' ? 'Akwakwak' : 'Flagadoss'}`,[],undefined,v === 'rf' ? 'Akwakwak' : 'Flagadoss']] },
  { id:"parmanie", name:"Parmanie", kind:"ville", req:"flute", lp:"b", x:545, y:700, areas:["fuchsia-city-area"],
    info:"Super Canne : frère du Maître Pêcheur, à l'est de la maison du Gardien. CS Force : rapporte la Dent d'Or au Gardien." },
  { id:"parc-safari", name:"Parc Safari", kind:"route", req:"flute", lp:"t", x:545, y:625,
    areas:["kanto-safari-zone-middle","kanto-safari-zone-area-1-east","kanto-safari-zone-area-2-north","kanto-safari-zone-area-3-west"],
    info:"CS Surf et Dent d'Or dans la zone la plus au fond. Pas de combat : Safari Balls, appâts, cailloux." },

  // ---- Mer et îles -----------------------------------------------------------
  { id:"chenal-19", name:"Chenal 19", kind:"mer", req:"surf", lp:"r", x:545, y:782, areas:["kanto-sea-route-19-area"] },
  { id:"chenal-20", name:"Chenal 20", kind:"mer", req:"surf", lp:"b", x:458, y:798, areas:["kanto-sea-route-20-area"] },
  { id:"iles-ecume", name:"Îles Écume", kind:"grotte", req:"surf", lp:"b", x:372, y:795,
    areas:["seafoam-islands-1f","seafoam-islands-b1f","seafoam-islands-b2f","seafoam-islands-b3f","seafoam-islands-b4f"],
    extra: () => [["Artikodin","fixe",null,"Dernier sous-sol, niv. 50 (Force pour calmer les courants)",["force"]]] },
  { id:"cramoisile", name:"Cramois'Île", kind:"ville", req:"surf", lp:"t", x:262, y:790, areas:["cinnabar-island-area"],
    extra: () => [["Otaria","echange",null,"Labo Pokémon : donne un Ponyta",[],undefined,"Ponyta"],
                  ["Électrode","echange",null,"Labo Pokémon : donne un Raichu",[],undefined,"Raichu"],
                  ["Saquedeneu","echange",null,"Labo Pokémon : donne un Aéromite",[],undefined,"Aéromite"]],
    info:"Labo Pokémon : résurrection des fossiles (Nautile, Dôme, Vieil Ambre)." },
  { id:"manoir", name:"Manoir Pokémon", kind:"grotte", req:"surf", lp:"b", x:204, y:802,
    areas:["pokemon-mansion-1f","pokemon-mansion-2f","pokemon-mansion-3f","pokemon-mansion-b1f"] },
  { id:"chenal-21", name:"Chenal 21", kind:"mer", req:"surf", lp:"r", x:250, y:712, areas:["kanto-sea-route-21-area"] },

  // ---- Fin de jeu (Kanto) ----------------------------------------------------
  { id:"route-23", name:"Route 23", kind:"route", req:"terre", lp:"r", x:95, y:335, areas:["kanto-route-23-area"] },
  { id:"route-victoire", name:"Route Victoire", kind:"grotte", req:"terre", lp:"r", x:95, y:225,
    areas:["kanto-victory-road-2-1f","kanto-victory-road-2-2f","kanto-victory-road-2-3f"], info:"Force pour les rochers." },
  { id:"plateau-indigo", name:"Plateau Indigo", kind:"ville", req:"terre", lp:"r", x:95, y:115, areas:[] },

  // ---- Îles Sevii (carte 2) --------------------------------------------------
  { id:"ile-1", name:"Île 1", kind:"ville", req:"volcan", lp:"b", x:300, y:300, map:"sevii", areas:["one-island-area"],
    info:"Ciléo (Centre Pokémon). CS Éclate-Roc : Source Braise." },
  { id:"route-tison", name:"Route Tison", kind:"route", req:"volcan", lp:"r", x:320, y:200, map:"sevii", areas:["kindle-road-area"] },
  { id:"plage-tresor", name:"Plage Trésor", kind:"route", req:"volcan", lp:"b", x:250, y:380, map:"sevii", areas:["treasure-beach-area"] },
  { id:"mont-braise", name:"Mont Braise", kind:"grotte", req:"volcan", lp:"r", x:330, y:105, map:"sevii",
    areas:["mt-ember-area","mt-ember-cave","mt-ember-inside","mt-ember-1f-cave-behind-team-rocket","mt-ember-summit"],
    extra: () => [["Sulfura","fixe",null,"Sommet, niv. 50 (Éclate-Roc et Force pour y monter)",["eclate","force"]]],
    info:"2 Pierres Feu sur le flanc extérieur." },
  { id:"chemin-rubis", name:"Mont Braise · Chemin du Rubis", kind:"grotte", req:"ligue", lp:"l", x:250, y:60, map:"sevii",
    areas:["mt-ember-b1f","mt-ember-b2f","mt-ember-b3f"], info:"Après le Pokédex National ; Force exigée. Le Rubis est au fond." },
  { id:"ile-2", name:"Île 2", kind:"ville", req:"volcan", lp:"b", x:120, y:330, map:"sevii", areas:[] },
  { id:"cap-falaise", name:"Cap Falaise", kind:"route", req:"volcan", lp:"r", x:95, y:235, map:"sevii", areas:["cape-brink-area"] },
  { id:"ile-3", name:"Île 3", kind:"ville", req:"volcan", lp:"b", x:500, y:290, map:"sevii", areas:[] },
  { id:"pont-du-lien", name:"Pont du Lien", kind:"route", req:"volcan", lp:"t", x:580, y:225, map:"sevii", areas:["bond-bridge-area"] },
  { id:"bois-baies", name:"Bois Baies", kind:"grotte", req:"volcan", lp:"r", x:660, y:160, map:"sevii", areas:["berry-forest-area"],
    extra: () => [["Hypnomade","fixe",null,"Celui qui a enlevé Lostelle, niv. 30"]] },
  { id:"port-ile-3", name:"Port Île 3", kind:"route", req:"ligue", lp:"b", x:440, y:350, map:"sevii", areas:["three-isle-port-area"],
    info:"Insolourdo (100 %) : hautes herbes de la partie est, de l'autre côté du Chemin Île 3. Le chercheur d'or finit de creuser ce tunnel quand tu as le Pokédex National (après la Ligue, 60 espèces attrapées). Aucune CS." },
  { id:"ile-4", name:"Île 4", kind:"ville", req:"rubis", lp:"b", x:790, y:330, map:"sevii", areas:["four-island-area"],
    info:"Pension : dépose deux Pokémon compatibles (ou un avec Métamorph) → œufs." },
  { id:"grotte-de-glace", name:"Grotte de Glace", kind:"grotte", req:"rubis", lp:"r", x:870, y:255, map:"sevii",
    areas:["icefall-cave-entrance","icefall-cave-1f","icefall-cave-b1f","icefall-cave-waterfall"], info:"CS Cascade au fond." },
  { id:"ile-5", name:"Île 5", kind:"ville", req:"rubis", lp:"b", x:700, y:560, map:"sevii", areas:["five-island-area"] },
  { id:"pre-ile-5", name:"Pré Île 5", kind:"route", req:"rubis", lp:"r", x:790, y:510, map:"sevii", areas:["five-isle-meadow-area"] },
  { id:"memorial", name:"Mémorial", kind:"route", req:"rubis", lp:"r", x:770, y:650, map:"sevii", areas:["memorial-pillar-area"] },
  { id:"labyrinthe-o", name:"Labyrinthe d'O", kind:"mer", req:"rubis", lp:"t", x:610, y:500, map:"sevii", areas:["water-labyrinth-area"],
    extra: () => [["Togepi","cadeau",null,"Œuf offert par le vieil homme de la maison, sur l'îlot tout à l'ouest du labyrinthe : le Pokémon en tête de ton équipe doit avoir un bonheur au maximum"]] },
  { id:"camp-vacances", name:"Camp de Vacances", kind:"mer", req:"rubis", lp:"r", x:565, y:432, map:"sevii", areas:["resort-gorgeous-area"] },
  { id:"grotte-perdue", name:"Grotte Perdue", kind:"grotte", req:"rubis", lp:"t", x:492, y:408, map:"sevii",
    areas:["lost-cave-room-1","lost-cave-room-2","lost-cave-room-3","lost-cave-room-4","lost-cave-room-5","lost-cave-room-6","lost-cave-room-7","lost-cave-room-8","lost-cave-room-9","lost-cave-room-10","lost-cave-item-rooms"] },
  { id:"ile-6", name:"Île 6", kind:"ville", req:"rubis", lp:"b", x:310, y:560, map:"sevii", areas:[] },
  { id:"chemin-vert", name:"Chemin Vert", kind:"route", req:"rubis", lp:"t", x:220, y:500, map:"sevii", areas:["green-path-area"] },
  { id:"forbuissons", name:"Forbuissons", kind:"route", req:"rubis", lp:"t", x:150, y:440, map:"sevii", areas:["pattern-bush-area"] },
  { id:"grotte-metamo", name:"Grotte Métamo", kind:"grotte", req:"rubis", lp:"b", x:115, y:530, map:"sevii", areas:["kanto-altering-cave-a"],
    info:"Seulement des Nosferapti (les autres Pokémon venaient d'événements GBA)." },
  { id:"ile-lointain", name:"Île du Lointain", kind:"mer", req:"rubis", lp:"b", x:140, y:640, map:"sevii", areas:["outcast-island-area"] },
  { id:"chemin-eau", name:"Agualcanal", kind:"route", req:"rubis", lp:"r", x:360, y:640, map:"sevii", areas:["water-path-area"],
    info:"Écaille Draco sur le banc de terre tout au sud-est (Surf)." },
  { id:"vallee-ruine", name:"Vallée Ruine", kind:"route", req:"rubis", lp:"r", x:330, y:730, map:"sevii", areas:["ruin-valley-area"],
    info:"Trou Percé : le Saphir (énigme en braille). Pierre Soleil (la seule du jeu) dans le recoin sud-est (Force)." },
  { id:"ile-7", name:"Île 7", kind:"ville", req:"rubis", lp:"t", x:520, y:660, map:"sevii", areas:[] },
  { id:"tour-dresseurs", name:"Tour Dresseurs", kind:"mer", req:"rubis", lp:"l", x:450, y:600, map:"sevii", areas:["trainer-tower-area"] },
  { id:"entree-canyon", name:"Entrée Canyon", kind:"route", req:"rubis", lp:"r", x:580, y:720, map:"sevii", areas:["canyon-entrance-area"] },
  { id:"canyon-sesor", name:"Canyon Sesor", kind:"grotte", req:"rubis", lp:"r", x:620, y:790, map:"sevii", areas:["sevault-canyon-area"] },
  { id:"ruines-tanoby", name:"Ruines Tanoby", kind:"mer", req:"rubis", lp:"b", x:500, y:800, map:"sevii",
    areas:["tanoby-ruins-area","monean-chamber-area","liptoo-chamber-area","weepth-chamber-area","dilford-chamber-area","scufib-chamber-area","rixy-chamber-area","viapos-chamber-area"],
    info:"Zarbi dans les 7 Chambres Tanoby, une fois l'énigme de la Clé Tanoby résolue : grotte du Canyon Sesor, pousse les rochers à leur place avec Force." },
  { id:"roc-nombri", name:"Roc Nombri", kind:"grotte", req:"ligue", lp:"l", x:900, y:95, map:"sevii", areas:[],
    extra: () => [["Lugia","fixe",null,"Ticketmystik (reçu après le Panthéon), niv. 70"],["Ho-Oh","fixe",null,"Ticketmystik (reçu après le Panthéon), niv. 70"]],
    info:"Flèche des Mers depuis Carmin sur Mer ou une Île." },
  { id:"ile-aurore", name:"Île Aurore", kind:"grotte", req:"ligue", lp:"l", x:920, y:760, map:"sevii", areas:[],
    extra: () => [["Deoxys","fixe",null,"Ticketaurora (reçu après le Panthéon), niv. 30 : résous l'énigme du triangle"]],
    info:"Flèche des Mers depuis Carmin sur Mer ou une Île." }
];

/* --------------------------------------------------------------------------
 * 5. Passages. Les îles sont reliées par la Flèche des Mers (bateau).
 * ------------------------------------------------------------------------ */
const LINKS: Link[] = [
  { a:"bourg-palette", b:"route-1" }, { a:"route-1", b:"jadielle" }, { a:"jadielle", b:"route-22" },
  { a:"route-22", b:"route-23", note:"Les gardes vérifient tes badges" },
  { a:"route-23", b:"route-victoire", req:["force"], note:"Rochers à pousser (Force)" },
  { a:"route-victoire", b:"plateau-indigo" },
  { a:"jadielle", b:"route-2" }, { a:"route-2", b:"foret-de-jade" }, { a:"foret-de-jade", b:"argenta" },
  { a:"argenta", b:"route-3" }, { a:"route-3", b:"mont-selenite" },
  { a:"mont-selenite", b:"route-4", oneway:true, note:"Corniche : on ne remonte pas vers le Mont Sélénite" },
  { a:"route-4", b:"azuria" }, { a:"azuria", b:"route-24", note:"Pont Pépite" }, { a:"route-24", b:"route-25" },
  { a:"azuria", b:"caverne-azuree", via:"surf", note:"En surfant depuis le nord-ouest d'Azuria" },
  { a:"azuria", b:"route-9", req:["coupe"], note:"Buisson à couper à l'est d'Azuria" }, { a:"route-9", b:"route-10" },
  { a:"route-10", b:"centrale", via:"surf", note:"En surfant sur la rivière de la Route 10" },
  { a:"route-10", b:"grotte-sombre" }, { a:"grotte-sombre", b:"lavanville" }, { a:"lavanville", b:"tour-pokemon" },
  { a:"azuria", b:"route-5" }, { a:"route-5", b:"safrania", note:"Gardes : il faut le Thé" }, { a:"safrania", b:"route-6" },
  { a:"route-5", b:"route-6", via:"tunnel", note:"Souterrain (évite Safrania)" },
  { a:"route-6", b:"carmin" }, { a:"carmin", b:"route-11" }, { a:"route-11", b:"cave-taupiqueur" },
  { a:"cave-taupiqueur", b:"route-2", via:"tunnel", note:"La Cave Taupiqueur ressort à l'est de la Route 2" },
  { a:"route-11", b:"route-12", note:"Ronflex bloque la route" }, { a:"lavanville", b:"route-12" },
  { a:"lavanville", b:"route-8" }, { a:"route-8", b:"safrania", note:"Gardes : il faut le Thé" },
  { a:"route-8", b:"route-7", via:"tunnel", note:"Souterrain (évite Safrania)" },
  { a:"safrania", b:"route-7", note:"Gardes : il faut le Thé" }, { a:"route-7", b:"celadopole" },
  { a:"celadopole", b:"route-16", note:"Ronflex bloque la route" },
  { a:"route-16", b:"route-17", note:"Piste Cyclable" }, { a:"route-17", b:"route-18" }, { a:"route-18", b:"parmanie" },
  { a:"route-12", b:"route-13", via:"bridge", note:"Pont du Silence" }, { a:"route-13", b:"route-14" },
  { a:"route-14", b:"route-15" }, { a:"route-15", b:"parmanie" }, { a:"parmanie", b:"parc-safari" },
  { a:"parmanie", b:"chenal-19", via:"surf" }, { a:"chenal-19", b:"chenal-20", via:"surf" },
  { a:"chenal-20", b:"iles-ecume", via:"surf" }, { a:"iles-ecume", b:"cramoisile", via:"surf" },
  { a:"cramoisile", b:"manoir" }, { a:"cramoisile", b:"chenal-21", via:"surf" },
  { a:"chenal-21", b:"bourg-palette", via:"surf", note:"Au sud de Bourg Palette" },
  // Îles Sevii
  { a:"carmin", b:"ile-1", via:"boat", note:"Flèche des Mers (Passe Tri de Léo)" },
  { a:"cramoisile", b:"ile-1", via:"boat", note:"Léo t'y emmène la première fois" },
  { a:"ile-1", b:"route-tison" }, { a:"route-tison", b:"mont-braise" }, { a:"mont-braise", b:"chemin-rubis", req:["force"] },
  { a:"ile-1", b:"plage-tresor" },
  { a:"ile-1", b:"ile-2", via:"boat", note:"Flèche des Mers" }, { a:"ile-2", b:"cap-falaise" },
  { a:"ile-2", b:"ile-3", via:"boat", note:"Flèche des Mers" }, { a:"ile-1", b:"ile-3", via:"boat", note:"Flèche des Mers" },
  { a:"ile-3", b:"pont-du-lien" }, { a:"pont-du-lien", b:"bois-baies" }, { a:"ile-3", b:"port-ile-3" },
  { a:"carmin", b:"ile-4", via:"boat", req:["rubis"], note:"Flèche des Mers (Passe Arc-en-ciel)" },
  { a:"ile-3", b:"ile-4", via:"boat", note:"Flèche des Mers" }, { a:"ile-4", b:"grotte-de-glace", via:"surf" },
  { a:"ile-4", b:"ile-5", via:"boat", note:"Flèche des Mers" },
  { a:"ile-5", b:"pre-ile-5" }, { a:"pre-ile-5", b:"memorial" }, { a:"ile-5", b:"labyrinthe-o", via:"surf" },
  { a:"labyrinthe-o", b:"camp-vacances", via:"surf" }, { a:"camp-vacances", b:"grotte-perdue", via:"surf" },
  { a:"ile-5", b:"ile-6", via:"boat", note:"Flèche des Mers" },
  { a:"ile-6", b:"chemin-vert" }, { a:"chemin-vert", b:"forbuissons" }, { a:"chemin-vert", b:"grotte-metamo" },
  { a:"chemin-vert", b:"ile-lointain", via:"surf" }, { a:"ile-6", b:"chemin-eau" }, { a:"chemin-eau", b:"vallee-ruine" },
  { a:"ile-6", b:"ile-7", via:"boat", note:"Flèche des Mers" },
  { a:"ile-7", b:"tour-dresseurs", via:"surf" }, { a:"ile-7", b:"entree-canyon" }, { a:"entree-canyon", b:"canyon-sesor" },
  { a:"canyon-sesor", b:"ruines-tanoby", via:"surf" },
  { a:"carmin", b:"roc-nombri", via:"boat", req:["ligue"], note:"Flèche des Mers (Ticketmystik)" },
  { a:"carmin", b:"ile-aurore", via:"boat", req:["ligue"], note:"Flèche des Mers (Ticketaurora)" }
];

const ACCESS_TEXT: Record<string, string> = {
  roche:"Badge Roche", cascade:"Badge Cascade", canne:"Canne", billet:"Passe Bateau", coupe:"CS Coupe (couper le buisson)",
  foudre:"Badge Foudre", grotte:"Grotte traversée", prisme:"Thé pour les gardes de Safrania", rocket:"Scope Sylphe (Repaire Rocket)",
  flute:"Poké Flûte (réveiller Ronflex)", cannes:"Super Canne / Méga Canne", vol:"CS Vol", ame:"Badge Âme", surf:"CS Surf",
  force:"CS Force (pousser les rochers)", sylphe:"Sylphe SARL libérée", marais:"Badge Marais", volcan:"Badge Volcan (Passe Tri)",
  eclate:"CS Éclate-Roc", terre:"Badge Terre", ligue:"Maître de la Ligue", rubis:"Passe Arc-en-ciel (Rubis rapporté)",
  saphir:"Saphir rapporté à Ciléo"
};
const ZONE_ACCESS_TEXT: Record<string, Record<string, string>> = {
  "tour-pokemon": { rocket:"Scope Sylphe (Repaire Rocket) pour voir les fantômes" },
  "caverne-azuree": { saphir:"Ligue + Saphir rapporté à Ciléo (le garde laisse passer)" },
  "roc-nombri": { ligue:"Ticketmystik (reçu après le Panthéon)" },
  "ile-aurore": { ligue:"Ticketaurora (reçu après le Panthéon)" }
};

/* --------------------------------------------------------------------------
 * 6. Cas particuliers, pierres.
 * ------------------------------------------------------------------------ */
const SPECIAL: Record<FormKey, string> = {
  "151": "Mew : aucune source dans Rouge Feu / Vert Feuille sur Switch (ni distribution, ni Cadeau Mystère). Il n'est pas nécessaire pour Celebi (les 150 autres suffisent). Les vidéos « tous les Zarbi débloquent Mew » sont un poisson d'avril.",
  "243": "Raikou erre dans Kanto (après le Saphir) seulement si ton starter était Carapuce ; sinon, avec un ami ou ton autre sauvegarde.",
  "244": "Entei erre dans Kanto (après le Saphir) seulement si ton starter était Bulbizarre ; sinon, avec un ami ou ton autre sauvegarde.",
  "245": "Suicune erre dans Kanto (après le Saphir) seulement si ton starter était Salamèche ; sinon, avec un ami ou ton autre sauvegarde."
};
/* Grand Magasin de Céladopole (3e étage) : Pierres Feu, Foudre, Eau, Plante à
 * 2 100 ₽ (Poképédia). Pierres Lune et Soleil : pas en vente. Chaque pierre
 * ramassée est unique (pas de réapparition comme dans Let's Go). */
const STONES: Record<string, Stone> = {
  "Pierre Feu":    { price:2100, req:"grotte", free:"2 au Mont Braise (Île 1)",
    spots:[{ zone:"mont-braise", note:"2 sur le flanc extérieur : une au nord-est contre la montagne (Éclate-Roc + Force), une cachée sur un rocher à l'ouest" }] },
  "Pierre Foudre": { price:2100, req:"grotte", free:"2 à la Centrale (Surf)",
    spots:[{ zone:"centrale", note:"2 : une au sol dans la salle la plus au nord-est, une cachée devant la machine près d'Électhor" }] },
  "Pierre Eau":    { price:2100, req:"grotte", free:"1 aux Îles Écume (Surf)",
    spots:[{ zone:"iles-ecume", note:"1 (l'étage n'est pas précisé par les guides)" }] },
  "Pierre Plante": { price:2100, req:"grotte", free:"1 au Parc Safari",
    spots:[{ zone:"parc-safari", note:"1 (la zone n'est pas précisée par les guides)" }] },
  "Pierre Lune":   { price:null, req:"roche", free:"Mont Sélénite (2), Repaire Rocket (Céladopole), Manoir Pokémon (Cramois'Île), Île 2 (père de Lostelle) ; Mélofée sauvages en portent parfois (5 %)",
    spots:[{ zone:"mont-selenite", note:"2, dont une cachée dans un rocher" },
           { zone:"celadopole", note:"1 au Repaire Rocket (sous le Casino), 2e sous-sol" },
           { zone:"manoir", note:"1 cachée à l'entrée, dans les roches derrière les piliers à gauche" },
           { zone:"ile-2", note:"1 offerte par le chef de la Salle de Jeux, une fois Lostelle retrouvée (Bois Baies)" }] },
  "Pierre Soleil": { price:null, req:"rubis", free:"une seule, à la Vallée Ruine (Île 6)",
    spots:[{ zone:"vallee-ruine", note:"la seule du jeu, dans le recoin sud-est (Force)" }] },
  /* Objets à tenir pendant un échange (réponses Gemini du 30/11/2026). Aucun
   * n'est en vente ; Larcin prend celui que tient un Pokémon sauvage. */
  "Roche Royale":  { price:null, req:"cannes", free:"une au sol au Labyrinthe d'O (Île 5, Surf, après la Ligue) ; sinon 5 % des Têtarte, Tartard et Tarpaud pêchés à la Méga Canne la tiennent (Larcin) ; pas en vente",
    spots:[{ zone:"labyrinthe-o", note:"au sol, sur l'îlot à l'est (Surf)" }] },
  "Peau Métal":    { price:null, req:"surf", free:"une au sol au Mémorial (Île 5, Surf) ; sinon 5 % des Magnéti et Magnéton de la Centrale la tiennent (Larcin) ; pas en vente",
    spots:[{ zone:"memorial", note:"au sol, au bout de la jetée devant la tombe d'Onix (Surf)" }] },
  "Écaille Draco": { price:null, req:"cannes", free:"une au sol à Agualcanal (Île 6, petite plage au nord, Surf) ; sinon 5 % des Minidraco, Draco, Hypotrempe et Hypocéan la tiennent (Larcin) ; pas en vente",
    spots:[{ zone:"chemin-eau", note:"au sol, sur une petite plage au nord (Surf)" }] },
  "Améliorator":   { price:null, req:"rubis", free:"un à l'Entrepôt Rocket (Pré Île 5 : il faut les deux mots de passe, Mont Braise et Grotte Perdue) ; pas en vente",
    spots:[{ zone:"pre-ile-5", note:"dans l'Entrepôt Rocket (avec les deux mots de passe)" }] }
};

/* --------------------------------------------------------------------------
 * 7. Assemblage par version.
 * ------------------------------------------------------------------------ */
const WILD: Record<string, EncMode> = { sol:'sol', eau:'eau', canne:'canne', 'super-canne':'super-canne', 'mega-canne':'mega-canne', 'eclate-roc':'eclate-roc' };
/** Étage lisible d'un lieu PokéAPI (« mt-moon-b2f » → « 2e sous-sol »). */
function floorName(area: string): string {
  const m = area.match(/-(b?)(\d)f$/);
  if (m) return m[1] ? `${m[2]}e sous-sol`.replace(/^1e/, '1er') : m[2] === '1' ? 'rez-de-chaussée' : `${Number(m[2]) - 1}e étage`.replace(/^1e/, '1er');
  if (/room|item-rooms/.test(area)) return 'salles';
  if (/chamber/.test(area)) return 'Chambres Tanoby';
  const tail: Record<string, string> = { summit: 'sommet', inside: 'intérieur', cave: 'grotte', waterfall: 'cascade', entrance: 'entrée', middle: 'centre', east: 'est', north: 'nord', west: 'ouest' };
  const last = area.split('-').pop()!;
  return tail[last] || '';
}

function wildEncounters(areas: string[], v: V): Encounter[] {
  const best = new Map<string, { n: number; m: EncMode; rate: number; lv: [number, number]; at: string[] }>();
  const multi = areas.length > 1;
  for (const a of areas) {
    for (const [n, m, rf, vf, lo, hi] of AREAS[a] || []) {
      const mode = WILD[m];
      const rate = v === 'rf' ? rf : vf;
      if (!mode || !rate) continue;
      const k = `${n}|${mode}`;
      const cur = best.get(k);
      if (!cur) best.set(k, { n, m: mode, rate, lv: [lo, hi], at: [a] });
      else {
        cur.lv = [Math.min(cur.lv[0], lo), Math.max(cur.lv[1], hi)];
        if (rate > cur.rate) { cur.rate = rate; cur.at = [a]; } else if (rate === cur.rate) cur.at.push(a);
      }
    }
  }
  return [...best.values()].map(b => {
    const lv = b.lv[0] === b.lv[1] ? `niv. ${b.lv[0]}` : `niv. ${b.lv[0]}-${b.lv[1]}`;
    const where = multi && b.at.length < areas.length ? b.at.map(floorName).filter(Boolean) : [];
    const note = where.length ? `${lv} · ${b.rate} % : ${[...new Set(where)].join(', ')}` : lv;
    return [nameOf(String(b.n)), b.m, b.rate, note] as Encounter;
  });
}

/** Exclusivités : formes trouvables dans une version et pas dans l'autre. */
function exclusives(): Record<FrlgVersion, Set<number>> {
  const has: Record<V, Set<number>> = { rf: new Set(), vf: new Set() };
  for (const d of ZONE_DEFS) for (const a of d.areas) for (const [n, m, rf, vf] of AREAS[a] || []) {
    if (!WILD[m]) continue;
    if (rf) has.rf.add(n);
    if (vf) has.vf.add(n);
  }
  // Casino : Insécateur (RF) / Scarabrute (VF).
  has.rf.add(123); has.vf.add(127);
  return {
    'rouge-feu': new Set([...has.vf].filter(n => !has.rf.has(n))),
    'vert-feuille': new Set([...has.rf].filter(n => !has.vf.has(n)))
  };
}

const CACHE: Partial<Record<FrlgVersion, GameData>> = {};

export function frlgData(version: FrlgVersion): GameData {
  if (CACHE[version]) return CACHE[version]!;
  const v: V = version === 'rouge-feu' ? 'rf' : 'vf';
  const other = version === 'rouge-feu' ? 'Vert Feuille' : 'Rouge Feu';
  const ZONES: Zone[] = ZONE_DEFS.map(({ areas, extra, ...z }) => ({ ...z, enc: [...wildEncounters(areas, v), ...(extra ? extra(v) : [])] }));
  const AWAY_REASON: Record<FormKey, string> = {};
  // Exclusivités de l'autre version : pour elle seule, et pour ce qui en descend.
  const excl = exclusives()[version];
  excl.forEach(n => { AWAY_REASON[String(n)] = `Exclusif ${other}`; });
  ['1', '4', '7'].forEach(k => { AWAY_REASON[k] ||= 'Starter non choisi'; });
  const data: GameData = {
    game: 'frlg', version, title: version === 'rouge-feu' ? 'Rouge Feu' : 'Vert Feuille',
    SPECIES_KEYS: KANTO, EXTRA_KEYS: NATIONAL, mainLabel: 'Kanto',
    extra: { label: 'Pokédex National (Sevii, bébés, légendaires)', short: 'National', hint: 'Ce que le jeu offre en plus pour le Pokédex national de HOME' },
    EVOLUTIONS, MILESTONES, ZONES, LINKS, ACCESS_TEXT, ZONE_ACCESS_TEXT, AWAY_REASON, SPECIAL, STONES,
    shop: { zone: 'celadopole', text: 'Grand Magasin de Céladopole (3e étage)' },
    MODE_REQ: { eau: ['surf'], canne: ['canne'], 'super-canne': ['cannes'], 'mega-canne': ['cannes'], 'eclate-roc': ['eclate'] },
    flyMilestone: 'vol', surfMilestone: 'surf',
    away: {
      method: 'Avec un ami (échange local)', badge: 'Avec un ami', reason: `Pas faisable seul dans ${version === 'rouge-feu' ? 'Rouge Feu' : 'Vert Feuille'}`,
      steps: () => [`Échange local sans fil avec un ami (ou ta sauvegarde ${other} sur ta 2e console) : salle Union ou Club Sans Fil, au 1er étage d'un Centre Pokémon`]
    },
    tradeEvoFriend: true,
    breeding: {
      req: 'rubis', zone: 'ile-4', where: 'Pension de l’Île 4',
      // Ne pondent pas : légendaires, Métamorph (il sert de parent), Zarbi, Nidorina / Nidoqueen.
      noEgg: ['132', '144', '145', '146', '150', '151', '201', '243', '244', '245', '249', '250', '386', '30', '31']
    },
    tradePlace: z => `à ${z}`,
    maps: [{ id: 'kanto', name: 'Kanto', terrain: 'kanto' }, { id: 'sevii', name: 'Îles Sevii', terrain: 'sevii' }],
    // Living dex : un Pokémon gardé par forme, transféré DEPUIS ce jeu dans HOME
    // (c'est aussi ce qui remplit le Pokédex RFVF de HOME, donc Celebi).
    goal: 'living',
    askChoice: ['starter'],
    hunt: false
  };
  CACHE[version] = data;
  return data;
}
