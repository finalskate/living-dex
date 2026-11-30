/* ==========================================================================
 * games/sm/data.ts — Soleil / Lune (3DS, 2016)
 * --------------------------------------------------------------------------
 * Données seulement. `smData(version)` assemble le module lu par le moteur
 * commun, pour l'une ou l'autre version (exclusivités). Même région
 * qu'Ultra-Soleil / Ultra-Lune (mêmes cartes, mêmes positions de zones),
 * mais un Pokédex plus court, pas d'Ultra-Dimension ni d'Ultra-Brèches :
 * les Ultra-Chimères arrivent après la Ligue, avec la mission de Beladonis.
 *
 * Sources (30/11/2026) :
 *   - Herbe, surf, canne (et remous), appels à l'aide (SOS), Scanner des Îles,
 *     arbres à baies, visiteurs de Poké Loisir : PokéAPI (sun, moon),
 *     scripts/fetch-sm.mjs → encounters.gen.json. PokéAPI n'a pas les
 *     moments de la journée pour la 7e génération.
 *   - Évolutions : PokéAPI (scripts/fetch-evos.mjs, fichier d'USUL),
 *     corrigées pour Alola (Mont Ardent, Rocher Mousse, Rocher Glacé, formes
 *     d'Alola). Les formes de Kanto de Raichu, Noadkoko et Ossatueur n'existent
 *     pas dans Soleil / Lune (Bank seulement) : elles ne sont pas listées.
 *   - Dons, échanges, légendaires, Ultra-Chimères, jours du Scanner des Îles,
 *     Poké Montures, objets, boutiques de Konikoni et de Malié : Serebii
 *     (Sun & Moon, Pokéarth Alola). Vérifié par Gemini (30/11/2026) : Cube et
 *     assemblage de Zygarde, Magearna, Type:0, Poké Montures, Mont Lanakila,
 *     Pierre Feu, Protecteur, emplacement des échanges.
 *   - HOME : pas de Pokédex « Soleil / Lune » dans HOME, donc pas de
 *     récompense ; le living dex de ce jeu se fait avec des Pokémon attrapés
 *     (ou éclos) ici puis passés par Pokémon Bank → HOME, sans retour.
 *   - Le service en ligne de la 3DS a fermé le 8 avril 2024 : reste l'échange
 *     local (Festival Plaza, deux consoles côte à côte). Pokémon Bank marche.
 * ========================================================================== */

import gen from './encounters.gen.json';
import evos from '../usum/evolutions.gen.json';
import { nameOf, keyByName, typesOf, type FormKey } from '../../home/forms';
import type { EncMode, Encounter, Evolution, GameData, Link, Milestone, Stone, Zone } from '../types';

export type SmVersion = 'soleil' | 'lune';
/** Colonnes de encounters.gen.json : us = Soleil, um = Lune. */
type V = 'us' | 'um';
/** [n°, forme, méthode, taux Soleil, taux Lune, niv. min, niv. max, conditions] */
type Row = [number, string, string, number, number, number, number, string];
/** [lieu, n°, forme, méthode, version, niveau, conditions] */
type Other = [string, number, string, string, V, number, string];
const AREAS = gen.areas as unknown as Record<string, Row[]>;
const OTHERS = gen.others as unknown as Other[];
const N = (k: number | string) => nameOf(String(k));

/* --------------------------------------------------------------------------
 * 1. Pokédex. Principal : le Pokédex d'Alola de Soleil / Lune (302), formes
 *    d'Alola à la place de l'espèce. En plus : Scanner des Îles, fossiles,
 *    Poké Loisir, avec leurs évolutions et leurs bébés.
 * ------------------------------------------------------------------------ */
const ALOLA_FORM = new Set([19, 20, 26, 27, 28, 37, 38, 50, 51, 52, 53, 74, 75, 76, 88, 89, 103, 105]);
/** À Alola, un Pokémon sauvage qui a une forme d'Alola l'a toujours (PokéAPI note parfois la forme de Kanto par erreur). */
const keyOfRow = (n: number): FormKey => (ALOLA_FORM.has(n) ? `${n}-alola` : String(n));
const MAIN: FormKey[] = (gen.dex as number[]).map(keyOfRow);
const MAIN_SET = new Set(MAIN);

/* --------------------------------------------------------------------------
 * 2. Évolutions.
 * ------------------------------------------------------------------------ */
