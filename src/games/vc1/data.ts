/* ==========================================================================
 * games/vc1/data.ts — Rouge / Bleu / Jaune (Console virtuelle 3DS, 2016)
 * --------------------------------------------------------------------------
 * Ce fichier ne contient que des données. `vc1Data(version)` assemble le
 * module lu par le moteur commun, pour Rouge, Bleu OU Jaune : les tables de
 * rencontre, les cadeaux et les échanges diffèrent, Kanto reste le même.
 *
 * Sources (01/12/2026) :
 *   - Rencontres sauvages (herbe, grottes, surf, trois cannes), taux et niveaux
 *     par version : PokéAPI (versions red / blue / yellow), générées par
 *     scripts/fetch-vc1.mjs → encounters.gen.json. Une zone de l'appli
 *     regroupe plusieurs lieux PokéAPI (étages) : on garde le meilleur taux.
 *   - Échanges internes (surnoms, Pokémon demandés) : Poképédia « Échange
 *     interne » ; Casino Rocket (prix en jetons) : Poképédia « Casino de
 *     Céladopole » ; pierres, cannes, Grotte Inconnue : Poképédia.
 *   - Cadeaux et rencontres fixes : PokéAPI (lieux, versions), recoupés avec
 *     Poképédia ; Jaune (starters offerts) : PokéAPI.
 *   - Console virtuelle : Poké Transporter → Pokémon Bank → HOME, sans retour.
 *     Pas de Pokédex RBJ dans HOME : le living dex de ce jeu se fait avec des
 *     Pokémon transférés depuis lui.
 *
 *   - Points vérifiés par Gemini (01/12/2026) : Pierre Lune de la Route 2 (Coupe),
 *     amitié 147 pour Bulbizarre (Jaune), 6 Voltorbe à la Centrale, Mew du bug
 *     refusé par Poké Transporter, origine HOME = jeu d'où l'on transfère, Casino
 *     actif sur la Console virtuelle européenne, Poké Flûte pour la Méga Canne.
 *
 * Conventions : comme Rouge Feu (games/frlg/data.ts). Clés = n° national.
 * 1re génération : pas de reproduction, pas de bonheur (sauf le Pikachu de
 * Jaune), pas d'objet tenu, pas de chromatique.
 * ========================================================================== */

import gen from './encounters.gen.json';
import { nameOf, type FormKey } from '../../home/forms';
import type { EncMode, Encounter, Evolution, GameData, Link, Milestone, Stone, Zone } from '../types';

export type Vc1Version = 'rouge' | 'bleu' | 'jaune';
type V = 'r' | 'b' | 'j';
const COL: Record<V, number> = { r: 2, b: 3, j: 4 };
const VNAME: Record<V, string> = { r: 'Rouge', b: 'Bleu', j: 'Jaune' };
const AREAS = gen.areas as unknown as Record<string, [number, string, number, number, number, number, number][]>;

/* --------------------------------------------------------------------------
 * 1. Pokédex : les 151 de Kanto (il n'y a rien d'autre en 1re génération).
 * ------------------------------------------------------------------------ */
const KANTO: FormKey[] = Array.from({ length: 151 }, (_, i) => String(i + 1));

/* --------------------------------------------------------------------------
 * 2. Évolutions (1re génération : ni bébés, ni bonheur, ni objet tenu).
 *    Échange : avec un ami (deux 3DS), aller-retour.
 * ------------------------------------------------------------------------ */
const EVOLUTIONS: Record<FormKey, Evolution> = {
  "2":{from:"1",how:{lvl:16}},   "3":{from:"2",how:{lvl:32}},
  "5":{from:"4",how:{lvl:16}},   "6":{from:"5",how:{lvl:36}},
  "8":{from:"7",how:{lvl:16}},   "9":{from:"8",how:{lvl:36}},
  "11":{from:"10",how:{lvl:7}},  "12":{from:"11",how:{lvl:10}},
  "14":{from:"13",how:{lvl:7}},  "15":{from:"14",how:{lvl:10}},
  "17":{from:"16",how:{lvl:18}}, "18":{from:"17",how:{lvl:36}},
  "20":{from:"19",how:{lvl:20}}, "22":{from:"21",how:{lvl:20}},
  "24":{from:"23",how:{lvl:22}}, "26":{from:"25",how:{item:"Pierre Foudre"}},
  "28":{from:"27",how:{lvl:22}},
  "30":{from:"29",how:{lvl:16}}, "31":{from:"30",how:{item:"Pierre Lune"}},
  "33":{from:"32",how:{lvl:16}}, "34":{from:"33",how:{item:"Pierre Lune"}},
  "36":{from:"35",how:{item:"Pierre Lune"}}, "38":{from:"37",how:{item:"Pierre Feu"}},
  "40":{from:"39",how:{item:"Pierre Lune"}}, "42":{from:"41",how:{lvl:22}},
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
  "110":{from:"109",how:{lvl:35}},
  "112":{from:"111",how:{lvl:42}}, "117":{from:"116",how:{lvl:32}},
  "119":{from:"118",how:{lvl:33}}, "121":{from:"120",how:{item:"Pierre Eau"}},
  "130":{from:"129",how:{lvl:20}},
  "134":{from:"133",how:{item:"Pierre Eau"}}, "135":{from:"133",how:{item:"Pierre Foudre"}},
  "136":{from:"133",how:{item:"Pierre Feu"}},
  "139":{from:"138",how:{lvl:40}}, "141":{from:"140",how:{lvl:40}},
  "148":{from:"147",how:{lvl:30}}, "149":{from:"148",how:{lvl:55}}
};

