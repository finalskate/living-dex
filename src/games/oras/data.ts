/* ==========================================================================
 * games/oras/data.ts — Rubis Oméga / Saphir Alpha (3DS, 2014)
 * --------------------------------------------------------------------------
 * Données seulement. `orasData(version)` assemble le module lu par le moteur
 * commun, pour l'une ou l'autre version (exclusivités). Une seule carte :
 * Hoenn (le continent à l'ouest, la mer et ses îles à l'est).
 *
 * Sources (30/11/2026) :
 *   - Rencontres sauvages (herbe, surf, cannes, Éclate-Roc, hordes, DexNav,
 *     sous l'eau) : Serebii (pokearth/hoenn, pages ROSA) ; Lieux Mirage :
 *     PokéAPI (omega-ruby, alpha-sapphire). scripts/fetch-oras.mjs →
 *     encounters.gen.json. Pokédex de Hoenn : 211 espèces.
 *   - Évolutions : PokéAPI (scripts/fetch-evos.mjs oras
 *     omega-ruby-alpha-sapphire 721), avec les précisions de Hoenn.
 *   - Dons, échanges, légendaires, Lieux Mirage, exclusivités, arènes, CS,
 *     objets : Serebii (Omega Ruby / Alpha Sapphire). Noms de lieux : PokéAPI
 *     (français). Vérifié le 01/12/2026 avec les réponses Gemini, recoupées
 *     avec Serebii (objets des lieux) et Poképédia (échanges internes).
 *   - HOME : pas de Pokédex « ROSA » dans HOME, donc pas de récompense ; le
 *     living dex de ce jeu se fait avec des Pokémon attrapés (ou éclos) ici
 *     puis passés par Pokémon Bank → HOME, sans retour.
 *   - Le service en ligne de la 3DS a fermé le 8 avril 2024 : reste l'échange
 *     local (PSS, deux consoles côte à côte). Pokémon Bank marche.
 * ========================================================================== */

import gen from './encounters.gen.json';
import evos from './evolutions.gen.json';
import { nameOf, keyByName, type FormKey } from '../../home/forms';
import type { EncMode, Encounter, Evolution, GameData, Link, Milestone, Stone, Zone } from '../types';

export type OrasVersion = 'rubis' | 'saphir';
type V = 'r' | 's';
/** [n°, forme, méthode, taux Rubis Oméga, taux Saphir Alpha, niv. min, niv. max, conditions] */
type Row = [number, string, string, number, number, number, number, string];
const AREAS = gen.areas as unknown as Record<string, Row[]>;
const N = (k: number | string) => nameOf(String(k));
const VNAME: Record<V, string> = { r: 'Rubis Oméga', s: 'Saphir Alpha' };

/* --------------------------------------------------------------------------
 * 1. Pokédex. Principal : le Pokédex de Hoenn (211). En plus : DexNav après
 *    le Pokédex national, Lieux Mirage, légendaires, starters des autres
 *    régions, fossiles, et leurs familles.
 * ------------------------------------------------------------------------ */
const MAIN: FormKey[] = (gen.dex as number[]).map(String);
const MAIN_SET = new Set(MAIN);

/* --------------------------------------------------------------------------
 * 2. Évolutions : PokéAPI, avec les précisions de Hoenn.
 * ------------------------------------------------------------------------ */
const RESORT = 'Atoll de Combat, Maison de Combat (PCo, après l’Épisode Delta)';
const ITEM_WHERE: Record<string, string> = {
  "Roche Royale":  "Algatia (un gamin devant chez Pierre Rochard)",
  "Peau Métal":    "New Lavandia (au sol, après le badge de Marc)",
  "Écaille Draco": "Pilier Céleste (au sol)",
  "Améliorator":   RESORT,
  "CD Douteux":    RESORT,
  "Protecteur":    RESORT,
  "Électriseur":   RESORT,
  "Magmariseur":   RESORT,
  "Tissu Fauche":  RESORT,
  "Sachet Senteur":RESORT,
  "Chantibonbon":  RESORT,
  "Dent Océan":    "Grottes Mirage (caché, avec le Cherch’Objet)",
  "Écaille Océan": "Monts Mirage (caché, avec le Cherch’Objet)"
};
const tradeItem = (item: string) => `échange en tenant l’objet — ${ITEM_WHERE[item]}`;
const HOENN_EVOS: Record<FormKey, Evolution> = {
  "350": { from: "349", how: { note: "beauté au maximum (Pokéblocs bleus ou arc-en-ciel), puis monte d’un niveau ; la Bel’Écaille n’existe pas dans ROSA" } },
  "687": { from: "686", how: { lvl: 30, note: "en tenant la 3DS à l’envers pendant la montée de niveau" } },
  "700": { from: "133", how: { friend: true, note: "deux cœurs d’affection (Poké Récré) et une capacité Fée, puis monte d’un niveau" } },
  "706": { from: "705", how: { lvl: 50, note: "sous la pluie dans la nature" } },
  "462": { from: "82", how: { note: "monte d’un niveau à New Lavandia (ouverte après le badge de Marc)" } },
  "476": { from: "299", how: { note: "monte d’un niveau à New Lavandia (ouverte après le badge de Marc)" } },
  "470": { from: "133", how: { note: "monte d’un niveau près du Rocher Mousse (Bois Clémenti, au nord-est, derrière un arbre à Couper)" } },
  "471": { from: "133", how: { note: "monte d’un niveau près du Rocher Glacé (Grotte Tréfonds, tout en bas, à marée basse : 3 h-9 h et 15 h-21 h)" } }
};
const TRADE_EVOS: Record<FormKey, Evolution> = Object.fromEntries(
  Object.entries(evos as Record<FormKey, Evolution>)
    .filter(([, e]) => e.how.trade && e.how.item && ITEM_WHERE[e.how.item])
    .map(([to, e]) => [to, { from: e.from, how: { ...e.how, note: tradeItem(e.how.item!) } }]));

/* --------------------------------------------------------------------------
 * 3. Jalons (ordre de l'histoire).
 * ------------------------------------------------------------------------ */
const MILESTONES: Milestone[] = [
  { id:"depart",   label:"Starter reçu (Route 101)",                            hint:"Rosyères, Routes 102 et 103, Clémenti-Ville, Route 104, Bois Clémenti, Mérouville", where:"route-101" },
  { id:"roxanne",  label:"Badge 1 : Roxanne (Mérouville)",                      hint:"CS Coupe. Route 116, Tunnel Mérazon ; le bateau de M. Marco pour Myokara (Routes 105 à 108 en mer)", where:"merouville" },
  { id:"bastien",  label:"Badge 2 : Bastien (Myokara)",                         hint:"Grotte Granite ; bateau pour Poivressel, Route 110, Lavandia, Route 117 (Pension), Route 118 (côté ouest), Route 111", where:"myokara" },
  { id:"voltere",  label:"Badge 3 : Voltère (Lavandia)",                        hint:"CS Éclate-Roc (oncle de Timmy). Routes 112 à 114, Chemin Ardent, Autéquia, Site Météore, Mont Chimnée, Sentier Sinuroc, Vermilava", where:"lavandia" },
  { id:"adriane",  label:"Badge 4 : Adriane (Vermilava)",                       hint:"Force utilisable ; Lunettes Sable (le rival) : le désert de la Route 111. Retour à Clémenti-Ville", where:"vermilava" },
  { id:"norman",   label:"Badge 5 : Norman (Clémenti-Ville) : Surf",            hint:"CS Surf (le père de Timmy). Toute la mer de l’ouest, Route 118 vers l’est (Super Canne ; Latios / Latias et l’Île du Sud), Route 119, Institut Météo, Cimetronelle", where:"clementi" },
  { id:"alizee",   label:"Badge 6 : Alizée (Cimetronelle) : Vol",               hint:"CS Vol (le rival, Route 119). Routes 120 à 123, Parc Safari, Nénucrique, Mont Mémoria, la planque de la Team, la mer de l’est, Algatia", where:"cimetronelle" },
  { id:"levy",     label:"Badge 7 : Lévy & Tatia (Algatia) : Plongée",          hint:"CS Plongée (Pierre Rochard), Méga Canne. Caverne Fondmer, puis Atalanopolis et la Grotte Origine", where:"algatia" },
  { id:"primal",   label:"Groudon / Kyogre (Grotte Origine) : Flûte Éon",       hint:"Pierre Rochard te donne la Flûte Éon à Atalanopolis : l’envol sur Latios / Latias, les Lieux Mirage, Lavandia Sea, la Grotte Zénith", where:"grotte-origine" },
  { id:"marc",     label:"Badge 8 : Marc (Atalanopolis)",                       hint:"CS Cascade. Éternara, Route Victoire, Ligue Pokémon ; New Lavandia s’ouvre (Voltère)", where:"atalanopolis" },
  { id:"ligue",    label:"Maître de la Ligue",                                  hint:"Pokédex national (DexNav : nouveaux Pokémon), starters de Johto, Épisode Delta (Pilier Céleste)", where:"ligue" },
  { id:"delta",    label:"Épisode Delta terminé (Rayquaza, Deoxys)",            hint:"Starters d’Unys (puis de Sinnoh après une nouvelle victoire à la Ligue), Terhal de Pierre Rochard, Atoll de Combat", where:"pilier-celeste" }
];

