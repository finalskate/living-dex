/* ==========================================================================
 * games/vc2/data.ts — Or / Argent / Cristal (Console virtuelle 3DS, 2017)
 * --------------------------------------------------------------------------
 * Ce fichier ne contient que des données. `vc2Data(version)` assemble le
 * module lu par le moteur commun, pour Or, Argent OU Cristal : les tables de
 * rencontre (matin / jour / nuit), les cadeaux, les échanges et les
 * légendaires diffèrent ; Johto et Kanto restent les mêmes.
 *
 * Sources (01/12/2026) :
 *   - Rencontres sauvages (herbe, grottes, surf, trois cannes, Coup d'Boule,
 *     Éclate-Roc, essaims), taux matin / jour / nuit et niveaux par version :
 *     PokéAPI (versions gold / silver / crystal), générées par
 *     scripts/fetch-vc2.mjs → encounters.gen.json. Une zone de l'appli regroupe plusieurs lieux PokéAPI (étages) :
 *     on garde le meilleur taux.
 *   - Évolutions : scripts/fetch-evos.mjs vc2 crystal 251 → evolutions.gen.json.
 *   - Échanges internes (surnoms, Pokémon demandés) : Poképédia « Échange
 *     interne » ; Casinos de Doublonville et de Céladopole (prix en jetons,
 *     par version) : Poképédia ; pierres et objets d'évolution : Poképédia.
 *   - Cadeaux, rencontres fixes, légendaires, Celebi (Cristal, Console
 *     virtuelle) : PokéAPI (lieux, versions), recoupés avec Poképédia.
 *   - Concours de Capture d'Insectes : taux et niveaux de Bulbapedia (mêmes dans
 *     les trois versions).
 *   - Points vérifiés par Gemini (01/12/2026) : Togetic pond (groupes Aérien /
 *     Fée), Minidraco de l'Ancien (Cristal), Cascade pour Debugant, Siphon sans
 *     Cascade pour Lugia, Ho-Oh de Cristal après la Ligue et les trois chiens,
 *     ailes à garder dans le Sac, Casino actif sur la Console virtuelle
 *     européenne, Wattouat / Girafarig / Rémoraid absents de Cristal.
 *   - Console virtuelle : Poké Transporter → Pokémon Bank → HOME, sans retour.
 *
 * Conventions : comme Rouge / Bleu / Jaune (games/vc1/data.ts). Clés = n°
 * national. 2e génération : reproduction (Pension de la Route 34), bonheur,
 * objets tenus, chromatiques (≈ 1/8 192), heure (matin 4 h-10 h, jour
 * 10 h-18 h, nuit 18 h-4 h) et jours de la semaine.
 * ========================================================================== */

import gen from './encounters.gen.json';
import evos from './evolutions.gen.json';
import { nameOf, type FormKey } from '../../home/forms';
import type { EncMode, Encounter, Evolution, GameData, Link, Milestone, Stone, Zone } from '../types';

export type Vc2Version = 'or' | 'argent' | 'cristal';
type V = 'o' | 'a' | 'c';
const COL: Record<V, number> = { o: 2, a: 3, c: 4 };
const VNAME: Record<V, string> = { o: 'Or', a: 'Argent', c: 'Cristal' };
type Rate = number | [number, number, number];
const AREAS = gen.areas as unknown as Record<string, [number, string, Rate, Rate, Rate, number, number][]>;

/* --------------------------------------------------------------------------
 * 1. Pokédex : les 251 (le Pokédex de Johto les contient tous). Ordre national :
 *    le moteur passe la lignée avant le bébé (Pikachu avant Pichu → œuf).
 * ------------------------------------------------------------------------ */
const JOHTO: FormKey[] = Array.from({ length: 251 }, (_, i) => String(i + 1));

/* --------------------------------------------------------------------------
 * 2. Évolutions (générées) + où trouver les objets à tenir pendant l'échange.
 * ------------------------------------------------------------------------ */
const ITEM_NOTE: Record<string, string> = {
  'Roche Royale': 'Puits Ramoloss (sous-sol), ou tenue par un Ramoloss / Têtarte sauvage (2 %)',
  'Peau Métal': 'grand-père de l’Aquaria (après la Ligue), ou tenue par un Magnéti sauvage',
  'Écaille Draco': 'Mont Creuset, ou tenue par un Hypotrempe sauvage (Tourb’Îles, 2 %)',
  'Améliorator': 'Sylphe SARL (Safrania, Kanto)'
};
const EVOLUTIONS: Record<FormKey, Evolution> = Object.fromEntries(Object.entries(evos as Record<string, Evolution>).map(([k, e]) =>
  [k, e.how.trade && e.how.item && ITEM_NOTE[e.how.item] ? { ...e, how: { ...e.how, note: ITEM_NOTE[e.how.item] } } : e]));

/* --------------------------------------------------------------------------
 * 3. Jalons (ordre de l'histoire). Une CS se sert hors combat avec un badge :
 *    Flash (Zéphyr), Coupe (Essaim), Force (Plaine), Surf (Brume), Vol (Choc),
 *    Siphon (Glacier), Cascade (Lever).
 * ------------------------------------------------------------------------ */
const MILESTONES: Milestone[] = [
  { id:"depart",     label:"Départ de Bourg Geon",                hint:"Routes 29 à 31, Ville Griotte, Antre Noir (Flash conseillé)", where:"bourg-geon" },
  { id:"zephyr",     label:"Badge Zéphyr (Albert, Mauville)",     hint:"Œuf Mystère (Togepi) ; Route 32, Ruines d'Alpha, Caves Jumelles, Écorcia", where:"mauville" },
  { id:"canne",      label:"Canne (Centre Pokémon de la Route 32)", hint:"Magicarpe et compagnie partout où il y a de l'eau", where:"route-32" },
  { id:"essaim",     label:"Badge Essaim (Hector) + CS Coupe",    hint:"Coupe : l'apprenti du Bois aux Chênes (après le Canarticho). Coup d'Boule (CT02) dans le bois. Route 34, Pension, Doublonville", where:"ecorcia" },
  { id:"plaine",     label:"Badge Plaine (Blanche, Doublonville)", hint:"Carapuce à O chez la fleuriste → Simularbre ; Force utilisable", where:"doublonville" },
  { id:"simularbre", label:"Simularbre arrosé (Route 36)",        hint:"Éclate-Roc (CT08, maison de la Route 36) ; Route 37, Rosalia, Routes 38-39, Oliville", where:"route-36" },
  { id:"brume",      label:"Badge Brume (Mortimer, Rosalia) + CS Surf", hint:"Surf : les Kimonos du Théâtre de Rosalia. Avant le badge : les trois chiens légendaires s'éveillent à la Tour Cendrée", where:"rosalia" },
  { id:"supercanne", label:"Super Canne (Oliville)",              hint:"Pêcheur de la maison près du Centre Pokémon", where:"oliville" },
  { id:"choc",       label:"Badge Choc (Chuck, Irisia) + CS Vol", hint:"Vol : la femme de Chuck ; Remède de la pharmacie d'Irisia pour Ampharos", where:"irisia" },
  { id:"mineral",    label:"Badge Minéral (Jasmine, Oliville)",   hint:"Après avoir soigné l'Ampharos du Phare", where:"oliville" },
  { id:"acajou",     label:"Lac Colère et Repaire Rocket (Acajou)", hint:"Léviator rouge, puis le repaire avec Peter → CS Siphon", where:"lac-colere" },
  { id:"glacier",    label:"Badge Glacier (Frédo, Acajou)",       hint:"Siphon utilisable : Tourb'Îles", where:"acajou" },
  { id:"radio",      label:"Tour Radio libérée (Doublonville)",   hint:"Le directeur offre l'Arcenci'Ail (Or), l'Argent'Aile (Argent) ou le Glas Transparent (Cristal) ; Route de Glace, Ébènelle", where:"doublonville" },
  { id:"lever",      label:"Badge Lever (Sandra) + CS Cascade",   hint:"Cascade : Route de Glace. Antre du Dragon, Routes 45-46, Route 27 et Chutes Tohjo, Route Victoire", where:"ebenelle" },
  { id:"ligue",      label:"Maître de la Ligue (Peter)",          hint:"Le Prof. Orme donne le Passe Bateau : l'Aquaria part d'Oliville pour Carmin (lundi, vendredi)", where:"plateau-indigo" },
  { id:"kanto",      label:"Arrivée à Kanto (Carmin)",            hint:"Kanto à pied ou à vélo ; à Argenta, un vieil homme offre l'Argent'Aile (Or, Cristal) ou l'Arcenci'Ail (Argent)", where:"carmin" },
  { id:"centrale",   label:"Centrale réparée (Pièce Machine)",    hint:"Pièce Machine dans l'Arène d'Azuria → Passe Train (Copieuse, Safrania) et Carte Extension (Tour Radio de Lavanville) : la Poké Flûte à la radio réveille le Ronflex", where:"centrale" },
  { id:"megacanne",  label:"Méga Canne (Route 12)",               hint:"Pêcheur de la maison sur la Route 12", where:"route-12" },
  { id:"kanto8",     label:"Les 16 badges (dernier : Blue, Jadielle)", hint:"Le Prof. Chen ouvre la Route 28 → Mont Argenté (Red au sommet)", where:"jadielle" }
];

