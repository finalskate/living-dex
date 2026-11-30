/* ==========================================================================
 * games/usum/data.ts — Ultra-Soleil / Ultra-Lune (3DS, 2017)
 * --------------------------------------------------------------------------
 * Données seulement. `usumData(version)` assemble le module lu par le moteur
 * commun, pour l'une ou l'autre version (exclusivités).
 *
 * Sources (30/11/2026) :
 *   - Herbe, surf, canne (et remous), appels à l'aide (SOS), Scanner des Îles,
 *     arbres à baies, visiteurs de Poké Loisir : PokéAPI (ultra-sun,
 *     ultra-moon), scripts/fetch-usum.mjs → encounters.gen.json. PokéAPI
 *     n'a pas les moments de la journée pour la 7e génération.
 *   - Évolutions : PokéAPI (scripts/fetch-evos.mjs), corrigées pour Alola
 *     (Mont Ardent, Rocher Mousse, Rocher Glacé, formes d'Alola, formes de
 *     Kanto obtenues en faisant évoluer dans l'Ultra-Dimension).
 *   - Dons, échanges, légendaires, Ultra-Chimères, Ultra-Brèches, jours du
 *     Scanner des Îles, Poké Montures, objets, boutiques de Konikoni :
 *     Serebii (Ultra Sun & Ultra Moon, Pokéarth Alola).
 *   - Noms français des lieux : PokéAPI (noms officiels).
 *   - HOME : pas de Pokédex « Ultra-Soleil / Ultra-Lune » dans HOME, donc
 *     pas de récompense ; le living dex de ce jeu se fait avec des Pokémon
 *     attrapés (ou éclos) ici puis passés par Pokémon Bank → HOME, sans retour.
 *   - Le service en ligne de la 3DS a fermé le 8 avril 2024 : plus de GTS,
 *     d'Échange Miracle ni d'échange en ligne ; reste l'échange local
 *     (Festival Plaza, deux consoles côte à côte). Pokémon Bank fonctionne.
 * ========================================================================== */

import gen from './encounters.gen.json';
import evos from './evolutions.gen.json';
import { nameOf, keyByName, typesOf, type FormKey } from '../../home/forms';
import type { EncMode, Encounter, Evolution, GameData, Link, Milestone, Stone, Zone } from '../types';

export type UsumVersion = 'ultra-soleil' | 'ultra-lune';
type V = 'us' | 'um';
/** [n°, forme, méthode, taux US, taux UL, niv. min, niv. max, conditions] */
type Row = [number, string, string, number, number, number, number, string];
/** [lieu, n°, forme, méthode, version, niveau, conditions] */
type Other = [string, number, string, string, V, number, string];
const AREAS = gen.areas as unknown as Record<string, Row[]>;
const OTHERS = gen.others as unknown as Other[];
const N = (k: number | string) => nameOf(String(k));

/* --------------------------------------------------------------------------
 * 1. Pokédex. Principal : le Pokédex d'Alola d'USUL (403), formes d'Alola à
 *    la place de l'espèce. En plus : ce que le jeu offre hors de ce Pokédex
 *    (Scanner des Îles, Ultra-Brèches, fossiles, Poké Loisir, formes de Kanto
 *    de Raichu, Noadkoko et Ossatueur), avec leurs évolutions et leurs bébés.
 * ------------------------------------------------------------------------ */
const ALOLA_FORM = new Set([19, 20, 26, 27, 28, 37, 38, 50, 51, 52, 53, 74, 75, 76, 88, 89, 103, 105]);
/** À Alola, un Pokémon sauvage qui a une forme d'Alola l'a toujours (PokéAPI note parfois la forme de Kanto par erreur). */
const keyOfRow = (n: number, _f: string): FormKey => (ALOLA_FORM.has(n) ? `${n}-alola` : String(n));
const MAIN: FormKey[] = (gen.dex as number[]).map(n => (ALOLA_FORM.has(n) ? `${n}-alola` : String(n)));
const MAIN_SET = new Set(MAIN);

/* --------------------------------------------------------------------------
 * 2. Évolutions.
 * ------------------------------------------------------------------------ */
const ITEM_WHERE: Record<string, string> = {
  "Roche Royale":  "Route 1 (au sol) ; parfois tenue par des Pokémon pêchés sur Ula-Ula ; Arbre de Combat (PCo, après la Ligue)",
  "Peau Métal":    "Chemin du Défi (au sol) ; tenue par des Magnéti, Airmure ou Terhal sauvages",
  "Écaille Draco": "Malié : bats Ryuki (dresseur de l’arène de Malié) ; tenue par des Minidraco / Draco sauvages ; Arbre de Combat (PCo)",
  "Améliorator":   "Maison Æther (Route 15) ; Arbre de Combat (PCo, après la Ligue)",
  "CD Douteux":    "Paradis Æther : bats Saubohne après la Team Rainbow Rocket ; Arbre de Combat (PCo)",
  "Protecteur":    "Ohana ; Arbre de Combat (PCo, après la Ligue)",
  "Électriseur":   "Village Flottant ; tenu par des Élekid / Élektek sauvages ; Arbre de Combat (PCo)",
  "Magmariseur":   "Village Flottant ; tenu par des Magby / Magmar sauvages ; Arbre de Combat (PCo)",
  "Tissu Fauche":  "Malié : un enfant au Centre Pokémon ; Arbre de Combat (PCo)",
  "Sachet Senteur":"Konikoni : la sœur de Barbara au restaurant, après la Ligue ; Arbre de Combat (PCo)",
  "Chantibonbon":  "Konikoni : la sœur de Barbara au restaurant, après la Ligue ; Arbre de Combat (PCo)",
  "Dent Océan":    "Konikoni (après la Ligue) ; tenue par des Carvanha / Sharpedo sauvages",
  "Écaille Océan": "Konikoni (Néphie, après la Ligue) ; tenue par des Loupio / Lanturn sauvages",
  "Bel’Écaille":   "Baie de Kala’e (au sol) ; parfois tenue par des Pokémon pêchés sur Ula-Ula ; talent Ramassage"
};
const tradeItem = (item: string) => `échange en tenant l’objet — ${ITEM_WHERE[item]}`;
const BLUSH = 'monte d’un niveau au Mont Ardent (Ula-Ula)';
const ULTRA = 'dans l’Ultra-Dimension (Ultra-Brèche, Ultra-Mégalopole)';
const ALOLA_EVOS: Record<FormKey, Evolution> = {
  "20-alola": { from: "19-alola", how: { lvl: 20, note: "la nuit" } },
  "26-alola": { from: "25", how: { item: "Pierre Foudre", note: "à Alola" } },
  "28-alola": { from: "27-alola", how: { item: "Pierre Glace" } },
  "38-alola": { from: "37-alola", how: { item: "Pierre Glace" } },
  "51-alola": { from: "50-alola", how: { lvl: 26 } },
  "53-alola": { from: "52-alola", how: { friend: true } },
  "75-alola": { from: "74-alola", how: { lvl: 25 } },
  "76-alola": { from: "75-alola", how: { trade: true } },
  "89-alola": { from: "88-alola", how: { lvl: 38 } },
  "103-alola": { from: "102", how: { item: "Pierre Plante", note: "à Alola" } },
  "105-alola": { from: "104", how: { lvl: 28, note: "la nuit, à Alola" } },
  // Formes de Kanto : même évolution, mais dans l'Ultra-Dimension.
  "26": { from: "25", how: { item: "Pierre Foudre", note: ULTRA } },
  "103": { from: "102", how: { item: "Pierre Plante", note: ULTRA } },
  "105": { from: "104", how: { lvl: 28, note: ULTRA } }
};
const PLACE_EVOS: Record<FormKey, Evolution> = {
  "462": { from: "82", how: { note: BLUSH } },
  "476": { from: "299", how: { note: BLUSH } },
  "738": { from: "737", how: { note: BLUSH } },
  "470": { from: "133", how: { note: "monte d’un niveau près du Rocher Mousse (Jungle Sombrefeuille)" } },
  "471": { from: "133", how: { note: "monte d’un niveau près du Rocher Glacé (Mont Lanakila)" } },
  "740": { from: "739", how: { note: "monte d’un niveau au Mont Lanakila" } },
  "745": { from: "744", how: { lvl: 25, note: "forme Midi le jour, forme Minuit la nuit (forme Crépuscule : Rocabot Tempo Perso, entre 17 h et 18 h)" } }
};
const TRADE_EVOS: Record<FormKey, Evolution> = {
  "186": { from: "61", how: { trade: true, item: "Roche Royale", note: tradeItem("Roche Royale") } },
  "199": { from: "79", how: { trade: true, item: "Roche Royale", note: tradeItem("Roche Royale") } },
  "208": { from: "95", how: { trade: true, item: "Peau Métal", note: tradeItem("Peau Métal") } },
  "212": { from: "123", how: { trade: true, item: "Peau Métal", note: tradeItem("Peau Métal") } },
  "230": { from: "117", how: { trade: true, item: "Écaille Draco", note: tradeItem("Écaille Draco") } },
  "233": { from: "137", how: { trade: true, item: "Améliorator", note: tradeItem("Améliorator") } },
  "350": { from: "349", how: { trade: true, item: "Bel’Écaille", note: tradeItem("Bel’Écaille") } },
  "367": { from: "366", how: { trade: true, item: "Dent Océan", note: tradeItem("Dent Océan") } },
  "368": { from: "366", how: { trade: true, item: "Écaille Océan", note: tradeItem("Écaille Océan") } },
  "464": { from: "112", how: { trade: true, item: "Protecteur", note: tradeItem("Protecteur") } },
  "466": { from: "125", how: { trade: true, item: "Électriseur", note: tradeItem("Électriseur") } },
  "467": { from: "126", how: { trade: true, item: "Magmariseur", note: tradeItem("Magmariseur") } },
  "474": { from: "233", how: { trade: true, item: "CD Douteux", note: tradeItem("CD Douteux") } },
  "477": { from: "356", how: { trade: true, item: "Tissu Fauche", note: tradeItem("Tissu Fauche") } },
  "683": { from: "682", how: { trade: true, item: "Sachet Senteur", note: tradeItem("Sachet Senteur") } },
  "685": { from: "684", how: { trade: true, item: "Chantibonbon", note: tradeItem("Chantibonbon") } }
};

