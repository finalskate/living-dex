/* ==========================================================================
 * games/xy/data.ts — X / Y (3DS, 2013)
 * --------------------------------------------------------------------------
 * Données seulement. `xyData(version)` assemble le module lu par le moteur
 * commun, pour l'une ou l'autre version (exclusivités). Une seule carte :
 * Kalos, en étoile autour d'Illumis.
 *
 * Sources (30/11/2026) :
 *   - Herbe, fleurs, hordes, buissons, embuscades, poubelles, surf, cannes,
 *     Éclate-Roc, arbres à baies, Safari des Amis : PokéAPI (x, y),
 *     scripts/fetch-xy.mjs → encounters.gen.json. Pokédex de Kalos
 *     (Centre 153 + Côtes 153 + Monts 151 = 457 espèces).
 *   - Évolutions : PokéAPI (scripts/fetch-evos.mjs xy x-y 721).
 *   - Dons, échanges, légendaires, exclusivités, arènes, CS, objets : Serebii
 *     (X / Y), puis réponses Gemini (Poképédia, Pokébip, Bulbapedia), listes
 *     d'objets Pokébip / Eternia et échanges internes Poképédia (30/11/2026).
 *     Ce qui reste incertain est marqué « à vérifier ».
 *   - HOME : pas de Pokédex « X / Y » dans HOME, donc pas de récompense ; le
 *     living dex de ce jeu se fait avec des Pokémon attrapés (ou éclos) ici
 *     puis passés par Pokémon Bank → HOME, sans retour.
 *   - Le service en ligne de la 3DS a fermé le 8 avril 2024 : reste l'échange
 *     local (PSS, deux consoles côte à côte). Pokémon Bank marche.
 * ========================================================================== */

import gen from './encounters.gen.json';
import evos from './evolutions.gen.json';
import { nameOf, keyByName, type FormKey } from '../../home/forms';
import type { EncMode, Encounter, Evolution, GameData, Link, Milestone, Stone, Zone } from '../types';

export type XyVersion = 'x' | 'y';
type V = 'x' | 'y';
/** [n°, forme, méthode, taux X, taux Y, niv. min, niv. max, conditions] */
type Row = [number, string, string, number, number, number, number, string];
const AREAS = gen.areas as unknown as Record<string, Row[]>;
const N = (k: number | string) => nameOf(String(k));

/* --------------------------------------------------------------------------
 * 1. Pokédex. Principal : le Pokédex de Kalos (Centre, Côtes, Monts : 457).
 *    En plus : fossiles d'autres régions, Safari des Amis, et leurs familles.
 * ------------------------------------------------------------------------ */
const MAIN: FormKey[] = [...new Set((gen.dex as number[][]).flat())].map(String);
const MAIN_SET = new Set(MAIN);

/* --------------------------------------------------------------------------
 * 2. Évolutions : PokéAPI, avec les précisions de Kalos.
 * ------------------------------------------------------------------------ */
const MAISON = 'Maison de Combat de Batisques (PCo, après la Ligue)';
const ITEM_WHERE: Record<string, string> = {
  "Roche Royale":  "Illumis (au sol) ; tenue par des Têtarte, Tartard, Tarpaud, Hariyama ou Brutalibré sauvages",
  "Peau Métal":    "Usine de Poké Balls (au sol) ; tenue par des Magnéti, Magnéton, Métang, Archéomire ou Archéodong sauvages",
  "Écaille Draco": "Grotte Coda (au sol) ; tenue par des Hypotrempe, Hypocéan, Minidraco ou Draco sauvages",
  "Améliorator":   MAISON,
  "CD Douteux":    MAISON,
  "Protecteur":    `Hôtel Désolation (au sol, à vérifier) ; ${MAISON}`,
  "Électriseur":   MAISON,
  "Magmariseur":   MAISON,
  "Tissu Fauche":  "Grotte Coda (au sol)",
  "Sachet Senteur":`Route 12, au nord du chalet du ranch (avec Coupe) ; ${MAISON}`,
  "Chantibonbon":  `Route 12, près de l’entrée du ranch (à dos de Cabriolaine) ; ${MAISON}`,
  "Dent Océan":    "tenue par des Carvanha, Sharpedo ou Bargantua (rayures rouges) sauvages",
  "Écaille Océan": "tenue par des Loupio, Lanturn ou Relicanth sauvages",
  "Bel’Écaille":   "Illumis ou Mozheim (au sol)"
};
const tradeItem = (item: string) => `échange en tenant l’objet — ${ITEM_WHERE[item]}`;
const KALOS_EVOS: Record<FormKey, Evolution> = {
  "687": { from: "686", how: { lvl: 30, note: "en tenant la 3DS à l’envers pendant la montée de niveau" } },
  "678": { from: "677", how: { lvl: 25, note: "mâle ou femelle : deux formes de Mistigrix" } },
  "700": { from: "133", how: { friend: true, note: "deux cœurs d’affection (Poké Récré) et une capacité Fée, puis monte d’un niveau" } },
  "706": { from: "705", how: { lvl: 50, note: "sous la pluie (ou le brouillard) dans la nature" } },
  "462": { from: "82", how: { note: "monte d’un niveau à la Steppe d’Illumis (Route 13)" } },
  "476": { from: "299", how: { note: "monte d’un niveau à la Steppe d’Illumis (Route 13)" } },
  "470": { from: "133", how: { note: "monte d’un niveau près du Rocher Mousse (Bois du Dédale, Route 20)" } },
  "471": { from: "133", how: { note: "monte d’un niveau près du Rocher Glacé (Caverne Gelée)" } }
};
const TRADE_EVOS: Record<FormKey, Evolution> = Object.fromEntries(
  Object.entries(evos as Record<FormKey, Evolution>)
    .filter(([, e]) => e.how.trade && e.how.item && ITEM_WHERE[e.how.item])
    .map(([to, e]) => [to, { from: e.from, how: { ...e.how, note: tradeItem(e.how.item!) } }]));

/* --------------------------------------------------------------------------
 * 3. Jalons (ordre de l'histoire).
 * ------------------------------------------------------------------------ */