/* --------------------------------------------------------------------------
 * 4. Zones. Johto : carte « johto » (src/ui/MapJohto.tsx, 0-1000 × 20-850) ;
 *    Kanto : carte « kanto » (mêmes positions que Rouge / Bleu / Jaune).
 *    `areas` = lieux PokéAPI regroupés ; `extra` = cadeaux, échanges, fixes,
 *    achats écrits à la main (par version : o / a / c).
 * ------------------------------------------------------------------------ */
interface ZoneDef extends Omit<Zone, 'enc'> { areas: string[]; extra?: (v: V) => Encounter[] }
/** Or / Argent d'un côté, Cristal de l'autre. */
const gsc = (v: V, gs: Encounter[], c: Encounter[] = []) => (v === 'c' ? c : gs);
/** Échange interne : [obtenu, lieu, donné, surnom]. */
const trade = (got: string, where: string, give: string, nick: string, req: string[] = [], held = ''): Encounter =>
  [got, 'echange', null, `${where} : donne un ${give} (il s'appelle ${nick}${held ? `, il tient ${held}` : ''})`, req, undefined, give];
/** Ailes : Ho-Oh / Lugia n'apparaissent que si l'aile est dans le Sac ; K.O. ou fuite = perdu pour de bon. */
const WING = "Garde l'aile dans le Sac (pas au PC) et sauvegarde avant : K.O. ou fuite, il ne revient pas";
const coins = (n: number) => `${n.toLocaleString('fr-FR')} jetons`;
/** Concours de Capture d'Insectes (Parc Naturel) : mardi, jeudi, samedi. */
const CONTEST: [string, number, string][] = [["Chenipan",20,"7-18"],["Aspicot",20,"7-18"],["Chrysacier",10,"9-18"],["Coconfort",10,"9-18"],
  ["Mimitoss",10,"10-16"],["Paras",10,"10-17"],["Papilusion",5,"12-15"],["Dardargnan",5,"12-15"],["Insécateur",5,"13-14"],["Scarabrute",5,"13-14"]];