/* --------------------------------------------------------------------------
 * 3. Jalons (ordre de l'histoire). En 1re génération, une CS se sert hors
 *    combat avec un badge : Coupe (Cascade), Vol (Foudre), Surf (Âme),
 *    Force (Prisme), Flash (Roche) — on coche le jalon quand on peut s'en servir.
 * ------------------------------------------------------------------------ */
const MILESTONES: Milestone[] = [
  { id:"depart",  label:"Départ de Bourg Palette",            hint:"Routes 1, 2, 22, Forêt de Jade", where:"bourg-palette" },
  { id:"roche",   label:"Badge Roche (Pierre)",               hint:"Route 3, Mont Sélénite, Route 4 → Azuria, Routes 24-25", where:"argenta" },
  { id:"cascade", label:"Badge Cascade (Ondine)",             hint:"Routes 5-6, Souterrain, Carmin sur Mer, Route 11, Cave Taupiqueur", where:"azuria" },
  { id:"canne",   label:"Canne (Maître Pêcheur, Carmin)",     hint:"Magicarpe partout où il y a de l'eau", where:"carmin" },
  { id:"billet",  label:"Passe Bateau (Léo, Route 25)",       hint:"Permet de monter sur l'Océane", where:"route-25" },
  { id:"coupe",   label:"CS Coupe (Océane)",                  hint:"Buissons : Routes 9-10, Grotte, Musée d'Argenta (Vieil Ambre)", where:"carmin" },
  { id:"foudre",  label:"Badge Foudre (Major Bob)",           hint:"Permet d'utiliser Vol hors combat", where:"carmin" },
  { id:"grotte",  label:"Grotte traversée",                   hint:"Lavanville, Routes 7-8, Céladopole (Casino Rocket, Grand Magasin)", where:"grotte-sombre" },
  { id:"prisme",  label:"Badge Prisme (Érika) + boisson",     hint:"Boisson du distributeur sur le toit du Grand Magasin → gardes de Safrania ; Force utilisable", where:"celadopole" },
  { id:"rocket",  label:"Repaire Rocket (Scope Sylphe)",      hint:"Voir et attraper les fantômes de la Tour Pokémon", where:"celadopole" },
  { id:"flute",   label:"Poké Flûte (Tour Pokémon)",          hint:"Réveiller les Ronflex → Routes 12-18, Parmanie, Parc Safari", where:"tour-pokemon" },
  { id:"cannes",  label:"Super Canne (Parmanie) + Méga Canne (Route 12)", hint:"Pêche de tous les Pokémon d'eau", where:"parmanie" },
  { id:"vol",     label:"CS Vol (Route 16)",                  hint:"Maison cachée (Coupe) : vol vers les villes visitées", where:"route-16" },
  { id:"ame",     label:"Badge Âme (Koga)",                   hint:"Permet d'utiliser Surf hors combat", where:"parmanie" },
  { id:"surf",    label:"CS Surf (Parc Safari)",              hint:"Eau de toutes les routes, Centrale, Chenaux 19-21, Îles Écume, Cramois'Île", where:"parc-safari" },
  { id:"force",   label:"CS Force (Gardien de Parmanie)",     hint:"Dent d'Or du Parc Safari → Force : Îles Écume (courants), Route Victoire", where:"parmanie" },
  { id:"sylphe",  label:"Sylphe SARL libérée",                hint:"Lokhlass offert au 7e étage", where:"safrania" },
  { id:"marais",  label:"Badge Marais (Morgane)",             hint:"Arène de Safrania", where:"safrania" },
  { id:"volcan",  label:"Badge Volcan (Auguste)",             hint:"Clé Secrète du Manoir Pokémon → Arène de Cramois'Île", where:"cramoisile" },
  { id:"terre",   label:"Badge Terre (Giovanni)",             hint:"Route 23, Route Victoire, Plateau Indigo", where:"jadielle" },
  { id:"ligue",   label:"Maître de la Ligue (Panthéon)",      hint:"La Grotte Inconnue (Mewtwo) s'ouvre au nord-ouest d'Azuria", where:"plateau-indigo" }
];

/* --------------------------------------------------------------------------
 * 4. Zones. x/y : carte de Kanto (mêmes positions que Let's Go et Rouge Feu).
 *    `areas` = lieux PokéAPI regroupés ; `extra` = cadeaux, échanges, fixes,
 *    achats écrits à la main (par version : r / b / j).
 * ------------------------------------------------------------------------ */