const MILESTONES: Milestone[] = [
  { id:"depart",    label:"Starter reçu (Quarellis)",                         hint:"Route 2, Forêt de Neuvartault, Route 3, Neuvartault, Route 22", where:"quarellis" },
  { id:"violette",  label:"Badge 1 : Violette (Neuvartault)",                 hint:"Route 4, Illumis (Prof. Platane : starter de Kanto), Routes 5 et 6, Fort-Vanitas, Palais Chaydeuvre", where:"neuvartault" },
  { id:"flute",     label:"Poké Flûte (Palais Chaydeuvre) : Ronflex réveillé", hint:"Route 7 (Pension), Cave Connecterre, Relifac-le-Haut, Route 8, Roche-sur-Gliffe, Route 9 (Rhinocorne), Grotte Étincelante", where:"palais" },
  { id:"lino",      label:"Badge 2 : Lino (Relifac-le-Haut)",                  hint:"Route 10, Cromlac’h, Route 11, Grotte Miroitante, Yantreizh, Tour Maîtrise (Méga-Anneau, Lucario)", where:"relifac" },
  { id:"cornelia",  label:"Badge 3 : Cornélia (Yantreizh)",                    hint:"Route 12 (Lokhlass), Port Tempères", where:"yantreizh" },
  { id:"surf",      label:"CS Surf (Yantreizh)",                               hint:"Kalem / Serena te la donne quand tu pars vers la Route 12 (le badge de Cornélia permet de l’utiliser) : surf partout, Baie Azur", where:"yantreizh" },
  { id:"amaro",     label:"Badge 4 : Amaro (Port Tempères)",                   hint:"CS Vol utilisable (reçue à la Gare du Littoral). Route 13 (Steppe d’Illumis), Centrale de Kalos (Team Flare), puis le nord d’Illumis", where:"port-temperes" },
  { id:"lem",       label:"Badge 5 : Lem (Illumis)",                           hint:"Route 14, Romant-sous-Bois, Usine de Poké Balls (Team Flare)", where:"illumis" },
  { id:"valeriane", label:"Badge 6 : Valériane (Romant-sous-Bois)",            hint:"Route 15, Hôtel Désolation, Route 16, La Frescale, Caverne Gelée (Mammochon), Route 17, Flusselles", where:"romant" },
  { id:"astera",    label:"Badge 7 : Astera (Flusselles)",                     hint:"Labos Lysandre (Illumis), puis le Repaire Team Flare de Cromlac’h", where:"flusselles" },
  { id:"flare",     label:"Team Flare vaincue : Xerneas / Yveltal",            hint:"Route 18, Grotte Coda, Mozheim, Route 19, Auffrac-les-Congères, Route 20, Village Pokémon", where:"repaire-flare" },
  { id:"urup",      label:"Badge 8 : Urup (Auffrac-les-Congères)",             hint:"Route 21, Route Victoire, Ligue Pokémon", where:"auffrac" },
  { id:"ligue",     label:"Maître de la Ligue",                                hint:"Batisques (train d’Illumis : Safari des Amis, Maison de Combat), Zygarde, Mewtwo, l’oiseau légendaire, échanges de Shauna et Dianthéa", where:"ligue" }
];

/* --------------------------------------------------------------------------
 * 4. Zones (une carte, repère 0-1000 × 20-850 ; Illumis au centre).
 *    `areas` = lieux PokéAPI ; `extra` = dons, échanges, fixes (à la main).
 * ------------------------------------------------------------------------ */