const ZONE_DEFS: ZoneDef[] = [
  // ---- Johto : est (départ) -------------------------------------------------
  { id:"bourg-geon", name:"Bourg Geon", kind:"ville", req:"depart", lp:"b", x:915, y:640, areas:["new-bark-town-area"],
    extra: () => [["Germignon","cadeau",null,"Starter du Prof. Orme (un seul au choix)",[],"starter"],
                  ["Héricendre","cadeau",null,"Starter du Prof. Orme (un seul au choix)",[],"starter"],
                  ["Kaiminus","cadeau",null,"Starter du Prof. Orme (un seul au choix)",[],"starter"]] },
  { id:"route-29", name:"Route 29", kind:"route", req:"depart", lp:"b", x:850, y:640, areas:["johto-route-29-area"] },
  { id:"ville-griotte", name:"Ville Griotte", kind:"ville", req:"depart", lp:"l", x:780, y:640, areas:["cherrygrove-city-area"],
    info:"Le guide du Centre Pokémon te montre la ville. Pêche dans la mer au sud." },
  { id:"route-30", name:"Route 30", kind:"route", req:"depart", lp:"r", x:790, y:540, areas:["johto-route-30-area"],
    info:"Maison de M. Pokémon au bout de la route (l'Œuf Mystère, confié ensuite par l'assistant du Prof. Orme)." },
  { id:"route-31", name:"Route 31", kind:"route", req:"depart", lp:"b", x:745, y:420, areas:["johto-route-31-area"] },
  { id:"antre-noir", name:"Antre Noir", kind:"grotte", req:"depart", lp:"r", x:790, y:345,
    areas:["dark-cave-violet-city-entrance","dark-cave-blackthorn-city-entrance"],
    info:"Flash conseillé. La partie nord (côté Ébènelle) se rejoint par la Route 45." },
  { id:"route-46", name:"Route 46", kind:"route", req:"depart", lp:"r", x:875, y:530, areas:["johto-route-46-area"],
    info:"Corniches : on descend de la Route 45 vers la Route 29, on ne remonte pas." },
  { id:"mauville", name:"Mauville", kind:"ville", req:"depart", lp:"b", x:670, y:420, areas:["violet-city-area"],
    extra: () => [trade("Onix", "Maison au sud-ouest", "Chétiflor", "Rocky"),
                 ["Togepi","cadeau",null,"Œuf Mystère de M. Pokémon : l'assistant du Prof. Orme te le confie au Centre Pokémon après le Badge Zéphyr ; il éclot en marchant",["zephyr"]]] },
  { id:"tour-chetiflor", name:"Tour Chétiflor", kind:"grotte", req:"depart", lp:"t", x:640, y:360, areas:["sprout-tower-2f","sprout-tower-3f"],
    info:"Le Doyen offre la CS Flash." },
  { id:"route-32", name:"Route 32", kind:"route", req:"zephyr", lp:"r", x:680, y:575, areas:["johto-route-32-area"],
    info:"Canne : le pêcheur du Centre Pokémon, au sud de la route." },
  { id:"ruines-alpha", name:"Ruines d'Alpha", kind:"grotte", req:"zephyr", lp:"l", x:585, y:500,
    areas:["ruins-of-alph-outside","ruins-of-alph-interior-a","ruins-of-alph-interior-b","ruins-of-alph-interior-c","ruins-of-alph-interior-d"],
    info:"Zarbi : résous les quatre puzzles des salles. Accès par la Route 32 ou par la Route 36." },
  { id:"caves-jumelles", name:"Caves Jumelles", kind:"grotte", req:"zephyr", lp:"r", x:680, y:690, areas:["union-cave-1f","union-cave-b1f","union-cave-b2f"],
    extra: () => [["Lokhlass","fixe",null,"2e sous-sol, le vendredi seulement (Surf), niv. 20 : revient chaque vendredi",["brume"]]] },
  { id:"route-33", name:"Route 33", kind:"route", req:"zephyr", lp:"b", x:625, y:770, areas:["johto-route-33-area"] },
  { id:"ecorcia", name:"Écorcia", kind:"ville", req:"zephyr", lp:"b", x:550, y:770, areas:["azalea-town-area"],
    info:"Fargas fabrique une Ball par jour avec chaque Noigrume (Speed, Niveau, Appât, Masse, Love, Copain, Lune Ball)." },
  { id:"puits-ramoloss", name:"Puits Ramoloss", kind:"grotte", req:"zephyr", lp:"t", x:580, y:715, areas:["slowpoke-well-1f","slowpoke-well-b1f"],
    info:"Roche Royale au sous-sol (Surf, Force)." },
  { id:"bois-aux-chenes", name:"Bois aux Chênes", kind:"route", req:"zephyr", lp:"b", x:445, y:770, areas:["ilex-forest-area"],
    extra: v => (v === 'c' ? [["Celebi","fixe",null,"Hôtel du bois : après la Ligue, le Centre Pokémon de Doublonville te remet la GS Ball (Console virtuelle) ; Fargas l'examine, puis pose-la sur l'hôtel. Niv. 30",["ligue"]]] : []),
    info:"CS Coupe : l'apprenti du charbonnier, après avoir ramené son Canarticho. Coup d'Boule (CT02) : un homme dans le bois." },
  { id:"route-34", name:"Route 34", kind:"route", req:"essaim", lp:"l", x:410, y:670, areas:["johto-route-34-area"],
    info:"Pension (reproduction) au sud de la route. Si deux Pokémon compatibles ne pondent jamais, change l'un des deux : en 2e génération, deux Pokémon aux DV trop proches sont vus comme frère et sœur." },
  { id:"doublonville", name:"Doublonville", kind:"ville", req:"essaim", lp:"l", x:410, y:570, areas:[],
    extra: v => [
      trade("Machoc", "Centre Commercial, 5e étage", v === 'c' ? "Abra" : "Soporifik", "Muscle"),
      ["Piafabec","cadeau",null,"Poste de garde nord (vers la Route 35) : « Kenya », avec une lettre à porter sur la Route 31"],
      ["Évoli","cadeau",null,"Léo, chez ses parents, après l'avoir croisé au Centre Pokémon de Rosalia",["simularbre"]],
      ...gsc(v,
        [["Abra","achat",null,`Casino : ${coins(200)}`],["Minidraco","achat",null,`Casino : ${coins(2100)}`],
         ...(v === 'o' ? [["Abo","achat",null,`Casino : ${coins(700)}`] as Encounter] : [["Sabelette","achat",null,`Casino : ${coins(700)}`] as Encounter])],
        [["Abra","achat",null,`Casino : ${coins(100)}`],["Osselait","achat",null,`Casino : ${coins(800)}`],["Qulbutoké","achat",null,`Casino : ${coins(1500)}`]])],
    info:"Casino : il faut la Boîte Jetons (sous-sol du Centre Commercial, ou un PNJ de la ville). Magnéto-Train vers Safrania après la Centrale de Kanto." },
  { id:"route-35", name:"Route 35", kind:"route", req:"essaim", lp:"l", x:420, y:480, areas:["johto-route-35-area"] },
  { id:"parc-naturel", name:"Parc Naturel", kind:"route", req:"essaim", lp:"t", x:450, y:400, areas:["national-park-area"],
    extra: () => CONTEST.map(([n, r, lv]) => [n, 'concours', r, `niv. ${lv} · mardi, jeudi et samedi (9 h-18 h) : 20 Parc Balls, un seul Pokémon gardé (le reste est relâché). 1er prix : Pierre Soleil`] as Encounter) },
  { id:"route-36", name:"Route 36", kind:"route", req:"essaim", lp:"b", x:560, y:405, areas:["johto-route-36-area"],
    extra: () => [["Simularbre","fixe",null,"Il bloque la route : arrose-le avec la Carapuce à O (fleuriste de Doublonville, après le Badge Plaine), niv. 20",["plaine"]]],
    info:"Éclate-Roc (CT08) : la maison au nord de la route, après Simularbre." },
  { id:"route-37", name:"Route 37", kind:"route", req:"simularbre", lp:"l", x:490, y:330, areas:["johto-route-37-area"] },
  { id:"rosalia", name:"Rosalia", kind:"ville", req:"simularbre", lp:"b", x:470, y:255, areas:["ecruteak-city-area"],
    info:"Théâtre : les Kimonos donnent la CS Surf. Léo est au Centre Pokémon." },
  { id:"tour-cendree", name:"Tour Cendrée", kind:"grotte", req:"simularbre", lp:"l", x:425, y:205, areas:["burned-tower-1f","burned-tower-b1f"],
    extra: v => [["Raikou","fixe",null,"S'éveille au sous-sol puis erre dans les herbes de Johto, niv. 40 : il fuit au 1er tour (Regard Noir, Balle Ombre)"],
                 ["Entei","fixe",null,"S'éveille au sous-sol puis erre dans les herbes de Johto, niv. 40 : il fuit au 1er tour"],
                 ...gsc(v, [["Suicune","fixe",null,"S'éveille au sous-sol puis erre dans les herbes de Johto, niv. 40 : il fuit au 1er tour"]])] },
  { id:"tour-carillon", name:"Tour Carillon", kind:"grotte", req:"brume", lp:"t", x:505, y:150,
    areas:["bell-tower-2f","bell-tower-3f","bell-tower-4f","bell-tower-5f","bell-tower-6f","bell-tower-7f","bell-tower-8f","bell-tower-9f"],
    extra: v => ({
      o: [["Ho-Oh","fixe",null,`Au sommet, niv. 40 : il faut l'Arcenci'Ail (directeur de la Tour Radio). ${WING}`,["radio"]]],
      a: [["Ho-Oh","fixe",null,`Au sommet, niv. 70 : il faut l'Arcenci'Ail (vieil homme d'Argenta, Kanto). ${WING}`,["kanto"]]],
      c: [["Suicune","fixe",null,"Rez-de-chaussée, niv. 40 : avec le Glas Transparent (directeur de la Tour Radio), après l'avoir croisé plusieurs fois",["radio"]],
          ["Ho-Oh","fixe",null,`Au sommet, niv. 60 : après la Ligue, le Sage du rez-de-chaussée offre l'Arcenci'Ail si tu as attrapé toi-même Suicune, Raikou ET Entei (sinon l'escalier n'apparaît pas). ${WING}`,["ligue"]]]
    } as Record<V, Encounter[]>)[v],
    info:"(Tour Ferraille dans les premières traductions.)" },
  { id:"route-38", name:"Route 38", kind:"route", req:"simularbre", lp:"t", x:365, y:255, areas:["johto-route-38-area"] },
  { id:"route-39", name:"Route 39", kind:"route", req:"simularbre", lp:"r", x:280, y:335, areas:["johto-route-39-area"],
    info:"Ferme Meuh Meuh : soigne l'Écrémeuh malade avec des Baies." },
  { id:"oliville", name:"Oliville", kind:"ville", req:"simularbre", lp:"r", x:270, y:440, areas:["olivine-city-area"],
    extra: () => [trade("Voltorbe", "Maison près du port", "Krabby", "Volty")],
    info:"Super Canne : maison près du Centre Pokémon. Café : CS Force. Port : l'Aquaria vers Carmin (Passe Bateau, après la Ligue)." },
  { id:"route-40", name:"Route 40", kind:"mer", req:"brume", lp:"r", x:210, y:530, areas:["johto-sea-route-40-area"],
    info:"Tour de Combat (Cristal) au nord de la route." },
  { id:"route-41", name:"Route 41", kind:"mer", req:"brume", lp:"t", x:150, y:610, areas:["johto-sea-route-41-area"] },
  { id:"tourb-iles", name:"Tourb'Îles", kind:"grotte", req:"glacier", lp:"b", x:220, y:705, areas:["whirl-islands-1f","whirl-islands-b1f","whirl-islands-b2f","whirl-islands-b3f"],
    extra: v => ({
      o: [["Lugia","fixe",null,`Au fond, niv. 70 : il faut l'Argent'Aile (vieil homme d'Argenta, Kanto). ${WING}`,["kanto"]]],
      a: [["Lugia","fixe",null,`Au fond, niv. 40 : il faut l'Argent'Aile (directeur de la Tour Radio). ${WING}`,["radio"]]],
      c: [["Lugia","fixe",null,`Au fond, niv. 60 : il faut l'Argent'Aile (vieil homme d'Argenta, Kanto). ${WING}`,["kanto"]]]
    } as Record<V, Encounter[]>)[v],
    info:"Les tourbillons se franchissent avec Siphon (Badge Glacier) ; Surf et Flash aussi. Pas besoin de Cascade : on ne fait que descendre une chute." },
  { id:"irisia", name:"Irisia", kind:"ville", req:"brume", lp:"t", x:75, y:560, areas:["cianwood-city-area"],
    extra: () => [["Caratroc","cadeau",null,"Maison du collectionneur : il te prête « Shuckie » (garde-le, il le reprend seulement si tu reviens)"]],
    info:"Pharmacie : Remède pour l'Ampharos du Phare d'Oliville." },
  { id:"route-42", name:"Route 42", kind:"route", req:"brume", lp:"t", x:560, y:245, areas:["johto-route-42-area"] },
  { id:"mont-creuset", name:"Mont Creuset", kind:"grotte", req:"brume", lp:"b", x:565, y:300, areas:["mt-mortar-1f","mt-mortar-lower-cave","mt-mortar-upper-cave","mt-mortar-b1f"],
    extra: () => [["Debugant","cadeau",null,"Au fond du sous-sol : le Roi du Karaté te le donne si tu le bats. Entrée du milieu sur la Route 42, Surf puis Cascade ; garde une place libre dans l'équipe",["lever"]]],
    info:"Écaille Draco dans la grotte." },
  { id:"acajou", name:"Acajou", kind:"ville", req:"brume", lp:"b", x:645, y:205, areas:[],
    extra: () => [["Électrode","fixe",null,"Repaire Rocket (sous la boutique) : trois Électrode alimentent la porte, niv. 23",["acajou"]]] },
  { id:"route-43", name:"Route 43", kind:"route", req:"brume", lp:"r", x:645, y:130, areas:["johto-route-43-area"] },
  { id:"lac-colere", name:"Lac Colère", kind:"mer", req:"brume", lp:"r", x:645, y:60, areas:["lake-of-rage-area"],
    extra: () => [["Léviator","fixe",null,"Le Léviator ROUGE au milieu du lac (Surf), niv. 30 : chromatique garanti"]] },
  { id:"route-44", name:"Route 44", kind:"route", req:"acajou", lp:"b", x:720, y:200, areas:["johto-route-44-area"] },
  { id:"route-de-glace", name:"Route de Glace", kind:"grotte", req:"radio", lp:"t", x:795, y:165, areas:["ice-path-1f","ice-path-b1f","ice-path-b2f","ice-path-b3f"],
    info:"CS Cascade au 1er étage." },
  { id:"ebenelle", name:"Ébènelle", kind:"ville", req:"radio", lp:"b", x:875, y:165, areas:["blackthorn-city-area"],
    extra: v => [v === 'c' ? trade("Dodrio", "Maison au sud", "Draco", "Dododo", [], "une Boule Fumée") : trade("Rhinoféros", "Maison au sud", "Draco", "Riri")] },
  { id:"antre-dragon", name:"Antre du Dragon", kind:"grotte", req:"lever", lp:"b", x:935, y:110, areas:["dragons-den-area"],
    extra: v => (v === 'c' ? [["Minidraco","cadeau",null,"L'Ancien te le donne après son questionnaire, niv. 15. Toutes les bonnes réponses : il connaît Vitesse Extrême (sinon Groz'Yeux)"]] : []) },
  { id:"route-45", name:"Route 45", kind:"route", req:"radio", lp:"l", x:885, y:400, areas:["johto-route-45-area"],
    info:"Corniches : à descendre depuis Ébènelle." },
  // Vers la Ligue (lieux de Kanto pour PokéAPI, dessinés sur la carte de Johto).
  { id:"route-27", name:"Route 27", kind:"route", req:"brume", lp:"t", x:965, y:715, areas:["kanto-route-27-area"],
    info:"En surfant vers l'est depuis Bourg Geon." },
  { id:"chutes-tohjo", name:"Chutes Tohjo", kind:"grotte", req:"lever", lp:"l", x:965, y:580, areas:["tohjo-falls-area"] },
  { id:"route-26", name:"Route 26", kind:"route", req:"lever", lp:"l", x:965, y:450, areas:["kanto-route-26-area"] },

  // ---- Kanto (carte de Rouge / Bleu / Jaune) ------------------------------------
  { id:"route-victoire", name:"Route Victoire", kind:"grotte", req:"lever", lp:"r", x:95, y:225, map:"kanto",
    areas:["kanto-victory-road-1-1f","kanto-victory-road-1-2f","kanto-victory-road-1-3f"], info:"Force pour les rochers." },
  { id:"plateau-indigo", name:"Plateau Indigo", kind:"ville", req:"lever", lp:"r", x:95, y:115, map:"kanto", areas:[] },
  { id:"route-28", name:"Route 28", kind:"route", req:"kanto8", lp:"b", x:70, y:470, map:"kanto", areas:["kanto-route-28-area"] },
  { id:"mont-argente", name:"Mont Argenté", kind:"grotte", req:"kanto8", lp:"r", x:60, y:385, map:"kanto",
    areas:["mt-silver-outside","mt-silver-1f","mt-silver-2f","mt-silver-top"], info:"Red t'attend au sommet." },
  { id:"bourg-palette", name:"Bourg Palette", kind:"ville", req:"kanto", lp:"r", x:250, y:625, map:"kanto", areas:["pallet-town-area"] },
  { id:"route-1", name:"Route 1", kind:"route", req:"kanto", lp:"r", x:250, y:548, map:"kanto", areas:["kanto-route-1-area"] },
  { id:"jadielle", name:"Jadielle", kind:"ville", req:"kanto", lp:"r", x:250, y:470, map:"kanto", areas:["viridian-city-area"],
    info:"Arène : Blue revient quand tu as les 7 autres badges de Kanto." },
  { id:"route-22", name:"Route 22", kind:"route", req:"kanto", lp:"t", x:158, y:470, map:"kanto", areas:["kanto-route-22-area"] },
  { id:"route-2", name:"Route 2", kind:"route", req:"kanto", lp:"l", x:250, y:330, map:"kanto", areas:["kanto-route-2-south-towards-viridian-city"],
    info:"La Forêt de Jade a été rasée : la route va tout droit de Jadielle à Argenta." },
  { id:"argenta", name:"Argenta", kind:"ville", req:"kanto", lp:"l", x:250, y:205, map:"kanto", areas:[],
    extra: v => [v === 'c' ? trade("Xatu", "Maison du nord", "Spectrum", "Quetzacoa") : trade("Galopa", "Maison du nord", "Ortide", "Speedy")],
    info:"Un vieil homme (maison au sud) offre l'Argent'Aile (Or, Cristal) ou l'Arcenci'Ail (Argent)." },
  { id:"route-3", name:"Route 3", kind:"route", req:"kanto", lp:"b", x:345, y:205, map:"kanto", areas:["kanto-route-3-area"] },
  { id:"mont-selenite", name:"Mont Sélénite", kind:"grotte", req:"kanto", lp:"t", x:445, y:170, map:"kanto", areas:["mt-moon-1f"],
    info:"Place du Mont Sélénite : le lundi soir, les Mélofée dansent autour d'une Pierre Lune." },
  { id:"route-4", name:"Route 4", kind:"route", req:"kanto", lp:"b", x:545, y:200, map:"kanto", areas:["kanto-route-4-area"] },
  { id:"azuria", name:"Azuria", kind:"ville", req:"kanto", lp:"t", x:648, y:205, map:"kanto", areas:["cerulean-city-area"],
    info:"Pièce Machine cachée dans l'Arène. La Grotte Inconnue est fermée." },
  { id:"route-24", name:"Route 24", kind:"route", req:"kanto", lp:"r", x:648, y:120, map:"kanto", areas:["kanto-route-24-area"] },
  { id:"route-25", name:"Route 25", kind:"route", req:"kanto", lp:"b", x:755, y:72, map:"kanto", areas:["kanto-route-25-area"],
    info:"Grand-père de Léo : montre-lui le Pokémon qu'il décrit (Excelangue, Mystherbe, Stari, Caninos ou Goupix, Pichu) pour une Pierre Stase, Plante, Eau, Feu, Foudre." },
  { id:"route-5", name:"Route 5", kind:"route", req:"kanto", lp:"r", x:648, y:292, map:"kanto", areas:["kanto-route-5-area"] },
  { id:"route-6", name:"Route 6", kind:"route", req:"kanto", lp:"r", x:648, y:490, map:"kanto", areas:["kanto-route-6-area"] },
  { id:"carmin", name:"Carmin sur Mer", kind:"ville", req:"kanto", lp:"l", x:648, y:572, map:"kanto", areas:["vermilion-city-area","vermilion-city-ss-anne-dock"],
    extra: () => [["Ronflex","fixe",null,"Endormi devant la Cave Taupiqueur : allume la Poké Flûte à la radio (Carte Extension), niv. 50",["centrale"]]],
    info:"Port de l'Aquaria (vers Oliville : mercredi et dimanche)." },
  { id:"route-11", name:"Route 11", kind:"route", req:"kanto", lp:"t", x:765, y:572, map:"kanto", areas:["kanto-route-11-area"] },
  { id:"cave-taupiqueur", name:"Cave Taupiqueur", kind:"grotte", req:"kanto", lp:"t", x:812, y:525, map:"kanto", areas:["digletts-cave-area"] },
  { id:"route-9", name:"Route 9", kind:"route", req:"kanto", lp:"t", x:760, y:205, map:"kanto", areas:["kanto-route-9-area"] },
  { id:"route-10", name:"Route 10", kind:"route", req:"kanto", lp:"r", x:872, y:225, map:"kanto", areas:["kanto-route-10-area"] },
  { id:"centrale", name:"Centrale", kind:"ville", req:"kanto", lp:"b", x:940, y:272, map:"kanto", areas:[],
    extra: v => (v === 'c' ? [trade("Magnéton", "Dans la Centrale", "Triopikeur", "Triphase", [], "une Peau Métal")] : []),
    info:"Le directeur a perdu une pièce : elle est cachée dans l'Arène d'Azuria." },
  { id:"grotte-sombre", name:"Grotte", kind:"grotte", req:"kanto", lp:"l", x:872, y:312, map:"kanto", areas:["rock-tunnel-1f","rock-tunnel-b1f"],
    info:"Flash conseillé." },
  { id:"lavanville", name:"Lavanville", kind:"ville", req:"kanto", lp:"b", x:872, y:400, map:"kanto", areas:[],
    info:"La Tour Pokémon est devenue la Tour Radio de Kanto : son directeur donne la Carte Extension (après la Centrale)." },
  { id:"route-8", name:"Route 8", kind:"route", req:"kanto", lp:"t", x:762, y:400, map:"kanto", areas:["kanto-route-8-area"] },
  { id:"safrania", name:"Safrania", kind:"ville", req:"kanto", lp:"t", x:648, y:400, map:"kanto", areas:[],
    info:"Gare du Magnéto-Train (vers Doublonville). Copieuse : rapporte-lui sa Poké Poupée (Carmin) pour le Passe Train. Améliorator à la Sylphe SARL." },
  { id:"route-7", name:"Route 7", kind:"route", req:"kanto", lp:"t", x:545, y:400, map:"kanto", areas:["kanto-route-7-area"] },
  { id:"celadopole", name:"Céladopole", kind:"ville", req:"kanto", lp:"t", x:440, y:400, map:"kanto", areas:["celadon-city-area"],
    extra: v => gsc(v,
      [["M. Mime","achat",null,`Casino : ${coins(3333)}`],["Évoli","achat",null,`Casino : ${coins(6666)}`],["Porygon","achat",null,`Casino : ${coins(9999)}`]],
      [["Pikachu","achat",null,`Casino : ${coins(2222)}`],["Porygon","achat",null,`Casino : ${coins(5555)}`],["Embrylex","achat",null,`Casino : ${coins(8888)}`]]),
    info:"Casino : les Pokémon s'échangent contre des jetons dans le bâtiment voisin." },
  { id:"route-12", name:"Route 12", kind:"route", req:"kanto", lp:"r", x:905, y:505, map:"kanto", areas:["kanto-route-12-area"],
    info:"Méga Canne : pêcheur de la maison de la route." },
  { id:"route-13", name:"Route 13", kind:"route", req:"kanto", lp:"b", x:850, y:686, map:"kanto", areas:["kanto-route-13-area"] },
  { id:"route-14", name:"Route 14", kind:"route", req:"kanto", lp:"b", x:762, y:708, map:"kanto", areas:["kanto-route-14-area"],
    extra: () => [trade("Ptéra", "Sur la route", "Leveinard", "Aero")] },
  { id:"route-15", name:"Route 15", kind:"route", req:"kanto", lp:"b", x:655, y:722, map:"kanto", areas:["kanto-route-15-area"] },
  { id:"route-16", name:"Route 16", kind:"route", req:"kanto", lp:"t", x:340, y:400, map:"kanto", areas:["kanto-route-16-area"] },
  { id:"route-17", name:"Route 17", kind:"route", req:"kanto", lp:"r", x:340, y:545, map:"kanto", areas:["kanto-route-17-area"], info:"Piste Cyclable." },
  { id:"route-18", name:"Route 18", kind:"route", req:"kanto", lp:"b", x:430, y:700, map:"kanto", areas:["kanto-route-18-area"] },
  { id:"parmanie", name:"Parmanie", kind:"ville", req:"kanto", lp:"b", x:545, y:700, map:"kanto", areas:["fuchsia-city-area"],
    info:"Le Parc Safari est fermé." },
  { id:"chenal-19", name:"Chenal 19", kind:"mer", req:"kanto", lp:"r", x:545, y:782, map:"kanto", areas:["kanto-sea-route-19-area"] },
  { id:"chenal-20", name:"Chenal 20", kind:"mer", req:"kanto", lp:"b", x:458, y:798, map:"kanto", areas:["kanto-sea-route-20-area"] },
  { id:"iles-ecume", name:"Îles Écume", kind:"ville", req:"kanto", lp:"b", x:372, y:795, map:"kanto", areas:[],
    info:"Auguste y a installé son Arène (Badge Volcan) depuis l'éruption de Cramois'Île." },
  { id:"cramoisile", name:"Cramois'Île", kind:"ville", req:"kanto", lp:"t", x:262, y:790, map:"kanto", areas:["cinnabar-island-area"],
    info:"Ravagée par le volcan : il ne reste que le Centre Pokémon." },
  { id:"chenal-21", name:"Chenal 21", kind:"mer", req:"kanto", lp:"r", x:250, y:712, map:"kanto", areas:["kanto-sea-route-21-area"] }
];