/* --------------------------------------------------------------------------
 * 3. Jalons (ordre de l'histoire). Pas de CS : les Poké Montures (Bipeur
 *    Poké Monture) font le travail. Les épreuves débloquent les îles.
 * ------------------------------------------------------------------------ */
const MILESTONES: Milestone[] = [
  { id:"depart",  label:"Starter reçu (Route 1)",                              hint:"Route 1, Lili’i, Ekaeka, Routes 2 et 3, Grotte Verdoyante", where:"route-1" },
  { id:"altheo",  label:"Épreuve de la Grotte Verdoyante",                     hint:"Puis le Grand Défi de Lili’i", where:"grotte-verdoyante" },
  { id:"hala",    label:"Grand Défi de Pectorius (Lili’i) + Bipeur",           hint:"Tauros brise les rochers ; bateau pour Akala (Ho’ohale) ; Pension du Ranch Ohana", where:"lilii" },
  { id:"lana",    label:"Épreuve de Néphie (Colline Clapotis) : Lokhlass + Canne", hint:"Lokhlass nage (surf) ; la Canne pêche aux tas de rochers et aux remous", where:"colline-clapotis" },
  { id:"kiawe",   label:"Épreuve de Kiawe (Parc Volcanique) : Dracaufeu",      hint:"Dracaufeu vole vers les lieux déjà visités ; Poké Loisir (Mohn, Route 7) ; Route 8, Jungle Sombrefeuille", where:"parc-volcanique" },
  { id:"barbara", label:"Épreuve de Barbara (Jungle Sombrefeuille)",          hint:"Tunnel Taupiqueur, Route 9, Konikoni, Colline Memento, Côte Reculée", where:"jungle" },
  { id:"alyxia",  label:"Grand Défi d’Alyxia (Ruines de l’Éveil)",             hint:"Paradis Æther, puis bateau pour Ula-Ula (Malié)", where:"ruines-eveil" },
  { id:"chrys",   label:"Épreuve du Mont Hokulani (Observatoire)",             hint:"Routes 11 et 12, Côte Sauvage", where:"mont-hokulani" },
  { id:"bourrinos", label:"Bourrinos (Route 12)",                     hint:"Terrains rocheux : Route 12, Désert Haina, Mont Ardent", where:"route-12" },
  { id:"margie",  label:"Épreuve de Margie (Bradley Prix abandonné)",          hint:"Routes 14 à 17, Jardin d’Ula-Ula, Kokohio", where:"bradley-prix" },
  { id:"sharpedo", label:"Sharpedo (Route 15)",                        hint:"Brise les rochers dans l’eau : Route 8, Route 15, Mer de Mele-Mele, Grotte de la Plage", where:"route-15" },
  { id:"danh",    label:"Grand Défi de Danh (Kokohio)",                        hint:"Paradis Æther (histoire), puis Poni", where:"kokohio" },
  { id:"poni",    label:"Arrivée à Poni (Village Flottant)",                   hint:"Prairie de Poni, Vieille Route (Mackogneur pousse les blocs), Récif de Poni, Ruines de l’Au-Delà, Île Noadkoko", where:"village-flottant" },
  { id:"canyon",  label:"Grand Canyon de Poni et Autel",                       hint:"Ultra-Mégalopole et Necrozma (histoire)", where:"canyon" },
  { id:"ultra",   label:"Ultra-Mégalopole (Ultra-Necrozma vaincu) : Ultra-Exploration",  hint:"Avant la Ligue : Ultra-Brèches (légendaires, Ultra-Chimères) depuis l’Autel ; Éthernite (Ultra-Mégalopole)", where:"ultra-megalopole" },
  { id:"ligue",   label:"Maître de la Ligue (Mont Lanakila)",                  hint:"Tokorico & co., Zygarde, Solgaleo / Lunala, Type:0, Necrozma, Cosmog, Forêt et Plaine de Poni, Arbre de Combat", where:"ligue" },
  { id:"rocket",  label:"Team Rainbow Rocket vaincue (Paradis Æther)",          hint:"Porygon (Maison Æther), CD Douteux (Saubohne)", where:"paradis-aether" }
];

/* --------------------------------------------------------------------------
 * 4. Zones. Quatre îles (une carte chacune) et l'Ultra-Dimension.
 *    `areas` = lieux PokéAPI ; `extra` = dons, échanges, fixes (à la main).
 * ------------------------------------------------------------------------ */
interface ZoneDef extends Omit<Zone, 'enc'> { areas: string[]; extra?: (v: V) => Encounter[] }
const fossil = (v: V): Encounter[] => (v === 'us'
  ? [[N(408), 'fossile', null, 'Fossile Crâne'], [N(564), 'fossile', null, 'Fossile Couvercle'], [N(138), 'fossile', null, 'Nautile'], [N(347), 'fossile', null, 'Fossile Griffe'], [N(696), 'fossile', null, 'Fossile Mâchoire']]
  : [[N(410), 'fossile', null, 'Fossile Armure'], [N(566), 'fossile', null, 'Fossile Plume'], [N(140), 'fossile', null, 'Dôme'], [N(345), 'fossile', null, 'Fossile Racine'], [N(698), 'fossile', null, 'Fossile Nageoire']])
  .map(e => [e[0], e[1], e[2], `${e[3]} : boutique de fossiles de Konikoni (7 000 ₽), à ranimer au Centre de Restauration de la Route 8`] as Encounter);
const totem = (k: string, n: number, v: 'us' | 'um' | 'both'): [string, number, 'us' | 'um' | 'both'] => [k, n, v];
const TOTEMS = [totem('735', 20, 'us'), totem('20-alola', 20, 'um'), totem('105-alola', 40, 'us'), totem('752', 40, 'um'), totem('754', 50, 'us'), totem('758', 50, 'um'),
  totem('738', 70, 'us'), totem('777', 70, 'um'), totem('778', 80, 'both'), totem('743', 100, 'us'), totem('784', 100, 'um')];

/* ----- Ultra-Brèches : 4 couleurs de Pokémon sauvages + légendaires,
 *       brèches blanches pour les Ultra-Chimères. ---------------------------- */