interface ZoneDef extends Omit<Zone, 'enc'> { areas: string[]; extra?: (v: V) => Encounter[] }
const LAB = 'à ranimer au Labo de Fossiles de Roche-sur-Gliffe';
const HOTELS = 'Hôtels de province (Fort-Vanitas, Roche-sur-Gliffe, Relifac-le-Haut, Cromlac’h, Port Tempères, Mozheim), chambre la plus à gauche du 1er étage : ces voyageurs changent d’hôtel chaque jour. Parle-leur trois jours différents ; la 4e fois,';
const SMASH = (fossil: string) => `${fossil} : au hasard en brisant des rochers (Éclate-Roc) au fond de la grotte, après la Ligue ; ${LAB}`;
const oldFossils = (v: V): Encounter[] => [
  ...(v === 'x' ? [[N(345), 'Fossile Racine'], [N(347), 'Fossile Griffe']] : [[N(138), 'Nautile'], [N(140), 'Fossile Dôme']]),
  [N(408), 'Fossile Crâne'], [N(410), 'Fossile Armure'], [N(564), 'Fossile Plaque'], [N(566), 'Fossile Plume']
].map(([n, f]) => [n, 'fossile', null, SMASH(f), ['ligue']] as Encounter);
const ZONE_DEFS: ZoneDef[] = [
  /* ---------------- Sud : le départ ---------------- */
  { id:"bourg-croquis", name:"Bourg Croquis", kind:"ville", req:"depart", lp:"r", x:470, y:815, areas:[],
    extra: () => [650, 653, 656].map(n => [N(n),"cadeau",null,"Shauna, devant ta maison, après la Ligue : elle échange un de ses starters contre n’importe lequel de tes Pokémon (Marisson → Grenousse, Feunnec → Marisson, Grenousse → Feunnec), niv. 5",["ligue"],"shauna"] as Encounter),
    info:"Ta maison. Route 1 (Sentier Croquis) : pas de Pokémon sauvages." },
  { id:"quarellis", name:"Quarellis", kind:"ville", req:"depart", lp:"r", x:470, y:745, areas:[],
    extra: () => [650, 653, 656].map(n => [N(n),"cadeau",null,"Starter (un seul au choix), offert par tes amis, niv. 5",[],"starter"] as Encounter) },
  { id:"route-2", name:"Route 2", kind:"route", req:"depart", lp:"l", x:445, y:695, areas:["kalos-route-2-area"], info:"Chemin Progrès." },
  { id:"foret-neuvartault", name:"Forêt de Neuvartault", kind:"route", req:"depart", lp:"l", x:420, y:645, areas:["santalune-forest-area"] },
  { id:"route-3", name:"Route 3", kind:"route", req:"depart", lp:"l", x:410, y:595, areas:["kalos-route-3-area"], info:"Chemin Ouvert. Pierre Aube au sol." },
  { id:"neuvartault", name:"Neuvartault", kind:"ville", req:"depart", lp:"r", x:465, y:550, areas:[],
    extra: () => [[N(83),"echange",null,"Tu donnes un Sapereau : un randonneur, dans la maison au sud-ouest de l’École des Dresseurs (Canarticho « Insp. Magret », niv. 10)",[],undefined,N(659)]],
    info:"Arène de Violette (Insecte)." },
  { id:"route-22", name:"Route 22", kind:"route", req:"depart", lp:"t", x:370, y:535, areas:["kalos-route-22-area"], info:"Chemin Détour, de Neuvartault à la Route Victoire. Le début s’explore tout de suite ; le reste (objets, Chambre Néant, accès à la Route Victoire) demande Coupe, Surf, Cascade et Force." },
  { id:"route-4", name:"Route 4", kind:"route", req:"violette", lp:"r", x:490, y:500, areas:["kalos-route-4-area"], info:"Route Fleurie : jardins de fleurs." },

  /* ---------------- Illumis ---------------- */
  { id:"illumis", name:"Illumis", kind:"ville", req:"violette", lp:"t", x:500, y:420, areas:[],
    extra: () => [
      ...[1, 4, 7].map(n => [N(n),"cadeau",null,"Starter de Kanto (un seul au choix), offert par le Prof. Platane à son labo, niv. 10",[],"kanto"] as Encounter),
      [N(280),"cadeau",null,"Dianthéa, au Café Soleil, après la Ligue : elle échange un Tarsal (tenant la Gardevoirite) contre n’importe lequel de tes Pokémon, niv. 5",["ligue"]]
    ],
    info:"Au début, seul le Boulevard Sud est ouvert (panne de courant) : le nord s’ouvre après la Centrale de Kalos. Le Joyau de Kalos (Avenue Floréal) : Pierres Feu, Eau et Plante à 2 100 P$. Train pour Batisques après la Ligue." },
  { id:"labos-lysandre", name:"Labos Lysandre", kind:"grotte", req:"astera", lp:"l", x:540, y:370, areas:[], info:"Sous le Café Lysandre (histoire)." },

  /* ---------------- Ouest ---------------- */
  { id:"route-5", name:"Route 5", kind:"route", req:"violette", lp:"t", x:405, y:470, areas:["kalos-route-5-area"], info:"Chemin du Versant." },
  { id:"fort-vanitas", name:"Fort-Vanitas", kind:"ville", req:"violette", lp:"t", x:320, y:500, areas:[],
    extra: () => [
      [N(133),"cadeau",null,`${HOTELS} la Gouvernante échange un Évoli (« Décorum », niv. 5, tient un Super Bonbon) contre n’importe lequel de tes Pokémon`],
      [N(129),"echange",null,`${HOTELS} le Montagnard t’échange un Magicarpe (« Ouïe-Ouïe », niv. 5) contre ton Léviator`,[],undefined,N(130)]
    ],
    info:"Auberge du Fort : le premier des six hôtels de province (échanges de la Gouvernante et du Montagnard, voyageurs qui changent d’hôtel chaque jour)." },
  { id:"route-6", name:"Route 6", kind:"route", req:"violette", lp:"l", x:300, y:425, areas:["kalos-route-6-area"], info:"Allée du Palais : hautes herbes et buissons qui bougent." },
  { id:"palais", name:"Palais Chaydeuvre", kind:"ville", req:"violette", lp:"t", x:300, y:345, areas:["parfum-palace-area"],
    info:"La Poké Flûte (pour réveiller Ronflex). CS Coupe dans une Poké Ball du labyrinthe du jardin (sud-ouest) ; le badge de Violette permet de l’utiliser." },
  { id:"route-7", name:"Route 7", kind:"route", req:"flute", lp:"b", x:235, y:540, areas:["kalos-route-7-area","kalos-berry-fields-area"],
    extra: () => [[N(143),"fixe",null,"Endormi sur le pont : réveille-le avec la Poké Flûte, niv. 15",["flute"]]],
    info:"Chemin des Berges, derrière Ronflex : Pension (élevage) et Champs de baies (des Pokémon tombent parfois des arbres)." },
  { id:"cave-connecterre", name:"Cave Connecterre", kind:"grotte", req:"flute", lp:"t", x:165, y:565, areas:["connecting-cave-area"] },
  { id:"relifac", name:"Relifac-le-Haut", kind:"ville", req:"flute", lp:"r", x:100, y:495, areas:["cyllage-city-area"],
    extra: () => [[N(208),"echange",null,"Tu donnes un Lovdisc : au Centre Pokémon (Steelix « Megascolide », niv. 20)",[],undefined,N(370)]],
    info:"Arène de Lino (Roche) ; piste cyclable." },
  { id:"route-8", name:"Route 8", kind:"route", req:"flute", lp:"l", x:85, y:605, areas:["kalos-route-8-area"], info:"Falaise Muraille. Pierres Eau et Plante au sol." },
  { id:"roche-gliffe", name:"Roche-sur-Gliffe", kind:"ville", req:"flute", lp:"r", x:115, y:700, areas:["ambrette-town-area"],
    info:"Labo de Fossiles (il ranime tous les fossiles) ; Aquarium : la Canne (un pêcheur devant la statue du Magicarpe) ; CT94 Éclate-Roc (une fille devant l’Aquarium)." },
  { id:"route-9", name:"Route 9", kind:"route", req:"flute", lp:"b", x:205, y:735, areas:["kalos-route-9-area"], info:"Piste Piquante : à dos de Rhinocorne (prêté à l’entrée). Pierre Feu au sol." },
  { id:"grotte-etincelante", name:"Grotte Étincelante", kind:"grotte", req:"flute", lp:"r", x:285, y:760, areas:["glittering-cave-unknown-area-303","glittering-cave-unknown-area-304"],
    extra: v => [
      [N(696),"cadeau",null,`Fossile Mâchoire (un seul fossile au choix avec le Fossile Nageoire, donné dans la grotte) ; ${LAB}`,[],"fossile"],
      [N(698),"cadeau",null,`Fossile Nageoire (un seul fossile au choix avec le Fossile Mâchoire, donné dans la grotte) ; ${LAB}`,[],"fossile"],
      [N(142),"fossile",null,`Vieil Ambre : au hasard en brisant des rochers (Éclate-Roc), dès ta première visite ; ${LAB}`],
      ...oldFossils(v)
    ] },

  /* ---------------- Nord-ouest ---------------- */
  { id:"route-10", name:"Route 10", kind:"route", req:"lino", lp:"r", x:110, y:400, areas:["kalos-route-10-area"], info:"Route Menhir. Pierre Foudre au sol." },
  { id:"cromlach", name:"Cromlac’h", kind:"ville", req:"lino", lp:"r", x:120, y:310, areas:[] },
  { id:"repaire-flare", name:"Repaire Team Flare", kind:"grotte", req:"astera", lp:"t", x:80, y:255, areas:["team-flare-secret-hq-area"],
    extra: v => [[v === 'x' ? N(716) : N(717),"fixe",null,"Au fond du repaire, dans l’histoire, niv. 50 : tu dois l’attraper pour avancer (s’il est mis K.O., il revient)"]] },
  { id:"route-11", name:"Route 11", kind:"route", req:"lino", lp:"r", x:170, y:240, areas:["kalos-route-11-area"], info:"Chemin Miroir. Pierre Foudre au sol." },
  { id:"grotte-miroitante", name:"Grotte Miroitante", kind:"grotte", req:"lino", lp:"r", x:225, y:190,
    areas:["reflection-cave-unknown-area-305","reflection-cave-unknown-area-306","reflection-cave-unknown-area-307","reflection-cave-unknown-area-308"], info:"Pierre Lune au sol." },
  { id:"yantreizh", name:"Yantreizh", kind:"ville", req:"lino", lp:"b", x:255, y:115, areas:["shalour-city-area"], info:"Arène de Cornélia (Combat). CS Force. CS Surf (Kalem / Serena, en partant vers la Route 12). Pierre Soleil : on te l’échange contre une Pierre Insolite (trouvée en ville)." },
  { id:"tour-maitrise", name:"Tour Maîtrise", kind:"ville", req:"lino", lp:"l", x:175, y:85, areas:[],
    extra: () => [[N(448),"cadeau",null,"Cornélia te le confie avec le Méga-Anneau, après un combat Lucario contre Lucario, niv. 32 (tient la Lucarite)"]] },

  /* ---------------- Nord ---------------- */
  { id:"route-12", name:"Route 12", kind:"route", req:"cornelia", lp:"b", x:385, y:115, areas:["kalos-route-12-area"],
    extra: () => [[N(131),"cadeau",null,"Un homme près de la porte te le donne, niv. 30"]],
    info:"Chemin Fourrage : ranch d’Écrémeuh, balade à dos de Cabriolaine. Au sol : Pierre Éclat (nord-est, près des trois rebords), Chantibonbon, Sachet Senteur (avec Coupe), Pierre Eau (crique, avec Surf)." },
  { id:"baie-azur", name:"Baie Azur", kind:"mer", req:"surf", lp:"l", x:395, y:58, areas:["azure-bay-area"] },
  { id:"antre-nereen", name:"Antre Néréen", kind:"grotte", req:"ligue", lp:"r", x:480, y:55, areas:["sea-spirits-den-area"],
    extra: () => [[144, 'Marisson'], [145, 'Feunnec'], [146, 'Grenousse']].map(([n, s]) => [N(n),"fixe",null,`Seulement si ton starter était ${s}. Après la Ligue, il sillonne Kalos : croise-le une dizaine de fois, puis il t’attend ici, niv. 70`,[],"oiseau"] as Encounter),
    info:"Dans la Baie Azur (surf)." },
  { id:"port-temperes", name:"Port Tempères", kind:"ville", req:"cornelia", lp:"t", x:545, y:125, areas:[], info:"Arène d’Amaro (Plante). CS Vol : le Prof. Platane te la donne à la Gare du Littoral, en bas de la ville (utilisable après le badge d’Amaro). Super Canne dans la partie basse." },
  { id:"route-13", name:"Route 13", kind:"route", req:"amaro", lp:"r", x:525, y:260, areas:["kalos-route-13-area"],
    info:"Steppe d’Illumis (tempêtes de sable). Magnéton, Tarinor : y monter d’un niveau. Pierres Feu, Soleil et Foudre au sol." },
  { id:"centrale", name:"Centrale de Kalos", kind:"grotte", req:"amaro", lp:"r", x:610, y:225, areas:[] },

  /* ---------------- Est ---------------- */
  { id:"route-14", name:"Route 14", kind:"route", req:"lem", lp:"b", x:600, y:415, areas:["kalos-route-14-area"], info:"Laie Romant-sous-Bois : marais." },
  { id:"romant", name:"Romant-sous-Bois", kind:"ville", req:"lem", lp:"b", x:690, y:400, areas:["laverre-city-area"], info:"Arène de Valériane (Fée) ; Usine de Poké Balls (Peau Métal au sol). Pierres Nuit et Plante au sol." },
  { id:"route-15", name:"Route 15", kind:"route", req:"valeriane", lp:"r", x:740, y:325, areas:["kalos-route-15-area"], info:"Chemin Brun." },
  { id:"hotel-desolation", name:"Hôtel Désolation", kind:"grotte", req:"valeriane", lp:"l", x:680, y:285, areas:["lost-hotel-area"], info:"Poubelles : Motisma le mardi." },
  { id:"route-16", name:"Route 16", kind:"route", req:"valeriane", lp:"r", x:805, y:270, areas:["kalos-route-16-area"], info:"Chemin Tristesse. Méga Canne : cabane « Au bon pêcheur », près de l’étang (et 20 Scuba Balls si tu pêches plus de 7 Pokémon d’affilée)." },
  { id:"la-frescale", name:"La Frescale", kind:"ville", req:"valeriane", lp:"r", x:855, y:225, areas:[] },
  { id:"caverne-gelee", name:"Caverne Gelée", kind:"grotte", req:"valeriane", lp:"l", x:780, y:165,
    areas:["frost-cavern-unknown-area-313","frost-cavern-unknown-area-314","frost-cavern-unknown-area-315","frost-cavern-unknown-area-316","frost-cavern-unknown-area-317"],
    info:"Rocher Glacé : Évoli y évolue en Givrali. Mammochon (Poké Monture) pour la Route 17." },
  { id:"route-17", name:"Route 17", kind:"route", req:"valeriane", lp:"r", x:880, y:140, areas:["kalos-route-17-area"], info:"Route Mammochon : neige profonde, à dos de Mammochon." },
  { id:"flusselles", name:"Flusselles", kind:"ville", req:"valeriane", lp:"l", x:930, y:75, areas:[], info:"Arène d’Astera (Psy). Pierre Soleil au sol." },
  { id:"route-18", name:"Route 18", kind:"route", req:"flare", lp:"l", x:935, y:250, areas:["kalos-route-18-area"], info:"Chemin des Gorges." },
  { id:"grotte-coda", name:"Grotte Coda", kind:"grotte", req:"flare", lp:"l", x:975, y:330,
    areas:["terminus-cave-1f","terminus-cave-b1f-left","terminus-cave-b1f-right","terminus-cave-b2f","terminus-cave-zygardes-chamber"],
    extra: () => [[N(718),"fixe",null,"Tout au fond (sous-sol), après la Ligue, niv. 70",["ligue"]]],
    info:"Au sol : Pierres Lune et Nuit, Écaille Draco, Tissu Fauche." },
  { id:"mozheim", name:"Mozheim", kind:"ville", req:"flare", lp:"l", x:915, y:420, areas:["couriway-town-area"], info:"Bel’Écaille au sol." },
  { id:"route-19", name:"Route 19", kind:"route", req:"flare", lp:"r", x:880, y:525, areas:["kalos-route-19-area"], info:"Chemin du Val : marais." },
  { id:"auffrac", name:"Auffrac-les-Congères", kind:"ville", req:"flare", lp:"l", x:810, y:620, areas:[],
    extra: () => [[N(625),"echange",null,"Tu donnes un Rondoudou : une mère, dans la maison à l’ouest du pont nord (Scalproie « Voldinou », niv. 50)",[],undefined,N(39)]],
    info:"Arène d’Urup (Glace)." },
  { id:"route-20", name:"Route 20", kind:"route", req:"flare", lp:"t", x:720, y:650, areas:["kalos-route-20-area"],
    info:"Bois du Dédale. Rocher Mousse : Évoli y évolue en Phyllali." },
  { id:"village-pokemon", name:"Village Pokémon", kind:"route", req:"flare", lp:"l", x:640, y:710, areas:["pokemon-village-area"],
    extra: () => [[N(150),"fixe",null,"Grotte Inconnue, tout au nord du village (après la Ligue, en surfant) : seul au centre de l’unique salle, niv. 70 ; la Mewtwoïte X ou Y est à ramasser ensuite",["ligue","surf"]]],
    info:"Poubelles : Branette le jeudi. Pierre Ovale au sol dans la Grotte Inconnue (après la Ligue)." },
  { id:"route-21", name:"Route 21", kind:"route", req:"urup", lp:"r", x:850, y:720, areas:["kalos-route-21-area"], info:"Chemin Final." },
  { id:"route-victoire", name:"Route Victoire", kind:"grotte", req:"urup", lp:"r", x:885, y:790,
    areas:["kalos-victory-road-unknown-area-322","kalos-victory-road-unknown-area-324","kalos-victory-road-unknown-area-326","kalos-victory-road-outside","kalos-victory-road-unknown-area-328"] },
  { id:"ligue", name:"Ligue Pokémon", kind:"ville", req:"urup", lp:"t", x:940, y:830, areas:[] },
  { id:"batisques", name:"Batisques", kind:"ville", req:"ligue", lp:"l", x:965, y:600, areas:[], extra: () => friendSafari(),
    info:"Après la Ligue, en train depuis Illumis. Safari des Amis : un Safari par ami 3DS inscrit (son type et ses Pokémon sont fixés par son code ami). Depuis la fermeture des serveurs (avril 2024), on inscrit un ami par code ami (2 places) ; la 3e place s’ouvre en se connectant en local, consoles côte à côte, quand vous avez battu la Ligue tous les deux. Maison de Combat (PCo : objets d’évolution par échange)." }
];