/* --------------------------------------------------------------------------
 * 4. Zones (une carte, repère 0-1000 × 20-850 ; continent à l'ouest).
 *    `areas` = lieux Serebii / PokéAPI ; `extra` = dons, échanges, fixes.
 * ------------------------------------------------------------------------ */
interface ZoneDef extends Omit<Zone, 'enc'> { areas: string[]; extra?: (v: V) => Encounter[]; only?: V }
const DEVON = 'à ranimer chez Devon SA (Mérouville)';
const fx = (n: number, note: string, req: string[] = []) => [N(n), 'fixe', null, note, req] as Encounter;
const byV = (v: V, r: number, s: number) => (v === 'r' ? r : s);
const BIRCH = (who: string) => `Le Prof. Seko, attaqué près de son labo (sors de chez toi) : ${who}, niv. 5`;
const ZONE_DEFS: ZoneDef[] = [
  /* ---------------- Sud-ouest : le départ ---------------- */
  { id:"bourg-en-vol", name:"Bourg-en-Vol", kind:"ville", req:"depart", lp:"r", x:300, y:650, areas:[],
    info:"Ta maison et le labo du Prof. Seko : le Charme Chroma quand le Pokédex national est complet (sans les fabuleux ; enregistre quand même Deoxys, des joueurs disent qu’il compte)." },
  { id:"route-101", name:"Route 101", kind:"route", req:"depart", lp:"r", x:300, y:595, areas:["route101"],
    extra: () => [
      ...[252, 255, 258].map(n => [N(n),"cadeau",null,"Starter (un seul au choix), dans le sac du Prof. Seko, niv. 5",[],"starter"] as Encounter),
      ...[152, 155, 158].map(n => [N(n),"cadeau",null,BIRCH("un starter de Johto au choix, après la Ligue"),["ligue"],"johto"] as Encounter),
      ...[495, 498, 501].map(n => [N(n),"cadeau",null,BIRCH("un starter d’Unys au choix, après l’Épisode Delta"),["delta"],"unova"] as Encounter),
      ...[387, 390, 393].map(n => [N(n),"cadeau",null,BIRCH("un starter de Sinnoh au choix, après l’Épisode Delta ET une nouvelle victoire à la Ligue"),["delta"],"sinnoh"] as Encounter)
    ] },
  { id:"rosyeres", name:"Rosyères", kind:"ville", req:"depart", lp:"r", x:300, y:540, areas:[] },
  { id:"route-102", name:"Route 102", kind:"route", req:"depart", lp:"t", x:220, y:545, areas:["route102"] },
  { id:"clementi", name:"Clémenti-Ville", kind:"ville", req:"depart", lp:"b", x:150, y:545, areas:["petalburgcity"],
    info:"Arène de Norman (5e badge, après Adriane). CS Surf après le badge." },
  { id:"route-103", name:"Route 103", kind:"route", req:"depart", lp:"r", x:300, y:475, areas:["route103"], info:"L’est (après le Surf) mène à la Route 110." },
  { id:"route-104", name:"Route 104", kind:"route", req:"depart", lp:"l", x:75, y:505, areas:["route104-south","route104-north"],
    info:"La maison de M. Marco (bateau pour Myokara, après le badge de Roxanne)." },
  { id:"bois-clementi", name:"Bois Clémenti", kind:"route", req:"depart", lp:"r", x:95, y:430, areas:["petalburgwoods"],
    info:"Rocher Mousse (au nord-est, derrière un arbre à Couper) : Évoli y évolue en Phyllali." },
  { id:"merouville", name:"Mérouville", kind:"ville", req:"depart", lp:"r", x:100, y:345, areas:[],
    extra: () => [[N(296),"echange",null,"Tu donnes un Parecool : un garçon, dans la maison à l’est de l’Arène (Makuhita « Edmond », niv. 9, tient un Attaque +)",[],undefined,N(287)]],
    info:"Arène de Roxanne (Roche). Devon SA ranime les fossiles. CS Coupe (après le badge)." },
  { id:"route-115", name:"Route 115", kind:"route", req:"depart", lp:"r", x:95, y:250, areas:["route115"] },
  { id:"site-meteore", name:"Site Météore", kind:"grotte", req:"voltere", lp:"b", x:150, y:175,
    areas:["meteorfalls-1f","meteorfalls-1froom2","meteorfalls-b1f","meteorfalls-b1froom2"], info:"Pierre Lune au sol (au nord de la sortie ouest). Le fond demande Surf et Cascade." },
  { id:"route-116", name:"Route 116", kind:"route", req:"roxanne", lp:"t", x:180, y:330, areas:["route116"] },
  { id:"tunnel-merazon", name:"Tunnel Mérazon", kind:"grotte", req:"roxanne", lp:"b", x:245, y:330, areas:["rusturftunnel"],
    info:"La traversée vers Vergazon demande Éclate-Roc." },
  { id:"vergazon", name:"Vergazon", kind:"ville", req:"bastien", lp:"t", x:300, y:330, areas:[], info:"Salle des Concours." },
  { id:"foret-impenetrable", name:"Forêt Impénétrable", kind:"route", req:"primal", lp:"r", x:160, y:420, areas:[],
    extra: () => [[243, '00 et 19'], [244, '20 et 39'], [245, '40 et 59']].map(([n, m]) =>
      fx(n as number, `Lieu Mirage à l’est du Bois Clémenti (en volant), seulement avec Lugia ou Ho-Oh dans l’équipe : le portail, entre ${m} minutes de chaque heure, niv. 50`)) },

  /* ---------------- Mer de l'ouest, Myokara ---------------- */
  { id:"route-105", name:"Chenal 105", kind:"mer", req:"roxanne", lp:"l", x:55, y:625, areas:["route105"] },
  { id:"grotte-ilot", name:"Grotte de l’Îlot", kind:"grotte", req:"levy", lp:"l", x:22, y:670, areas:[],
    extra: () => [
      fx(378, "Après l’énigme du Sanctuaire (Chenal 134, Plongée : un Relicanth en tête d’équipe, un Wailmer… Wailord en dernier). Attends deux minutes devant l’inscription, niv. 40"),
      fx(486, "Avec Regirock, Regice (surnommé, tenant un objet glacé : Glace Éternelle, Boule de Neige…) et Registeel dans l’équipe, le jour, après le Pokédex national, niv. 50", ["ligue"])
    ], info:"Sur un îlot du Chenal 105 (Surf)." },
  { id:"route-106", name:"Chenal 106", kind:"mer", req:"roxanne", lp:"l", x:55, y:715, areas:["route106"] },
  { id:"myokara", name:"Myokara", kind:"ville", req:"roxanne", lp:"r", x:115, y:775, areas:[], info:"Arène de Bastien (Combat). La Canne : un pêcheur près du port." },
  { id:"grotte-granite", name:"Grotte Granite", kind:"grotte", req:"roxanne", lp:"l", x:45, y:785, areas:["granitecave-1f","granitecave-b1f","granitecave-b2f"] },
  { id:"route-107", name:"Chenal 107", kind:"mer", req:"roxanne", lp:"b", x:190, y:775, areas:["route107","route107-underwater"] },
  { id:"route-108", name:"Chenal 108", kind:"mer", req:"roxanne", lp:"b", x:265, y:775, areas:["route108"], info:"L’Épave (Pokémon du surf seulement)." },
  { id:"lavandia-sea", name:"Lavandia Sea", kind:"grotte", req:"norman", lp:"r", x:300, y:820, areas:["seamauville-outside","seamauville-hallway"],
    extra: v => [
      fx(byV(v, 250, 249), `Après Groudon / Kyogre : trouve le Scanner au sous-sol, rapporte-le au capitaine (Musée Océanographique de Poivressel) ; il te donne une cloche. Reviens : un portail apparaît ${v === 'r' ? 'sur le pont' : 'au sous-sol, sous l’eau'}, niv. 50`, ["primal"]),
      fx(442, "Après Groudon / Kyogre : Salle 4, regarde la bibliothèque en haut à gauche, ouvre un menu puis ferme-le : la Clé de Voûte est derrière toi, niv. 50", ["primal"])
    ], info:"L’ancien Lavandia, sur le Chenal 108 (Surf)." },

  /* ---------------- Poivressel, Lavandia ---------------- */
  { id:"route-109", name:"Chenal 109", kind:"mer", req:"bastien", lp:"b", x:410, y:630, areas:["route109"] },
  { id:"poivressel", name:"Poivressel", kind:"ville", req:"bastien", lp:"r", x:410, y:565, areas:["slateportcity"],
    extra: () => [[N(25),"cadeau",null,"Après ton premier Concours (Salle de Poivressel ou une autre) : Pikachu Cosplay, niv. 20. Forme à part : il ne quitte pas HOME vers les jeux Switch ; un Pikachu du Parc Safari fait aussi l’affaire"]],
    info:"Musée Océanographique ; le ferry pour l’Atoll de Combat (après l’Épisode Delta)." },
  { id:"route-110", name:"Route 110", kind:"route", req:"bastien", lp:"l", x:410, y:455, areas:["route110"], info:"Piste Cyclable." },
  { id:"new-lavandia", name:"New Lavandia", kind:"grotte", req:"marc", lp:"r", x:465, y:470, areas:["newmauville"],
    info:"Ouverte par Voltère après le badge de Marc (clé de la Route 110, Surf). Magnéton et Tarinor y évoluent. Peau Métal et Pierre Foudre au sol." },
  { id:"lavandia", name:"Lavandia", kind:"ville", req:"bastien", lp:"t", x:410, y:345, areas:[],
    info:"Arène de Voltère (Électrik). Bicyclettes ; CS Éclate-Roc (l’oncle de Timmy, après le badge)." },
  { id:"route-117", name:"Route 117", kind:"route", req:"bastien", lp:"b", x:355, y:345, areas:["route117"], info:"Pension (élevage)." },
  { id:"route-118", name:"Route 118", kind:"route", req:"bastien", lp:"b", x:500, y:345, areas:["route118"],
    info:"La Super Canne : le pêcheur de la plage est (Surf pour traverser, après le badge de Norman). En traversant, Pierre Rochard et Latios / Latias t’emmènent sur l’Île du Sud." },

  /* ---------------- Nord : désert, volcan ---------------- */
  { id:"route-111", name:"Route 111", kind:"route", req:"bastien", lp:"r", x:410, y:255, areas:["route111"],
    info:"Le désert demande les Lunettes Sable (après le badge d’Adriane)." },
  { id:"desert", name:"Désert (Route 111)", kind:"route", req:"adriane", lp:"b", x:445, y:200, areas:["route111-desert"],
    extra: () => [
      [N(345),"cadeau",null,`Fossile Racine (un seul au choix avec le Fossile Griffe, dans le désert : l’autre disparaît) ; ${DEVON}`,[],"fossile"],
      [N(347),"cadeau",null,`Fossile Griffe (un seul au choix avec le Fossile Racine, dans le désert : l’autre disparaît) ; ${DEVON}`,[],"fossile"]
    ] },
  { id:"ruines-desert", name:"Ruines Désert", kind:"grotte", req:"levy", lp:"r", x:495, y:170, areas:[],
    extra: () => [fx(377, "Après l’énigme du Sanctuaire (Chenal 134). À l’intérieur : deux pas à droite, deux en bas, puis Force, niv. 40")] },
  { id:"route-112", name:"Route 112", kind:"route", req:"bastien", lp:"b", x:345, y:255, areas:["route112-south","route112-north"],
    info:"Le téléphérique du Mont Chimnée." },
  { id:"chemin-ardent", name:"Chemin Ardent", kind:"grotte", req:"voltere", lp:"r", x:350, y:195, areas:["fierypath"], info:"Pierre Feu au sol, au sud de la zone de Base Secrète (Force, après le badge d’Adriane)." },
  { id:"mont-chimnee", name:"Mont Chimnée", kind:"route", req:"voltere", lp:"r", x:300, y:150, areas:[] },
  { id:"gouffre-informe", name:"Gouffre Informe", kind:"grotte", req:"primal", lp:"r", x:250, y:120, areas:[],
    extra: () => [fx(646, "Lieu Mirage au nord du Mont Chimnée (en volant), seulement avec Reshiram ET Zekrom dans l’équipe (l’un vient de l’autre version) : le portail, niv. 50. Pointeau ADN caché (Cherch’Objet)")] },
  { id:"sentier-sinuroc", name:"Sentier Sinuroc", kind:"route", req:"voltere", lp:"b", x:285, y:205, areas:["jaggedpass"] },
  { id:"planque-magma", name:"Planque Magma", kind:"grotte", req:"alizee", lp:"l", x:205, y:240, areas:["magmahideout-entrance"], only:"r",
    extra: () => [fx(101, "Des Poké Balls au sol : certaines sont des Électrode, niv. 40")], info:"Dans le Sentier Sinuroc (Rubis Oméga). Master Ball." },
  { id:"vermilava", name:"Vermilava", kind:"ville", req:"voltere", lp:"r", x:240, y:265, areas:[],
    extra: () => [
      [N(360),"cadeau",null,"Une vieille dame près des sources chaudes te donne un Œuf : il éclot en Okéoké"],
      [N(175),"cadeau",null,"La même vieille dame, après Groudon / Kyogre : un 2e Œuf, il éclot en Togepi",["primal"]],
      fx(352, "Invisible dans les sources chaudes, après Groudon / Kyogre (Devon Scope), niv. 40", ["primal"])
    ], info:"Arène d’Adriane (Feu). Lunettes Sable (le rival) après le badge." },
  { id:"route-113", name:"Route 113", kind:"route", req:"voltere", lp:"t", x:335, y:95, areas:["route113"], info:"Cendres volcaniques (Sac à Suie)." },
  { id:"autequia", name:"Autéquia", kind:"ville", req:"voltere", lp:"t", x:235, y:75, areas:[], info:"Salle des Concours." },
  { id:"route-114", name:"Route 114", kind:"route", req:"voltere", lp:"b", x:150, y:110, areas:["route114"] },

  /* ---------------- Nord-est ---------------- */
  { id:"ile-du-sud", name:"Île du Sud", kind:"ville", req:"norman", lp:"r", x:520, y:820, areas:[],
    extra: v => [
      [N(byV(v, 381, 380)),"cadeau",null,"Après le badge de Norman : traverse la Route 118 vers l’est en surfant ; il t’emmène sur l’Île du Sud avec Pierre Rochard et te rejoint après le combat contre la Team, niv. 30 (tient sa Méga-Gemme)"],
    ],
    info:`L’autre (Latias en Rubis Oméga, Latios en Saphir Alpha) demande le Passe Éon : distribution et StreetPass, terminés. Sinon : échange avec l’autre version.` },
  { id:"route-119", name:"Route 119", kind:"route", req:"norman", lp:"r", x:560, y:235, areas:["route119"],
    extra: () => [
      [N(351),"cadeau",null,"Institut Météo : les scientifiques, une fois la Team chassée, niv. 30"],
      fx(352, "Invisible sur un pont pour Vélo Cross : réveille-le avec le Devon Scope, niv. 30", ["alizee"])
    ], info:"Institut Météo ; CS Vol (le rival). Barpau : sous le pont le jour, près du rocher au sud la nuit (toutes les cannes). Pierre Plante au sol (tout au sud de la rivière du milieu, Surf)." },
  { id:"cimetronelle", name:"Cimetronelle", kind:"ville", req:"norman", lp:"t", x:585, y:110, areas:[],
    extra: () => [[N(300),"echange",null,"Tu donnes un Spinda : une fille, dans la maison la plus au nord-ouest (Skitty « Minetou », niv. 30, tient une Baie Mangou)",[],undefined,N(327)]],
    info:"Arène d’Alizée (Vol)." },
  { id:"route-120", name:"Route 120", kind:"route", req:"alizee", lp:"t", x:675, y:120, areas:["route120"],
    extra: () => [fx(352, "Invisibles (sur le pont, dans le labyrinthe de plantes, devant l’escalier de la Grotte Zénith) : Pierre Rochard te donne le Devon Scope ici, niv. 30")] },
  { id:"tombeau-antique", name:"Tombeau Antique", kind:"grotte", req:"levy", lp:"b", x:640, y:175, areas:[],
    extra: () => [fx(379, "Après l’énigme du Sanctuaire (Chenal 134). Utilise Vol au milieu de la salle, niv. 40")] },
  { id:"grotte-zenith", name:"Grotte Zénith", kind:"grotte", req:"alizee", lp:"r", x:705, y:55,
    areas:["scorchedslab-1f","scorchedslab-b1f","scorchedslab-b2f","scorchedslab-b3f"],
    extra: () => [fx(485, "Après Groudon / Kyogre : le portail tout en bas, niv. 50", ["primal"])] },
  { id:"route-121", name:"Route 121", kind:"route", req:"alizee", lp:"b", x:765, y:190, areas:["route121"], info:"Pierre Éclat au sol (au nord de la Pokéfan, Coupe)." },
  { id:"parc-safari", name:"Parc Safari", kind:"route", req:"alizee", lp:"t", x:775, y:110,
    areas:["safarizone-northwest","safarizone-northeast","safarizone-southwest","safarizone-southeast"], info:"Le nord demande les Vélos (Cross, Course)." },
  { id:"nenucrique", name:"Nénucrique", kind:"ville", req:"alizee", lp:"t", x:860, y:200, areas:["lilycovecity"], info:"Grand Magasin ; Salle des Concours." },
  { id:"planque-aqua", name:"Planque Aqua", kind:"grotte", req:"alizee", lp:"r", x:900, y:150, areas:["aquahideout-entrance"], only:"s",
    extra: () => [fx(101, "Des Poké Balls au sol : certaines sont des Électrode, niv. 40")], info:"À Nénucrique (Saphir Alpha, Surf). Master Ball." },
  { id:"route-122", name:"Chenal 122", kind:"mer", req:"alizee", lp:"l", x:745, y:250, areas:["route122"] },
  { id:"mont-memoria", name:"Mont Mémoria", kind:"grotte", req:"alizee", lp:"l", x:745, y:310,
    areas:["mtpyre-1f","mtpyre-2f","mtpyre-3f","mtpyre-4f","mtpyre-outside","mtpyre-summit"], info:"Pas de pierre au sol (Pierres Nuit et Éclat : 5 % en revanche contre certains dresseurs)." },
  { id:"route-123", name:"Route 123", kind:"route", req:"alizee", lp:"b", x:640, y:305, areas:["route123"] },

  /* ---------------- Mer de l'est ---------------- */
  { id:"route-124", name:"Chenal 124", kind:"mer", req:"alizee", lp:"b", x:880, y:295, areas:["route124","route124-underwater"],
    info:"Le chasseur de trésors échange un Tesson contre une pierre : Rouge → Feu, Bleu → Eau, Jaune → Foudre, Vert → Plante. Les Tessons sont sous l’eau (Plongée)." },
  { id:"algatia", name:"Algatia", kind:"ville", req:"alizee", lp:"b", x:960, y:330, areas:["mossdeepcity"],
    extra: () => [
      [N(374),"cadeau",null,"Chez Pierre Rochard, après l’Épisode Delta : une Poké Ball sur la table, niv. 1",["delta"]],
      fx(352, "Au Centre Spatial, après l’Épisode Delta (talent caché), niv. 45", ["delta"])
    ], info:"Arène de Lévy & Tatia (Psy). CS Plongée, Méga Canne (maison au nord-est du Centre Pokémon), Centre Spatial (un marin donne la Pierre Soleil). Roche Royale : un gamin devant chez Pierre Rochard." },
  { id:"route-125", name:"Chenal 125", kind:"mer", req:"alizee", lp:"r", x:975, y:245, areas:["route125"] },
  { id:"grotte-trefonds", name:"Grotte Tréfonds", kind:"grotte", req:"alizee", lp:"l", x:965, y:185,
    areas:["shoalcave-hightideroom1","shoalcave-hightideroom2","shoalcave-lowtideroom1","shoalcave-lowtideroom2","shoalcave-lowtideb1f","shoalcave-lowtideb2f","shoalcave-lowtideb3f"],
    info:"Marée basse de 3 h à 9 h et de 15 h à 21 h (le bas de la grotte). Rocher Glacé : Évoli y évolue en Givrali." },
  { id:"route-126", name:"Chenal 126", kind:"mer", req:"alizee", lp:"l", x:800, y:410, areas:["route126","route126-underwater"] },
  { id:"atalanopolis", name:"Atalanopolis", kind:"ville", req:"levy", lp:"r", x:845, y:445, areas:["sootopoliscity"],
    info:"Dans un cratère : on y entre en plongeant (Chenal 126). Arène de Marc (Eau) ; la Flûte Éon (Pierre Rochard)." },
  { id:"grotte-origine", name:"Grotte Origine", kind:"grotte", req:"levy", lp:"l", x:815, y:480,
    areas:["caveoforigin-1f","caveoforigin-b1f","caveoforigin-b2f","caveoforigin-b3f","caveoforigin-b4f","caveoforigin-sidepath"],
    extra: v => [fx(byV(v, 383, 382), "Tout au fond, dans l’histoire (il prend sa forme Primo), niv. 45 ; s’il est mis K.O., il revient après la Ligue")] },
  { id:"grotte-oubliee", name:"Grotte Oubliée", kind:"grotte", req:"primal", lp:"b", x:880, y:470, areas:[],
    extra: () => [[480, '20 h et 21 h'], [481, '4 h et 20 h'], [482, '21 h et 4 h']].map(([n, h]) =>
      fx(n as number, `Lieu Mirage à l’est d’Atalanopolis (en volant), avec trois Pokémon au bonheur maximum dans l’équipe : le portail, entre ${h}, niv. 50`)) },
  { id:"route-127", name:"Chenal 127", kind:"mer", req:"alizee", lp:"r", x:950, y:410, areas:["route127"] },
  { id:"route-128", name:"Chenal 128", kind:"mer", req:"alizee", lp:"b", x:915, y:525, areas:["route128","route128-underwater"] },
  { id:"caverne-fondmer", name:"Caverne Fondmer", kind:"grotte", req:"levy", lp:"l", x:860, y:545,
    areas:["seafloorcavern-room1","seafloorcavern-room2","seafloorcavern-room3","seafloorcavern-room4","seafloorcavern-room5","seafloorcavern-room6","seafloorcavern-room7","seafloorcavern-room8","seafloorcavern-room9","seafloorcavern-room10"],
    info:"Sous le Chenal 128 (Plongée)." },
  { id:"eternara", name:"Éternara", kind:"ville", req:"marc", lp:"l", x:965, y:615, areas:["evergrandecity"], info:"On y arrive par la Cascade." },
  { id:"route-victoire", name:"Route Victoire", kind:"grotte", req:"marc", lp:"l", x:985, y:560,
    areas:["victoryroad-1f","victoryroad-1froom2","victoryroad-b1f","victoryroad-2f"], info:"Timmy te donne une Pierre Aube après votre combat." },
  { id:"ligue", name:"Ligue Pokémon", kind:"ville", req:"marc", lp:"t", x:985, y:500, areas:[] },

  /* ---------------- Mer du sud ---------------- */
  { id:"route-129", name:"Chenal 129", kind:"mer", req:"alizee", lp:"b", x:850, y:650, areas:["route129","route129-underwater"] },
  { id:"route-130", name:"Chenal 130", kind:"mer", req:"alizee", lp:"b", x:770, y:665, areas:["route130","route130-underwater"] },
  { id:"route-131", name:"Chenal 131", kind:"mer", req:"alizee", lp:"t", x:700, y:680, areas:["route131"] },
  { id:"pilier-celeste", name:"Pilier Céleste", kind:"grotte", req:"ligue", lp:"r", x:705, y:755,
    areas:["skypillar-1f","skypillar-2f","skypillar-3f","skypillar-4f","skypillar-5f"],
    extra: () => [
      fx(384, "Au sommet, pendant l’Épisode Delta : il faut l’attraper pour avancer, niv. 70"),
      fx(386, "Juste après, dans l’espace (Épisode Delta), niv. 80")
    ], info:"Sur un îlot du Chenal 131 ; il s’ouvre pendant l’Épisode Delta. Écaille Draco au sol." },
  { id:"plaine-sans-nom", name:"Plaine Sans Nom", kind:"route", req:"primal", lp:"r", x:770, y:775, areas:[],
    extra: () => [[638, 'le dimanche, le mercredi et le vendredi'], [639, 'le mardi et le samedi'], [640, 'le lundi et le jeudi']].map(([n, d]) =>
      fx(n as number, `Lieu Mirage au sud du Chenal 131 (en volant), avec trois Pokémon aux EV au maximum dans l’équipe : le portail, ${d}, niv. 50`)) },
  { id:"pacifiville", name:"Pacifiville", kind:"ville", req:"alizee", lp:"b", x:625, y:680, areas:["pacifidlogtown"],
    extra: () => [[N(222),"echange",null,"Tu donnes un Joliflor : une fille, dans la maison du milieu au sud du village (Corayon « Rosie », niv. 50, tient une Écaille Cœur)",[],undefined,N(182)]],
    info:"Un village de radeaux. La petite-fille qui raconte comment trouver Regigigas (maison au nord-est)." },
  { id:"route-132", name:"Chenal 132", kind:"mer", req:"alizee", lp:"b", x:560, y:690, areas:["route132"], info:"Courants vers l’ouest." },
  { id:"route-133", name:"Chenal 133", kind:"mer", req:"alizee", lp:"b", x:500, y:705, areas:["route133"], info:"Courants vers l’ouest." },
  { id:"route-134", name:"Chenal 134", kind:"mer", req:"alizee", lp:"b", x:445, y:710, areas:["route134"], info:"Courants vers l’ouest : ils te déposent à l’est de Poivressel." },
  { id:"sanctuaire", name:"Sanctuaire", kind:"grotte", req:"levy", lp:"l", x:470, y:770, areas:["sealedchamber"],
    info:"Sous le Chenal 134 (Plongée). Énigme en braille : Creuse au fond, puis un Relicanth en tête et un Wailord en dernier pour ouvrir les trois tombes des Regi." },
  { id:"grotte-evanescente", name:"Grotte Évanescente", kind:"grotte", req:"primal", lp:"r", x:520, y:640, areas:[],
    extra: v => [fx(byV(v, 643, 644), "Lieu Mirage au nord du Chenal 134 (en volant), avec un Pokémon niv. 100 dans l’équipe : le portail, niv. 50")] },
  { id:"atoll-combat", name:"Atoll de Combat", kind:"ville", req:"delta", lp:"t", x:905, y:775, areas:[],
    extra: () => [
      [N(319),"cadeau",null,"Deux sbires (Aqua et Magma) dans la 1re maison de plage à droite : parle-leur deux fois ; ils te laissent leur Pokémon, niv. 40"],
      [N(323),"cadeau",null,"Deux sbires (Aqua et Magma) dans la 1re maison de plage à droite : parle-leur deux fois ; ils te laissent leur Pokémon, niv. 40"]
    ], info:"Ferry depuis Poivressel ou Nénucrique après l’Épisode Delta. Maison de Combat : objets d’évolution par échange contre des PCo." },

  /* ---------------- Ciel et Lieux Mirage (en volant, après la Flûte Éon) ---------------- */
  { id:"grand-ciel", name:"Grand Ciel", kind:"route", req:"primal", lp:"r", x:600, y:30, areas:[],
    extra: v => [
      ...[198, 276, 278, 279, 333, 425, 628].map(n => [N(n),"ciel",null,"Une volée d’oiseaux en plein vol (Flûte Éon), niv. 40-50"] as Encounter),
      fx(byV(v, 484, 483), "Faille au-dessus de Myokara, en volant avec Créhelf, Créfollet et Créfadet dans l’équipe, niv. 50"),
      fx(487, "La même faille, avec Dialga ET Palkia dans l’équipe (l’un vient de l’autre version), niv. 50"),
      fx(byV(v, 641, 642), "Nuage d’orage au-dessus de Cimetronelle, en volant avec Morphéo dans l’équipe, niv. 50"),
      fx(645, "Le même nuage, avec Boréas ET Fulguris dans l’équipe (l’un vient de l’autre version), niv. 50")
    ], info:"Envol sur Latios / Latias (Flûte Éon) : vole vers n’importe quel lieu déjà visité." },
  { id:"ile-arc", name:"Île de l’Arc", kind:"route", req:"primal", lp:"l", x:880, y:720, areas:[],
    extra: () => [fx(488, "Lieu Mirage au sud-est du Chenal 129, un jour au hasard (rare) : le portail, niv. 50. En croiser d’autres joueurs (StreetPass) aidait")] },
  { id:"mirage-iles", name:"Îles Mirage", kind:"route", req:"primal", lp:"r", x:190, y:830, areas:[], extra: v => mirage('island', v),
    info:"Un Lieu Mirage par jour, au hasard (lueur rouge au-dessus) : on y vole avec la Flûte Éon." },
  { id:"mirage-forets", name:"Forêts Mirage", kind:"route", req:"primal", lp:"r", x:30, y:190, areas:[], extra: v => mirage('forest', v),
    info:"Un Lieu Mirage par jour, au hasard." },
  { id:"mirage-grottes", name:"Grottes Mirage", kind:"grotte", req:"primal", lp:"l", x:620, y:790, areas:[], extra: v => mirage('cave', v),
    info:"Un Lieu Mirage par jour, au hasard. Dent Océan cachée (Cherch’Objet)." },
  { id:"mirage-monts", name:"Monts Mirage", kind:"route", req:"primal", lp:"l", x:975, y:95, areas:[], extra: v => mirage('mountain', v),
    info:"Un Lieu Mirage par jour, au hasard. Écaille Océan cachée (Cherch’Objet)." }
];