/* --------------------------------------------------------------------------
 * 5. Passages.
 * ------------------------------------------------------------------------ */
const LINKS: Link[] = [
  // Johto
  { a:"bourg-geon", b:"route-29" }, { a:"route-29", b:"ville-griotte" }, { a:"ville-griotte", b:"route-30" },
  { a:"route-30", b:"route-31" }, { a:"route-31", b:"mauville" }, { a:"route-31", b:"antre-noir" },
  { a:"route-29", b:"route-46" }, { a:"route-46", b:"antre-noir", note:"Entrée sud-est de l'Antre Noir" },
  { a:"mauville", b:"tour-chetiflor" }, { a:"mauville", b:"route-32" }, { a:"route-32", b:"ruines-alpha" },
  { a:"route-32", b:"caves-jumelles" }, { a:"caves-jumelles", b:"route-33" }, { a:"route-33", b:"ecorcia" },
  { a:"ecorcia", b:"puits-ramoloss" }, { a:"ecorcia", b:"bois-aux-chenes" },
  { a:"bois-aux-chenes", b:"route-34", req:["essaim"], note:"Arbre à couper (Coupe)" }, { a:"route-34", b:"doublonville" },
  { a:"doublonville", b:"route-35" }, { a:"route-35", b:"parc-naturel" }, { a:"parc-naturel", b:"route-36" },
  { a:"route-36", b:"mauville", req:["simularbre"], note:"Simularbre bloque la route" },
  { a:"route-36", b:"ruines-alpha", note:"Poste de garde vers les Ruines d'Alpha" },
  { a:"route-36", b:"route-37", req:["simularbre"] }, { a:"route-37", b:"rosalia" },
  { a:"rosalia", b:"tour-cendree" }, { a:"rosalia", b:"tour-carillon" },
  { a:"rosalia", b:"route-38" }, { a:"route-38", b:"route-39" }, { a:"route-39", b:"oliville" },
  { a:"oliville", b:"route-40", via:"surf" }, { a:"route-40", b:"route-41", via:"surf" },
  { a:"route-41", b:"irisia", via:"surf" }, { a:"route-41", b:"tourb-iles", via:"surf", note:"Tourbillons : Siphon" },
  { a:"rosalia", b:"route-42" }, { a:"route-42", b:"mont-creuset" }, { a:"route-42", b:"acajou", note:"Plans d'eau : Surf, ou par le Mont Creuset" },
  { a:"acajou", b:"route-43" }, { a:"route-43", b:"lac-colere" },
  { a:"acajou", b:"route-44", note:"Un Rocket bloque la route jusqu'au repaire" }, { a:"route-44", b:"route-de-glace" },
  { a:"route-de-glace", b:"ebenelle" }, { a:"ebenelle", b:"antre-dragon", via:"surf", note:"Derrière l'Arène" },
  { a:"ebenelle", b:"route-45" }, { a:"route-45", b:"antre-noir", note:"Entrée nord de l'Antre Noir" },
  { a:"route-45", b:"route-46", oneway:true, note:"Corniches : on ne remonte pas" },
  { a:"bourg-geon", b:"route-27", via:"surf", note:"En surfant vers l'est" },
  { a:"route-27", b:"chutes-tohjo", req:["lever"], note:"Cascade" }, { a:"chutes-tohjo", b:"route-26" },
  { a:"route-26", b:"route-victoire", note:"Poste de la Ligue : les gardes vérifient tes 8 badges" },
  { a:"route-victoire", b:"plateau-indigo" },
  // Johto ↔ Kanto
  { a:"oliville", b:"carmin", via:"boat", req:["kanto"], note:"L'Aquaria (Passe Bateau) : d'Oliville le lundi et le vendredi, de Carmin le mercredi et le dimanche" },
  { a:"doublonville", b:"safrania", via:"train", req:["centrale"], note:"Magnéto-Train (Passe Train)" },
  { a:"route-22", b:"route-victoire", note:"Poste de la Ligue" },
  { a:"route-22", b:"route-28", req:["kanto8"], note:"Poste de la Ligue : le Prof. Chen t'autorise après les 16 badges" },
  { a:"route-28", b:"mont-argente" },
  // Kanto
  { a:"bourg-palette", b:"route-1" }, { a:"route-1", b:"jadielle" }, { a:"jadielle", b:"route-22" },
  { a:"jadielle", b:"route-2" }, { a:"route-2", b:"argenta" },
  { a:"argenta", b:"route-3" }, { a:"route-3", b:"mont-selenite" },
  { a:"mont-selenite", b:"route-4", oneway:true, note:"Corniche : on ne remonte pas vers le Mont Sélénite" },
  { a:"route-4", b:"azuria" }, { a:"azuria", b:"route-24" }, { a:"route-24", b:"route-25" },
  { a:"azuria", b:"route-9", note:"Buisson à couper (Coupe)" }, { a:"route-9", b:"route-10" },
  { a:"route-10", b:"centrale", via:"surf", note:"En surfant sur la rivière de la Route 10" },
  { a:"route-10", b:"grotte-sombre" }, { a:"grotte-sombre", b:"lavanville" },
  { a:"azuria", b:"route-5" }, { a:"route-5", b:"safrania" }, { a:"safrania", b:"route-6" },
  { a:"route-5", b:"route-6", via:"tunnel", note:"Souterrain (évite Safrania)" },
  { a:"route-6", b:"carmin" }, { a:"carmin", b:"route-11" },
  { a:"route-11", b:"cave-taupiqueur", req:["centrale"], note:"Ronflex bloque l'entrée" },
  { a:"cave-taupiqueur", b:"route-2", via:"tunnel", note:"La Cave Taupiqueur ressort à l'est de la Route 2" },
  { a:"route-11", b:"route-12" }, { a:"lavanville", b:"route-12" },
  { a:"lavanville", b:"route-8" }, { a:"route-8", b:"safrania" },
  { a:"route-8", b:"route-7", via:"tunnel", note:"Souterrain (évite Safrania)" },
  { a:"safrania", b:"route-7" }, { a:"route-7", b:"celadopole" }, { a:"celadopole", b:"route-16" },
  { a:"route-16", b:"route-17", note:"Piste Cyclable" }, { a:"route-17", b:"route-18" }, { a:"route-18", b:"parmanie" },
  { a:"route-12", b:"route-13", via:"bridge", note:"Pont du Silence" }, { a:"route-13", b:"route-14" },
  { a:"route-14", b:"route-15" }, { a:"route-15", b:"parmanie" },
  { a:"parmanie", b:"chenal-19", via:"surf" }, { a:"chenal-19", b:"chenal-20", via:"surf" },
  { a:"chenal-20", b:"iles-ecume", via:"surf" }, { a:"iles-ecume", b:"cramoisile", via:"surf" },
  { a:"cramoisile", b:"chenal-21", via:"surf" }, { a:"chenal-21", b:"bourg-palette", via:"surf", note:"Au sud de Bourg Palette" }
];