/* Safari des Amis : par type, 2 places ; la 3e s'ouvre en local quand les deux ont battu la Ligue. */
const SAFARI_AREAS = ["friend-safari-normal","friend-safari-fire","friend-safari-fighting","friend-safari-water","friend-safari-flying","friend-safari-grass",
  "friend-safari-poison","friend-safari-electric","friend-safari-ground","friend-safari-psychic","friend-safari-rock","friend-safari-ice",
  "friend-safari-bug","friend-safari-dragon","friend-safari-ghost","friend-safari-dark","friend-safari-steel","friend-safari-fairy"];
const TYPE_FR: Record<string, string> = { normal:'Normal', fire:'Feu', fighting:'Combat', water:'Eau', flying:'Vol', grass:'Plante', poison:'Poison',
  electric:'Électrik', ground:'Sol', psychic:'Psy', rock:'Roche', ice:'Glace', bug:'Insecte', dragon:'Dragon', ghost:'Spectre', dark:'Ténèbres', steel:'Acier', fairy:'Fée' };
function friendSafari(): Encounter[] {
  const where = new Map<number, string[]>();
  for (const a of SAFARI_AREAS) for (const [n, , , , , , , tag] of AREAS[a] || []) {
    const slot = tag.match(/slot-(\d)/)?.[1] || '?';
    const list = where.get(n) || [];
    list.push(`${TYPE_FR[a.replace('friend-safari-', '')]} (${slot}e place)`);
    where.set(n, list);
  }
  return [...where.entries()].map(([n, l]) => [N(n), 'safari', null,
    `Seulement si un ami 3DS inscrit a un Safari ${l.join(' ou ')}. Niv. 30 ; la 3e place s’ouvre quand vous avez battu la Ligue tous les deux et vous êtes connectés en local (consoles côte à côte : en ligne, c’est fini depuis avril 2024)`] as Encounter);
}