/* Lieux Mirage : regroupés par sorte ; la note dit où chacun apparaît. */
const SPOT_FR: Record<string, string> = {
  'west-of-dewford-town':'à l’ouest de Myokara', 'west-of-route-104':'à l’ouest de la Route 104', 'route-114':'vers la Route 114', 'route-124':'vers le Chenal 124',
  'route-132':'vers le Chenal 132', 'south-of-route-134':'au sud du Chenal 134', 'south-of-pacifidlog':'au sud de Pacifiville', 'east-of-shoal-cave':'à l’est de la Grotte Tréfonds',
  'north-of-lilycove':'au nord de Nénucrique', 'south-of-route-132':'au sud du Chenal 132', 'east-of-mossdeep':'à l’est d’Algatia', 'south-of-route-109':'au sud du Chenal 109',
  'north-of-route-124':'au nord du Chenal 124', 'west-of-route-114':'à l’ouest de la Route 114', 'west-of-route-105':'à l’ouest du Chenal 105', 'south-of-route-111':'vers la Route 111',
  'north-of-route-132':'au nord du Chenal 132', 'north-of-fallarbor':'au nord d’Autéquia', 'north-of-fortree':'au nord de Cimetronelle', 'south-east-of-route-129':'au sud-est du Chenal 129',
  'south-of-route-107':'au sud du Chenal 107', 'west-of-rustburo':'à l’ouest de Mérouville', 'north-of-mossdeep':'au nord d’Algatia', 'south-of-route-129':'au sud du Chenal 129',
  'south-of-route-131':'au sud du Chenal 131', 'north-east-of-route-125':'au nord-est du Chenal 125'
};
const MIRAGE_AREAS = Object.keys(AREAS).filter(a => a.startsWith('mirage-spot-'));
/** Fossiles cassés à Éclate-Roc dans les Lieux Mirage (selon la version) ; Vieil Ambre dans les deux. */
const MIRAGE_FOSSILS: Record<V, [number, string][]> = {
  r: [[410, 'Fossile Armure'], [140, 'Fossile Dôme'], [566, 'Fossile Plume'], [142, 'Vieil Ambre']],
  s: [[564, 'Fossile Couvercle'], [138, 'Nautile'], [408, 'Fossile Crâne'], [142, 'Vieil Ambre']]
};
function mirage(kind: 'island' | 'forest' | 'cave' | 'mountain', v: V): Encounter[] {
  const by = new Map<number, { rate: number; lv: [number, number]; spots: string[]; smash: boolean }>();
  for (const a of MIRAGE_AREAS.filter(x => x.startsWith(`mirage-spot-${kind}-`))) {
    const spot = SPOT_FR[a.replace(`mirage-spot-${kind}-`, '')] || a;
    for (const [n, , m, r, s, lo, hi] of AREAS[a]) {
      const rate = v === 'r' ? r : s;
      if (!rate) continue;
      const cur = by.get(n) || { rate: 0, lv: [99, 0] as [number, number], spots: [], smash: false };
      cur.rate = Math.max(cur.rate, rate);
      cur.lv = [Math.min(cur.lv[0], lo), Math.max(cur.lv[1], hi)];
      if (!cur.spots.includes(spot)) cur.spots.push(spot);
      if (m === 'eclate-roc') cur.smash = true;
      by.set(n, cur);
    }
  }
  const wild = [...by.entries()].map(([n, b]) => [N(n), 'mirage', b.rate,
    `${b.smash ? 'Éclate-Roc ou herbes' : 'herbes'}, niv. ${b.lv[0]}-${b.lv[1]} · ${b.spots.join(', ')}`] as Encounter);
  const fossils = MIRAGE_FOSSILS[v].map(([n, f]) => [N(n), 'fossile', null,
    `${f} : au hasard en brisant des rochers (Éclate-Roc) dans les Lieux Mirage ; ${DEVON}`] as Encounter);
  return kind === 'island' ? [...wild, ...fossils] : wild;
}