const PCO = 'Arbre de Combat (32 PCo, après la Ligue)';
const ITEM_WHERE: Record<string, string> = {
  "Roche Royale":  `Route 1 (au sol) ; tenue par des Têtarte, Tartard, Flagadoss, Tarpaud ou Hariyama sauvages ; ${PCO}`,
  "Peau Métal":    "tenue par des Magnéti, Airmure ou Terhal sauvages (pas d’autre source dans Soleil / Lune)",
  "Écaille Draco": `tenue par des Minidraco, Draco ou Dracolosse sauvages ; ${PCO}`,
  "Améliorator":   `Maison Æther (Route 15, au sol) ; ${PCO}`,
  "CD Douteux":    `Paradis Æther (au sol) ; ${PCO}`,
  "Protecteur":    `Ohana : le père de Kiawe te le donne chez lui (à gauche du Centre Pokémon), après la Ligue ; ${PCO}`,
  "Électriseur":   `Village Flottant (au sol) ; tenu par des Élekid / Élektek sauvages ; ${PCO}`,
  "Magmariseur":   `Village Flottant (au sol) ; tenu par des Magby / Magmar sauvages ; ${PCO}`,
  "Tissu Fauche":  `Malié : un enfant au Centre Pokémon ; ${PCO}`,
  "Sachet Senteur":`Konikoni : la sœur de Barbara au restaurant, après la Ligue ; ${PCO}`,
  "Chantibonbon":  `Konikoni : la sœur de Barbara au restaurant, après la Ligue ; ${PCO}`,
  "Dent Océan":    `tenue par des Sharpedo sauvages ; ${PCO}`,
  "Écaille Océan": `tenue par des Loupio ou Relicanth sauvages ; ${PCO}`,
  "Bel’Écaille":   "Île Noadkoko (au sol) ; talent Ramassage"
};
const tradeItem = (item: string) => `échange en tenant l’objet — ${ITEM_WHERE[item]}`;
const BLUSH = 'monte d’un niveau au Mont Ardent (Ula-Ula)';
const ALOLA_EVOS: Record<FormKey, Evolution> = {
  "20-alola": { from: "19-alola", how: { lvl: 20, note: "la nuit" } },
  "26-alola": { from: "25", how: { item: "Pierre Foudre" } },
  "28-alola": { from: "27-alola", how: { item: "Pierre Glace" } },
  "38-alola": { from: "37-alola", how: { item: "Pierre Glace" } },
  "51-alola": { from: "50-alola", how: { lvl: 26 } },
  "53-alola": { from: "52-alola", how: { friend: true } },
  "75-alola": { from: "74-alola", how: { lvl: 25 } },
  "76-alola": { from: "75-alola", how: { trade: true } },
  "89-alola": { from: "88-alola", how: { lvl: 38 } },
  "103-alola": { from: "102", how: { item: "Pierre Plante" } },
  "105-alola": { from: "104", how: { lvl: 28, note: "la nuit" } }
};
const PLACE_EVOS: Record<FormKey, Evolution> = {
  "462": { from: "82", how: { note: BLUSH } },
  "476": { from: "299", how: { note: BLUSH } },
  "738": { from: "737", how: { note: BLUSH } },
  "470": { from: "133", how: { note: "monte d’un niveau près du Rocher Mousse (Jungle Sombrefeuille)" } },
  "471": { from: "133", how: { note: "monte d’un niveau près du Rocher Glacé (Mont Lanakila)" } },
  "740": { from: "739", how: { note: "monte d’un niveau au Mont Lanakila" } },
  "745": { from: "744", how: { lvl: 25, note: "forme Midi le jour, forme Minuit la nuit (heure du jeu : Lune a 12 h de décalage). Pas de forme Crépuscule dans Soleil / Lune" } }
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
 * 3. Jalons (ordre de l'histoire). Pas de CS : les Poké Montures font le
 *    travail. Les épreuves débloquent les îles.
 * ------------------------------------------------------------------------ */
const MILESTONES: Milestone[] = [
  { id:"depart",  label:"Starter reçu (Lili’i)",                               hint:"Route 1, Ekaeka, Routes 2 et 3, Grotte Verdoyante", where:"lilii" },
  { id:"altheo",  label:"Épreuve de la Grotte Verdoyante",                     hint:"Puis le Grand Défi de Lili’i", where:"grotte-verdoyante" },
  { id:"hala",    label:"Grand Défi de Pectorius (Lili’i) + Bipeur",           hint:"Tauros brise les rochers ; bateau pour Akala (Ho’ohale) ; Pension du Ranch Ohana ; Poké Loisir", where:"lilii" },
  { id:"lana",    label:"Épreuve de Néphie (Colline Clapotis) : Lokhlass + Canne", hint:"Lokhlass nage (surf) ; la Canne pêche aux tas de rochers et aux remous", where:"colline-clapotis" },
  { id:"kiawe",   label:"Épreuve de Kiawe (Parc Volcanique) : Dracaufeu",      hint:"Dracaufeu vole vers les lieux déjà visités ; Route 8, Jungle Sombrefeuille", where:"parc-volcanique" },
  { id:"barbara", label:"Épreuve de Barbara (Jungle Sombrefeuille)",          hint:"Tunnel Taupiqueur, Route 9, Konikoni, Colline Memento, Côte Reculée", where:"jungle" },
  { id:"alyxia",  label:"Grand Défi d’Alyxia (Ruines de l’Éveil)",             hint:"Paradis Æther, puis bateau pour Ula-Ula (Malié)", where:"ruines-eveil" },
  { id:"chrys",   label:"Épreuve du Mont Hokulani (Observatoire)",             hint:"Routes 11 et 12, Côte Sauvage", where:"mont-hokulani" },
  { id:"bourrinos", label:"Bourrinos (Route 12, offert par Paulie)",                              hint:"Terrains rocheux : Route 12, Désert Haina, Mont Ardent", where:"route-12" },
  { id:"margie",  label:"Épreuve de Margie (Bradley Prix abandonné)",          hint:"Routes 14 à 17, Jardin d’Ula-Ula, Kokohio", where:"bradley-prix" },
  { id:"sharpedo", label:"Sharpedo (Route 15, offert par Pieris)",             hint:"Après la Maison Æther. Brise les rochers dans l’eau : Route 8, Route 15, Mer de Mele-Mele", where:"route-15" },
  { id:"danh",    label:"Grand Défi de Danh (Kokohio)",                        hint:"Paradis Æther (histoire), puis Poni", where:"kokohio" },
  { id:"poni",    label:"Arrivée à Poni (Village Flottant)",                   hint:"Prairie de Poni, Vieille Route (Mackogneur pousse les blocs), Récif de Poni, Ruines de l’Au-Delà, Île Noadkoko", where:"village-flottant" },
  { id:"canyon",  label:"Grand Canyon de Poni (Grand Défi + épreuve) et Autel", hint:"Solgaleo / Lunala ; Ultra-Dimension (histoire), puis la Ligue", where:"canyon" },
  { id:"ligue",   label:"Maître de la Ligue (Mont Lanakila)",                  hint:"Tokorico & co., Type:0, Cosmog, Forêt et Plaine de Poni, Caverne Coda, Arbre de Combat", where:"ligue" },
  { id:"beladonis", label:"Mission de Beladonis : Ultra-Chimères",             hint:"Après la Ligue : la Police Internationale te confie des Bêtes Balls ; Zéroïd, puis les autres Ultra-Chimères, puis Necrozma", where:"route-8" }
];

/* --------------------------------------------------------------------------
 * 4. Zones. Quatre îles, une carte chacune (positions = celles d'USUL).
 *    `areas` = lieux PokéAPI ; `extra` = dons, échanges, fixes (à la main).
 * ------------------------------------------------------------------------ */
interface ZoneDef extends Omit<Zone, 'enc'> { areas: string[]; extra?: (v: V) => Encounter[] }
const fossil = (v: V): Encounter[] => (v === 'us'
  ? [[N(408), 'fossile', null, 'Fossile Crâne'], [N(564), 'fossile', null, 'Fossile Couvercle']]
  : [[N(410), 'fossile', null, 'Fossile Armure'], [N(566), 'fossile', null, 'Fossile Plume']])
  .map(e => [e[0], e[1], e[2], `${e[3]} : vendeur de fossiles de Konikoni (7 000 ₽), à ranimer au Centre de Restauration de la Route 8`] as Encounter);
const UB = 'Ultra-Chimère, mission de Beladonis (après la Ligue) : il faut une Bête Ball';
const TAPU = (how: string): Encounter[] => [[N(how), 'fixe', null, 'Statue de l’autel, après la Ligue, niv. 60', ['ligue']]];
const ZONE_DEFS: ZoneDef[] = [
  /* ---------------- Mele-Mele ---------------- */
  { id:"route-1", name:"Route 1", kind:"route", req:"depart", map:"melemele", lp:"r", x:640, y:560,
    areas:["alola-route-1-west","alola-route-1-east","alola-route-1-south","alola-route-1-hauoli-outskirts"],
    info:"De ta maison (sud-est) à Lili’i (nord) ; le faubourg d’Ekaeka à l’ouest." },
  { id:"lilii", name:"Lili’i", kind:"ville", req:"depart", map:"melemele", lp:"r", x:600, y:300, areas:[],
    extra: () => [722, 725, 728].map(n => [N(n),"cadeau",null,"Starter (un seul au choix), offert par Pectorius après le pont du Sentier de Mahalo",[],"starter"] as Encounter),
    info:"Grand Défi de Pectorius ; il te remet le Bipeur Poké Monture (Tauros)." },
  { id:"mahalo", name:"Sentier de Mahalo", kind:"route", req:"depart", map:"melemele", lp:"r", x:690, y:215, areas:[] },
  { id:"ruines-conflit", name:"Ruines du Conflit", kind:"grotte", req:"depart", map:"melemele", lp:"r", x:790, y:140, areas:[], extra: () => TAPU('785') },
  { id:"ekaeka", name:"Ekaeka", kind:"ville", req:"depart", map:"melemele", lp:"b", x:400, y:580,
    areas:["hauoli-city-main","hauoli-city-shopping-district"],
    extra: () => [[N(801),"cadeau",null,"Code QR de Magearna (Europe ; « Codes QR » dans Ma partie), scanné une fois Maître de la Ligue : le livreur de la boutique « Antique et Chic » (Centre Commercial, à droite du Centre Pokémon, à l’étage) le remet, niv. 50. Marche sans Internet, ne périme pas ; un code d’une autre région est refusé",["ligue"]]],
    info:"Port (bateau pour Akala) ; centre commercial ; plage. Pierre Aube au sol." },
  { id:"route-2", name:"Route 2", kind:"route", req:"depart", map:"melemele", lp:"l", x:300, y:430, areas:["alola-route-2-main","alola-route-2-north","alola-route-2-south"],
    extra: () => [[N(66),"echange",null,"Tu donnes un Piafabec : au Centre Pokémon (Machoc « MasterSensei », niv. 9)",[],undefined,N(21)]] },
  { id:"cimetiere", name:"Cimetière d’Ekaeka", kind:"route", req:"depart", map:"melemele", lp:"l", x:210, y:480, areas:["hauoli-cemetery-area"] },
  { id:"champ-baies", name:"Champ de Baies d’Alola", kind:"route", req:"depart", map:"melemele", lp:"t", x:380, y:360, areas:["alola-berry-fields-area"] },
  { id:"grotte-verdoyante", name:"Grotte Verdoyante", kind:"grotte", req:"depart", map:"melemele", lp:"t", x:440, y:290, areas:["verdant-cavern-trial-site"],
    extra: v => (v === 'um' ? [[N(795),"fixe",null,`${UB} ; Cancrelove, niv. 60 (4 en tout)`,["beladonis"]]] : []) },
  { id:"route-3", name:"Route 3", kind:"route", req:"altheo", map:"melemele", lp:"l", x:250, y:270, areas:["alola-route-3-main","alola-route-3-north","alola-route-3-south"] },
  { id:"jardin-melemele", name:"Jardin de Mele-Mele", kind:"route", req:"altheo", map:"melemele", lp:"t", x:330, y:150, areas:["melemele-meadow-area"],
    extra: v => (v === 'us' ? [[N(794),"fixe",null,`${UB} ; Mouscoto, niv. 65 (2 en tout)`,["beladonis"]]] : []) },
  { id:"grotte-verlamer", name:"Grotte Verlamer", kind:"grotte", req:"altheo", map:"melemele", lp:"b", x:210, y:150, areas:["seaward-cave-area"] },
  { id:"baie-kalae", name:"Baie de Kala’e", kind:"mer", req:"altheo", map:"melemele", lp:"b", x:110, y:190, areas:["kalae-bay-area"] },
  { id:"colline-dicarat", name:"Colline Dicarat", kind:"grotte", req:"depart", map:"melemele", lp:"r", x:770, y:430, areas:["ten-carat-hill-inside","ten-carat-hill-farthest-hollow"],
    extra: () => [[N(800),"fixe",null,"Creux du fond, après avoir attrapé toutes les Ultra-Chimères (Beladonis te prévient), niv. 75 ; la Bête Ball ne marche pas dessus",["beladonis"]]],
    info:"Le Creux du fond (au bout de la colline) se rejoint avec Tauros (rochers)." },
  { id:"mer-melemele", name:"Mer de Mele-Mele", kind:"mer", req:"lana", map:"melemele", lp:"b", x:560, y:760, areas:["melemele-sea-area"] },
  { id:"poke-loisir", name:"Poké Loisir", kind:"mer", req:"hala", map:"melemele", lp:"l", x:900, y:700, areas:[],
    extra: v => pelagoVisitors(v),
    info:"Depuis n’importe quel PC. Île des visiteurs : des Pokémon sauvages viennent s’y installer (plus nombreux à chaque île atteinte, puis après la Ligue) ; l’île aux trésors donne des pierres d’évolution." },

  /* ---------------- Akala ---------------- */
  { id:"hoohale", name:"Ho’ohale", kind:"ville", req:"hala", map:"akala", lp:"t", x:470, y:170, areas:[],
    info:"Port ; bâtiment de Game Freak (Charme Chroma : Pokédex d’Alola complet ; Charme Ovale)." },
  { id:"route-4", name:"Route 4", kind:"route", req:"hala", map:"akala", lp:"r", x:480, y:280, areas:["alola-route-4-area"] },
  { id:"ohana", name:"Ohana", kind:"ville", req:"hala", map:"akala", lp:"r", x:450, y:370, areas:["paniola-town-area"] },
  { id:"ranch-ohana", name:"Ranch Ohana", kind:"route", req:"hala", map:"akala", lp:"l", x:330, y:340, areas:["paniola-ranch-area"],
    extra: () => [[N(133),"cadeau",null,"Œuf offert à ta première visite de la Pension (il éclot en Évoli)"]],
    info:"Pension (élevage) ; Mastouffe (Poké Monture qui flaire les objets cachés, offerte par Barbara). Pierre Ovale au sol." },
  { id:"route-5", name:"Route 5", kind:"route", req:"hala", map:"akala", lp:"l", x:340, y:470, areas:["alola-route-5-area"],
    extra: () => [[N(761),"echange",null,"Tu donnes un Ponchiot : au Centre Pokémon (Croquine « Bella », niv. 16)",[],undefined,N(506)]] },
  { id:"colline-clapotis", name:"Colline Clapotis", kind:"route", req:"hala", map:"akala", lp:"l", x:190, y:470, areas:["brooklet-hill-main","brooklet-hill-north","brooklet-hill-south","brooklet-hill-totems-den"] },
  { id:"route-6", name:"Route 6", kind:"route", req:"lana", map:"akala", lp:"r", x:590, y:360, areas:["alola-route-6-north","alola-route-6-south"] },
  { id:"plage-hano", name:"Plage Hano-Hano", kind:"route", req:"lana", map:"akala", lp:"r", x:730, y:290, areas:["hano-beach-area"] },
  { id:"rue-dome-royal", name:"Rue du Dôme Royal", kind:"ville", req:"lana", map:"akala", lp:"r", x:640, y:460, areas:["royal-avenue-area"] },
  { id:"route-7", name:"Route 7", kind:"route", req:"lana", map:"akala", lp:"b", x:540, y:560, areas:["alola-route-7-area"] },
  { id:"parc-volcanique", name:"Parc Volcanique", kind:"route", req:"lana", map:"akala", lp:"l", x:420, y:560, areas:["wela-volcano-park-area"],
    extra: () => [[N(793),"fixe",null,`${UB} ; Zéroïd, niv. 55 (la première de la mission)`,["beladonis"]]] },
  { id:"route-8", name:"Route 8", kind:"route", req:"kiawe", map:"akala", lp:"r", x:660, y:610, areas:["alola-route-8-main","alola-route-8-fossil-restoration-center"],
    extra: () => [[N(767),"fixe",null,"Sovkipou s’enfuit : coince-le sur la côte rocheuse (il revient aussi à la Prairie et au Récif de Poni)"]],
    info:"Centre de Restauration des fossiles (les fossiles s’achètent à Konikoni) ; motel où commence la mission de Beladonis. Pierres Eau et Foudre au sol." },
  { id:"jungle", name:"Jungle Sombrefeuille", kind:"route", req:"kiawe", map:"akala", lp:"r", x:780, y:510, areas:["lush-jungle-east-cave","lush-jungle-north","lush-jungle-south","lush-jungle-west","lush-jungle-all-areas"],
    extra: () => [[N(796),"fixe",null,`${UB} ; Câblifère, niv. 65 (2 en tout, ici ou à la Colline Memento)`,["beladonis"]]],
    info:"Rocher Mousse : Évoli y évolue en Phyllali." },
  { id:"tunnel-taupiqueur", name:"Tunnel Taupiqueur", kind:"grotte", req:"barbara", map:"akala", lp:"l", x:860, y:620, areas:["digletts-tunnel-area"],
    extra: () => [[N(793),"fixe",null,`${UB} ; Zéroïd, niv. 55`,["beladonis"]]] },
  { id:"route-9", name:"Route 9", kind:"route", req:"barbara", map:"akala", lp:"b", x:770, y:720, areas:["alola-route-9-main"] },
  { id:"konikoni", name:"Konikoni", kind:"ville", req:"barbara", map:"akala", lp:"b", x:650, y:730, areas:["konikoni-city-area"],
    extra: v => [...fossil(v), [N(61),"echange",null,"Tu donnes une Nosferapti : au Centre Pokémon (Têtarte « Spiralia », niv. 22)",[],undefined,N(41)]],
    info:"Maison d’Alyxia : Pierres Feu, Foudre, Eau et Plante (3 000 ₽) et fossiles (7 000 ₽)." },
  { id:"colline-memento", name:"Colline Memento", kind:"route", req:"barbara", map:"akala", lp:"b", x:540, y:770, areas:["memorial-hill-area"],
    extra: () => [[N(796),"fixe",null,`${UB} ; Câblifère, niv. 65`,["beladonis"]]] },
  { id:"cote-reculee", name:"Côte Reculée d’Akala", kind:"route", req:"barbara", map:"akala", lp:"l", x:880, y:760, areas:["akala-outskirts-area"] },
  { id:"ruines-eveil", name:"Ruines de l’Éveil", kind:"grotte", req:"barbara", map:"akala", lp:"t", x:930, y:670, areas:[], extra: () => TAPU('786') },
  { id:"paradis-aether", name:"Paradis Æther", kind:"ville", req:"alyxia", map:"akala", lp:"r", x:120, y:690, areas:[],
    extra: () => [[N(772),"cadeau",null,"Après la Ligue, Gladio te le confie à la Zone de Conservation (avec les ROM de Silvallié), niv. 40",["ligue"]]],
    info:"Île artificielle entre Mele-Mele et Akala ; on n’y capture rien. CD Douteux au sol." },

  /* ---------------- Ula-Ula ---------------- */
  { id:"malie", name:"Malié", kind:"ville", req:"alyxia", map:"ulaula", lp:"l", x:170, y:470, areas:["malie-city-outer-cape"],
    extra: () => [[N(440),"echange",null,"Tu donnes un Pandespiègle : au restaurant de sushis (Ptiravi « Trocontent », niv. 27)",[],undefined,N(674)]],
    info:"Port ; Centre Culturel (Soleil : Pierre Éclat, Lune : Pierre Nuit, 3 000 ₽)." },
  { id:"parc-malie", name:"Parc de Malié", kind:"route", req:"alyxia", map:"ulaula", lp:"b", x:250, y:560, areas:["malie-garden-area"],
    extra: v => [[v === 'us' ? N(798) : N(797),"fixe",null,v === 'us' ? `${UB} ; Katagami, niv. 60 (4 en tout, ici ou Route 17)` : `${UB} ; Bamboiselle, niv. 65 (2 en tout, ici ou Désert Haina)`,["beladonis"]]] },
  { id:"route-10", name:"Route 10", kind:"route", req:"alyxia", map:"ulaula", lp:"l", x:210, y:330, areas:["alola-route-10-area"] },
  { id:"mont-hokulani", name:"Mont Hokulani", kind:"route", req:"alyxia", map:"ulaula", lp:"r", x:250, y:160, areas:["mount-hokulani-main"] },
  { id:"route-11", name:"Route 11", kind:"route", req:"chrys", map:"ulaula", lp:"t", x:330, y:420, areas:["alola-route-11-area"] },
  { id:"route-12", name:"Route 12", kind:"route", req:"chrys", map:"ulaula", lp:"t", x:480, y:390, areas:["alola-route-12-area"] },
  { id:"mont-ardent", name:"Mont Ardent", kind:"route", req:"bourrinos", map:"ulaula", lp:"l", x:470, y:280, areas:["blush-mountain-area"],
    info:"Champ magnétique : Magnéton, Tarinor et Lucanon y évoluent en montant d’un niveau. Pierre Soleil au sol." },
  { id:"cote-sauvage", name:"Côte Sauvage", kind:"route", req:"chrys", map:"ulaula", lp:"t", x:560, y:300, areas:["secluded-shore-area"] },
  { id:"route-13", name:"Route 13", kind:"route", req:"bourrinos", map:"ulaula", lp:"b", x:650, y:450, areas:["alola-route-13-area"] },
  { id:"desert-haina", name:"Désert Haina", kind:"route", req:"bourrinos", map:"ulaula", lp:"b", x:790, y:470, areas:["haina-desert-area"],
    extra: v => (v === 'um' ? [[N(797),"fixe",null,`${UB} ; Bamboiselle, niv. 65`,["beladonis"]]] : []) },
  { id:"ruines-essor", name:"Ruines de l’Essor", kind:"grotte", req:"bourrinos", map:"ulaula", lp:"l", x:880, y:400, areas:[], extra: () => TAPU('787') },
  { id:"village-toko", name:"Village Toko", kind:"ville", req:"bourrinos", map:"ulaula", lp:"r", x:680, y:330, areas:["tapu-village-area"],
    extra: () => [[N('76-alola'),"echange",null,"Tu donnes un Spectrum : au Centre Pokémon. Tu reçois un Gravalanch d’Alola (« Graboum », niv. 32) qui évolue en Grolem d’Alola à l’échange : les deux s’inscrivent au Pokédex",[],undefined,N(93)]] },
  { id:"route-14", name:"Route 14", kind:"route", req:"bourrinos", map:"ulaula", lp:"b", x:740, y:640, areas:["alola-route-14-area"] },
  { id:"bradley-prix", name:"Bradley Prix (abandonné)", kind:"grotte", req:"bourrinos", map:"ulaula", lp:"l", x:870, y:660, areas:["thrifty-megamart-abandoned-site"] },
  { id:"tunnel-perce-mont", name:"Tunnel Perce-Mont", kind:"grotte", req:"bourrinos", map:"ulaula", lp:"r", x:750, y:550, areas:[] },
  { id:"route-15", name:"Route 15", kind:"route", req:"bourrinos", map:"ulaula", lp:"b", x:600, y:700, areas:["alola-route-15-main"],
    extra: () => [[N(137),"cadeau",null,"Maison Æther : un employé t’offre Porygon après la Ligue, niv. 30",["ligue"]]],
    info:"Maison Æther : Améliorator au sol." },
  { id:"route-16", name:"Route 16", kind:"route", req:"margie", map:"ulaula", lp:"b", x:470, y:700, areas:["alola-route-16-main"],
    extra: () => [[N(718),"cadeau",null,"Base Æther (préfabriqué à droite du Centre Pokémon), dès ta première visite, avant la Ligue : la machine assemble les Cellules et Cœurs du Cube Zygarde (remis par Dexio à Ho’ohale, à ton arrivée sur Akala). Elle prend toujours le plus grand palier : 10 à 49 = Zygarde 10 %, 50 à 99 = Zygarde 50 %, 100 = Zygarde 50 % Rassemblement (il change ensuite de forme avec le Cube). Pour un Zygarde 10 %, assemble avant d’avoir 50 éléments",["sharpedo"]]] },
  { id:"jardin-ulaula", name:"Jardin d’Ula-Ula", kind:"route", req:"margie", map:"ulaula", lp:"l", x:360, y:640, areas:["ulaula-meadow-area"] },
  { id:"lac-halo", name:"Lac du Halo Solaire / Lunaire", kind:"route", req:"ligue", map:"ulaula", lp:"r", x:300, y:740, areas:[],
    extra: v => [[N(789),"cadeau",null,`Après la Ligue : à l’Autel ${v === 'us' ? 'du Soleil, avec Solgaleo' : 'de la Lune, avec Lunala'} dans l’équipe, change le moment de la journée, puis va au Lac du Halo ${v === 'us' ? 'Solaire' : 'Lunaire'} (par le Jardin d’Ula-Ula) : Cosmog te rejoint, niv. 5`]] },
  { id:"route-17", name:"Route 17", kind:"route", req:"margie", map:"ulaula", lp:"r", x:400, y:520, areas:["alola-route-17-northeast","alola-route-17-west","alola-route-17-all-areas"],
    extra: v => (v === 'us' ? [[N(798),"fixe",null,`${UB} ; Katagami, niv. 60`,["beladonis"]]] : []) },
  { id:"kokohio", name:"Kokohio", kind:"ville", req:"margie", map:"ulaula", lp:"l", x:350, y:470, areas:[],
    info:"Repaire de la Team Skull ; Manoir Chelou. Pierre Glace au sol." },
  { id:"lanakila", name:"Mont Lanakila", kind:"grotte", req:"canyon", map:"ulaula", lp:"r", x:650, y:170, areas:["mount-lanakila-cave","mount-lanakila-outside"],
    info:"En travaux jusqu’au retour de l’Ultra-Dimension (après le Grand Canyon de Poni). Rocher Glacé : Évoli y évolue en Givrali ; Crabagarre y évolue en Crabominable." },
  { id:"ligue", name:"Ligue Pokémon", kind:"ville", req:"canyon", map:"ulaula", lp:"t", x:650, y:70, areas:[] },

  /* ---------------- Poni ---------------- */
  { id:"village-flottant", name:"Village Flottant", kind:"ville", req:"poni", map:"poni", lp:"b", x:760, y:670, areas:["seafolk-village-main"],
    extra: () => [[N(142),"cadeau",null,"La Topdresseuse du bateau-Hyporoi te le donne, niv. 40"],
                  [N(762),"echange",null,"Tu donnes un Granbull : dehors, au sud-est du Centre Pokémon (Candine « Miam-Miam », niv. 43)",[],undefined,N(210)]],
    info:"Électriseur et Magmariseur au sol." },
  { id:"prairie-poni", name:"Prairie de Poni", kind:"route", req:"poni", map:"poni", lp:"r", x:680, y:560, areas:["poni-wilds-area"], info:"Pierre Nuit au sol." },
  { id:"vieille-route", name:"Vieille Route", kind:"route", req:"poni", map:"poni", lp:"r", x:600, y:460, areas:["ancient-poni-path-area"],
    info:"La grand-mère de la Vieille Route te confie Mackogneur (pousse les blocs). Pierre Éclat au sol." },
  { id:"recif-poni", name:"Récif de Poni", kind:"route", req:"poni", map:"poni", lp:"b", x:500, y:560, areas:["poni-breaker-coast-area"] },
  { id:"ruines-au-dela", name:"Ruines de l’Au-Delà", kind:"grotte", req:"poni", map:"poni", lp:"b", x:390, y:610, areas:[], extra: () => TAPU('788') },
  { id:"ile-noadkoko", name:"Île Noadkoko", kind:"route", req:"poni", map:"poni", lp:"b", x:880, y:330, areas:["exeggutor-island-area"], info:"Bel’Écaille au sol." },
  { id:"canyon", name:"Grand Canyon de Poni", kind:"grotte", req:"poni", map:"poni", lp:"r", x:580, y:280, areas:["vast-poni-canyon-inside","vast-poni-canyon-northwest","vast-poni-canyon-outside"] },
  { id:"autel", name:"Autel du Soleil / de la Lune", kind:"ville", req:"canyon", map:"poni", lp:"t", x:580, y:110, areas:[],
    extra: v => [[v === 'us' ? N(791) : N(792),"fixe",null,"Dans l’histoire, niv. 55 : tu dois l’attraper pour avancer (s’il est mis K.O., il revient après la Ligue)"]] },
  { id:"foret-poni", name:"Forêt de Poni", kind:"route", req:"ligue", map:"poni", lp:"l", x:420, y:440, areas:["poni-grove-area"] },
  { id:"plaine-poni", name:"Plaine de Poni", kind:"route", req:"ligue", map:"poni", lp:"r", x:350, y:320, areas:["poni-plains-center","poni-plains-east","poni-plains-north","poni-plains-west"] },
  { id:"jardin-poni", name:"Jardin de Poni", kind:"route", req:"ligue", map:"poni", lp:"b", x:220, y:330, areas:["poni-meadow-area"] },
  { id:"caverne-coda", name:"Caverne Coda", kind:"grotte", req:"ligue", map:"poni", lp:"t", x:200, y:200, areas:["resolution-cave-area"],
    extra: () => [[N(799),"fixe",null,`${UB} ; Engloutyran, niv. 70, au sous-sol (la dernière)`,["beladonis"]]] },
  { id:"cote-poni", name:"Côte de Poni", kind:"route", req:"ligue", map:"poni", lp:"b", x:280, y:520, areas:["poni-coast-area"] },
  { id:"chemin-defi", name:"Chemin du Défi", kind:"route", req:"ligue", map:"poni", lp:"l", x:170, y:450, areas:["poni-gauntlet-area"],
    extra: () => [[N(663),"echange",null,"Tu donnes un Chelours : côté ouest du chemin, juste à côté de l’entrée de l’Arbre de Combat (Flambusard « Gérard », niv. 59)",[],undefined,N(760)]] },
  { id:"arbre-combat", name:"Arbre de Combat", kind:"ville", req:"ligue", map:"poni", lp:"t", x:120, y:330, areas:[],
    info:"Points Combat (PCo) : objets d’évolution par échange (Roche Royale, Écaille Draco, Améliorator…)." }
];

/** Visiteurs de Poké Loisir : plus nombreux à chaque île atteinte, puis après la Ligue. */
function pelagoVisitors(v: V): Encounter[] {
  const STAGE: Record<string, [string, string]> = {
    'poke-pelago-ulaula-island-reached': ['alyxia', 'dès Ula-Ula'],
    'poke-pelago-poni-island-reached': ['poni', 'dès Poni'],
    'poke-pelago-elite-four-defeated': ['ligue', 'après la Ligue']
  };
  const best = new Map<number, string>();
  const order = Object.keys(STAGE);
  for (const [a, n, , m, ver] of OTHERS) {
    if (!STAGE[a] || m !== 'gift' || ver !== v) continue;
    const cur = best.get(n);
    if (!cur || order.indexOf(a) < order.indexOf(cur)) best.set(n, a);
  }
  return [...best.entries()].map(([n, a]) => [N(n), 'plage', null, `Visiteur de l’île (au hasard, ${STAGE[a][1]})`, [STAGE[a][0]]] as Encounter);
}

/* --------------------------------------------------------------------------
 * 5. Passages. Bateaux entre les îles ; Dracaufeu vole ensuite partout.
 * ------------------------------------------------------------------------ */
const LINKS: Link[] = [
  // Mele-Mele
  { a:"route-1", b:"lilii" }, { a:"lilii", b:"mahalo" }, { a:"mahalo", b:"ruines-conflit" }, { a:"route-1", b:"ekaeka" },
  { a:"route-1", b:"colline-dicarat" }, { a:"ekaeka", b:"route-2" }, { a:"route-2", b:"cimetiere" }, { a:"route-2", b:"champ-baies" },
  { a:"route-2", b:"grotte-verdoyante" }, { a:"route-2", b:"route-3" }, { a:"route-3", b:"jardin-melemele" },
  { a:"jardin-melemele", b:"grotte-verlamer" }, { a:"grotte-verlamer", b:"baie-kalae" },
  { a:"route-1", b:"mer-melemele", via:"surf" }, { a:"ekaeka", b:"poke-loisir", via:"descente", note:"Depuis n’importe quel PC" },
  // Mele-Mele ↔ Akala ↔ Ula-Ula ↔ Poni
  { a:"ekaeka", b:"hoohale", via:"boat", req:["hala"], note:"Bateau d’Ekaeka" },
  { a:"hoohale", b:"paradis-aether", via:"boat", req:["alyxia"], note:"Bateau de la Fondation Æther" },
  { a:"hoohale", b:"malie", via:"boat", req:["alyxia"], note:"Bateau d’Ho’ohale" },
  { a:"malie", b:"village-flottant", via:"boat", req:["poni"], note:"Bateau (après le Grand Défi de Danh)" },
  // Akala
  { a:"hoohale", b:"route-4" }, { a:"route-4", b:"ohana" }, { a:"ohana", b:"ranch-ohana" },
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
  { a:"plaine-poni", b:"cote-poni" }, { a:"cote-poni", b:"chemin-defi" }, { a:"chemin-defi", b:"arbre-combat" }
];

const ACCESS_TEXT: Record<string, string> = {
  depart:"Starter reçu", altheo:"Épreuve de la Grotte Verdoyante", hala:"Grand Défi de Pectorius (Bipeur, Akala)",
  lana:"Lokhlass et la Canne (Néphie)", kiawe:"Dracaufeu (Kiawe)", barbara:"Épreuve de Barbara", alyxia:"Grand Défi d’Alyxia (Ula-Ula)",
  chrys:"Épreuve du Mont Hokulani", bourrinos:"Bourrinos (terrains rocheux)", margie:"Épreuve de Margie", sharpedo:"Sharpedo",
  danh:"Grand Défi de Danh", poni:"Arrivée à Poni", canyon:"Grand Canyon de Poni", ligue:"Maître de la Ligue",
  beladonis:"Mission de Beladonis (Ultra-Chimères)"
};
const ZONE_ACCESS_TEXT: Record<string, Record<string, string>> = {
  "poke-loisir": { hala: "Poké Loisir (depuis un PC)" },
  "lac-halo": { ligue: "Après la Ligue, avec Solgaleo / Lunala" },
  "lanakila": { canyon: "Travaux finis après le Grand Canyon de Poni et l’Ultra-Dimension" }
};

/* --------------------------------------------------------------------------
 * 6. Cas particuliers, pierres et objets d'évolution.
 * ------------------------------------------------------------------------ */
const SPECIAL: Record<FormKey, string> = {
  "802": "Marshadow : distribution de 2017 (code), terminée ; le service en ligne de la 3DS est fermé depuis avril 2024. Il n’est pas demandé pour le Charme Chroma."
};
const KONI = 'Maison d’Alyxia à Konikoni (3 000 ₽)';
const PELAGO = 'Poké Loisir : île aux trésors (fouilles)';
const stones = (v: V): Record<string, Stone> => ({
  "Pierre Feu":    { price:3000, req:"barbara", free:`Tunnel Taupiqueur (au sol, au nord-ouest, derrière des rochers à briser avec Tauros) ; ${PELAGO}`, spots:[{ zone:"tunnel-taupiqueur", note:"au sol, au nord-ouest, derrière des rochers (Tauros)" }] },
  "Pierre Eau":    { price:3000, req:"barbara", free:`Route 8 (au sol) ; ${PELAGO}`, spots:[{ zone:"route-8", note:"au sol" }] },
  "Pierre Foudre": { price:3000, req:"barbara", free:`Route 8 (au sol) ; ${PELAGO}`, spots:[{ zone:"route-8", note:"au sol" }] },
  "Pierre Plante": { price:3000, req:"barbara", free:PELAGO, spots:[] },
  "Pierre Lune":   { price:null, req:"bourrinos", free:`Route 13 (au sol) ; ${PELAGO} ; talent Ramassage ; tenue par des Mélofée, Rondoudou ou Mélo sauvages`, spots:[{ zone:"route-13", note:"au sol" }] },
  "Pierre Soleil": { price:null, req:"bourrinos", free:`Mont Ardent (au sol) ; ${PELAGO} ; talent Ramassage`, spots:[{ zone:"mont-ardent", note:"au sol" }] },
  "Pierre Glace":  { price:null, req:"margie", free:`Kokohio (au sol) ; ${PELAGO}`, spots:[{ zone:"kokohio", note:"au sol" }] },
  "Pierre Nuit":   { price:null, req:"poni", free:`Prairie de Poni (au sol) ; ${PELAGO}${v === 'um' ? ' ; Centre Culturel de Malié (3 000 ₽)' : ''}`,
    spots:[{ zone:"prairie-poni", note:"au sol" }, ...(v === 'um' ? [{ zone:"malie", note:"Centre Culturel, 3 000 ₽" }] : [])] },
  "Pierre Éclat":  { price:null, req:"poni", free:`Vieille Route (au sol) ; ${PELAGO}${v === 'us' ? ' ; Centre Culturel de Malié (3 000 ₽)' : ''}`,
    spots:[{ zone:"vieille-route", note:"au sol" }, ...(v === 'us' ? [{ zone:"malie", note:"Centre Culturel, 3 000 ₽" }] : [])] },
  "Pierre Aube":   { price:null, req:"depart", free:`Ekaeka (au sol) ; ${PELAGO}`, spots:[{ zone:"ekaeka", note:"au sol" }] },
  "Pierre Ovale":  { price:null, req:"hala", free:`Ranch Ohana (au sol) ; ${PELAGO} ; tenue par des Ptiravi sauvages`, spots:[{ zone:"ranch-ohana", note:"au sol" }] },
  "Griffe Rasoir": { price:null, req:"poni", free:"tenue par des Bébécaille, Écaïd ou Ékaïser sauvages (seulement)", spots:[] },
  "Croc Rasoir":   { price:null, req:"lana", free:"tenu par des Denticrisse sauvages (seulement)", spots:[] },
  "Roche Royale":  { price:null, req:"depart", free:ITEM_WHERE["Roche Royale"], spots:[{ zone:"route-1", note:"au sol" }] },
  "Peau Métal":    { price:null, req:"depart", free:ITEM_WHERE["Peau Métal"], spots:[] },
  "Écaille Draco": { price:null, req:"poni", free:ITEM_WHERE["Écaille Draco"], spots:[] },
  "Améliorator":   { price:null, req:"bourrinos", free:ITEM_WHERE["Améliorator"], spots:[{ zone:"route-15", note:"Maison Æther, au sol" }] },
  "CD Douteux":    { price:null, req:"alyxia", free:ITEM_WHERE["CD Douteux"], spots:[{ zone:"paradis-aether", note:"au sol" }] },
  "Protecteur":    { price:null, req:"ligue", free:ITEM_WHERE["Protecteur"], spots:[{ zone:"ohana", note:"le père de Kiawe, chez lui, après la Ligue" }] },
  "Électriseur":   { price:null, req:"poni", free:ITEM_WHERE["Électriseur"], spots:[{ zone:"village-flottant", note:"au sol" }] },
  "Magmariseur":   { price:null, req:"poni", free:ITEM_WHERE["Magmariseur"], spots:[{ zone:"village-flottant", note:"au sol" }] },
  "Tissu Fauche":  { price:null, req:"alyxia", free:ITEM_WHERE["Tissu Fauche"], spots:[{ zone:"malie", note:"un enfant au Centre Pokémon" }] },
  "Sachet Senteur":{ price:null, req:"ligue", free:ITEM_WHERE["Sachet Senteur"], spots:[{ zone:"konikoni", note:"la sœur de Barbara, au restaurant" }] },
  "Chantibonbon":  { price:null, req:"ligue", free:ITEM_WHERE["Chantibonbon"], spots:[{ zone:"konikoni", note:"la sœur de Barbara, au restaurant" }] },
  "Dent Océan":    { price:null, req:"lana", free:ITEM_WHERE["Dent Océan"], spots:[] },
  "Écaille Océan": { price:null, req:"lana", free:ITEM_WHERE["Écaille Océan"], spots:[] },
  "Bel’Écaille":   { price:null, req:"poni", free:ITEM_WHERE["Bel’Écaille"], spots:[{ zone:"ile-noadkoko", note:"au sol" }] }
});

/* --------------------------------------------------------------------------
 * 7. Rencontres sauvages (PokéAPI) et assemblage par version.
 * ------------------------------------------------------------------------ */
const MODES: Record<string, EncMode> = { sol:'sol', eau:'eau', canne:'canne', remous:'canne', sos:'sos', 'sos-remous':'sos', scan:'scan', baie:'baie' };
/** Scanner des Îles de Soleil / Lune : jour de la semaine (Serebii). */
const SCAN_DAY: Record<number, string> = {
  158:'lundi', 363:'lundi', 220:'lundi', 534:'lundi',
  633:'mardi', 404:'mardi', 578:'mardi', 468:'mardi',
  116:'mercredi', 679:'mercredi', 315:'mercredi', 542:'mercredi',
  599:'jeudi', 543:'jeudi', 397:'jeudi', 497:'jeudi',
  152:'vendredi', 69:'vendredi', 288:'vendredi', 503:'vendredi',
  607:'samedi', 183:'samedi', 610:'samedi', 500:'samedi',
  155:'dimanche', 574:'dimanche', 111:'dimanche', 604:'dimanche'
};

/** PokéAPI range sous « remous » (bubbling-spots) aussi les EMBUSCADES d'Alola :
 *  herbe qui bouge, nuage de poussière, ombre d'oiseau, arbre qui tremble,
 *  trou de Taupiqueur. On ne garde « pêche dans les remous » que pour les
 *  Pokémon d'eau (et Minidraco, Sinistrail). */
const FISHED = new Set([147, 781]);
const isFish = (n: number) => FISHED.has(n) || typesOf(String(n)).includes('eau');

function wildEncounters(areas: string[], v: V): Encounter[] {
  const best = new Map<string, { k: FormKey; m: EncMode; rate: number; lv: [number, number]; remous: boolean; plain: boolean; sosRemous: boolean; ambush: boolean; walk: boolean }>();
  for (const a of areas) {
    for (const [n, , m0, us, um, lo, hi] of AREAS[a] || []) {
      const ambush = (m0 === 'remous' || m0 === 'sos-remous') && !isFish(n);
      const m = ambush ? (m0 === 'remous' ? 'sol' : 'sos') : MODES[m0];
      const rate = v === 'us' ? us : um;
      if (!m || !rate) continue;
      const k = keyOfRow(n);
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

/** Zones assemblées pour une version. */
function zonesFor(v: V): Zone[] {
  return ZONE_DEFS.map(({ areas, extra, ...z }) => ({ ...z, enc: [...wildEncounters(areas, v), ...(extra ? extra(v) : [])] }));
}
/** Les formes de Kanto des espèces qui ont une forme d'Alola n'existent pas ici. */
const kantoOnly = (k: FormKey) => ALOLA_FORM.has(Number(k)) && !k.includes('-');
/** Tout ce que le jeu offre (deux versions), évolutions et bébés compris → groupe « en plus ». */
function extraKeys(): FormKey[] {
  const found = new Set<FormKey>();
  for (const v of ['us', 'um'] as V[]) for (const z of zonesFor(v)) for (const e of z.enc) {
    const k = keyByName(e[0]);
    if (k) found.add(k);
  }
  const evosAll = { ...(evos as Record<FormKey, Evolution>), ...ALOLA_EVOS, ...PLACE_EVOS, ...TRADE_EVOS };
  for (let pass = 0; pass < 4; pass++) {
    for (const [to, e] of Object.entries(evosAll)) {
      if (kantoOnly(to)) continue;
      if (found.has(e.from)) found.add(to);   // évolution
      if (found.has(to) && !e.from.includes('-')) found.add(e.from); // bébé / base, par l'œuf
    }
  }
  return [...found].filter(k => !MAIN_SET.has(k) && !kantoOnly(k))
    .sort((a, b) => Number.parseInt(a, 10) - Number.parseInt(b, 10));
}
const EXTRA = extraKeys();
const ALL = new Set([...MAIN, ...EXTRA]);

const BASE_EVOS = { ...(evos as Record<FormKey, Evolution>) };
// À Alola, ces espèces évoluent en forme d'Alola (gérées à part).
for (const k of ['20', '26', '28', '38', '51', '53', '75', '76', '89', '103', '105']) delete BASE_EVOS[k];
const EVOLUTIONS: Record<FormKey, Evolution> = Object.fromEntries(Object.entries({ ...BASE_EVOS, ...ALOLA_EVOS, ...PLACE_EVOS, ...TRADE_EVOS })
  .filter(([to, e]) => ALL.has(to) && ALL.has(e.from)));

/** Exclusivités : formes trouvables dans une version et pas dans l'autre. */
function exclusives(): Record<SmVersion, Set<string>> {
  const has: Record<V, Set<string>> = { us: new Set(), um: new Set() };
  for (const v of ['us', 'um'] as V[]) for (const z of zonesFor(v)) for (const e of z.enc) {
    if (e[1] === 'echange') continue;
    const k = keyByName(e[0]);
    if (k) has[v].add(k);
  }
  return {
    soleil: new Set([...has.um].filter(n => !has.us.has(n))),
    lune: new Set([...has.us].filter(n => !has.um.has(n)))
  };
}

const CACHE: Partial<Record<SmVersion, GameData>> = {};

export function smData(version: SmVersion): GameData {
  if (CACHE[version]) return CACHE[version]!;
  const v: V = version === 'soleil' ? 'us' : 'um';
  const title = version === 'soleil' ? 'Soleil' : 'Lune';
  const other = version === 'soleil' ? 'Lune' : 'Soleil';
  const ZONES = zonesFor(v);
  const AWAY_REASON: Record<FormKey, string> = {};
  exclusives()[version].forEach(k => { AWAY_REASON[k] = `Exclusif ${other}`; });
  ['722', '725', '728'].forEach(k => { AWAY_REASON[k] ||= 'Starter non choisi'; });
  const data: GameData = {
    game: 'sm', version, title,
    SPECIES_KEYS: MAIN, EXTRA_KEYS: EXTRA, mainLabel: 'Alola',
    extra: { label: 'Hors du Pokédex d’Alola', short: 'En plus', hint: 'Scanner des Îles (starters de Johto et d’Unys…), fossiles, visiteurs de Poké Loisir, et leurs évolutions' },
    EVOLUTIONS, MILESTONES, ZONES, LINKS, ACCESS_TEXT, ZONE_ACCESS_TEXT, AWAY_REASON, SPECIAL, STONES: stones(v),
    shop: { zone: 'konikoni', text: KONI },
    MODE_REQ: { eau: ['lana'], canne: ['lana'] },
    flyMilestone: 'kiawe', surfMilestone: 'lana',
    away: {
      method: 'Avec un ami (échange)', badge: 'Avec un ami', reason: `Pas faisable seul dans ${title}`,
      steps: () => [
        'Échange local avec un ami : Festival Plaza, deux 3DS côte à côte (le service en ligne de la 3DS est fermé depuis avril 2024)',
        `Ou attrape-le dans une sauvegarde ${other} et passe-le par Pokémon Bank : il vient de Soleil / Lune, il compte`
      ]
    },
    tradeEvoFriend: true,
    breeding: {
      req: 'hala', zone: 'ranch-ohana', where: 'Pension du Ranch Ohana', regionalEggs: true,
      // Ne pondent pas : légendaires, fabuleux, Ultra-Chimères, Métamorph (parent), Nidorine / Nidoqueen.
      noEgg: ['132','144','145','146','150','151','243','244','245','249','250','251','377','378','379','380','381','382','383','384','385','386',
              '480','481','482','483','484','485','486','487','488','489','490','491','492','493','494','638','639','640','641','642','643','644','645','646','647','648','649',
              '716','717','718','719','720','721','772','773','785','786','787','788','789','790','791','792','793','794','795','796','797','798','799','800',
              '801','802','30','31']
    },
    tradePlace: z => `à ${z}`,
    maps: [
      { id: 'melemele', name: 'Mele-Mele', terrain: 'melemele' },
      { id: 'akala', name: 'Akala', terrain: 'akala' },
      { id: 'ulaula', name: 'Ula-Ula', terrain: 'ulaula' },
      { id: 'poni', name: 'Poni', terrain: 'poni' }
    ],
    goal: 'living',
    askChoice: ['starter'],
    hunt: false
  };
  CACHE[version] = data;
  return data;
}

/** Pour les tests : le Pokédex d'Alola (302, formes d'Alola) et la liste « en plus ». */
export const SM_MAIN = MAIN_SET;
export const SM_EXTRA = EXTRA;