/* --------------------------------------------------------------------------
 * 5. Passages.
 * ------------------------------------------------------------------------ */
const LINKS: Link[] = [
  { a:"bourg-croquis", b:"quarellis" }, { a:"quarellis", b:"route-2" }, { a:"route-2", b:"foret-neuvartault" },
  { a:"foret-neuvartault", b:"route-3" }, { a:"route-3", b:"neuvartault" }, { a:"neuvartault", b:"route-22" },
  { a:"neuvartault", b:"route-4" }, { a:"route-4", b:"illumis" }, { a:"illumis", b:"labos-lysandre" },
  { a:"illumis", b:"route-5" }, { a:"route-5", b:"fort-vanitas" }, { a:"fort-vanitas", b:"route-6" }, { a:"route-6", b:"palais" },
  { a:"fort-vanitas", b:"route-7", req:["flute"], note:"Ronflex dort sur le pont (Poké Flûte)" }, { a:"route-7", b:"cave-connecterre" },
  { a:"cave-connecterre", b:"relifac" }, { a:"relifac", b:"route-8" }, { a:"route-8", b:"roche-gliffe" },
  { a:"roche-gliffe", b:"route-9" }, { a:"route-9", b:"grotte-etincelante" },
  { a:"relifac", b:"route-10" }, { a:"route-10", b:"cromlach" }, { a:"cromlach", b:"repaire-flare" }, { a:"cromlach", b:"route-11" },
  { a:"route-11", b:"grotte-miroitante" }, { a:"grotte-miroitante", b:"yantreizh" }, { a:"yantreizh", b:"tour-maitrise" },
  { a:"yantreizh", b:"route-12" }, { a:"route-12", b:"port-temperes" }, { a:"route-12", b:"baie-azur", via:"surf" },
  { a:"baie-azur", b:"antre-nereen", via:"surf" },
  { a:"port-temperes", b:"route-13" }, { a:"route-13", b:"illumis" }, { a:"route-13", b:"centrale" },
  { a:"illumis", b:"route-14" }, { a:"route-14", b:"romant" }, { a:"romant", b:"route-15" }, { a:"route-15", b:"hotel-desolation" },
  { a:"route-15", b:"route-16" }, { a:"route-16", b:"la-frescale" }, { a:"la-frescale", b:"caverne-gelee" }, { a:"la-frescale", b:"route-17" },
  { a:"route-17", b:"flusselles" }, { a:"flusselles", b:"route-18" }, { a:"route-18", b:"grotte-coda" }, { a:"route-18", b:"mozheim" },
  { a:"mozheim", b:"route-19" }, { a:"route-19", b:"auffrac" }, { a:"auffrac", b:"route-20" }, { a:"route-20", b:"village-pokemon" },
  { a:"auffrac", b:"route-21" }, { a:"route-21", b:"route-victoire" }, { a:"route-victoire", b:"ligue" },
  { a:"illumis", b:"batisques", via:"train", req:["ligue"], note:"Train de la Gare d’Illumis" }
];