/* --------------------------------------------------------------------------
 * 5. Passages.
 * ------------------------------------------------------------------------ */
const FLY = 'en volant sur Latios / Latias (Flûte Éon)';
const LINKS: Link[] = [
  { a:"bourg-en-vol", b:"route-101" }, { a:"route-101", b:"rosyeres" }, { a:"rosyeres", b:"route-102" }, { a:"route-102", b:"clementi" },
  { a:"rosyeres", b:"route-103" }, { a:"route-103", b:"route-110", via:"surf" },
  { a:"clementi", b:"route-104" }, { a:"route-104", b:"bois-clementi" }, { a:"bois-clementi", b:"merouville" },
  { a:"merouville", b:"route-115" }, { a:"route-115", b:"site-meteore" }, { a:"merouville", b:"route-116" }, { a:"route-116", b:"tunnel-merazon" },
  { a:"tunnel-merazon", b:"vergazon", req:["voltere"], note:"Éclate-Roc pour traverser" }, { a:"vergazon", b:"route-117" }, { a:"route-117", b:"lavandia" },
  { a:"route-104", b:"route-105", via:"boat", req:["roxanne"], note:"Le bateau de M. Marco" }, { a:"route-105", b:"grotte-ilot", via:"surf" },
  { a:"route-105", b:"route-106", via:"surf" }, { a:"route-106", b:"myokara" }, { a:"myokara", b:"grotte-granite" },
  { a:"myokara", b:"route-107", via:"surf" }, { a:"route-107", b:"route-108", via:"surf" }, { a:"route-108", b:"lavandia-sea", via:"surf" },
  { a:"route-108", b:"route-109", via:"surf" }, { a:"myokara", b:"poivressel", via:"boat", req:["bastien"], note:"Le bateau de M. Marco" },
  { a:"route-109", b:"poivressel" }, { a:"poivressel", b:"route-110" }, { a:"route-110", b:"new-lavandia", via:"surf" }, { a:"route-110", b:"lavandia" },
  { a:"lavandia", b:"route-111" }, { a:"lavandia", b:"route-118" }, { a:"route-111", b:"desert" }, { a:"desert", b:"ruines-desert" },
  { a:"route-111", b:"route-112" }, { a:"route-112", b:"chemin-ardent" }, { a:"route-112", b:"mont-chimnee", note:"Téléphérique" },
  { a:"mont-chimnee", b:"sentier-sinuroc" }, { a:"sentier-sinuroc", b:"vermilava" }, { a:"sentier-sinuroc", b:"planque-magma" },
  { a:"vermilava", b:"route-112" }, { a:"chemin-ardent", b:"route-111" }, { a:"route-111", b:"route-113" }, { a:"route-113", b:"autequia" },
  { a:"autequia", b:"route-114" }, { a:"route-114", b:"site-meteore" },
  { a:"route-118", b:"route-119", req:["norman"], note:"Surf pour traverser la Route 118" }, { a:"route-118", b:"route-123", req:["norman"] },
  { a:"route-119", b:"cimetronelle" }, { a:"cimetronelle", b:"route-120" }, { a:"route-120", b:"tombeau-antique" }, { a:"route-120", b:"grotte-zenith" },
  { a:"route-120", b:"route-121" }, { a:"route-121", b:"parc-safari" }, { a:"route-121", b:"nenucrique" }, { a:"nenucrique", b:"planque-aqua", via:"surf" },
  { a:"route-121", b:"route-122", via:"surf" }, { a:"route-122", b:"mont-memoria", via:"surf" }, { a:"route-122", b:"route-123", via:"surf" },
  { a:"nenucrique", b:"route-124", via:"surf" }, { a:"route-124", b:"algatia", via:"surf" }, { a:"algatia", b:"route-125", via:"surf" },
  { a:"route-125", b:"grotte-trefonds", via:"surf" }, { a:"route-124", b:"route-126", via:"surf" }, { a:"route-126", b:"atalanopolis", via:"surf", req:["levy"], note:"Plongée" },
  { a:"atalanopolis", b:"grotte-origine" }, { a:"algatia", b:"route-127", via:"surf" }, { a:"route-127", b:"route-128", via:"surf" },
  { a:"route-128", b:"caverne-fondmer", via:"surf", req:["levy"], note:"Plongée" }, { a:"route-128", b:"eternara", via:"surf", req:["marc"], note:"Cascade" },
  { a:"eternara", b:"route-victoire" }, { a:"route-victoire", b:"ligue" },
  { a:"route-128", b:"route-129", via:"surf" }, { a:"route-129", b:"route-130", via:"surf" }, { a:"route-130", b:"route-131", via:"surf" },
  { a:"route-131", b:"pilier-celeste", via:"surf" }, { a:"route-131", b:"pacifiville", via:"surf" },
  { a:"pacifiville", b:"route-132", via:"surf", oneway:true, note:"Courants vers l’ouest" }, { a:"route-132", b:"route-133", via:"surf", oneway:true, note:"Courants vers l’ouest" },
  { a:"route-133", b:"route-134", via:"surf", oneway:true, note:"Courants vers l’ouest" }, { a:"route-134", b:"poivressel", via:"surf", oneway:true, note:"Courants vers l’ouest : arrivée à l’est de Poivressel" },
  { a:"route-134", b:"sanctuaire", via:"surf", req:["levy"], note:"Plongée" },
  { a:"route-118", b:"ile-du-sud", via:"boat", req:["norman"], note:"Latios / Latias t’y emmène (histoire, côté est de la Route 118)" },
  { a:"poivressel", b:"atoll-combat", via:"boat", req:["delta"], note:"Ferry de Poivressel" },
  // Envol (après Groudon / Kyogre).
  { a:"lavandia", b:"grand-ciel", via:"boat", note:FLY }, { a:"bois-clementi", b:"foret-impenetrable", via:"boat", note:FLY },
  { a:"mont-chimnee", b:"gouffre-informe", via:"boat", note:FLY }, { a:"atalanopolis", b:"grotte-oubliee", via:"boat", note:FLY },
  { a:"route-131", b:"plaine-sans-nom", via:"boat", note:FLY }, { a:"route-134", b:"grotte-evanescente", via:"boat", note:FLY },
  { a:"route-129", b:"ile-arc", via:"boat", note:FLY }, { a:"route-108", b:"mirage-iles", via:"boat", note:FLY },
  { a:"route-115", b:"mirage-forets", via:"boat", note:FLY }, { a:"pacifiville", b:"mirage-grottes", via:"boat", note:FLY },
  { a:"route-125", b:"mirage-monts", via:"boat", note:FLY }
];