interface ZoneDef extends Omit<Zone, 'enc'> { areas: string[]; extra?: (v: V) => Encounter[] }
const rb = (v: V, rbList: Encounter[], jList: Encounter[] = []) => (v === 'j' ? jList : rbList);
const FOSSIL = "à ressusciter au Labo de Cramois'Île";
/** Échange interne : [obtenu, lieu, donné, surnom]. */
const trade = (got: string, where: string, give: string, nick: string, req: string[] = []): Encounter =>
  [got, 'echange', null, `${where} : donne un ${give} (il s'appelle ${nick})`, req, undefined, give];
const ROUTE2_HOUSE = "Maison de la partie est (Coupe, ou en sortant de la Cave Taupiqueur)";

const ZONE_DEFS: ZoneDef[] = [
  // ---- Kanto : ouest / départ ---------------------------------------------
  { id:"bourg-palette", name:"Bourg Palette", kind:"ville", req:"depart", lp:"r", x:250, y:625, areas:["pallet-town-area"],
    extra: v => rb(v,
      [["Bulbizarre","cadeau",null,"Starter (un seul au choix)",[],"starter"],
       ["Salamèche","cadeau",null,"Starter (un seul au choix)",[],"starter"],
       ["Carapuce","cadeau",null,"Starter (un seul au choix)",[],"starter"]],
      [["Pikachu","cadeau",null,"Ton starter : il te suit partout et refuse de rentrer dans sa Poké Ball"]]),
    info:"Pêche (Canne, Super Canne, Méga Canne) dans l'eau au sud du bourg." },
  { id:"route-1", name:"Route 1", kind:"route", req:"depart", lp:"r", x:250, y:548, areas:["kanto-route-1-area"] },
  { id:"jadielle", name:"Jadielle", kind:"ville", req:"depart", lp:"r", x:250, y:470, areas:["viridian-city-area"],
    info:"8e Arène (Giovanni) ouverte en fin de jeu." },
  { id:"route-22", name:"Route 22", kind:"route", req:"depart", lp:"t", x:158, y:470, areas:["kanto-route-22-area"] },
  { id:"route-2", name:"Route 2", kind:"route", req:"depart", lp:"l", x:250, y:390, areas:["kanto-route-2-south-towards-viridian-city"],
    extra: v => rb(v, [trade("M. Mime", ROUTE2_HOUSE, "Abra", "Marcel", ["cascade"])],
                      [trade("M. Mime", ROUTE2_HOUSE, "Mélofée", "Tapacenbal", ["cascade"])]),
    info:"Pierre Lune dans la partie est, au sud du poste de garde : Coupe obligatoire (la Cave Taupiqueur ne suffit pas). CS Flash : assistant du Prof. Chen au poste de garde, si tu as attrapé 10 espèces." },
  { id:"foret-de-jade", name:"Forêt de Jade", kind:"grotte", req:"depart", lp:"l", x:250, y:300, areas:["viridian-forest-area"] },
  { id:"argenta", name:"Argenta", kind:"ville", req:"depart", lp:"l", x:250, y:205, areas:[],
    extra: () => [["Ptéra","cadeau",null,`Vieil Ambre au Musée (entrée arrière, Coupe), ${FOSSIL}`,["coupe","surf"]]] },

  // ---- Nord ------------------------------------------------------------------
  { id:"route-3", name:"Route 3", kind:"route", req:"roche", lp:"b", x:345, y:205, areas:["kanto-route-3-area"] },
  { id:"mont-selenite", name:"Mont Sélénite", kind:"grotte", req:"roche", lp:"t", x:445, y:170, areas:["mt-moon-1f","mt-moon-b1f","mt-moon-b2f"],
    extra: () => [["Amonita","cadeau",null,`Fossile Nautile, ${FOSSIL}. Un seul fossile au choix (Nautile OU Dôme)`,["surf"],"fossile-ms"],
                  ["Kabuto","cadeau",null,`Fossile Dôme, ${FOSSIL}. Un seul fossile au choix (Nautile OU Dôme)`,["surf"],"fossile-ms"]],
    info:"Pierres Lune à ramasser (2)." },
  { id:"route-4", name:"Route 4", kind:"route", req:"roche", lp:"b", x:545, y:200, areas:["kanto-route-4-area"],
    extra: () => [["Magicarpe","cadeau",null,"Centre Pokémon au pied du Mont Sélénite : vendu 500 ₽, une seule fois"]] },
  { id:"azuria", name:"Azuria", kind:"ville", req:"roche", lp:"t", x:648, y:205, areas:["cerulean-city-area"],
    extra: v => rb(v, [trade("Lippoutou", "Maison près du magasin vélo", "Têtarte", "Nini")],
                      [["Bulbizarre","cadeau",null,"Maison près du Centre Pokémon : Mélanie te le confie si ton Pikachu t'aime beaucoup (amitié 147 sur 255). Pikachu n'a pas besoin d'être dans l'équipe ; pour l'amitié, garde-le avec toi et évite qu'il soit K.O."]]) },
  { id:"route-24", name:"Route 24", kind:"route", req:"roche", lp:"r", x:648, y:120, areas:["kanto-route-24-area"],
    extra: v => rb(v, [], [["Salamèche","cadeau",null,"Un garçon te le donne sur la route, au-delà du Pont Pépite, sans condition (garde une place libre dans l'équipe)"]]),
    info:"Pont Pépite." },
  { id:"route-25", name:"Route 25", kind:"route", req:"roche", lp:"b", x:755, y:72, areas:["kanto-route-25-area"], info:"Maison de Léo : Passe Bateau." },
  { id:"caverne-azuree", name:"Grotte Inconnue", kind:"grotte", req:"ligue", lp:"l", x:568, y:118,
    areas:["cerulean-cave-1f","cerulean-cave-2f","cerulean-cave-b1f"],
    extra: () => [["Mewtwo","fixe",null,"Sous-sol, niv. 70"]],
    info:"(Caverne Azurée dans les jeux suivants.) Ouverte après la Ligue. En surfant depuis Azuria." },

  // ---- Centre / est ----------------------------------------------------------
  { id:"route-5", name:"Route 5", kind:"route", req:"cascade", lp:"r", x:648, y:292, areas:["kanto-route-5-area"],
    extra: v => rb(v, [trade("Nidoran♀", "Souterrain (entrée Route 5)", "Nidoran♂", "Fabi")],
                      [trade("Machopeur", "Souterrain (entrée Route 5)", "Osselait", "Lemastar")]),
    info:"La Pension de la Route 5 garde un Pokémon et le fait monter de niveau ; pas d'œufs en 1re génération." },
  { id:"route-6", name:"Route 6", kind:"route", req:"cascade", lp:"r", x:648, y:490, areas:["kanto-route-6-area"] },
  { id:"carmin", name:"Carmin sur Mer", kind:"ville", req:"cascade", lp:"l", x:648, y:572, areas:["vermilion-city-area","vermilion-city-ss-anne-dock"],
    extra: v => rb(v, [trade("Canarticho", "Maison du port", "Piafabec", "Julio")],
                      [["Carapuce","cadeau",null,"L'Agent Jenny te le confie une fois le Badge Foudre gagné",["foudre"]]]),
    info:"Canne : Maître Pêcheur, maison à l'ouest du Centre Pokémon." },
  { id:"route-11", name:"Route 11", kind:"route", req:"cascade", lp:"t", x:765, y:572, areas:["kanto-route-11-area"],
    extra: v => rb(v, [trade("Nidorina", "Poste de garde (étage)", "Nidorino", "Bibiche")],
                      [trade("Triopikeur", "Poste de garde (étage)", "Excelangue", "Bigleux")]) },
  { id:"cave-taupiqueur", name:"Cave Taupiqueur", kind:"grotte", req:"cascade", lp:"t", x:812, y:525, areas:["digletts-cave-area"] },
  { id:"route-9", name:"Route 9", kind:"route", req:"coupe", lp:"t", x:760, y:205, areas:["kanto-route-9-area"] },
  { id:"route-10", name:"Route 10", kind:"route", req:"coupe", lp:"r", x:872, y:225, areas:["kanto-route-10-area"] },
  { id:"centrale", name:"Centrale", kind:"grotte", req:"surf", lp:"b", x:940, y:272, areas:["kanto-power-plant-area"],
    extra: () => [["Électhor","fixe",null,"Fond de la Centrale, niv. 50"],
                  ["Voltorbe","fixe",null,"Six Voltorbe déguisés en objets (Poké Balls au sol)"],
                  ["Électrode","fixe",null,"Deux Électrode déguisés en objets"]],
    info:"En surfant sur la rivière de la Route 10." },
  { id:"grotte-sombre", name:"Grotte", kind:"grotte", req:"coupe", lp:"l", x:872, y:312, areas:["rock-tunnel-b1f","rock-tunnel-b2f"],
    info:"Flash conseillé (Route 2)." },
  { id:"lavanville", name:"Lavanville", kind:"ville", req:"grotte", lp:"b", x:872, y:400, areas:[] },
  { id:"tour-pokemon", name:"Tour Pokémon", kind:"grotte", req:"rocket", lp:"t", x:926, y:382,
    areas:["pokemon-tower-3f","pokemon-tower-4f","pokemon-tower-5f","pokemon-tower-6f","pokemon-tower-7f"],
    info:"Sans Scope Sylphe, les fantômes restent des « Spectre » qu'on ne peut pas attraper." },
  { id:"route-8", name:"Route 8", kind:"route", req:"grotte", lp:"t", x:762, y:400, areas:["kanto-route-8-area"] },
  { id:"safrania", name:"Safrania", kind:"ville", req:"prisme", lp:"t", x:648, y:400, areas:[],
    extra: () => [["Kicklee","cadeau",null,"Dojo (après avoir battu le Karatéka) : Kicklee OU Tygnon",[],"dojo"],
                  ["Tygnon","cadeau",null,"Dojo (après avoir battu le Karatéka) : Kicklee OU Tygnon",[],"dojo"],
                  ["Lokhlass","cadeau",null,"Sylphe SARL, 7e étage, pendant la libération",["sylphe"]]] },
  { id:"route-7", name:"Route 7", kind:"route", req:"grotte", lp:"t", x:545, y:400, areas:["kanto-route-7-area"] },
  { id:"celadopole", name:"Céladopole", kind:"ville", req:"grotte", lp:"t", x:440, y:400, areas:["celadon-city-area"],
    extra: v => [["Évoli","cadeau",null,"Manoir de Céladopole : entrée arrière, dernier étage. Le seul Évoli de la partie"],
                 ...({
                   r: [["Abra","achat",null,"Casino Rocket : 180 jetons"],["Mélofée","achat",null,"Casino Rocket : 500 jetons"],["Nidorina","achat",null,"Casino Rocket : 1 200 jetons"],
                       ["Minidraco","achat",null,"Casino Rocket : 2 800 jetons"],["Insécateur","achat",null,"Casino Rocket : 5 500 jetons"],["Porygon","achat",null,"Casino Rocket : 9 999 jetons"]],
                   b: [["Abra","achat",null,"Casino Rocket : 120 jetons"],["Mélofée","achat",null,"Casino Rocket : 750 jetons"],["Nidorino","achat",null,"Casino Rocket : 1 200 jetons"],
                       ["Scarabrute","achat",null,"Casino Rocket : 2 500 jetons"],["Minidraco","achat",null,"Casino Rocket : 4 600 jetons"],["Porygon","achat",null,"Casino Rocket : 6 500 jetons"]],
                   j: [["Abra","achat",null,"Casino Rocket : 230 jetons"],["Goupix","achat",null,"Casino Rocket : 1 000 jetons"],["Grodoudou","achat",null,"Casino Rocket : 2 680 jetons"],
                       ["Insécateur","achat",null,"Casino Rocket : 6 500 jetons"],["Scarabrute","achat",null,"Casino Rocket : 6 500 jetons"],["Porygon","achat",null,"Casino Rocket : 9 999 jetons"]]
                 } as Record<V, Encounter[]>)[v]],
    info:"Casino Rocket : jetons achetés (50 pour 1 000 ₽) ou gagnés aux machines ; il faut la Boîte Jetons (restaurant). Les Pokémon s'échangent dans le bâtiment à droite du Casino. Grand Magasin : pierres évolutives (3e étage), boissons (toit)." },
  { id:"route-12", name:"Route 12", kind:"route", req:"flute", lp:"r", x:905, y:505, areas:["kanto-route-12-area"],
    extra: () => [["Ronflex","fixe",null,"Endormi sur la route : réveille-le avec la Poké Flûte, niv. 30"]],
    info:"Méga Canne : pêcheur de la maison sur le ponton." },
  { id:"route-13", name:"Route 13", kind:"route", req:"flute", lp:"b", x:850, y:686, areas:["kanto-route-13-area"] },
  { id:"route-14", name:"Route 14", kind:"route", req:"flute", lp:"b", x:762, y:708, areas:["kanto-route-14-area"] },
  { id:"route-15", name:"Route 15", kind:"route", req:"flute", lp:"b", x:655, y:722, areas:["kanto-route-15-area"] },
  { id:"route-16", name:"Route 16", kind:"route", req:"flute", lp:"t", x:340, y:400, areas:["kanto-route-16-area"],
    extra: () => [["Ronflex","fixe",null,"Endormi sur la route : réveille-le avec la Poké Flûte, niv. 30"]],
    info:"CS Vol : maison cachée derrière un buisson (Coupe)." },
  { id:"route-17", name:"Route 17", kind:"route", req:"flute", lp:"r", x:340, y:545, areas:["kanto-route-17-area"], info:"Piste Cyclable." },
  { id:"route-18", name:"Route 18", kind:"route", req:"flute", lp:"b", x:430, y:700, areas:["kanto-route-18-area"],
    extra: v => rb(v, [trade("Excelangue", "Poste de garde (étage)", "Flagadoss", "Glavioteur")],
                      [trade("Parasect", "Poste de garde (étage)", "Saquedeneu", "Jolateigne")]) },
  { id:"parmanie", name:"Parmanie", kind:"ville", req:"flute", lp:"b", x:545, y:700, areas:["fuchsia-city-area"],
    info:"Super Canne : grand frère du Maître Pêcheur, maison à l'est. CS Force : rapporte la Dent d'Or au Gardien." },
  { id:"parc-safari", name:"Parc Safari", kind:"route", req:"flute", lp:"t", x:545, y:625,
    areas:["kanto-safari-zone-middle","kanto-safari-zone-area-1-east","kanto-safari-zone-area-2-north","kanto-safari-zone-area-3-west"],
    info:"CS Surf et Dent d'Or dans la zone la plus au fond. Pas de combat : Safari Balls, appâts, cailloux ; 500 pas par visite." },

  // ---- Mer et îles -----------------------------------------------------------
  { id:"chenal-19", name:"Chenal 19", kind:"mer", req:"surf", lp:"r", x:545, y:782, areas:["kanto-sea-route-19-area"] },
  { id:"chenal-20", name:"Chenal 20", kind:"mer", req:"surf", lp:"b", x:458, y:798, areas:["kanto-sea-route-20-area"] },
  { id:"iles-ecume", name:"Îles Écume", kind:"grotte", req:"surf", lp:"b", x:372, y:795,
    areas:["seafoam-islands-1f","seafoam-islands-b1f","seafoam-islands-b2f","seafoam-islands-b3f","seafoam-islands-b4f"],
    extra: () => [["Artikodin","fixe",null,"Dernier sous-sol, niv. 50 (Force : pousse les rochers dans les trous pour calmer les courants)",["force"]]] },
  { id:"cramoisile", name:"Cramois'Île", kind:"ville", req:"surf", lp:"t", x:262, y:790, areas:["cinnabar-island-area"],
    extra: v => rb(v,
      [trade("Otaria", "Labo Pokémon", "Ponyta", "Bibi"), trade("Électrode", "Labo Pokémon", "Raichu", "Kourjus"),
       trade("Saquedeneu", "Labo Pokémon", "Mimitoss", "Bigoudi")],
      [trade("Lamantine", "Labo Pokémon", "Caninos", "Bruno"), trade("Grotadmorv", "Labo Pokémon", "Kangourex", "Cradingue"),
       trade("Rhinoféros", "Labo Pokémon", "Akwakwak", "Jumanjo")]),
    info:"Labo Pokémon : résurrection des fossiles (Nautile, Dôme, Vieil Ambre)." },
  { id:"manoir", name:"Manoir Pokémon", kind:"grotte", req:"surf", lp:"b", x:204, y:802,
    areas:["pokemon-mansion-1f","pokemon-mansion-2f","pokemon-mansion-3f","pokemon-mansion-b1f"],
    info:"Clé Secrète (Arène de Cramois'Île) au sous-sol." },
  { id:"chenal-21", name:"Chenal 21", kind:"mer", req:"surf", lp:"r", x:250, y:712, areas:["kanto-sea-route-21-area"] },

  // ---- Fin de jeu ------------------------------------------------------------
  { id:"route-23", name:"Route 23", kind:"route", req:"terre", lp:"r", x:95, y:335, areas:["kanto-route-23-area"] },
  { id:"route-victoire", name:"Route Victoire", kind:"grotte", req:"terre", lp:"r", x:95, y:225,
    areas:["kanto-victory-road-2-1f","kanto-victory-road-2-2f","kanto-victory-road-2-3f"],
    extra: () => [["Sulfura","fixe",null,"Au 1er étage, niv. 50 (Force pour les rochers)"]],
    info:"Force pour les rochers." },
  { id:"plateau-indigo", name:"Plateau Indigo", kind:"ville", req:"terre", lp:"r", x:95, y:115, areas:[] }
];