const ACCESS_TEXT: Record<string, string> = {
  depart:"Starter reçu", violette:"Badge de Violette (Neuvartault)", flute:"Poké Flûte (Ronflex réveillé)", lino:"Badge de Lino (Relifac-le-Haut)",
  cornelia:"Badge de Cornélia (Yantreizh)", surf:"CS Surf", amaro:"Badge d’Amaro (Port Tempères)", lem:"Badge de Lem (Illumis)",
  valeriane:"Badge de Valériane (Romant-sous-Bois)", astera:"Badge d’Astera (Flusselles)", flare:"Team Flare vaincue",
  urup:"Badge d’Urup (Auffrac-les-Congères)", ligue:"Maître de la Ligue"
};
const ZONE_ACCESS_TEXT: Record<string, Record<string, string>> = {
  "batisques": { ligue: "Après la Ligue, en train depuis Illumis" },
  "antre-nereen": { ligue: "Après la Ligue, en surfant dans la Baie Azur" }
};

/* --------------------------------------------------------------------------
 * 6. Cas particuliers, pierres et objets d'évolution.
 * ------------------------------------------------------------------------ */
const EVENT = 'distribution (code ou Wi-Fi), terminée ; le service en ligne de la 3DS est fermé depuis avril 2024';
const SPECIAL: Record<FormKey, string> = {
  "719": `Diancie : ${EVENT}. Seulement par Pokémon Bank depuis une sauvegarde qui l’a déjà.`,
  "720": `Hoopa : ${EVENT}. Seulement par Pokémon Bank depuis une sauvegarde qui l’a déjà.`,
  "721": `Volcanion : ${EVENT}. Seulement par Pokémon Bank depuis une sauvegarde qui l’a déjà.`
};
const SHOP = 'Le Joyau de Kalos (Illumis, Avenue Floréal) : Pierres Feu, Eau et Plante, 2 100 P$';
const stone = (req: string, free: string, spots: { zone: string; note: string }[], price: number | null = null): Stone => ({ price, req, free, spots });
const STONES: Record<string, Stone> = {
  "Pierre Feu":    stone("flute", "Routes 9 et 13 (au sol)", [{ zone:"route-9", note:"au sol" }, { zone:"route-13", note:"au sol" }], 2100),
  "Pierre Eau":    stone("flute", "Route 8 (au sol) ; Route 12 (sur un rocher d’une crique, avec Surf)", [{ zone:"route-8", note:"au sol" }, { zone:"route-12", note:"crique, avec Surf" }], 2100),
  "Pierre Plante": stone("flute", "Route 8 et Romant-sous-Bois (au sol)", [{ zone:"route-8", note:"au sol" }, { zone:"romant", note:"au sol" }], 2100),
  "Pierre Foudre": stone("lino", "Routes 10, 11 et 13 (au sol)", [{ zone:"route-10", note:"au sol" }, { zone:"route-11", note:"au sol" }, { zone:"route-13", note:"au sol" }]),
  "Pierre Lune":   stone("lino", "Grotte Miroitante et Grotte Coda (au sol) ; tenue par des Mélofée sauvages", [{ zone:"grotte-miroitante", note:"au sol" }, { zone:"grotte-coda", note:"au sol" }]),
  "Pierre Soleil": stone("lino", "Yantreizh (contre une Pierre Insolite), Route 13 et Flusselles (au sol)", [{ zone:"yantreizh", note:"contre une Pierre Insolite" }, { zone:"route-13", note:"au sol" }, { zone:"flusselles", note:"au sol" }]),
  "Pierre Éclat":  stone("cornelia", "Route 12 (au sol, nord-est, près des trois rebords, à dos de Cabriolaine)", [{ zone:"route-12", note:"au sol, nord-est" }]),
  "Pierre Nuit":   stone("lem", "Romant-sous-Bois et Grotte Coda (au sol)", [{ zone:"romant", note:"au sol" }, { zone:"grotte-coda", note:"au sol" }]),
  "Pierre Aube":   stone("depart", "Route 3 (au sol)", [{ zone:"route-3", note:"au sol" }]),
  "Pierre Ovale":  stone("ligue", "Grotte Inconnue du Village Pokémon (au sol, après la Ligue, avec Surf) ; tenue par des Leveinard du Safari des Amis", [{ zone:"village-pokemon", note:"Grotte Inconnue, au sol" }]),
  "Griffe Rasoir": stone("ligue", MAISON, [{ zone:"batisques", note:"Maison de Combat (PCo)" }]),
  "Croc Rasoir":   stone("ligue", MAISON, [{ zone:"batisques", note:"Maison de Combat (PCo)" }]),
  "Roche Royale":  stone("violette", ITEM_WHERE["Roche Royale"], [{ zone:"illumis", note:"au sol" }]),
  "Peau Métal":    stone("lem", ITEM_WHERE["Peau Métal"], [{ zone:"romant", note:"Usine de Poké Balls, au sol" }]),
  "Écaille Draco": stone("flare", ITEM_WHERE["Écaille Draco"], [{ zone:"grotte-coda", note:"au sol" }]),
  "Améliorator":   stone("ligue", MAISON, [{ zone:"batisques", note:"Maison de Combat (PCo)" }]),
  "CD Douteux":    stone("ligue", MAISON, [{ zone:"batisques", note:"Maison de Combat (PCo)" }]),
  "Protecteur":    stone("valeriane", ITEM_WHERE["Protecteur"], [{ zone:"hotel-desolation", note:"au sol (à vérifier)" }, { zone:"batisques", note:"Maison de Combat (PCo)" }]),
  "Électriseur":   stone("ligue", MAISON, [{ zone:"batisques", note:"Maison de Combat (PCo)" }]),
  "Magmariseur":   stone("ligue", MAISON, [{ zone:"batisques", note:"Maison de Combat (PCo)" }]),
  "Tissu Fauche":  stone("flare", ITEM_WHERE["Tissu Fauche"], [{ zone:"grotte-coda", note:"au sol" }]),
  "Sachet Senteur":stone("cornelia", ITEM_WHERE["Sachet Senteur"], [{ zone:"route-12", note:"au sol, avec Coupe" }, { zone:"batisques", note:"Maison de Combat (PCo)" }]),
  "Chantibonbon":  stone("cornelia", ITEM_WHERE["Chantibonbon"], [{ zone:"route-12", note:"au sol" }, { zone:"batisques", note:"Maison de Combat (PCo)" }]),
  "Dent Océan":    stone("surf", ITEM_WHERE["Dent Océan"], []),
  "Écaille Océan": stone("surf", ITEM_WHERE["Écaille Océan"], []),
  "Bel’Écaille":   stone("amaro", ITEM_WHERE["Bel’Écaille"], [{ zone:"illumis", note:"au sol" }, { zone:"mozheim", note:"au sol" }])
};