const WORLDS: { id: string; name: string; area: string; x: number; y: number; lp: 'r' | 'l' | 't' | 'b'; info: string }[] = [
  { id:"breche-bleue", name:"Ultra-Brèche bleue (cascade)", area:"ultra-space-wilds-waterfall", x:220, y:220, lp:"t", info:"Brèche bleue : monde de la cascade." },
  { id:"breche-rouge", name:"Ultra-Brèche rouge (falaise)", area:"ultra-space-wilds-cliff", x:780, y:220, lp:"t", info:"Brèche rouge : monde de la falaise." },
  { id:"breche-verte", name:"Ultra-Brèche verte (plaine)", area:"ultra-space-wilds-crag", x:220, y:640, lp:"b", info:"Brèche verte : monde de la plaine." },
  { id:"breche-jaune", name:"Ultra-Brèche jaune (caverne)", area:"ultra-space-wilds-cave", x:780, y:640, lp:"b", info:"Brèche jaune : monde de la caverne." }
];
const UB_WORLDS: { id: string; name: string; area: string; x: number; y: number }[] = [
  { id:"ultra-abysse", name:"Ultra-Abysses", area:"ultra-space-ultra-deep-sea", x:400, y:120 },
  { id:"ultra-jungle", name:"Ultra-Jungle", area:"ultra-space-ultra-jungle", x:600, y:120 },
  { id:"ultra-desert", name:"Ultra-Désert", area:"ultra-space-ultra-desert", x:920, y:420 },
  { id:"ultra-centrale", name:"Ultra-Centrale", area:"ultra-space-ultra-plant", x:80, y:420 },
  { id:"ultra-cratere", name:"Ultra-Vallée", area:"ultra-space-ultra-crater", x:400, y:760 },
  { id:"ultra-foret", name:"Ultra-Forêt", area:"ultra-space-ultra-forest", x:600, y:760 },
  { id:"ultra-ruines", name:"Ultra-Gratte-Ciel", area:"ultra-space-ultra-ruin", x:500, y:620 }
];
/** Légendaires des brèches qui demandent deux autres légendaires dans l'équipe. */
const NEEDS: Record<number, string> = { 245: 'Raikou et Entei', 384: 'Kyogre et Groudon', 487: 'Dialga et Palkia', 645: 'Boréas et Fulguris', 646: 'Reshiram et Zekrom' };
const LEGENDARY = new Set([144,145,146,150,243,244,245,249,250,377,378,379,380,381,382,383,384,480,481,482,483,484,485,486,487,488,638,639,640,641,642,643,644,645,646,716,717]);
const ZONE_DEFS: ZoneDef[] = [
  /* ---------------- Mele-Mele ---------------- */
  { id:"route-1", name:"Route 1", kind:"route", req:"depart", map:"melemele", lp:"r", x:640, y:560,
    areas:["alola-route-1-west","alola-route-1-east","alola-route-1-south","alola-route-1-hauoli-outskirts","alola-route-1-trainers-school"],
    extra: () => [[N(722),"cadeau",null,"Starter (un seul au choix), offert par le Pr Euphorbe",[],"starter"],
                  [N(725),"cadeau",null,"Starter (un seul au choix), offert par le Pr Euphorbe",[],"starter"],
                  [N(728),"cadeau",null,"Starter (un seul au choix), offert par le Pr Euphorbe",[],"starter"],
                  [N(92),"fixe",null,"École des Dresseurs, la nuit : les 7 mystères (après le Grand Défi de Pectorius, parle au garçon de la plage, puis à la fillette au Baudrive à l’entrée et choisis le mystère). N° 4, l’escalier sans fin (1er étage, coins sud-ouest, nord-ouest, sud-est, nord-est), niv. 19, jamais chromatique",["hala"]],
                  [N(425),"fixe",null,"École des Dresseurs, la nuit : les 7 mystères (après le Grand Défi de Pectorius). N° 5, le journal maudit : lis le journal du 2e étage, niv. 19, jamais chromatique",["hala"]]],
    info:"De ta maison (sud-est) à Lili’i (nord) ; l’École des Dresseurs ; le faubourg d’Ekaeka à l’ouest." },
  { id:"lilii", name:"Lili’i", kind:"ville", req:"depart", map:"melemele", lp:"r", x:600, y:300, areas:[], info:"Grand Défi de Pectorius ; il te remet le Bipeur Poké Monture (Tauros)." },
  { id:"mahalo", name:"Sentier de Mahalo", kind:"route", req:"depart", map:"melemele", lp:"r", x:690, y:215, areas:[],
    extra: v => [[v === 'us' ? N(791) : N(792),"fixe",null,"Après la Ligue (et Gladio au Mont Lanakila) : Lilie t’attend au pont avec Nebula, niv. 60",["ligue"]]] },
  { id:"ruines-conflit", name:"Ruines du Conflit", kind:"grotte", req:"depart", map:"melemele", lp:"r", x:790, y:140, areas:[],
    extra: () => [[N(785),"fixe",null,"Statue de l’autel, après la Ligue, niv. 60",["ligue"]]] },
  { id:"ekaeka", name:"Ekaeka", kind:"ville", req:"depart", map:"melemele", lp:"b", x:400, y:580,
    areas:["hauoli-city-main","hauoli-city-shopping-district","hauoli-city-beachfront"],
    extra: () => [[N(760),"fixe",null,"Centre Commercial, vers la fin d’Akala (en repassant par Ekaeka) : la Topdresseuse devant la scène et son défilé de cosplay, niv. 28",["alyxia"]],
                  [N(97),"fixe",null,"Poste de police, vers la fin d’Akala : aide Althéo à trouver le voleur de sa Pépite parmi trois Hypnomade, niv. 29",["alyxia"]],
                  [N(801),"cadeau",null,"Code QR de Magearna (Europe ; « Codes QR » dans Ma partie), scanné une fois Maître de la Ligue : le livreur de la boutique « Antique et Chic » du Centre Commercial le remet, niv. 50. Marche sans Internet, ne périme pas",["ligue"]]],
    info:"Port (bateau pour Akala) ; centre commercial ; plage." },
  { id:"route-2", name:"Route 2", kind:"route", req:"depart", map:"melemele", lp:"l", x:300, y:430, areas:["alola-route-2-main","alola-route-2-north","alola-route-2-south"],
    extra: () => [[N(701),"echange",null,"Tu donnes un Piafabec : une fillette au Centre Pokémon",[],undefined,N(21)]] },
  { id:"cimetiere", name:"Cimetière d’Ekaeka", kind:"route", req:"depart", map:"melemele", lp:"l", x:210, y:480, areas:["hauoli-cemetery-area"] },
  { id:"champ-baies", name:"Champ de Baies d’Alola", kind:"route", req:"depart", map:"melemele", lp:"t", x:380, y:360, areas:["alola-berry-fields-area"] },
  { id:"grotte-verdoyante", name:"Grotte Verdoyante", kind:"grotte", req:"depart", map:"melemele", lp:"t", x:440, y:290, areas:["verdant-cavern-trial-site"] },
  { id:"route-3", name:"Route 3", kind:"route", req:"altheo", map:"melemele", lp:"l", x:250, y:270, areas:["alola-route-3-main","alola-route-3-north","alola-route-3-south"] },
  { id:"jardin-melemele", name:"Jardin de Mele-Mele", kind:"route", req:"altheo", map:"melemele", lp:"t", x:330, y:150, areas:["melemele-meadow-area"] },
  { id:"grotte-verlamer", name:"Grotte Verlamer", kind:"grotte", req:"altheo", map:"melemele", lp:"b", x:210, y:150, areas:["seaward-cave-area"] },
  { id:"baie-kalae", name:"Baie de Kala’e", kind:"mer", req:"altheo", map:"melemele", lp:"b", x:110, y:190, areas:["kalae-bay-area"] },
  { id:"colline-dicarat", name:"Colline Dicarat", kind:"grotte", req:"depart", map:"melemele", lp:"r", x:770, y:430, areas:["ten-carat-hill-inside","ten-carat-hill-farthest-hollow"],
    info:"Le Creux du fond (au bout de la colline) se rejoint avec Tauros (rochers)." },
  { id:"mer-melemele", name:"Mer de Mele-Mele", kind:"mer", req:"lana", map:"melemele", lp:"b", x:560, y:760, areas:["melemele-sea-area"] },
  { id:"poke-loisir", name:"Poké Loisir", kind:"mer", req:"kiawe", map:"melemele", lp:"l", x:900, y:700, areas:[],
    extra: v => pelagoVisitors(v),
    info:"Ouvert après l’épreuve de Kiawe (Mohn t’attend sur la Route 7), puis depuis n’importe quel PC. Île des visiteurs : des Pokémon sauvages viennent s’y installer (plus nombreux à chaque île atteinte, puis après la Ligue) ; l’île aux trésors donne des pierres d’évolution." },

  /* ---------------- Akala ---------------- */
  { id:"hoohale", name:"Ho’ohale", kind:"ville", req:"hala", map:"akala", lp:"t", x:470, y:170, areas:[],
    extra: () => [[N(25),"cadeau",null,"Bats les quatre records de Surf Démanta, puis parle au monsieur de l’Association de Surf : Pikachu qui connaît Surf, niv. 40",["hala"]]],
    info:"Port ; bâtiment de Game Freak : le directeur du jeu donne le Charme Chroma quand les 400 Pokémon du Pokédex d’Alola sont capturés (pas Magearna, Marshadow ni Zeraora) ; Charme Ovale." },
  { id:"plage-hoohale", name:"Plage d’Ho’ohale", kind:"route", req:"hala", map:"akala", lp:"l", x:360, y:120, areas:[],
    extra: v => TOTEMS.filter(t => t[2] === 'both' || t[2] === v).map(([k, n]) => [N(k),"cadeau",null,`Taille Dominant : Samson Chen te l’offre à ${n} Autocollants Dominants (cachés dans Alola)`,[]] as Encounter) },
  { id:"route-4", name:"Route 4", kind:"route", req:"hala", map:"akala", lp:"r", x:480, y:280, areas:["alola-route-4-area"] },
  { id:"ohana", name:"Ohana", kind:"ville", req:"hala", map:"akala", lp:"r", x:450, y:370, areas:["paniola-town-area"] },
  { id:"ranch-ohana", name:"Ranch Ohana", kind:"route", req:"hala", map:"akala", lp:"l", x:330, y:340, areas:["paniola-ranch-area"],
    extra: () => [[N(133),"cadeau",null,"Œuf offert à ta première visite de la Pension (il éclot en Évoli)"]],
    info:"Pension (élevage) ; Mastouffe (Poké Monture qui flaire les objets cachés)." },
  { id:"route-5", name:"Route 5", kind:"route", req:"hala", map:"akala", lp:"l", x:340, y:470, areas:["alola-route-5-area"],
    extra: () => [[N(714),"echange",null,"Tu donnes un Ponchiot : un garçon au Centre Pokémon",[],undefined,N(506)]] },
  { id:"colline-clapotis", name:"Colline Clapotis", kind:"route", req:"hala", map:"akala", lp:"l", x:190, y:470, areas:["brooklet-hill-main","brooklet-hill-north","brooklet-hill-south","brooklet-hill-totems-den"] },
  { id:"route-6", name:"Route 6", kind:"route", req:"lana", map:"akala", lp:"r", x:590, y:360, areas:["alola-route-6-north","alola-route-6-south"] },
  { id:"plage-hano", name:"Plage Hano-Hano", kind:"route", req:"lana", map:"akala", lp:"r", x:730, y:290, areas:["hano-beach-area"] },
  { id:"rue-dome-royal", name:"Rue du Dôme Royal", kind:"ville", req:"lana", map:"akala", lp:"r", x:640, y:460, areas:["royal-avenue-area"],
    extra: () => [[N(339),"echange",null,"Tu donnes un Tentacool : le chef du restaurant",[],undefined,N(72)]] },
  { id:"route-7", name:"Route 7", kind:"route", req:"lana", map:"akala", lp:"b", x:540, y:560, areas:["alola-route-7-area"] },
  { id:"parc-volcanique", name:"Parc Volcanique", kind:"route", req:"lana", map:"akala", lp:"l", x:420, y:560, areas:["wela-volcano-park-area"] },
  { id:"route-8", name:"Route 8", kind:"route", req:"kiawe", map:"akala", lp:"r", x:660, y:610, areas:["alola-route-8-main","alola-route-8-fossil-restoration-center"],
    extra: () => [[N(24),"echange",null,"Tu donnes un Piclairon : une randonneuse au Centre Pokémon",[],undefined,N(732)],
                  [N(767),"fixe",null,"Sovkipou s’enfuit : coince-le sur la côte rocheuse après avoir battu le dresseur de la route (il revient aussi au Récif de Poni)"]],
    info:"Centre de Restauration des fossiles (les fossiles s’achètent à Konikoni)." },
  { id:"jungle", name:"Jungle Sombrefeuille", kind:"route", req:"kiawe", map:"akala", lp:"r", x:780, y:510, areas:["lush-jungle-east-cave","lush-jungle-north","lush-jungle-south","lush-jungle-west"],
    info:"Rocher Mousse : Évoli y évolue en Phyllali." },
  { id:"tunnel-taupiqueur", name:"Tunnel Taupiqueur", kind:"grotte", req:"barbara", map:"akala", lp:"l", x:860, y:620, areas:["digletts-tunnel-area"] },
  { id:"route-9", name:"Route 9", kind:"route", req:"barbara", map:"akala", lp:"b", x:770, y:720, areas:["alola-route-9-main"] },
  { id:"konikoni", name:"Konikoni", kind:"ville", req:"barbara", map:"akala", lp:"b", x:650, y:730, areas:["konikoni-city-area"],
    extra: v => [...fossil(v), [N(132),"fixe",null,"Des Métamorph déguisés en passants (en ville et au poste de police de la Route 9)"]],
    info:"Bijouterie : Pierres Feu, Foudre, Eau et Plante (3 000 ₽) ; boutique de fossiles." },
  { id:"colline-memento", name:"Colline Memento", kind:"route", req:"barbara", map:"akala", lp:"b", x:540, y:770, areas:["memorial-hill-area"] },
  { id:"cote-reculee", name:"Côte Reculée d’Akala", kind:"route", req:"barbara", map:"akala", lp:"l", x:880, y:760, areas:["akala-outskirts-area"] },
  { id:"ruines-eveil", name:"Ruines de l’Éveil", kind:"grotte", req:"barbara", map:"akala", lp:"t", x:930, y:670, areas:[],
    extra: () => [[N(786),"fixe",null,"Statue de l’autel, après la Ligue, niv. 60",["ligue"]]] },
  { id:"paradis-aether", name:"Paradis Æther", kind:"ville", req:"alyxia", map:"akala", lp:"r", x:120, y:690, areas:[],
    info:"Île artificielle entre Mele-Mele et Akala. Après la Team Rainbow Rocket : CD Douteux (bats Saubohne)." },

  /* ---------------- Ula-Ula ---------------- */
  { id:"malie", name:"Malié", kind:"ville", req:"alyxia", map:"ulaula", lp:"l", x:170, y:470, areas:["malie-city-outer-cape"],
    info:"Port ; Centre Culturel (après le Grand Défi de Danh : Pierre Éclat dans Ultra-Soleil, Pierre Nuit dans Ultra-Lune, 3 000 ₽) ; arène de Malié (Ryuki : Écaille Draco)." },
  { id:"parc-malie", name:"Parc de Malié", kind:"route", req:"alyxia", map:"ulaula", lp:"b", x:250, y:560, areas:["malie-garden-area"] },
  { id:"route-10", name:"Route 10", kind:"route", req:"alyxia", map:"ulaula", lp:"l", x:210, y:330, areas:["alola-route-10-area"] },
  { id:"mont-hokulani", name:"Mont Hokulani", kind:"route", req:"alyxia", map:"ulaula", lp:"r", x:250, y:160, areas:["mount-hokulani-main","mount-hokulani-east","mount-hokulani-west"] },
  { id:"route-11", name:"Route 11", kind:"route", req:"chrys", map:"ulaula", lp:"t", x:330, y:420, areas:["alola-route-11-area"] },
  { id:"route-12", name:"Route 12", kind:"route", req:"chrys", map:"ulaula", lp:"t", x:480, y:390, areas:["alola-route-12-area"] },
  { id:"mont-ardent", name:"Mont Ardent", kind:"route", req:"bourrinos", map:"ulaula", lp:"l", x:470, y:280, areas:["blush-mountain-area"],
    info:"Champ magnétique : Magnéton, Tarinor et Lucanon y évoluent en montant d’un niveau." },
  { id:"cote-sauvage", name:"Côte Sauvage", kind:"route", req:"chrys", map:"ulaula", lp:"t", x:560, y:300, areas:["secluded-shore-area"] },
  { id:"route-13", name:"Route 13", kind:"route", req:"bourrinos", map:"ulaula", lp:"b", x:650, y:450, areas:["alola-route-13-area"] },
  { id:"desert-haina", name:"Désert Haina", kind:"route", req:"bourrinos", map:"ulaula", lp:"b", x:790, y:470, areas:["haina-desert-area"] },
  { id:"ruines-essor", name:"Ruines de l’Essor", kind:"grotte", req:"bourrinos", map:"ulaula", lp:"l", x:880, y:400, areas:[],
    extra: () => [[N(787),"fixe",null,"Statue de l’autel, après la Ligue, niv. 60",["ligue"]]] },
  { id:"village-toko", name:"Village Toko", kind:"ville", req:"bourrinos", map:"ulaula", lp:"r", x:680, y:330, areas:["tapu-village-area"],
    extra: () => [[N(709),"echange",null,"Tu donnes un Brocélôme (il évolue en Desséliande) : un montagnard au Centre Pokémon",[],undefined,N(708)]] },
  { id:"route-14", name:"Route 14", kind:"route", req:"bourrinos", map:"ulaula", lp:"b", x:740, y:640, areas:["alola-route-14-area"] },
  { id:"bradley-prix", name:"Bradley Prix (abandonné)", kind:"grotte", req:"bourrinos", map:"ulaula", lp:"l", x:870, y:660, areas:["thrifty-megamart-abandoned-site"] },
  { id:"tunnel-perce-mont", name:"Tunnel Perce-Mont", kind:"grotte", req:"bourrinos", map:"ulaula", lp:"r", x:750, y:550, areas:["dividing-peak-tunnel-area"] },
  { id:"route-15", name:"Route 15", kind:"route", req:"bourrinos", map:"ulaula", lp:"b", x:600, y:700, areas:["alola-route-15-main"],
    extra: () => [[N(137),"cadeau",null,"Maison Æther : un employé t’offre Porygon après la Team Rainbow Rocket, niv. 30",["rocket"]]] },
  { id:"route-16", name:"Route 16", kind:"route", req:"margie", map:"ulaula", lp:"b", x:470, y:700, areas:["alola-route-16-main","alola-route-16-east","alola-route-16-west"],
    extra: () => [[N(718),"cadeau",null,"Caravane Æther : bats Dexio après la Ligue (et après avoir capturé le Zygarde de la Caverne Coda)",["ligue"]]] },
  { id:"jardin-ulaula", name:"Jardin d’Ula-Ula", kind:"route", req:"margie", map:"ulaula", lp:"l", x:360, y:640, areas:["ulaula-meadow-area"] },
  { id:"lac-halo", name:"Lac du Halo Solaire / Lunaire", kind:"route", req:"ligue", map:"ulaula", lp:"r", x:300, y:740, areas:[],
    extra: v => [[N(789),"cadeau",null,`Après la Ligue : à l’Autel ${v === 'us' ? 'du Soleil, la nuit, avec Solgaleo' : 'de la Lune, le jour, avec Lunala'} dans l’équipe, passe dans le Monde Inversé, puis va au Lac du Halo ${v === 'us' ? 'Solaire' : 'Lunaire'} (par le Jardin d’Ula-Ula) : Cosmog te rejoint`]] },
  { id:"route-17", name:"Route 17", kind:"route", req:"margie", map:"ulaula", lp:"r", x:400, y:520, areas:["alola-route-17-northeast","alola-route-17-west"] },
  { id:"kokohio", name:"Kokohio", kind:"ville", req:"margie", map:"ulaula", lp:"l", x:350, y:470, areas:[],
    info:"Repaire de la Team Skull ; Manoir Chelou. Pierre Glace au sol." },
  { id:"lanakila", name:"Mont Lanakila", kind:"grotte", req:"poni", map:"ulaula", lp:"r", x:650, y:170, areas:["mount-lanakila-base","mount-lanakila-cave","mount-lanakila-outside"],
    extra: () => [[N(800),"fixe",null,"Au sommet, après la Ligue, niv. 65",["ligue"]]],
    info:"Rocher Glacé : Évoli y évolue en Givrali ; Crabagarre y évolue en Crabominable." },
  { id:"ligue", name:"Ligue Pokémon", kind:"ville", req:"canyon", map:"ulaula", lp:"t", x:650, y:70, areas:[] },

  /* ---------------- Poni ---------------- */
  { id:"village-flottant", name:"Village Flottant", kind:"ville", req:"poni", map:"poni", lp:"b", x:760, y:670, areas:["seafolk-village-main"],
    extra: () => [[N(142),"cadeau",null,"La Topdresseuse du bateau-Hyporoi te le donne, niv. 40"],
                  [N(422),"echange",null,"Tu donnes un Granbull : une vétérane au nord-est (Sancoki Mer Occident, la seule du jeu)",[],undefined,N(210)]] },
  { id:"prairie-poni", name:"Prairie de Poni", kind:"route", req:"poni", map:"poni", lp:"r", x:680, y:560, areas:["poni-wilds-area"] },
  { id:"vieille-route", name:"Vieille Route", kind:"route", req:"poni", map:"poni", lp:"r", x:600, y:460, areas:["ancient-poni-path-area"],
    extra: () => [[N(772),"cadeau",null,"Après la Ligue, Vicky (Fondation Æther) te le remet de la part de Gladio (avec les ROM), niv. 40",["ligue"]]],
    info:"Une vieille dame de la Vieille Route te confie Mackogneur (pousse les blocs)." },
  { id:"recif-poni", name:"Récif de Poni", kind:"route", req:"poni", map:"poni", lp:"b", x:500, y:560, areas:["poni-breaker-coast-area"] },
  { id:"ruines-au-dela", name:"Ruines de l’Au-Delà", kind:"grotte", req:"poni", map:"poni", lp:"b", x:390, y:610, areas:[],
    extra: () => [[N(788),"fixe",null,"Statue de l’autel, après la Ligue, niv. 60",["ligue"]]] },
  { id:"ile-noadkoko", name:"Île Noadkoko", kind:"route", req:"poni", map:"poni", lp:"b", x:880, y:330, areas:["exeggutor-island-area"] },
  { id:"canyon", name:"Grand Canyon de Poni", kind:"grotte", req:"poni", map:"poni", lp:"r", x:580, y:280, areas:["vast-poni-canyon-inside","vast-poni-canyon-northwest","vast-poni-canyon-outside"] },
  { id:"autel", name:"Autel du Soleil / de la Lune", kind:"ville", req:"canyon", map:"poni", lp:"t", x:580, y:110, areas:[] },
  { id:"foret-poni", name:"Forêt de Poni", kind:"route", req:"ligue", map:"poni", lp:"l", x:420, y:440, areas:["poni-grove-area"],
    extra: v => [[v === 'us' ? N(806) : N(805),"fixe",null,"Après la Ligue et la quête de l’Ultra-Commando (Bête Ball), niv. 65",["ligue"]]] },
  { id:"plaine-poni", name:"Plaine de Poni", kind:"route", req:"ligue", map:"poni", lp:"r", x:350, y:320, areas:["poni-plains-center","poni-plains-east","poni-plains-north","poni-plains-west"] },
  { id:"jardin-poni", name:"Jardin de Poni", kind:"route", req:"ligue", map:"poni", lp:"b", x:220, y:330, areas:["poni-meadow-area"] },
  { id:"caverne-coda", name:"Caverne Coda", kind:"grotte", req:"ligue", map:"poni", lp:"t", x:200, y:200, areas:["resolution-cave-area"],
    extra: () => [[N(718),"fixe",null,"Au fond de la caverne, après la Ligue, niv. 60"]] },
  { id:"cote-poni", name:"Côte de Poni", kind:"route", req:"ligue", map:"poni", lp:"b", x:280, y:520, areas:[] },
  { id:"chemin-defi", name:"Chemin du Défi", kind:"route", req:"ligue", map:"poni", lp:"l", x:170, y:450, areas:["poni-gauntlet-area"],
    extra: () => [[N(128),"echange",null,"Tu donnes un Chelours : un loubard vers la fin du chemin",[],undefined,N(760)]] },
  { id:"arbre-combat", name:"Arbre de Combat", kind:"ville", req:"ligue", map:"poni", lp:"t", x:120, y:330, areas:[],
    info:"Points Combat (PCo) : objets d’évolution par échange (Roche Royale, Écaille Draco, Améliorator…)." },

  /* ---------------- Ultra-Dimension ---------------- */
  { id:"ultra-megalopole", name:"Ultra-Mégalopole", kind:"ville", req:"ultra", map:"ultra", lp:"b", x:500, y:430, areas:[],
    extra: () => [[N(803),"cadeau",null,"L’Ultra-Commando te l’offre après Ultra-Necrozma (tu peux revenir le chercher), niv. 40"]] },
  ...wormholes()
];