/* --------------------------------------------------------------------------
 * 5. Passages (Kanto seul, comme Rouge Feu sans les Îles Sevii).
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
  { a:"azuria", b:"route-5" }, { a:"route-5", b:"safrania", note:"Gardes : il faut une boisson" }, { a:"safrania", b:"route-6" },
  { a:"route-5", b:"route-6", via:"tunnel", note:"Souterrain (évite Safrania)" },
  { a:"route-6", b:"carmin" }, { a:"carmin", b:"route-11" }, { a:"route-11", b:"cave-taupiqueur" },
  { a:"cave-taupiqueur", b:"route-2", via:"tunnel", note:"La Cave Taupiqueur ressort à l'est de la Route 2" },
  { a:"route-11", b:"route-12", note:"Ronflex bloque la route" }, { a:"lavanville", b:"route-12" },
  { a:"lavanville", b:"route-8" }, { a:"route-8", b:"safrania", note:"Gardes : il faut une boisson" },
  { a:"route-8", b:"route-7", via:"tunnel", note:"Souterrain (évite Safrania)" },
  { a:"safrania", b:"route-7", note:"Gardes : il faut une boisson" }, { a:"route-7", b:"celadopole" },
  { a:"celadopole", b:"route-16", note:"Ronflex bloque la route" },
  { a:"route-16", b:"route-17", note:"Piste Cyclable" }, { a:"route-17", b:"route-18" }, { a:"route-18", b:"parmanie" },
  { a:"route-12", b:"route-13", via:"bridge", note:"Pont du Silence" }, { a:"route-13", b:"route-14" },
  { a:"route-14", b:"route-15" }, { a:"route-15", b:"parmanie" }, { a:"parmanie", b:"parc-safari" },
  { a:"parmanie", b:"chenal-19", via:"surf" }, { a:"chenal-19", b:"chenal-20", via:"surf" },
  { a:"chenal-20", b:"iles-ecume", via:"surf" }, { a:"iles-ecume", b:"cramoisile", via:"surf" },
  { a:"cramoisile", b:"manoir" }, { a:"cramoisile", b:"chenal-21", via:"surf" },
  { a:"chenal-21", b:"bourg-palette", via:"surf", note:"Au sud de Bourg Palette" }
];

const ACCESS_TEXT: Record<string, string> = {
  roche:"Badge Roche", cascade:"Badge Cascade", canne:"Canne", billet:"Passe Bateau", coupe:"CS Coupe (couper le buisson)",
  foudre:"Badge Foudre", grotte:"Grotte traversée", prisme:"Boisson pour les gardes de Safrania", rocket:"Scope Sylphe (Repaire Rocket)",
  flute:"Poké Flûte (réveiller Ronflex)", cannes:"Super Canne / Méga Canne", vol:"CS Vol", ame:"Badge Âme", surf:"CS Surf",
  force:"CS Force (pousser les rochers)", sylphe:"Sylphe SARL libérée", marais:"Badge Marais", volcan:"Badge Volcan",
  terre:"Badge Terre", ligue:"Maître de la Ligue"
};
const ZONE_ACCESS_TEXT: Record<string, Record<string, string>> = {
  "tour-pokemon": { rocket:"Scope Sylphe (Repaire Rocket) pour voir les fantômes" },
  "caverne-azuree": { ligue:"Maître de la Ligue (le garde laisse passer)" }
};

/* --------------------------------------------------------------------------
 * 6. Cas particuliers, pierres.
 * ------------------------------------------------------------------------ */