/* --------------------------------------------------------------------------
 * 7. Rencontres sauvages (PokéAPI) et assemblage par version.
 * ------------------------------------------------------------------------ */
/** Méthodes de fetch-xy → mode affiché ; les variantes « au sol » gardent une précision. */
const MODES: Record<string, EncMode> = {
  sol:'sol', fleurs:'sol', terrain:'sol', buisson:'sol', plafond:'sol', 'sol-cache':'sol', poubelle:'sol',
  horde:'horde', eau:'eau', ciel:'ciel', canne:'canne', 'super-canne':'super-canne', 'mega-canne':'mega-canne', 'eclate-roc':'eclate-roc', baie:'baie'
};
const HOW: Record<string, string> = {
  fleurs:'dans les fleurs', terrain:'hautes herbes ou terrain accidenté', buisson:'buisson qui bouge',
  plafond:'embuscade du plafond (ombre au sol)', 'sol-cache':'embuscade dans le sable', poubelle:'poubelle qui bouge',
  baie:'tombe d’un arbre à baies que tu secoues (Champs de baies)'
};
const DAY: Record<string, string> = { 'trash-can-type-tuesday':'le mardi seulement', 'trash-can-type-thursday':'le jeudi seulement' };

function wildEncounters(areas: string[], v: V): Encounter[] {
  const best = new Map<string, { k: FormKey; m: EncMode; rate: number; lv: [number, number]; how: Set<string>; plain: boolean; day: string }>();
  for (const a of areas) {
    for (const [n, , m0, x, y, lo, hi, tag] of AREAS[a] || []) {
      const m = MODES[m0];
      const rate = v === 'x' ? x : y;
      if (!m || !rate) continue;
      const k = String(n);
      const id = `${k}|${m}`;
      const cur = best.get(id) || { k, m, rate: 0, lv: [99, 0] as [number, number], how: new Set<string>(), plain: false, day: '' };
      cur.rate = Math.max(cur.rate, rate);
      cur.lv = [Math.min(cur.lv[0], lo), Math.max(cur.lv[1], hi)];
      if (HOW[m0]) cur.how.add(HOW[m0]); else cur.plain = true;
      if (DAY[tag]) cur.day = DAY[tag];
      best.set(id, cur);
    }
  }
  return [...best.values()].map(b => {
    const bits = [b.lv[0] === b.lv[1] ? `niv. ${b.lv[0]}` : `niv. ${b.lv[0]}-${b.lv[1]}`];
    if (b.how.size) bits.push((b.plain ? 'aussi : ' : 'seulement : ') + [...b.how].join(', '));
    if (b.day) bits.push(b.day);
    if (b.m === 'horde') bits.push('5 Pokémon d’un coup (Doux Parfum ou Miel en provoque) : on ne peut capturer que le dernier debout');
    return [nameOf(b.k), b.m, b.rate, bits.join(' · '), []] as Encounter;
  });
}