function wormholes(): ZoneDef[] {
  const enc = (area: string, v: V): Encounter[] => {
    const seen = new Set<number>();
    const out: Encounter[] = [];
    for (const [a, n, , m, ver] of OTHERS) {
      if (a !== area || m !== 'static' || ver !== v || seen.has(n)) continue;
      seen.add(n);
      if (LEGENDARY.has(n)) {
        const need = NEEDS[n] ? ` ; il faut ${NEEDS[n]} dans l’équipe` : '';
        out.push([N(n), 'fixe', null, `Légendaire des brèches de cette couleur, niv. 60 : au hasard, plus souvent dans les brèches à anneaux (va loin) ; une seule fois${need}`]);
      } else out.push([N(n), 'breche', 20, 'Au hasard parmi les 5 Pokémon de ce monde ; ressors et repars pour en changer']);
    }
    return out;
  };
  return [
    ...WORLDS.map(w => ({ id: w.id, name: w.name, kind: 'route' as const, req: 'ultra', map: 'ultra', lp: w.lp, x: w.x, y: w.y, areas: [], extra: (v: V) => enc(w.area, v), info: `${w.info} Ultra-Exploration (Solgaleo / Lunala) de n’importe où dehors.` })),
    ...UB_WORLDS.map(w => ({ id: w.id, name: w.name, kind: 'route' as const, req: 'ultra', map: 'ultra', lp: 'b' as const, x: w.x, y: w.y, areas: [],
      extra: (v: V) => enc(w.area, v).map(e => [e[0], 'breche', 30, 'Ultra-Chimère, niv. 60 : brèche blanche ; elle revient à chaque visite'] as Encounter),
      info: 'Brèche blanche (au hasard) : un monde par Ultra-Chimère. Les Bêtes Balls se trouvent aux Autels et à la Forêt de Poni.' }))
  ];
}