const ACCESS_TEXT: Record<string, string> = {
  zephyr:"Badge Zéphyr", canne:"Canne", essaim:"Badge Essaim et CS Coupe", plaine:"Badge Plaine", simularbre:"Simularbre arrosé (Carapuce à O)",
  brume:"Badge Brume et CS Surf", supercanne:"Super Canne", choc:"Badge Choc (Vol)", mineral:"Badge Minéral",
  acajou:"Repaire Rocket d'Acajou", glacier:"Badge Glacier (Siphon)", radio:"Tour Radio libérée", lever:"Badge Lever (Cascade)",
  ligue:"Maître de la Ligue", kanto:"Passe Bateau (Aquaria vers Kanto)", centrale:"Centrale réparée (Poké Flûte, Passe Train)",
  megacanne:"Méga Canne", kanto8:"Les 16 badges"
};
const ZONE_ACCESS_TEXT: Record<string, Record<string, string>> = {
  "tourb-iles": { glacier:"Siphon (Badge Glacier) pour franchir les tourbillons" },
  "route-44": { acajou:"Repaire Rocket d'Acajou (le Rocket qui bloque s'en va)" },
  "mont-argente": { kanto8:"Les 16 badges (le Prof. Chen t'autorise)" }
};

/* --------------------------------------------------------------------------
 * 6. Cas particuliers, pierres et objets d'évolution.
 * ------------------------------------------------------------------------ */