function zonesFor(v: V): Zone[] {
  return ZONE_DEFS.map(({ areas, extra, ...z }) => ({ ...z, map: 'kalos', enc: [...wildEncounters(areas, v), ...(extra ? extra(v) : [])] }));
}
/** Tout ce que le jeu offre (deux versions), évolutions et bébés compris → groupe « en plus ». */
function extraKeys(): FormKey[] {
  const found = new Set<FormKey>();
  for (const v of ['x', 'y'] as V[]) for (const z of zonesFor(v)) for (const e of z.enc) {
    const k = keyByName(e[0]);
    if (k) found.add(k);
  }
  const evosAll = { ...(evos as Record<FormKey, Evolution>), ...KALOS_EVOS, ...TRADE_EVOS };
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
const EVOLUTIONS: Record<FormKey, Evolution> = Object.fromEntries(Object.entries({ ...(evos as Record<FormKey, Evolution>), ...KALOS_EVOS, ...TRADE_EVOS })
  .filter(([to, e]) => ALL.has(to) && ALL.has(e.from)));

/** Exclusivités : formes trouvables dans une version et pas dans l'autre (le Safari des Amis ignore les versions). */
function exclusives(): Record<XyVersion, Set<string>> {
  const has: Record<V, Set<string>> = { x: new Set(), y: new Set() };
  for (const v of ['x', 'y'] as V[]) for (const z of zonesFor(v)) for (const e of z.enc) {
    if (e[1] === 'echange' || e[1] === 'safari') continue;
    const k = keyByName(e[0]);
    if (k) has[v].add(k);
  }
  return {
    x: new Set([...has.y].filter(n => !has.x.has(n))),
    y: new Set([...has.x].filter(n => !has.y.has(n)))
  };
}

const CACHE: Partial<Record<XyVersion, GameData>> = {};

export function xyData(version: XyVersion): GameData {
  if (CACHE[version]) return CACHE[version]!;
  const v: V = version;
  const title = version === 'x' ? 'X' : 'Y';
  const other = version === 'x' ? 'Y' : 'X';
  const ZONES = zonesFor(v);
  const AWAY_REASON: Record<FormKey, string> = {};
  exclusives()[version].forEach(k => { AWAY_REASON[k] = `Exclusif ${other}`; });
  ['650', '653', '656', '1', '4', '7'].forEach(k => { AWAY_REASON[k] ||= 'Starter non choisi'; });
  ['144', '145', '146'].forEach(k => { AWAY_REASON[k] ||= 'Oiseau d’un autre starter'; });
  const data: GameData = {
    game: 'xy', version, title,
    SPECIES_KEYS: MAIN, EXTRA_KEYS: EXTRA, mainLabel: 'Kalos',
    extra: { label: 'Hors du Pokédex de Kalos', short: 'En plus', hint: 'Fossiles d’autres régions, Safari des Amis, et leurs familles' },
    EVOLUTIONS, MILESTONES, ZONES, LINKS, ACCESS_TEXT, ZONE_ACCESS_TEXT, AWAY_REASON, SPECIAL, STONES,
    shop: { zone: 'illumis', text: SHOP },
    MODE_REQ: { eau: ['surf'], canne: ['flute'], 'super-canne': ['cornelia'], 'mega-canne': ['valeriane'], safari: ['ligue'] },
    flyMilestone: 'amaro', surfMilestone: 'surf',
    away: {
      method: 'Avec un ami (échange)', badge: 'Avec un ami', reason: `Pas faisable seul dans ${title}`,
      steps: () => [
        'Échange local avec un ami : PSS, deux 3DS côte à côte (le service en ligne de la 3DS est fermé depuis avril 2024)',
        `Ou attrape-le dans une sauvegarde ${other} et échange-le en local entre tes deux consoles : il vient de X / Y, il compte`
      ]
    },
    tradeEvoFriend: true,
    breeding: {
      req: 'flute', zone: 'route-7', where: 'Pension de la Route 7',
      // Ne pondent pas : légendaires, fabuleux, Métamorph (parent), Nidorine / Nidoqueen.
      noEgg: ['132','144','145','146','150','151','243','244','245','249','250','251','377','378','379','380','381','382','383','384','385','386',
              '480','481','482','483','484','485','486','487','488','489','490','491','492','493','494','638','639','640','641','642','643','644','645','646','647','648','649',
              '716','717','718','719','720','721','30','31']
    },
    tradePlace: z => `à ${z}`,
    maps: [{ id: 'kalos', name: 'Kalos', terrain: 'kalos' }],
    goal: 'living',
    askChoice: ['starter', 'kanto', 'fossile'],
    choiceLinks: [
      { group: 'shauna', from: 'starter', map: { '650': '656', '653': '650', '656': '653' } },
      { group: 'oiseau', from: 'starter', map: { '650': '144', '653': '145', '656': '146' } }
    ],
    hunt: false
  };
  CACHE[version] = data;
  return data;
}

/** Pour les tests : le Pokédex de Kalos (457) et la liste « en plus ». */
export const XY_MAIN = MAIN_SET;
export const XY_EXTRA = EXTRA;
export const XY_SAFARI_AREAS = SAFARI_AREAS;