/** Visiteurs de Poké Loisir : plus nombreux à chaque île atteinte, puis après la Ligue. */
function pelagoVisitors(v: V): Encounter[] {
  const STAGE: Record<string, [string, string]> = {
    'poke-pelago-ulaula-island-reached': ['alyxia', 'dès Ula-Ula'],
    'poke-pelago-poni-island-reached': ['poni', 'dès Poni'],
    'poke-pelago-elite-four-defeated': ['ligue', 'après la Ligue']
  };
  const best = new Map<number, [string, string]>();
  const order = Object.keys(STAGE);
  for (const [a, n, , m, ver] of OTHERS) {
    if (!STAGE[a] || m !== 'gift' || ver !== v) continue;
    const cur = best.get(n);
    if (!cur || order.indexOf(a) < order.indexOf(cur[0])) best.set(n, [a, '']);
  }
  return [...best.entries()].map(([n, [a]]) => [N(n), 'plage', null, `Visiteur de l’île (au hasard, ${STAGE[a][1]})`, [STAGE[a][0]]] as Encounter);
}

/* --------------------------------------------------------------------------
 * 5. Passages. Bateaux entre les îles ; Dracaufeu vole ensuite partout.
 * ------------------------------------------------------------------------ */
const ULTRA_DOORS = ['ekaeka', 'hoohale', 'malie', 'village-flottant'];
const LINKS: Link[] = [
  // Mele-Mele
  { a:"route-1", b:"lilii" }, { a:"lilii", b:"mahalo" }, { a:"mahalo", b:"ruines-conflit" }, { a:"route-1", b:"ekaeka" },
  { a:"route-1", b:"colline-dicarat" }, { a:"ekaeka", b:"route-2" }, { a:"route-2", b:"cimetiere" }, { a:"route-2", b:"champ-baies" },
  { a:"route-2", b:"grotte-verdoyante" }, { a:"route-2", b:"route-3" }, { a:"route-3", b:"jardin-melemele" },
  { a:"jardin-melemele", b:"grotte-verlamer" }, { a:"grotte-verlamer", b:"baie-kalae" },
  { a:"route-1", b:"mer-melemele", via:"surf" }, { a:"ekaeka", b:"poke-loisir", via:"descente", note:"Depuis n’importe quel PC" },
  // Mele-Mele ↔ Akala ↔ Ula-Ula ↔ Poni
  { a:"ekaeka", b:"hoohale", via:"boat", req:["hala"], note:"Bateau d’Ekaeka (puis Surf Démanta d’une plage à l’autre)" },
  { a:"hoohale", b:"paradis-aether", via:"boat", req:["alyxia"], note:"Bateau de la Fondation Æther" },
  { a:"hoohale", b:"malie", via:"boat", req:["alyxia"], note:"Bateau d’Ho’ohale" },
  { a:"malie", b:"village-flottant", via:"boat", req:["poni"], note:"Bateau (après le Grand Défi de Danh)" },
  // Akala
  { a:"hoohale", b:"plage-hoohale" }, { a:"hoohale", b:"route-4" }, { a:"route-4", b:"ohana" }, { a:"ohana", b:"ranch-ohana" },
  { a:"ranch-ohana", b:"route-5" }, { a:"route-5", b:"colline-clapotis" }, { a:"hoohale", b:"route-6" }, { a:"route-6", b:"plage-hano" },
  { a:"route-6", b:"rue-dome-royal" }, { a:"rue-dome-royal", b:"route-7" }, { a:"route-7", b:"parc-volcanique" },
  { a:"route-7", b:"route-8" }, { a:"route-8", b:"jungle" }, { a:"jungle", b:"tunnel-taupiqueur" },
  { a:"tunnel-taupiqueur", b:"route-9" }, { a:"route-9", b:"konikoni" }, { a:"konikoni", b:"colline-memento" },
  { a:"konikoni", b:"cote-reculee" }, { a:"cote-reculee", b:"ruines-eveil" },
  // Ula-Ula
  { a:"malie", b:"parc-malie" }, { a:"malie", b:"route-10" }, { a:"route-10", b:"mont-hokulani" }, { a:"malie", b:"route-11" },
  { a:"route-11", b:"route-12" }, { a:"route-12", b:"mont-ardent", req:["bourrinos"] }, { a:"route-12", b:"cote-sauvage" },
  { a:"route-12", b:"route-13", req:["bourrinos"], note:"Terrain rocheux (Bourrinos)" }, { a:"route-13", b:"desert-haina" },
  { a:"desert-haina", b:"ruines-essor" }, { a:"route-13", b:"village-toko" }, { a:"village-toko", b:"lanakila" },
  { a:"lanakila", b:"ligue", req:["canyon"] }, { a:"route-13", b:"tunnel-perce-mont" }, { a:"tunnel-perce-mont", b:"route-14" },
  { a:"route-14", b:"bradley-prix" }, { a:"route-14", b:"route-15" }, { a:"route-15", b:"route-16" },
  { a:"route-16", b:"jardin-ulaula" }, { a:"jardin-ulaula", b:"lac-halo" }, { a:"jardin-ulaula", b:"route-17" }, { a:"route-17", b:"kokohio" },
  // Poni
  { a:"village-flottant", b:"prairie-poni" }, { a:"prairie-poni", b:"vieille-route" }, { a:"vieille-route", b:"recif-poni" },
  { a:"recif-poni", b:"ruines-au-dela" }, { a:"vieille-route", b:"canyon" }, { a:"canyon", b:"autel" },
  { a:"prairie-poni", b:"ile-noadkoko", via:"surf" }, { a:"recif-poni", b:"foret-poni", req:["ligue"] }, { a:"foret-poni", b:"plaine-poni" },
  { a:"plaine-poni", b:"jardin-poni" }, { a:"jardin-poni", b:"caverne-coda", note:"Terrain rocheux (Bourrinos)" },
  { a:"plaine-poni", b:"cote-poni" }, { a:"cote-poni", b:"chemin-defi" }, { a:"chemin-defi", b:"arbre-combat" },
  // Ultra-Dimension
  ...ULTRA_DOORS.map(t => ({ a: t, b: 'ultra-megalopole', via: 'descente' as const, req: ['ultra'], note: 'Ultra-Exploration (Solgaleo / Lunala), de n’importe où dehors' })),
  ...[...WORLDS, ...UB_WORLDS].map(w => ({ a: 'ultra-megalopole', b: w.id, via: 'tunnel' as const, note: 'Ultra-Exploration : la couleur de la brèche choisit le monde' }))
];