const ACCESS_TEXT: Record<string, string> = {
  depart:"Starter reçu", roxanne:"Badge de Roxanne (Mérouville)", bastien:"Badge de Bastien (Myokara)", voltere:"Badge de Voltère (Lavandia)",
  adriane:"Badge d’Adriane (Vermilava) et Lunettes Sable", norman:"Badge de Norman (Clémenti-Ville) : Surf", alizee:"Badge d’Alizée (Cimetronelle) : Vol",
  levy:"Badge de Lévy & Tatia (Algatia) : Plongée", primal:"Groudon / Kyogre (Grotte Origine) : Flûte Éon", marc:"Badge de Marc (Atalanopolis) : Cascade",
  ligue:"Maître de la Ligue", delta:"Épisode Delta terminé"
};
const ZONE_ACCESS_TEXT: Record<string, Record<string, string>> = {
  "atoll-combat": { delta: "Après l’Épisode Delta, en ferry depuis Poivressel ou Nénucrique" },
  "pilier-celeste": { ligue: "Pendant l’Épisode Delta (après la Ligue)" },
  "new-lavandia": { marc: "Après le badge de Marc : Voltère te donne la clé (Route 110, Surf)" }
};

/* --------------------------------------------------------------------------
 * 6. Cas particuliers, pierres et objets d'évolution.
 * ------------------------------------------------------------------------ */