const SPECIAL_ALL: Record<FormKey, string> = {
  "151": "Mew : aucune source dans Or / Argent / Cristal. Le Mew du bug de Rouge / Bleu / Jaune peut arriver par la Capsule Temps, mais Poké Transporter le refuse (seul le Mew officiel passe : Dresseur « GF », ID 22796). En pratique : pas de Mew de ce jeu dans HOME."
};
const SPECIAL_GS: Record<FormKey, string> = {
  "251": "Celebi : pas dans Or / Argent. La Console virtuelle de Cristal, elle, offre la GS Ball (Celebi au Bois aux Chênes, après la Ligue) : échange-le depuis Cristal (deux 3DS)."
};

/* 2e génération : aucune boutique ne vend de pierres. Le grand-père de Léo
 * (Route 25, Kanto) en offre une de chaque ; des Dresseurs dont on a le
 * numéro en rappellent d'autres ; Pierre Soleil = 1er prix du Concours. */
const GRANDPA = "le grand-père de Léo (Route 25, Kanto) en offre une";
const stones = (v: V): Record<string, Stone> => ({
  "Pierre Feu":    { price:null, req:"essaim", free:`Samson (Écolier, Route 36) en offre de temps en temps si tu as son numéro ; ${GRANDPA} si tu lui montres un ${v === 'a' ? 'Goupix' : 'Caninos'}`,
    spots:[{ zone:"route-36", note:"Samson (Écolier) : rappelle-le, il en donne parfois" }, { zone:"route-25", note:`grand-père de Léo : montre un ${v === 'a' ? 'Goupix' : 'Caninos'}` }] },
  "Pierre Eau":    { price:null, req:"brume", free:`Amédée (Pêcheur, Route 42) en offre de temps en temps si tu as son numéro ; ${GRANDPA} si tu lui montres un Stari`,
    spots:[{ zone:"route-42", note:"Amédée (Pêcheur) : rappelle-le" }, { zone:"route-25", note:"grand-père de Léo : montre un Stari" }] },
  "Pierre Foudre": { price:null, req:"simularbre", free:`Armelle (Fillette, Route 38) en offre de temps en temps si tu as son numéro ; ${GRANDPA} si tu lui montres un Pichu`,
    spots:[{ zone:"route-38", note:"Armelle (Fillette) : rappelle-la" }, { zone:"route-25", note:"grand-père de Léo : montre un Pichu" }] },
  "Pierre Plante": { price:null, req:"essaim", free:`Gina (Pique-Nique, Route 34) en offre de temps en temps si tu as son numéro ; ${GRANDPA} si tu lui montres un Mystherbe`,
    spots:[{ zone:"route-34", note:"Gina (Pique-Nique) : rappelle-la" }, { zone:"route-25", note:"grand-père de Léo : montre un Mystherbe" }] },
  "Pierre Soleil": { price:null, req:"essaim", free:"1er prix du Concours de Capture d'Insectes (Parc Naturel, mardi, jeudi, samedi) : une par concours gagné",
    spots:[{ zone:"parc-naturel", note:"1er prix du Concours (mardi, jeudi, samedi)", daily:true }] },
  "Pierre Lune":   { price:null, req: v === 'c' ? "zephyr" : "lever", free:`Mont Sélénite (Kanto) : une chaque lundi soir, là où dansent les Mélofée ; Chutes Tohjo (1)${v === 'c' ? " ; Ruines d'Alpha (1)" : ''} ; ta mère en achète parfois avec l'argent que tu lui confies`,
    spots:[...(v === 'c' ? [{ zone:"ruines-alpha", note:"1 au sol" }] : []), { zone:"chutes-tohjo", note:"1 près de la cascade" }, { zone:"mont-selenite", note:"le lundi soir, sur la place (Mélofée)", daily:true }] },
  "Roche Royale":  { price:null, req:"brume", free:"une au Puits Ramoloss (sous-sol, Surf + Force) ; sinon 2 % des Ramoloss et Têtarte sauvages la tiennent",
    spots:[{ zone:"puits-ramoloss", note:"au sous-sol (Surf, Force)" }] },
  "Peau Métal":    { price:null, req:"kanto", free:`une du grand-père de l'Aquaria (retrouve sa petite-fille, 1re traversée)${v === 'c' ? ' ; le Magnéton échangé à la Centrale en tient une' : ''} ; sinon tenue par des Magnéti sauvages`,
    spots:[{ zone:"oliville", note:"Aquaria : le grand-père, à la 1re traversée" }, ...(v === 'c' ? [{ zone:"centrale", note:"tenue par le Magnéton de l'échange" }] : [])] },
  "Écaille Draco": { price:null, req:"brume", free:"une au Mont Creuset ; sinon 2 % des Hypotrempe sauvages (Tourb'Îles) la tiennent",
    spots:[{ zone:"mont-creuset", note:"1 dans la grotte" }] },
  "Améliorator":   { price:null, req:"kanto", free:"une à la Sylphe SARL (Safrania)", spots:[{ zone:"safrania", note:"Sylphe SARL" }] }
});