const ACCESS_TEXT: Record<string, string> = {
  depart:"Starter reçu", "altheo":"Épreuve de la Grotte Verdoyante", hala:"Grand Défi de Pectorius (Bipeur, Akala)",
  lana:"Lokhlass et la Canne (Néphie)", kiawe:"Dracaufeu (Kiawe)", barbara:"Épreuve de Barbara", alyxia:"Grand Défi d’Alyxia (Ula-Ula)",
  chrys:"Épreuve du Mont Hokulani", bourrinos:"Bourrinos (terrains rocheux)", margie:"Épreuve de Margie", sharpedo:"Sharpedo",
  danh:"Grand Défi de Danh", poni:"Arrivée à Poni", canyon:"Grand Canyon de Poni", ultra:"Ultra-Exploration", ligue:"Maître de la Ligue",
  rocket:"Team Rainbow Rocket vaincue"
};
const ZONE_ACCESS_TEXT: Record<string, Record<string, string>> = {
  "poke-loisir": { kiawe: "Poké Loisir (après l’épreuve de Kiawe, depuis un PC)" },
  "lac-halo": { ligue: "Après la Ligue, avec Solgaleo / Lunala (Monde Inversé)" }
};

/* --------------------------------------------------------------------------
 * 6. Cas particuliers, pierres et objets d'évolution.
 * ------------------------------------------------------------------------ */