const EVENT = 'distribution (code ou Wi-Fi), terminée ; le service en ligne de la 3DS est fermé depuis avril 2024';
const SPECIAL: Record<FormKey, string> = {
  "385": `Jirachi : ${EVENT}. Seulement par Pokémon Bank depuis une sauvegarde qui l’a déjà.`
};
const SUPER = 'aussi : récompenses du Super Entraînement, et l’Ami Secret d’une Base Secrète';
const stone = (req: string, free: string, spots: { zone: string; note: string }[]): Stone => ({ price: null, req, free, spots });
const SHARD = (c: string) => `Chenal 124 : le chasseur de trésors, contre un Tesson ${c} (sous l’eau, Plongée)`;
const REMATCH = '5 % en revanche contre certains dresseurs';
const STONES: Record<string, Stone> = {
  "Pierre Feu":    stone("adriane", `Chemin Ardent (au sol, Force) ; ${SHARD('Rouge')} ; Route 114 (${REMATCH}) ; ${SUPER}`, [{ zone:"chemin-ardent", note:"au sol (Force)" }, { zone:"route-124", note:"Tesson Rouge" }]),
  "Pierre Eau":    stone("levy", `pas au sol : ${SHARD('Bleu')} ; Chenal 106 (${REMATCH}) ; ${SUPER}`, [{ zone:"route-124", note:"Tesson Bleu" }]),
  "Pierre Foudre": stone("levy", `${SHARD('Jaune')} ; New Lavandia (au sol, après le badge de Marc) ; Route 118 (${REMATCH}) ; ${SUPER}`, [{ zone:"route-124", note:"Tesson Jaune" }, { zone:"new-lavandia", note:"au sol" }]),
  "Pierre Plante": stone("norman", `Route 119 (au sol, Surf) ; ${SHARD('Vert')} ; Route 118 (${REMATCH}) ; ${SUPER}`, [{ zone:"route-119", note:"au sol (Surf)" }, { zone:"route-124", note:"Tesson Vert" }]),
  "Pierre Lune":   stone("voltere", `Site Météore (au sol) ; Sentier Sinuroc (${REMATCH}) ; ${SUPER}`, [{ zone:"site-meteore", note:"au sol" }]),
  "Pierre Soleil": stone("alizee", `Algatia (un marin du Centre Spatial) ; Route 115 (${REMATCH}) ; ${SUPER}`, [{ zone:"algatia", note:"Centre Spatial" }]),
  "Pierre Éclat":  stone("alizee", `Route 121 (au sol, Coupe) ; Mont Mémoria (${REMATCH}) ; ${SUPER}`, [{ zone:"route-121", note:"au sol" }]),
  "Pierre Nuit":   stone("alizee", `pas au sol : Mont Mémoria (${REMATCH}) ; ${SUPER}`, [{ zone:"mont-memoria", note:"revanche" }]),
  "Pierre Aube":   stone("marc", `Route Victoire (Timmy, après votre combat) ; Lavandia Sea (${REMATCH}) ; ${SUPER}`, [{ zone:"route-victoire", note:"Timmy" }]),
  "Pierre Ovale":  stone("primal", "pas au sol : tenue par les Ptiravi sauvages (une sur deux) des Lieux Mirage (forêt à l’ouest du Chenal 105, mont à l’est d’Algatia) ; capture-les ou utilise Larcin", [{ zone:"mirage-forets", note:"sur les Ptiravi" }, { zone:"mirage-monts", note:"sur les Ptiravi" }]),
  "Griffe Rasoir": stone("primal", `Forêts Mirage (cachée, Cherch’Objet) ; ${RESORT}`, [{ zone:"mirage-forets", note:"cachée" }, { zone:"atoll-combat", note:"Maison de Combat (PCo)" }]),
  "Croc Rasoir":   stone("primal", `Îles Mirage (caché, Cherch’Objet) ; ${RESORT}`, [{ zone:"mirage-iles", note:"caché" }, { zone:"atoll-combat", note:"Maison de Combat (PCo)" }]),
  "Roche Royale":  stone("alizee", ITEM_WHERE["Roche Royale"], [{ zone:"algatia", note:"don" }]),
  "Peau Métal":    stone("marc", ITEM_WHERE["Peau Métal"], [{ zone:"new-lavandia", note:"au sol" }]),
  "Écaille Draco": stone("ligue", ITEM_WHERE["Écaille Draco"], [{ zone:"pilier-celeste", note:"au sol" }]),
  "Améliorator":   stone("delta", RESORT, [{ zone:"atoll-combat", note:"Maison de Combat (PCo)" }]),
  "CD Douteux":    stone("delta", RESORT, [{ zone:"atoll-combat", note:"Maison de Combat (PCo)" }]),
  "Protecteur":    stone("delta", RESORT, [{ zone:"atoll-combat", note:"Maison de Combat (PCo)" }]),
  "Électriseur":   stone("delta", RESORT, [{ zone:"atoll-combat", note:"Maison de Combat (PCo)" }]),
  "Magmariseur":   stone("delta", RESORT, [{ zone:"atoll-combat", note:"Maison de Combat (PCo)" }]),
  "Tissu Fauche":  stone("delta", RESORT, [{ zone:"atoll-combat", note:"Maison de Combat (PCo)" }]),
  "Sachet Senteur":stone("delta", RESORT, [{ zone:"atoll-combat", note:"Maison de Combat (PCo)" }]),
  "Chantibonbon":  stone("delta", RESORT, [{ zone:"atoll-combat", note:"Maison de Combat (PCo)" }]),
  "Dent Océan":    stone("primal", ITEM_WHERE["Dent Océan"], [{ zone:"mirage-grottes", note:"cachée" }]),
  "Écaille Océan": stone("primal", ITEM_WHERE["Écaille Océan"], [{ zone:"mirage-monts", note:"cachée" }])
};