/* --------------------------------------------------------------------------
 * 7. Assemblage par version.
 * ------------------------------------------------------------------------ */
const WILD: Record<string, EncMode> = { sol:'sol', eau:'eau', canne:'canne', 'super-canne':'super-canne', 'mega-canne':'mega-canne',
  'eclate-roc':'eclate-roc', 'coup-boule':'coup-boule', essaim:'essaim' };
const TIME = ['le matin', 'le jour', 'la nuit'];
/** Étage lisible d'un lieu PokéAPI (« mt-mortar-b1f » → « 1er sous-sol »). */
function floorName(area: string): string {
  const fixed: Record<string, string> = {
    'dark-cave-violet-city-entrance': 'côté Mauville', 'dark-cave-blackthorn-city-entrance': 'côté Ébènelle',
    'ruins-of-alph-outside': 'dehors', 'mt-mortar-lower-cave': 'grotte du bas', 'mt-mortar-upper-cave': 'grotte du haut',
    'mt-silver-outside': 'dehors', 'mt-silver-top': 'sommet', 'vermilion-city-ss-anne-dock': 'quai de l’Aquaria'
  };
  if (fixed[area]) return fixed[area];
  const room = area.match(/interior-([a-d])$/);
  if (room) return `salle ${room[1].toUpperCase()}`;
  const m = area.match(/-(b?)(\d)f$/);
  if (m) return m[1] ? `${m[2]}e sous-sol`.replace(/^1e/, '1er') : m[2] === '1' ? 'rez-de-chaussée' : `${Number(m[2]) - 1}e étage`.replace(/^1e/, '1er');
  return '';
}
/** « la nuit », « le matin et le jour », ou le détail des taux s'ils changent sans s'annuler. */
function timeNote(t: number[]): string {
  if (t[0] === t[1] && t[1] === t[2]) return '';
  const on = [0, 1, 2].filter(i => t[i] > 0);
  if (on.length < 3) return on.map(i => TIME[i]).join(' et ').replace(/^/, 'seulement ');
  return `matin ${t[0]} % · jour ${t[1]} % · nuit ${t[2]} %`;
}