const SPECIAL: Record<FormKey, string> = {
  "802": "Marshadow : distribution de 2017 (code), terminée ; le service en ligne de la 3DS est fermé depuis avril 2024. Il n’est pas demandé pour le Charme Chroma.",
  "807": "Zeraora : distribution de 2018 (code), terminée ; le service en ligne de la 3DS est fermé depuis avril 2024. Il n’est pas demandé pour le Charme Chroma."
};
const KONI = 'Bijouterie de Konikoni (3 000 ₽)';
const PELAGO = 'Poké Loisir : île aux trésors (fouilles)';
const SHOP = 'Centre Culturel de Malié (un garçon du marché aux puces, 3 000 ₽, après le Grand Défi de Danh) ; ';
const stones = (v: V): Record<string, Stone> => ({
  "Pierre Feu":    { price:3000, req:"barbara", free:`Tunnel Taupiqueur (au sol) ; ${PELAGO}`, spots:[{ zone:"tunnel-taupiqueur", note:"au sol" }] },
  "Pierre Eau":    { price:3000, req:"barbara", free:`Route 8 (au sol) ; ${PELAGO}`, spots:[{ zone:"route-8", note:"au sol" }] },
  "Pierre Foudre": { price:3000, req:"barbara", free:`Route 9 (au sol) ; Ultra-Centrale ; ${PELAGO}`, spots:[{ zone:"route-9", note:"au sol" },{ zone:"ultra-centrale", note:"au sol, à chaque visite" }] },
  "Pierre Plante": { price:3000, req:"barbara", free:PELAGO, spots:[] },
  "Pierre Lune":   { price:null, req:"bourrinos", free:`Route 13 et Désert Haina (au sol) ; ${PELAGO} ; talent Ramassage ; tenue par des Mélofée sauvages`, spots:[{ zone:"route-13", note:"au sol" },{ zone:"desert-haina", note:"au sol" }] },
  "Pierre Soleil": { price:null, req:"bourrinos", free:`Mont Ardent et Désert Haina (au sol) ; ${PELAGO} ; talent Ramassage`, spots:[{ zone:"mont-ardent", note:"au sol" },{ zone:"desert-haina", note:"au sol" }] },
  "Pierre Glace":  { price:null, req:"margie", free:`Kokohio (au sol) ; ${PELAGO}`, spots:[{ zone:"kokohio", note:"au sol" }] },
  "Pierre Nuit":   { price:null, req:v === 'um' ? "danh" : "poni", free:`${v === 'um' ? SHOP : ''}Prairie de Poni (au sol, sur la butte près de l’entrée du Village Flottant) ; ${PELAGO}`,
    spots:[...(v === 'um' ? [{ zone:"malie", note:"Centre Culturel, 3 000 ₽ (après Danh)" }] : []), { zone:"prairie-poni", note:"au sol, sur la butte près du Village Flottant" }] },
  "Pierre Éclat":  { price:null, req:v === 'us' ? "danh" : "poni", free:`${v === 'us' ? SHOP : ''}Vieille Route (au sol, à gauche avant l’entrée du Grand Canyon) ; ${PELAGO}`,
    spots:[...(v === 'us' ? [{ zone:"malie", note:"Centre Culturel, 3 000 ₽ (après Danh)" }] : []), { zone:"vieille-route", note:"au sol, avant l’entrée du Grand Canyon" }] },
  "Pierre Aube":   { price:null, req:"kiawe", free:PELAGO, spots:[] },
  "Pierre Ovale":  { price:null, req:"kiawe", free:`${PELAGO} ; tenue par des Ptiravi sauvages`, spots:[] },
  "Griffe Rasoir": { price:null, req:"bourrinos", free:"Village Toko (au sol) ; tenue par des Bébécaille / Écaïd / Ékaïser sauvages", spots:[{ zone:"village-toko", note:"au sol" }] },
  "Croc Rasoir":   { price:null, req:"lana", free:"tenu par des Denticrisse sauvages (Larcin)", spots:[] },
  "Roche Royale":  { price:null, req:"depart", free:ITEM_WHERE["Roche Royale"], spots:[{ zone:"route-1", note:"au sol" }] },
  "Peau Métal":    { price:null, req:"ligue", free:ITEM_WHERE["Peau Métal"], spots:[{ zone:"chemin-defi", note:"au sol" }] },
  "Écaille Draco": { price:null, req:"alyxia", free:ITEM_WHERE["Écaille Draco"], spots:[{ zone:"malie", note:"bats Ryuki, à l’arène" }] },
  "Améliorator":   { price:null, req:"bourrinos", free:ITEM_WHERE["Améliorator"], spots:[{ zone:"route-15", note:"Maison Æther" }] },
  "CD Douteux":    { price:null, req:"rocket", free:ITEM_WHERE["CD Douteux"], spots:[{ zone:"paradis-aether", note:"bats Saubohne, après la Team Rainbow Rocket" }] },
  "Protecteur":    { price:null, req:"hala", free:ITEM_WHERE["Protecteur"], spots:[{ zone:"ohana", note:"en ville" }] },
  "Électriseur":   { price:null, req:"poni", free:ITEM_WHERE["Électriseur"], spots:[{ zone:"village-flottant", note:"au village" }] },
  "Magmariseur":   { price:null, req:"poni", free:ITEM_WHERE["Magmariseur"], spots:[{ zone:"village-flottant", note:"au village" }] },
  "Tissu Fauche":  { price:null, req:"alyxia", free:ITEM_WHERE["Tissu Fauche"], spots:[{ zone:"malie", note:"un enfant au Centre Pokémon" }] },
  "Sachet Senteur":{ price:null, req:"ligue", free:ITEM_WHERE["Sachet Senteur"], spots:[{ zone:"konikoni", note:"la sœur de Barbara, au restaurant" }] },
  "Chantibonbon":  { price:null, req:"ligue", free:ITEM_WHERE["Chantibonbon"], spots:[{ zone:"konikoni", note:"la sœur de Barbara, au restaurant" }] },
  "Dent Océan":    { price:null, req:"ligue", free:ITEM_WHERE["Dent Océan"], spots:[{ zone:"konikoni", note:"après la Ligue" }] },
  "Écaille Océan": { price:null, req:"ligue", free:ITEM_WHERE["Écaille Océan"], spots:[{ zone:"konikoni", note:"Néphie, après la Ligue" }] },
  "Bel’Écaille":   { price:null, req:"altheo", free:ITEM_WHERE["Bel’Écaille"], spots:[{ zone:"baie-kalae", note:"au sol" }] }
});

/* --------------------------------------------------------------------------
 * 7. Rencontres sauvages (PokéAPI) et assemblage par version.
 * ------------------------------------------------------------------------ */
const MODES: Record<string, EncMode> = { sol:'sol', eau:'eau', canne:'canne', remous:'canne', sos:'sos', 'sos-remous':'sos', scan:'scan', baie:'baie' };
/** Scanner des Îles : jour de la semaine (Serebii). */
const SCAN_DAY: Record<number, string> = {
  4:'dimanche', 7:'lundi', 95:'mardi', 116:'mercredi', 664:'jeudi', 1:'vendredi', 607:'samedi',
  280:'dimanche', 363:'lundi', 256:'mardi', 679:'mercredi', 15:'jeudi', 253:'vendredi', 259:'samedi',
  111:'dimanche', 220:'lundi', 394:'mardi', 388:'mercredi', 18:'jeudi', 391:'vendredi', 610:'samedi',
  604:'dimanche', 306:'lundi', 479:'mardi', 542:'mercredi', 652:'jeudi', 658:'vendredi', 655:'samedi'
};

/** PokéAPI range sous « remous » (bubbling-spots) aussi les EMBUSCADES d'Alola :
 *  herbe qui bouge, nuage de poussière, ombre d'oiseau, arbre qui tremble,
 *  trou de Taupiqueur. On ne garde « pêche dans les remous » que pour les
 *  Pokémon d'eau (et Minidraco, Sinistrail) d'une zone où l'on pêche. */
const FISHED = new Set([147, 781]);
const isFish = (n: number) => FISHED.has(n) || typesOf(String(n)).includes('eau');