/* --------------------------------------------------------------------------
 * 7. Rencontres sauvages et assemblage par version.
 * ------------------------------------------------------------------------ */
const MODES: Record<string, EncMode> = {
  sol:'sol', eau:'eau', canne:'canne', 'super-canne':'super-canne', 'mega-canne':'mega-canne', 'eclate-roc':'eclate-roc',
  horde:'horde', dexnav:'dexnav', plongee:'plongee'
};

function wildEncounters(areas: string[], v: V): Encounter[] {
  const best = new Map<string, { k: FormKey; m: EncMode; rate: number; lv: [number, number] }>();
  for (const a of areas) {
    for (const [n, , m0, r, s, lo, hi] of AREAS[a] || []) {
      const m = MODES[m0];
      const rate = v === 'r' ? r : s;
      if (!m || !rate) continue;
      const k = String(n);
      const id = `${k}|${m}`;
      const cur = best.get(id) || { k, m, rate: 0, lv: [99, 0] as [number, number] };
      cur.rate = Math.max(cur.rate, rate);
      if (lo) cur.lv = [Math.min(cur.lv[0], lo), Math.max(cur.lv[1], hi)];
      best.set(id, cur);
    }
  }
  return [...best.values()].map(b => {
    const bits = b.lv[1] ? [b.lv[0] === b.lv[1] ? `niv. ${b.lv[0]}` : `niv. ${b.lv[0]}-${b.lv[1]}`] : [];
    if (b.m === 'horde') bits.push('5 Pokémon d’un coup (Doux Parfum ou Miel en provoque) : on ne peut capturer que le dernier debout');
    if (b.m === 'dexnav') bits.push('caché : cherche-le avec le DexNav (après le Pokédex national), en avançant doucement');
    // Hordes, DexNav, Éclate-Roc : pas de taux publié (présent dans cette version).
    const rate = b.m === 'horde' || b.m === 'dexnav' || b.m === 'eclate-roc' ? null : b.rate;
    return [nameOf(b.k), b.m, rate, bits.join(' · '), []] as Encounter;
  });
}