function wildEncounters(areas: string[], v: V): Encounter[] {
  const best = new Map<string, { n: number; m: EncMode; t: number[]; rate: number; lv: [number, number]; at: string[] }>();
  const multi = areas.length > 1;
  for (const a of areas) {
    for (const row of AREAS[a] || []) {
      const [n, m] = row;
      const mode = WILD[m];
      const x = row[COL[v]] as Rate;
      const t = Array.isArray(x) ? x : [x, x, x];
      const rate = Math.max(...t);
      const lo = row[5] as number, hi = row[6] as number;
      if (!mode || !rate) continue;
      const k = `${n}|${mode}`;
      const cur = best.get(k);
      if (!cur) best.set(k, { n, m: mode, t: [...t], rate, lv: [lo, hi], at: [a] });
      else {
        cur.lv = [Math.min(cur.lv[0], lo), Math.max(cur.lv[1], hi)];
        cur.t = cur.t.map((y, i) => Math.max(y, t[i]));
        if (rate > cur.rate) { cur.rate = rate; cur.at = [a]; } else if (rate === cur.rate) cur.at.push(a);
      }
    }
  }
  // Essaim : on ne garde que les Pokémon qu'il rend plus fréquents (Insolourdo : 1 % → 40 %) ;
  // les autres de la table d'essaim sont déjà dans la table normale.
  const usual: Record<number, number> = {};
  for (const b of best.values()) if (b.m !== 'essaim') usual[b.n] = Math.max(usual[b.n] || 0, b.rate);
  return [...best.values()].filter(b => b.m !== 'essaim' || b.rate > (usual[b.n] || 0)).map(b => {
    const lv = b.lv[0] === b.lv[1] ? `niv. ${b.lv[0]}` : `niv. ${b.lv[0]}-${b.lv[1]}`;
    const where = multi && b.at.length < areas.length ? [...new Set(b.at.map(floorName).filter(Boolean))] : [];
    const parts = [lv, timeNote(b.t), where.length ? `${b.rate} % : ${where.join(', ')}` : '',
      b.m === 'essaim' ? 'pendant un essaim (un Dresseur te l’annonce au téléphone)' : ''].filter(Boolean);
    return [nameOf(String(b.n)), b.m, b.rate, parts.join(' · ')] as Encounter;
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
  return (SPECIES_OF[v] = new Set(JOHTO.filter(k => names.has(nameOf(k)))));
}
/** Faisable dans la version : donné, issu d'une pré-évolution faisable, ou
 *  éclos d'un œuf (premier de la lignée, bébé compris) pondu par un membre faisable. */
function reachIn(v: V): (k: FormKey) => boolean {
  const mine = speciesOf(v);
  const children: Record<FormKey, FormKey[]> = {};
  for (const [k, e] of Object.entries(EVOLUTIONS)) (children[e.from] ||= []).push(k);
  const memo: Record<FormKey, boolean> = {};
  const up = (k: FormKey): boolean => mine.has(k) || (!!EVOLUTIONS[k] && up(EVOLUTIONS[k].from));
  const line = (k: FormKey): FormKey[] => [k, ...(children[k] || []).flatMap(line)];
  return k => (memo[k] ??= up(k) || (!EVOLUTIONS[k] && !NO_EGG.has(k) && line(k).some(up)));
}
/** Lignées qui ne pondent pas en 2e génération (Pension) : légendaires,
 *  Métamorph (il sert de parent), Zarbi. Les bébés (Pichu, Togepi…) éclosent
 *  des œufs de leur évolution : Togetic (groupes Aérien / Fée) pond des Togepi. */
const NO_EGG = new Set(['132', '144', '145', '146', '150', '151', '243', '244', '245', '249', '250', '251', '201']);

const CACHE: Partial<Record<Vc2Version, GameData>> = {};

export function vc2Data(version: Vc2Version): GameData {
  if (CACHE[version]) return CACHE[version]!;
  const v: V = version === 'argent' ? 'a' : version === 'cristal' ? 'c' : 'o';
  const ZONES: Zone[] = ZONE_DEFS.map(({ areas, extra, ...z }) => ({ ...z, enc: [...wildEncounters(areas, v), ...(extra ? extra(v) : [])] }));
  const AWAY_REASON: Record<FormKey, string> = {};
  // Lignées absentes de cette version : « Exclusif Argent » si une autre version
  // les donne, sinon Capsule Temps. On étiquette leur premier Pokémon seulement.
  const reach = reachIn(v);
  const others = (['o', 'a', 'c'] as V[]).filter(o => o !== v);
  const reachOther = Object.fromEntries(others.map(o => [o, reachIn(o)])) as Record<V, (k: FormKey) => boolean>;
  const SPECIAL: Record<FormKey, string> = { ...SPECIAL_ALL, ...(v === 'c' ? {} : SPECIAL_GS) };
  for (const k of JOHTO) {
    if (reach(k) || SPECIAL[k] || EVOLUTIONS[k]) continue;
    const has = others.filter(o => reachOther[o](k));
    AWAY_REASON[k] = has.length ? `Exclusif ${has.map(o => VNAME[o]).join(' / ')}`
      : 'Pas dans Or / Argent / Cristal : à recevoir de Rouge / Bleu / Jaune (Capsule Temps)';
  }
  ['152', '155', '158'].forEach(k => { AWAY_REASON[k] ||= 'Starter non choisi'; });
  const others2 = others.map(o => VNAME[o]).join(' ou ');
  const data: GameData = {
    game: 'vc2', version, title: VNAME[v],
    SPECIES_KEYS: JOHTO, EXTRA_KEYS: [], mainLabel: 'Johto',
    extra: { label: 'Rien d’autre en 2e génération', short: '—', hint: 'Les 251 du Pokédex de Johto, c’est tout le Pokédex de ce jeu' },
    EVOLUTIONS, MILESTONES, ZONES, LINKS, ACCESS_TEXT, ZONE_ACCESS_TEXT, AWAY_REASON, SPECIAL, STONES: stones(v),
    // Pas de boutique de pierres en 2e génération : le « magasin » est le grand-père de Léo.
    shop: { zone: 'route-25', text: 'grand-père de Léo (Route 25)' },
    MODE_REQ: { eau: ['brume'], canne: ['canne'], 'super-canne': ['supercanne'], 'mega-canne': ['megacanne'],
      'eclate-roc': ['simularbre'], 'coup-boule': ['essaim'], essaim: ['zephyr'] },
    flyMilestone: 'choc', surfMilestone: 'brume',
    away: {
      method: 'Avec un ami (câble link)', badge: 'Avec un ami', reason: `Pas faisable seul dans ${VNAME[v]}`,
      steps: () => [
        `Échange avec un ami, ou avec ton jeu ${others2} sur une autre 3DS : deux 3DS côte à côte, Club Câble au 1er étage d’un Centre Pokémon`,
        'Depuis Rouge / Bleu / Jaune (Console virtuelle) : la Capsule Temps (Club Câble, comptoir de droite) échange les Pokémon de Kanto, sans objet ni capacité de 2e génération'
      ]
    },
    tradeEvoFriend: true,
    breeding: { req: 'essaim', zone: 'route-34', where: 'Pension de la Route 34', noEgg: [...NO_EGG] },
    tradePlace: z => `à ${z}`,
    maps: [{ id: 'johto', name: 'Johto', terrain: 'johto' }, { id: 'kanto', name: 'Kanto', terrain: 'kanto' }],
    // Living dex : un Pokémon gardé par forme, transféré DEPUIS ce jeu dans HOME.
    goal: 'living',
    askChoice: ['starter'],
    hunt: false
  };
  CACHE[version] = data;
  return data;
}