const SPECIAL: Record<FormKey, string> = {
  "151": "Mew : aucune source normale dans Rouge / Bleu / Jaune. Le bug de Mew marche sur la Console virtuelle, mais Poké Transporter refuse ce Mew : il n'accepte que celui de la distribution officielle (Dresseur « GF », ID 22796). Le maquiller demande un glitch d'exécution de code qui peut abîmer la sauvegarde. En pratique : pas de Mew de ce jeu dans HOME."
};
/* Grand Magasin de Céladopole (3e étage) : Pierres Feu, Foudre, Eau, Plante à
 * 2 100 ₽ (Poképédia). Pierre Lune : pas en vente, quatre au sol. Aucune
 * autre pierre à ramasser en 1re génération. */
const STONES: Record<string, Stone> = {
  "Pierre Feu":    { price:2100, req:"grotte", free:"aucune au sol : Grand Magasin seulement", spots:[] },
  "Pierre Foudre": { price:2100, req:"grotte", free:"aucune au sol : Grand Magasin seulement", spots:[] },
  "Pierre Eau":    { price:2100, req:"grotte", free:"aucune au sol : Grand Magasin seulement", spots:[] },
  "Pierre Plante": { price:2100, req:"grotte", free:"aucune au sol : Grand Magasin seulement", spots:[] },
  "Pierre Lune":   { price:null, req:"roche", free:"Route 2 (Coupe), Mont Sélénite (2), Repaire Rocket (Céladopole), Manoir Pokémon (Cramois'Île) : 5 en tout, pas en vente",
    spots:[{ zone:"route-2", note:"1 dans la partie est, au sud du poste de garde de Flash (Coupe obligatoire)" },
           { zone:"mont-selenite", note:"2, à deux étages différents" },
           { zone:"celadopole", note:"1 au Repaire Rocket (sous le Casino), 2e sous-sol" },
           { zone:"manoir", note:"1 cachée au rez-de-chaussée : entre, monte vers le nord et fouille le pied du 5e pilier à ta droite" }] }
};