function zonesFor(v: V): Zone[] {
  return ZONE_DEFS.filter(z => !z.only || z.only === v)
    .map(({ areas, extra, only: _only, ...z }) => ({ ...z, map: 'hoenn', enc: [...wildEncounters(areas, v), ...(extra ? extra(v) : [])] }));
}
/** Tout ce que le jeu offre (deux versions), évolutions et bébés compris → groupe « en plus ». */
function extraKeys(): FormKey[] {
  const found = new Set<FormKey>();
  for (const v of ['r', 's'] as V[]) for (const z of zonesFor(v)) for (const e of z.enc) {
    const k = keyByName(e[0]);
    if (k) found.add(k);
  }
  const evosAll = { ...(evos as Record<FormKey, Evolution>), ...HOENN_EVOS, ...TRADE_EVOS };
  for (let pass = 0; pass < 4; pass++) {
    for (const [to, e] of Object.entries(evosAll)) {
      if (found.has(e.from)) found.add(to);   // évolution
      if (found.has(to)) found.add(e.from);   // bébé / base, par l'œuf
    }
  }
  return [...found].filter(k => !MAIN_SET.has(k)).sort((a, b) => Number(a) - Number(b));
}
const EXTRA = extraKeys();
const ALL = new Set([...MAIN, ...EXTRA]);
const EVOLUTIONS: Record<FormKey, Evolution> = Object.fromEntries(Object.entries({ ...(evos as Record<FormKey, Evolution>), ...HOENN_EVOS, ...TRADE_EVOS })
  .filter(([to, e]) => ALL.has(to) && ALL.has(e.from)));

/** Exclusivités : formes trouvables dans une version et pas dans l'autre. */
function exclusives(): Record<OrasVersion, Set<string>> {
  const has: Record<V, Set<string>> = { r: new Set(), s: new Set() };
  for (const v of ['r', 's'] as V[]) for (const z of zonesFor(v)) for (const e of z.enc) {
    if (e[1] === 'echange') continue;
    const k = keyByName(e[0]);
    if (k) has[v].add(k);
  }
  return {
    rubis: new Set([...has.s].filter(n => !has.r.has(n))),
    saphir: new Set([...has.r].filter(n => !has.s.has(n)))
  };
}

const CACHE: Partial<Record<OrasVersion, GameData>> = {};

export function orasData(version: OrasVersion): GameData {
  if (CACHE[version]) return CACHE[version]!;
  const v: V = version === 'rubis' ? 'r' : 's';
  const title = VNAME[v];
  const other = VNAME[v === 'r' ? 's' : 'r'];
  const ZONES = zonesFor(v);
  const ids = new Set(ZONES.map(z => z.id));
  const AWAY_REASON: Record<FormKey, string> = {};
  exclusives()[version].forEach(k => { AWAY_REASON[k] = `Exclusif ${other}`; });
  ['252', '255', '258', '152', '155', '158', '387', '390', '393', '495', '498', '501'].forEach(k => { AWAY_REASON[k] ||= 'Starter non choisi'; });
  ['345', '347'].forEach(k => { AWAY_REASON[k] ||= 'Fossile non choisi'; });
  const data: GameData = {
    game: 'oras', version, title,
    SPECIES_KEYS: MAIN, EXTRA_KEYS: EXTRA, mainLabel: 'Hoenn',
    extra: { label: 'Hors du Pokédex de Hoenn', short: 'En plus', hint: 'DexNav après le Pokédex national, Lieux Mirage, légendaires, starters des autres régions, et leurs familles' },
    EVOLUTIONS, MILESTONES, ZONES, LINKS: LINKS.filter(l => ids.has(l.a) && ids.has(l.b)), ACCESS_TEXT, ZONE_ACCESS_TEXT, AWAY_REASON, SPECIAL, STONES,
    shop: { zone: 'atoll-combat', text: `Pas de pierres en vente dans ROSA. ${RESORT} : objets d’évolution par échange` },
    MODE_REQ: { eau: ['norman'], plongee: ['levy'], canne: ['roxanne'], 'super-canne': ['norman'], 'mega-canne': ['levy'], 'eclate-roc': ['voltere'],
      dexnav: ['ligue'], ciel: ['primal'], mirage: ['primal'] },
    flyMilestone: 'alizee', surfMilestone: 'norman',
    away: {
      method: 'Avec un ami (échange)', badge: 'Avec un ami', reason: `Pas faisable seul dans ${title}`,
      steps: () => [
        'Échange local avec un ami : PSS, deux 3DS côte à côte (le service en ligne de la 3DS est fermé depuis avril 2024)',
        `Ou attrape-le dans une sauvegarde ${other} et échange-le en local entre tes deux consoles : il vient de ROSA, il compte`
      ]
    },
    tradeEvoFriend: true,
    breeding: {
      req: 'bastien', zone: 'route-117', where: 'Pension de la Route 117',
      // Ne pondent pas : légendaires, fabuleux, Métamorph (parent), Nidorine / Nidoqueen.
      noEgg: ['132','144','145','146','150','151','243','244','245','249','250','251','377','378','379','380','381','382','383','384','385','386',
              '480','481','482','483','484','485','486','487','488','489','490','491','492','493','494','638','639','640','641','642','643','644','645','646','647','648','649',
              '716','717','718','719','720','721','30','31']
    },
    tradePlace: z => `à ${z}`,
    maps: [{ id: 'hoenn', name: 'Hoenn', terrain: 'hoenn' }],
    goal: 'living',
    askChoice: ['starter', 'fossile', 'johto', 'unova', 'sinnoh'],
    hunt: false
  };
  CACHE[version] = data;
  return data;
}

/** Pour les tests : le Pokédex de Hoenn (211), la liste « en plus », les lieux rangés. */
export const ORAS_MAIN = MAIN_SET;
export const ORAS_EXTRA = EXTRA;
export const ORAS_MIRAGE_AREAS = MIRAGE_AREAS;