function wildEncounters(areas: string[], v: V): Encounter[] {
  const best = new Map<string, { k: FormKey; m: EncMode; rate: number; lv: [number, number]; remous: boolean; plain: boolean; sosRemous: boolean; ambush: boolean; walk: boolean }>();
  for (const a of areas) {
    for (const [n, f, m0, us, um, lo, hi] of AREAS[a] || []) {
      const ambush = (m0 === 'remous' || m0 === 'sos-remous') && !isFish(n);
      const m = ambush ? (m0 === 'remous' ? 'sol' : 'sos') : MODES[m0];
      const rate = v === 'us' ? us : um;
      if (!m || !rate) continue;
      const k = keyOfRow(n, f);
      const id = `${k}|${m}`;
      const cur = best.get(id) || { k, m, rate: 0, lv: [99, 0] as [number, number], remous: false, plain: false, sosRemous: false, ambush: false, walk: false };
      cur.rate = Math.max(cur.rate, rate);
      cur.lv = [Math.min(cur.lv[0], lo), Math.max(cur.lv[1], hi)];
      if (ambush && m0 === 'remous') cur.ambush = true;
      else if (m0 === 'remous') cur.remous = true;
      if (m0 === 'canne') cur.plain = true;
      if (m0 === 'sol' || m0 === 'sos') cur.walk = true;
      if (m0 === 'sos-remous' && !ambush) cur.sosRemous = true;
      best.set(id, cur);
    }
  }
  return [...best.values()].map(b => {
    const bits = [b.lv[0] === b.lv[1] ? `niv. ${b.lv[0]}` : `niv. ${b.lv[0]}-${b.lv[1]}`];
    if (b.m === 'canne' && b.remous && !b.plain) bits.push('seulement dans les remous (bulles)');
    else if (b.m === 'canne' && b.remous) bits.push('plus souvent dans les remous');
    if (b.ambush && !b.walk) bits.push('seulement en embuscade : herbe qui bouge, nuage de poussière, ombre au sol ou arbre qui tremble');
    else if (b.ambush) bits.push('aussi en embuscade (herbe qui bouge, poussière, ombre)');
    if (b.m === 'sos') bits.push(b.sosRemous ? 'appelé à l’aide par un Pokémon pêché dans les remous' : 'appelé à l’aide par un Pokémon de la zone (affaiblis-le, il appelle)');
    if (b.m === 'scan') {
      const n = Number.parseInt(b.k, 10);
      bits.push(`Scanner des Îles, le ${SCAN_DAY[n] || '?'} seulement : 100 points de codes QR (10 codes : « Codes QR » dans Ma partie), sur l’île, puis 1 h pour le trouver`);
    }
    return [nameOf(b.k), b.m, b.m === 'scan' ? 5 : b.rate, bits.join(' · '), []] as Encounter;
  });
}

const BASE_KEYS = new Set(MAIN);
/** Zones assemblées pour une version. */
function zonesFor(v: V): Zone[] {
  return ZONE_DEFS.map(({ areas, extra, ...z }) => ({ ...z, enc: [...wildEncounters(areas, v), ...(extra ? extra(v) : [])] }));
}
/** Tout ce que le jeu offre (deux versions), évolutions et bébés compris → groupe « en plus ». */
function extraKeys(): FormKey[] {
  const found = new Set<FormKey>();
  for (const v of ['us', 'um'] as V[]) for (const z of zonesFor(v)) for (const e of z.enc) {
    const k = keyByName(e[0]);
    if (k) found.add(k);
  }
  const evosAll = { ...(evos as Record<FormKey, Evolution>), ...ALOLA_EVOS, ...PLACE_EVOS, ...TRADE_EVOS };
  ['26', '103', '105'].forEach(k => found.add(k));
  for (let pass = 0; pass < 4; pass++) {
    for (const [to, e] of Object.entries(evosAll)) {
      if (ALOLA_FORM.has(Number(to)) && !to.includes('-') && !['26', '103', '105'].includes(to)) continue;
      if (found.has(e.from)) found.add(to);   // évolution
      if (found.has(to) && !e.from.includes('-')) found.add(e.from); // bébé / base, par l'œuf
    }
  }
  return [...found].filter(k => !BASE_KEYS.has(k) && !(ALOLA_FORM.has(Number(k)) && !k.includes('-') && !['26', '103', '105'].includes(k)))
    .sort((a, b) => Number.parseInt(a, 10) - Number.parseInt(b, 10));
}
const EXTRA = extraKeys();
const ALL = new Set([...MAIN, ...EXTRA]);

const BASE_EVOS = { ...(evos as Record<FormKey, Evolution>) };
// À Alola, ces espèces évoluent en forme d'Alola (gérées à part).
for (const k of ['20', '26', '28', '38', '51', '53', '75', '76', '89', '103', '105']) delete BASE_EVOS[k];
for (const [to, e] of Object.entries(BASE_EVOS)) if (!ALL.has(to) || !ALL.has(e.from)) delete BASE_EVOS[to];
const EVOLUTIONS: Record<FormKey, Evolution> = Object.fromEntries(Object.entries({ ...BASE_EVOS, ...ALOLA_EVOS, ...PLACE_EVOS, ...TRADE_EVOS })
  .filter(([to, e]) => ALL.has(to) && ALL.has(e.from)));

/** Exclusivités : formes trouvables dans une version et pas dans l'autre. */
function exclusives(): Record<UsumVersion, Set<string>> {
  const has: Record<V, Set<string>> = { us: new Set(), um: new Set() };
  for (const v of ['us', 'um'] as V[]) for (const z of zonesFor(v)) for (const e of z.enc) {
    if (e[1] === 'echange') continue;
    const k = keyByName(e[0]);
    if (k) has[v].add(k);
  }
  return {
    'ultra-soleil': new Set([...has.um].filter(n => !has.us.has(n))),
    'ultra-lune': new Set([...has.us].filter(n => !has.um.has(n)))
  };
}

const CACHE: Partial<Record<UsumVersion, GameData>> = {};

export function usumData(version: UsumVersion): GameData {
  if (CACHE[version]) return CACHE[version]!;
  const v: V = version === 'ultra-soleil' ? 'us' : 'um';
  const title = version === 'ultra-soleil' ? 'Ultra-Soleil' : 'Ultra-Lune';
  const other = version === 'ultra-soleil' ? 'Ultra-Lune' : 'Ultra-Soleil';
  const ZONES = zonesFor(v);
  const AWAY_REASON: Record<FormKey, string> = {};
  exclusives()[version].forEach(k => { AWAY_REASON[k] = `Exclusif ${other}`; });
  ['722', '725', '728'].forEach(k => { AWAY_REASON[k] ||= 'Starter non choisi'; });
  const data: GameData = {
    game: 'usum', version, title,
    SPECIES_KEYS: MAIN, EXTRA_KEYS: EXTRA, mainLabel: 'Alola',
    extra: { label: 'Hors du Pokédex d’Alola', short: 'En plus', hint: 'Scanner des Îles, légendaires des Ultra-Brèches, fossiles, formes de Kanto de Raichu, Noadkoko et Ossatueur…' },
    EVOLUTIONS, MILESTONES, ZONES, LINKS, ACCESS_TEXT, ZONE_ACCESS_TEXT, AWAY_REASON, SPECIAL, STONES: stones(v),
    shop: { zone: 'konikoni', text: KONI },
    MODE_REQ: { eau: ['lana'], canne: ['lana'], breche: ['ultra'] },
    flyMilestone: 'kiawe', surfMilestone: 'lana',
    away: {
      method: 'Avec un ami (échange)', badge: 'Avec un ami', reason: `Pas faisable seul dans ${title}`,
      steps: () => [
        'Échange local avec un ami : Festival Plaza, deux 3DS côte à côte (le service en ligne de la 3DS est fermé depuis avril 2024)',
        `Ou attrape-le dans une sauvegarde ${other} et passe-le par Pokémon Bank : il vient d’Ultra-Soleil / Ultra-Lune, il compte`
      ]
    },
    tradeEvoFriend: true,
    breeding: {
      req: 'hala', zone: 'ranch-ohana', where: 'Pension du Ranch Ohana', regionalEggs: true,
      // Ne pondent pas : légendaires, fabuleux, Ultra-Chimères, Métamorph (parent), Nidorine / Nidoqueen.
      noEgg: ['132','144','145','146','150','151','243','244','245','249','250','251','377','378','379','380','381','382','383','384','385','386',
              '480','481','482','483','484','485','486','487','488','489','490','491','492','493','494','638','639','640','641','642','643','644','645','646','647','648','649',
              '716','717','718','719','720','721','772','773','785','786','787','788','789','790','791','792','793','794','795','796','797','798','799','800',
              '801','802','803','804','805','806','807','30','31']
    },
    tradePlace: z => `à ${z}`,
    maps: [
      { id: 'melemele', name: 'Mele-Mele', terrain: 'melemele' },
      { id: 'akala', name: 'Akala', terrain: 'akala' },
      { id: 'ulaula', name: 'Ula-Ula', terrain: 'ulaula' },
      { id: 'poni', name: 'Poni', terrain: 'poni' },
      { id: 'ultra', name: 'Ultra-Dimension', terrain: 'ultra' }
    ],
    goal: 'living',
    askChoice: ['starter'],
    hunt: false
  };
  CACHE[version] = data;
  return data;
}

/** Pour les tests : le Pokédex d'Alola (403, formes d'Alola) et la liste « en plus ». */
export const USUM_MAIN = MAIN_SET;
export const USUM_EXTRA = EXTRA;