/* --------------------------------------------------------------------------
 * 7. Assemblage par version.
 * ------------------------------------------------------------------------ */
const WILD: Record<string, EncMode> = { sol:'sol', eau:'eau', canne:'canne', 'super-canne':'super-canne', 'mega-canne':'mega-canne' };
/** Étage lisible d'un lieu PokéAPI (« mt-moon-b2f » → « 2e sous-sol »). */
function floorName(area: string): string {
  // La Grotte a deux niveaux : PokéAPI les nomme b1f / b2f.
  const fixed: Record<string, string> = { 'rock-tunnel-b1f': 'rez-de-chaussée', 'rock-tunnel-b2f': 'sous-sol', 'vermilion-city-ss-anne-dock': 'quai de l’Océane' };
  if (fixed[area]) return fixed[area];
  const m = area.match(/-(b?)(\d)f$/);
  if (m) return m[1] ? `${m[2]}e sous-sol`.replace(/^1e/, '1er') : m[2] === '1' ? 'rez-de-chaussée' : `${Number(m[2]) - 1}e étage`.replace(/^1e/, '1er');
  const tail: Record<string, string> = { middle: 'centre', east: 'est', north: 'nord', west: 'ouest' };
  return tail[area.split('-').pop()!] || '';
}

function wildEncounters(areas: string[], v: V): Encounter[] {
  const best = new Map<string, { n: number; m: EncMode; rate: number; lv: [number, number]; at: string[] }>();
  const multi = areas.length > 1;
  for (const a of areas) {
    for (const row of AREAS[a] || []) {
      const [n, m] = row;
      const mode = WILD[m];
      const rate = row[COL[v]] as number;
      const lo = row[5] as number, hi = row[6] as number;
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

/** Espèces qu'une version donne (sauvages, cadeaux, échanges, Casino, fixes). */
const SPECIES_OF: Partial<Record<V, Set<string>>> = {};
function speciesOf(v: V): Set<string> {
  if (SPECIES_OF[v]) return SPECIES_OF[v]!;
  const names = new Set<string>();
  for (const d of ZONE_DEFS) {
    for (const [n] of wildEncounters(d.areas, v)) names.add(n);
    for (const e of d.extra ? d.extra(v) : []) names.add(e[0]);
  }
  return (SPECIES_OF[v] = new Set(KANTO.filter(k => names.has(nameOf(k)))));
}

const CACHE: Partial<Record<Vc1Version, GameData>> = {};

export function vc1Data(version: Vc1Version): GameData {
  if (CACHE[version]) return CACHE[version]!;
  const v: V = version === 'bleu' ? 'b' : version === 'jaune' ? 'j' : 'r';
  const ZONES: Zone[] = ZONE_DEFS.map(({ areas, extra, ...z }) => ({ ...z, enc: [...wildEncounters(areas, v), ...(extra ? extra(v) : [])] }));
  const AWAY_REASON: Record<FormKey, string> = {};
  // Lignées absentes de cette version mais données par une autre : on
  // étiquette leur premier Pokémon (Férosinge, pas Colossinge qui en descend).
  const mine = speciesOf(v);
  const others = (['r', 'b', 'j'] as V[]).filter(o => o !== v);
  const reach = (k: FormKey): boolean => mine.has(k) || (!!EVOLUTIONS[k] && reach(EVOLUTIONS[k].from));
  for (const k of KANTO) {
    if (reach(k) || EVOLUTIONS[k]) continue;
    const has = others.filter(o => speciesOf(o).has(k));
    if (has.length) AWAY_REASON[k] = `Exclusif ${has.map(o => VNAME[o]).join(' / ')}`;
  }
  const evolutions = { ...EVOLUTIONS };
  if (v === 'j') {
    // Le Pikachu de Jaune refuse la Pierre Foudre, et c'est le seul de la partie.
    delete evolutions['26'];
    AWAY_REASON['26'] = 'Ton Pikachu refuse d’évoluer et Jaune n’en a pas d’autre';
  } else {
    ['1', '4', '7'].forEach(k => { AWAY_REASON[k] ||= 'Starter non choisi'; });
  }
  const others2 = others.map(o => VNAME[o]).join(' ou ');
  const data: GameData = {
    game: 'vc1', version, title: VNAME[v],
    SPECIES_KEYS: KANTO, EXTRA_KEYS: [], mainLabel: 'Kanto',
    extra: { label: 'Rien d’autre en 1re génération', short: '—', hint: 'Les 151 de Kanto, c’est tout le Pokédex de ce jeu' },
    EVOLUTIONS: evolutions, MILESTONES, ZONES, LINKS, ACCESS_TEXT, ZONE_ACCESS_TEXT, AWAY_REASON, SPECIAL, STONES,
    shop: { zone: 'celadopole', text: 'Grand Magasin de Céladopole (3e étage)' },
    MODE_REQ: { eau: ['surf'], canne: ['canne'], 'super-canne': ['cannes'], 'mega-canne': ['cannes'] },
    flyMilestone: 'vol', surfMilestone: 'surf',
    away: {
      method: 'Avec un ami (câble link)', badge: 'Avec un ami', reason: `Pas faisable seul dans ${VNAME[v]}`,
      steps: () => [
        `Échange avec un ami, ou avec ton jeu ${others2} sur une autre 3DS : deux 3DS côte à côte, Club Câble au comptoir de droite d’un Centre Pokémon`,
        'Depuis Or / Argent / Cristal (Console virtuelle) : la Capsule Temps échange aussi avec ce jeu (Pokémon de Kanto seulement)'
      ]
    },
    tradeEvoFriend: true,
    tradePlace: z => `à ${z}`,
    maps: [{ id: 'kanto', name: 'Kanto', terrain: 'kanto' }],
    // Living dex : un Pokémon gardé par forme, transféré DEPUIS ce jeu dans HOME.
    goal: 'living',
    askChoice: v === 'j' ? [] : ['starter'],
    hunt: false
  };
  CACHE[version] = data;
  return data;
}
