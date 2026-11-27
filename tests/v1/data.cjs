/* ==========================================================================
 * data.js — Données de jeu : Pokémon Let's Go, Évoli (version ÉVOLI uniquement)
 * --------------------------------------------------------------------------
 * Ce fichier ne contient QUE des données (aucune logique). Il est lu par
 * engine.js (calculs) et app.js (interface).
 *
 * Sources (vérifiées le 26/11/2026) :
 *   - Taux de rencontre par zone : Pokébip, pages « Localisations Kanto »
 *     de Let's Go Pikachu/Évoli (taux identiques au Pokédex de pokemondb).
 *   - Présence des espèces par zone : recoupée avec le jeu de données PokéAPI
 *     (version « lets-go-eevee »).
 *   - Cadeaux / échanges internes : Serebii (gift.shtml, trade.shtml) + Pokébip.
 *   - Évolutions : PokéAPI (méthodes Gen 7) + particularités LGPE
 *     (ex. Miaouss d'Alola évolue au niv. 28 dans LGPE, pas par bonheur).
 *
 * Conventions :
 *   - Les Pokémon sont désignés par leur NOM FRANÇAIS dans les zones (lisible),
 *     convertis en clés par engine.js ; une faute de frappe y est signalée
 *     au chargement (console + bandeau).
 *   - Clés internes : "25" = Pikachu (n° national) ; "a26" = Raichu d'Alola.
 *   - Taux : pourcentage d'apparition dans le mode concerné (herbe/grotte, eau,
 *     ciel). null = apparition rare (taux non publié, dopé par le combo).
 *   - Quand une zone a plusieurs étages, on garde le MEILLEUR taux et on
 *     précise l'étage dans la note.
 * ========================================================================== */

'use strict';

/* --------------------------------------------------------------------------
 * 1. Noms français des 153 espèces du Pokédex de Let's Go (1-151 + Meltan,
 *    Melmetal). Graphies officielles (Nœunœuf avec ligature).
 * ------------------------------------------------------------------------ */
const SPECIES_NAMES = {
  1:"Bulbizarre", 2:"Herbizarre", 3:"Florizarre", 4:"Salamèche", 5:"Reptincel", 6:"Dracaufeu",
  7:"Carapuce", 8:"Carabaffe", 9:"Tortank", 10:"Chenipan", 11:"Chrysacier", 12:"Papilusion",
  13:"Aspicot", 14:"Coconfort", 15:"Dardargnan", 16:"Roucool", 17:"Roucoups", 18:"Roucarnage",
  19:"Rattata", 20:"Rattatac", 21:"Piafabec", 22:"Rapasdepic", 23:"Abo", 24:"Arbok",
  25:"Pikachu", 26:"Raichu", 27:"Sabelette", 28:"Sablaireau", 29:"Nidoran♀", 30:"Nidorina",
  31:"Nidoqueen", 32:"Nidoran♂", 33:"Nidorino", 34:"Nidoking", 35:"Mélofée", 36:"Mélodelfe",
  37:"Goupix", 38:"Feunard", 39:"Rondoudou", 40:"Grodoudou", 41:"Nosferapti", 42:"Nosferalto",
  43:"Mystherbe", 44:"Ortide", 45:"Rafflesia", 46:"Paras", 47:"Parasect", 48:"Mimitoss",
  49:"Aéromite", 50:"Taupiqueur", 51:"Triopikeur", 52:"Miaouss", 53:"Persian", 54:"Psykokwak",
  55:"Akwakwak", 56:"Férosinge", 57:"Colossinge", 58:"Caninos", 59:"Arcanin", 60:"Ptitard",
  61:"Têtarte", 62:"Tartard", 63:"Abra", 64:"Kadabra", 65:"Alakazam", 66:"Machoc",
  67:"Machopeur", 68:"Mackogneur", 69:"Chétiflor", 70:"Boustiflor", 71:"Empiflor", 72:"Tentacool",
  73:"Tentacruel", 74:"Racaillou", 75:"Gravalanch", 76:"Grolem", 77:"Ponyta", 78:"Galopa",
  79:"Ramoloss", 80:"Flagadoss", 81:"Magnéti", 82:"Magnéton", 83:"Canarticho", 84:"Doduo",
  85:"Dodrio", 86:"Otaria", 87:"Lamantine", 88:"Tadmorv", 89:"Grotadmorv", 90:"Kokiyas",
  91:"Crustabri", 92:"Fantominus", 93:"Spectrum", 94:"Ectoplasma", 95:"Onix", 96:"Soporifik",
  97:"Hypnomade", 98:"Krabby", 99:"Krabboss", 100:"Voltorbe", 101:"Électrode", 102:"Nœunœuf",
  103:"Noadkoko", 104:"Osselait", 105:"Ossatueur", 106:"Kicklee", 107:"Tygnon", 108:"Excelangue",
  109:"Smogo", 110:"Smogogo", 111:"Rhinocorne", 112:"Rhinoféros", 113:"Leveinard", 114:"Saquedeneu",
  115:"Kangourex", 116:"Hypotrempe", 117:"Hypocéan", 118:"Poissirène", 119:"Poissoroy", 120:"Stari",
  121:"Staross", 122:"M. Mime", 123:"Insécateur", 124:"Lippoutou", 125:"Élektek", 126:"Magmar",
  127:"Scarabrute", 128:"Tauros", 129:"Magicarpe", 130:"Léviator", 131:"Lokhlass", 132:"Métamorph",
  133:"Évoli", 134:"Aquali", 135:"Voltali", 136:"Pyroli", 137:"Porygon", 138:"Amonita",
  139:"Amonistar", 140:"Kabuto", 141:"Kabutops", 142:"Ptéra", 143:"Ronflex", 144:"Artikodin",
  145:"Électhor", 146:"Sulfura", 147:"Minidraco", 148:"Draco", 149:"Dracolosse", 150:"Mewtwo",
  151:"Mew", 808:"Meltan", 809:"Melmetal"
};

/* --------------------------------------------------------------------------
 * 2. Formes d'Alola (18). Toutes s'obtiennent par échange interne, par
 *    évolution d'une forme échangée, ou via Pokémon GO (Parc GO).
 *    Dans la version Évoli, PAS d'échange pour Sabelette ni Tadmorv d'Alola
 *    (ces échanges sont propres à la version Pikachu) → GO obligatoire.
 * ------------------------------------------------------------------------ */
const ALOLA = {
  a19:  { base: 19,  name: "Rattata d'Alola" },
  a20:  { base: 20,  name: "Rattatac d'Alola" },
  a26:  { base: 26,  name: "Raichu d'Alola" },
  a27:  { base: 27,  name: "Sabelette d'Alola" },
  a28:  { base: 28,  name: "Sablaireau d'Alola" },
  a37:  { base: 37,  name: "Goupix d'Alola" },
  a38:  { base: 38,  name: "Feunard d'Alola" },
  a50:  { base: 50,  name: "Taupiqueur d'Alola" },
  a51:  { base: 51,  name: "Triopikeur d'Alola" },
  a52:  { base: 52,  name: "Miaouss d'Alola" },
  a53:  { base: 53,  name: "Persian d'Alola" },
  a74:  { base: 74,  name: "Racaillou d'Alola" },
  a75:  { base: 75,  name: "Gravalanch d'Alola" },
  a76:  { base: 76,  name: "Grolem d'Alola" },
  a88:  { base: 88,  name: "Tadmorv d'Alola" },
  a89:  { base: 89,  name: "Grotadmorv d'Alola" },
  a103: { base: 103, name: "Noadkoko d'Alola" },
  a105: { base: 105, name: "Ossatueur d'Alola" }
};

/* --------------------------------------------------------------------------
 * 3. Évolutions : clé de la forme évoluée → { from, how }.
 *    how : { lvl: N } | { item: 'Pierre X' } | { trade: true } | { candy: true }
 *    Une évolution par échange est IMPOSSIBLE en solo : seule issue = Parc GO.
 * ------------------------------------------------------------------------ */
const EVOLUTIONS = {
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
  "105":{from:"104",how:{lvl:28}}, "110":{from:"109",how:{lvl:35}},
  "112":{from:"111",how:{lvl:42}}, "117":{from:"116",how:{lvl:32}},
  "119":{from:"118",how:{lvl:33}}, "121":{from:"120",how:{item:"Pierre Eau"}},
  "130":{from:"129",how:{lvl:20}},
  "134":{from:"133",how:{item:"Pierre Eau"}}, "135":{from:"133",how:{item:"Pierre Foudre"}},
  "136":{from:"133",how:{item:"Pierre Feu"}},
  "139":{from:"138",how:{lvl:40}}, "141":{from:"140",how:{lvl:40}},
  "148":{from:"147",how:{lvl:30}}, "149":{from:"148",how:{lvl:55}},
  "809":{from:"808",how:{candy:true}},
  // Formes d'Alola
  "a20":{from:"a19",how:{lvl:20}},
  "a28":{from:"a27",how:{item:"Pierre Glace"}},
  "a38":{from:"a37",how:{item:"Pierre Glace"}},
  "a51":{from:"a50",how:{lvl:26}},
  "a53":{from:"a52",how:{lvl:28}},          // niv. 28 dans LGPE (pas de bonheur)
  "a75":{from:"a74",how:{lvl:25}},
  "a76":{from:"a75",how:{trade:true}},
  "a89":{from:"a88",how:{lvl:38}}
};

/* --------------------------------------------------------------------------
 * 4. Jalons de progression (ordre de l'histoire). Chaque zone/rencontre
 *    indique le jalon qui la débloque. Le joueur coche ses jalons.
 * ------------------------------------------------------------------------ */
const MILESTONES = [
  { id:"depart",     label:"Départ de Bourg Palette",           hint:"Routes 1, 2, 22, Forêt de Jade" },
  { id:"roche",      label:"Badge Roche (Pierre)",              hint:"Route 3, Mont Sélénite, Route 4 → Azuria" },
  { id:"cascade",    label:"Badge Cascade (Ondine)",            hint:"Routes 5-6, Souterrain, Carmin sur Mer, Route 11, Cave Taupiqueur" },
  { id:"billet",     label:"Passe Bateau (Léo, Route 25)",      hint:"Permet de monter sur l'Océane" },
  { id:"tranchage",  label:"TS Tranchage (Océane)",             hint:"Buisson à l'est d'Azuria → Routes 9-10 ; Vieil Ambre au Musée d'Argenta" },
  { id:"foudre",     label:"Badge Foudre (Major Bob)",          hint:"" },
  { id:"lumiere",    label:"TS Lumière (Route 2 est)",          hint:"Grotte Sombre praticable" },
  { id:"grotte",     label:"Grotte Sombre traversée",           hint:"Lavanville, Route 8, Souterrain, Route 7, Céladopole" },
  { id:"prisme",     label:"Badge Prisme (Erika) + Thé",        hint:"Pierre donne le Thé → accès à Safrania (Dojo)" },
  { id:"envol",      label:"Repaire Rocket + TS Envol",         hint:"Scope Sylphe → Tour Pokémon" },
  { id:"flute",      label:"Poké Flûte (Tour Pokémon)",         hint:"Réveiller les Ronflex → Routes 12-18, Parmanie" },
  { id:"sylphe",     label:"Sylphe SARL libérée",               hint:"Lokhlass offert, puis Porygon à Safrania" },
  { id:"navigation", label:"TS Navigation (Parmanie)",          hint:"Surf : eau de toutes les routes, Centrale, Chenaux 19-21, Cramois'Île" },
  { id:"mainforte",  label:"TS Main-Forte (Parmanie)",          hint:"Îles Écume (sous-sols), Route Victoire" },
  { id:"terre",      label:"8 badges",                          hint:"Route 23, Route Victoire, Plateau Indigo" },
  { id:"ligue",      label:"Maître de la Ligue",                hint:"Caverne Azurée, apparitions rares dans le ciel, fossiles quotidiens" }
];

/* --------------------------------------------------------------------------
 * 5. Raccourcis pour les rencontres « ciel » communes à beaucoup de routes.
 *    Format d'une rencontre : [nom, mode, taux, note?, jalonsEnPlus?[], groupe?]
 *    - jalonsEnPlus : jalons exigés EN PLUS de celui de la zone.
 *    - groupe : cadeaux mutuellement exclusifs (un seul possible dans le groupe :
 *      « dojo » = Kicklee/Tygnon, « fossile-ms » = Nautile/Dôme du Mont Sélénite).
 *    mode ∈ sol | eau | ciel | rare | rare-eau | rare-ciel | fixe | cadeau |
 *           echange | fossile | achat
 *    - cadeau/fixe : une seule fois. fossile/achat : répétable.
 *    - « eau » exige automatiquement le jalon « navigation ».
 *    - « rare-ciel » exige automatiquement le jalon « ligue ».
 * ------------------------------------------------------------------------ */
const SKY_ROUCOOL = [["Roucool","ciel",60],["Roucoups","ciel",35],["Roucarnage","ciel",5]];
const SKY_PIAFABEC = [["Piafabec","ciel",60],["Rapasdepic","ciel",40]];
const SKY_RARES = [
  ["Dracaufeu","rare-ciel",null],["Dracolosse","rare-ciel",null],
  ["Artikodin","rare-ciel",null,"Après l'avoir capturé une 1re fois (très rare)"],
  ["Électhor","rare-ciel",null,"Après l'avoir capturé une 1re fois (très rare)"],
  ["Sulfura","rare-ciel",null,"Après l'avoir capturé une 1re fois (très rare)"]
];
const LEVEINARD = ["Leveinard","rare",null];

/* --------------------------------------------------------------------------
 * 6. Zones. x/y = position sur la carte schématique (viewBox 1000×760).
 *    req = jalon nécessaire pour y accéder. kind sert au style du nœud.
 *    lp = position de l'étiquette sur la carte (r/l/t/b, défaut r).
 * ------------------------------------------------------------------------ */
const ZONES = [
  // ---- Ouest / départ ---------------------------------------------------
  { id:"bourg-palette", name:"Bourg Palette", kind:"ville", req:"depart", x:230, y:560,
    enc:[], info:"Ton Évoli partenaire ne peut pas aller dans HOME : il faudra 4 Évoli sauvages (Route 17)." },
  { id:"route-1", name:"Route 1", kind:"route", req:"depart", x:230, y:490,
    enc:[["Roucool","sol",40],["Rattata","sol",30],["Chétiflor","sol",30], ...SKY_ROUCOOL, ...SKY_RARES] },
  { id:"jadielle", name:"Jadielle", kind:"ville", req:"depart", x:230, y:420, enc:[],
    info:"8e Arène (Giovanni) ouverte en fin de jeu." },
  { id:"route-22", name:"Route 22", kind:"route", req:"depart", lp:"t", x:140, y:420,
    enc:[["Rattata","sol",30],["Piafabec","sol",30],["Nidoran♀","sol",20],["Nidoran♂","sol",20],
         ["Ptitard","eau",45],["Têtarte","eau",10],["Magicarpe","eau",45], ...SKY_PIAFABEC, ...SKY_RARES] },
  { id:"route-2", name:"Route 2", kind:"route", req:"depart", lp:"l", x:230, y:355,
    enc:[["Roucool","sol",30],["Rattata","sol",20],["Chétiflor","sol",20],["Chenipan","sol",15],["Aspicot","sol",15],
         ...SKY_ROUCOOL, ...SKY_RARES],
    info:"TS Lumière : assistant du Prof. Chen à l'est (accès par la Cave Taupiqueur ou par Tranchage). Pierre Plante au sol." },
  { id:"foret-de-jade", name:"Forêt de Jade", kind:"grotte", req:"depart", x:230, y:285,
    enc:[["Aspicot","sol",25],["Chenipan","sol",24],["Roucool","sol",15],["Chrysacier","sol",10],["Coconfort","sol",10],
         ["Chétiflor","sol",10],["Pikachu","sol",5],["Dardargnan","sol",1],["Bulbizarre","rare",null]],
    info:"Papilusion n'apparaît PAS ici dans Évoli (contrairement au guide de Gemini) : évolution de Chrysacier." },
  { id:"argenta", name:"Argenta", kind:"ville", req:"depart", x:230, y:200,
    enc:[["Ptéra","cadeau",null,"Vieil Ambre au Musée (entrée arrière, Tranchage), à ressusciter à Cramois'Île",["tranchage","navigation"]]] },

  // ---- Nord ---------------------------------------------------------------
  { id:"route-3", name:"Route 3", kind:"route", req:"roche", x:320, y:200,
    enc:[["Rattata","sol",40],["Piafabec","sol",40],["Abo","sol",20],["Salamèche","rare",null], ...SKY_PIAFABEC, ...SKY_RARES] },
  { id:"mont-selenite", name:"Mont Sélénite", kind:"grotte", req:"roche", x:410, y:170,
    enc:[["Nosferapti","sol",40],["Racaillou","sol",40,"34 % au 2e sous-sol"],["Paras","sol",15],
         ["Mélofée","sol",9,"9 % au 2e sous-sol, 4 % ailleurs"],["Onix","sol",1],["Mélodelfe","sol",1,"2e sous-sol uniquement"],
         LEVEINARD,
         ["Amonita","cadeau",null,"Nautile, à ressusciter à Cramois'Île. Un seul fossile au choix ici (Nautile OU Dôme)",["navigation"],"fossile-ms"],
         ["Kabuto","cadeau",null,"Fossile Dôme, à ressusciter à Cramois'Île. Un seul fossile au choix ici (Nautile OU Dôme)",["navigation"],"fossile-ms"]],
    info:"Pierres Lune dans les cratères du 2e sous-sol (une se renouvelle chaque jour)." },
  { id:"route-4", name:"Route 4", kind:"route", req:"roche", x:500, y:200,
    enc:[["Piafabec","sol",40],["Rattata","sol",35],["Abo","sol",20],["Psykokwak","sol",5],["Salamèche","rare",null],
         ["Tentacool","eau",45],["Magicarpe","eau",45],["Tentacruel","eau",10],
         ["Magicarpe","achat",null,"500 ₽ au Centre Pokémon"], ...SKY_PIAFABEC, ...SKY_RARES] },
  { id:"azuria", name:"Azuria", kind:"ville", req:"roche", x:600, y:200,
    enc:[["Bulbizarre","cadeau",null,"Maison à gauche du Centre Pokémon, si tu as capturé plus de 30 Pokémon (doublons compris)"],
         ["Rattata d'Alola","echange",null,"Centre Pokémon : donne un Rattata (répétable)"]] },
  { id:"route-24", name:"Route 24", kind:"route", req:"roche", lp:"r", x:600, y:115,
    enc:[["Roucool","sol",20],["Mimitoss","sol",20],["Miaouss","sol",20],["Psykokwak","sol",20],["Chétiflor","sol",20],
         ["Carapuce","rare",null],["Tentacool","eau",45],["Magicarpe","eau",45],["Tentacruel","eau",10],
         ["Salamèche","cadeau",null,"Dresseur au nord du Pont Pépite, si tu as capturé plus de 50 Pokémon"],
         ...SKY_ROUCOOL, ...SKY_RARES] },
  { id:"route-25", name:"Route 25", kind:"route", req:"roche", x:710, y:80,
    enc:[["Roucool","sol",20],["Mimitoss","sol",20],["Miaouss","sol",20],["Psykokwak","sol",20],["Chétiflor","sol",20],
         ["Carapuce","rare",null],["Ptitard","eau",45],["Magicarpe","eau",45],["Têtarte","eau",10],
         ...SKY_ROUCOOL, ...SKY_RARES],
    info:"Maison de Léo : Passe Bateau." },
  { id:"caverne-azuree", name:"Caverne Azurée", kind:"grotte", req:"ligue", lp:"l", x:505, y:110,
    enc:[["Nosferalto","sol",20],["Gravalanch","sol",20,"20 % au 1er étage"],["Excelangue","sol",15],["Akwakwak","sol",15],
         ["Nosferapti","sol",10],["Racaillou","sol",10],["Rhinocorne","sol",10],["Rhinoféros","sol",10,"10 % au 1er étage"],
         ["Leveinard","sol",10,"1er étage uniquement (pas rare ici)"],["Psykokwak","sol",5],["Métamorph","sol",5],
         ["Ronflex","rare",null],
         ["Ptitard","eau",45],["Magicarpe","eau",45],["Têtarte","eau",9],["Tartard","eau",1],
         ["Mewtwo","fixe",null,"Sous-sol, niv. 70"],
         ["Amonita","fossile",null,"Point scintillant au centre (1er étage / sous-sol), renouvelé chaque jour"],
         ["Kabuto","fossile",null,"Point scintillant, renouvelé chaque jour"],
         ["Ptéra","fossile",null,"Vieil Ambre possible au point scintillant, renouvelé chaque jour"]],
    info:"Accès en surfant depuis Azuria, après la Ligue." },

  // ---- Centre / est ------------------------------------------------------
  { id:"route-5", name:"Route 5", kind:"route", req:"cascade", x:600, y:285,
    enc:[["Rattata","sol",30],["Roucool","sol",20],["Goupix","sol",20],["Rondoudou","sol",15],["Roucoups","sol",10],["Abra","sol",5],
         LEVEINARD, ...SKY_ROUCOOL] },
  { id:"route-6", name:"Route 6", kind:"route", req:"cascade", x:600, y:465,
    enc:[["Roucool","sol",20],["Rattata","sol",20],["Goupix","sol",20],["Rondoudou","sol",15],["Roucoups","sol",10],["Psykokwak","sol",10],
         ["Abra","sol",5],LEVEINARD,["Poissirène","eau",45],["Magicarpe","eau",45],["Poissoroy","eau",10],
         ...SKY_ROUCOOL, ...SKY_RARES] },
  { id:"carmin", name:"Carmin sur Mer", kind:"ville", req:"cascade", lp:"l", x:600, y:545,
    enc:[["Carapuce","cadeau",null,"Agent Jenny, si tu as capturé plus de 60 Pokémon (après le Badge Foudre)",["foudre"]],
         ["Arcanin","cadeau",null,"Homme au sud du Centre : réponds « Miaouss », capture 5 Miaouss, reviens le voir"],
         ["Racaillou d'Alola","echange",null,"Centre Pokémon : donne un Racaillou (répétable)"]] },
  { id:"route-11", name:"Route 11", kind:"route", req:"cascade", x:700, y:545,
    enc:[["Roucool","sol",25],["Rattata","sol",25],["Soporifik","sol",25],["Roucoups","sol",10],["Rattatac","sol",10],["M. Mime","sol",5],
         LEVEINARD,["Tentacool","eau",30],["Hypotrempe","eau",30],["Magicarpe","eau",30],["Tentacruel","eau",5],["Hypocéan","eau",5],
         ...SKY_ROUCOOL, ...SKY_RARES],
    info:"Hypnomade n'est sauvage nulle part dans Évoli : évolution de Soporifik (niv. 26)." },
  { id:"cave-taupiqueur", name:"Cave Taupiqueur", kind:"grotte", req:"cascade", x:690, y:625,
    enc:[["Taupiqueur","sol",85],["Nosferapti","sol",10],["Triopikeur","sol",5],LEVEINARD],
    info:"Tunnel entre la Route 11 et la Route 2 (est)." },
  { id:"route-9", name:"Route 9", kind:"route", req:"tranchage", x:700, y:200,
    enc:[["Rattata","sol",20],["Piafabec","sol",20],["Nidoran♀","sol",15],["Nidoran♂","sol",15],["Rattatac","sol",10],["Rapasdepic","sol",10],
         ["Nidorina","sol",5],["Nidorino","sol",5],LEVEINARD, ...SKY_PIAFABEC, ...SKY_RARES] },
  { id:"route-10", name:"Route 10", kind:"route", req:"tranchage", x:800, y:200,
    enc:[["Rattata","sol",15],["Piafabec","sol",15],["Nidoran♀","sol",15],["Nidoran♂","sol",15],["Rattatac","sol",10],["Rapasdepic","sol",10],
         ["Krabby","sol",10],["Nidorina","sol",5],["Nidorino","sol",5],LEVEINARD,
         ["Tentacool","eau",45],["Magicarpe","eau",45],["Tentacruel","eau",5],
         ["Minidraco","eau",4,"Dans l'eau (pas les herbes) : cours d'eau vers la Centrale"],
         ["Draco","eau",1,"Dans l'eau uniquement"],
         ...SKY_PIAFABEC, ...SKY_RARES],
    info:"Minidraco/Draco = SURF sur le cours d'eau (TS Navigation). Pierre Foudre au sol près de la Centrale." },
  { id:"centrale", name:"Centrale", kind:"grotte", req:"navigation", lp:"b", x:890, y:255,
    enc:[["Smogo","sol",25],["Magnéti","sol",23],["Voltorbe","sol",23],["Élektek","sol",14],["Magnéton","sol",5],["Électrode","sol",5],
         ["Smogogo","sol",5],LEVEINARD,["Électhor","fixe",null,"Fond de la Centrale, niv. 50"],
         ["Électrode","fixe",null,"Faux objets : rencontres fixes niv. 42"]],
    info:"Accès en surfant sur la Route 10. Pierre Foudre au sol." },
  { id:"grotte-sombre", name:"Grotte Sombre", kind:"grotte", req:"lumiere", x:800, y:290,
    enc:[["Nosferapti","sol",20,"20 % au RdC, 10 % au sous-sol"],["Nosferalto","sol",20,"20 % au sous-sol, 10 % au RdC"],
         ["Racaillou","sol",20,"20 % au RdC"],["Gravalanch","sol",20,"20 % au sous-sol"],["Machoc","sol",10],["Onix","sol",10],
         ["Rhinocorne","sol",10],["Osselait","sol",9],["Kangourex","sol",1],["Salamèche","rare",null]],
    info:"Onix y est à 10 % : bien mieux qu'au Mont Sélénite (1 %)." },
  { id:"lavanville", name:"Lavanville", kind:"ville", req:"grotte", lp:"b", x:800, y:375,
    enc:[["Taupiqueur d'Alola","echange",null,"Centre Pokémon : donne un Taupiqueur (répétable)"]] },
  { id:"tour-pokemon", name:"Tour Pokémon", kind:"grotte", req:"envol", lp:"t", x:890, y:375,
    enc:[["Fantominus","sol",75,"60 % au 5e étage"],["Spectrum","sol",20,"20 % au 5e étage, 5-10 % plus bas"],["Osselait","sol",10],
         ["Nosferapti","sol",5],["Nosferalto","sol",5],LEVEINARD],
    info:"Fantômes visibles avec le Scope Sylphe. Pierre Glace au 4e étage." },
  { id:"route-8", name:"Route 8", kind:"route", req:"grotte", lp:"t", x:700, y:375,
    enc:[["Goupix","sol",19],["Roucool","sol",15],["Roucoups","sol",15],["Rattata","sol",15],["Rattatac","sol",15],["Rondoudou","sol",15],
         ["Abra","sol",4],["Feunard","sol",1],["Kadabra","sol",1],LEVEINARD, ...SKY_ROUCOOL, ...SKY_RARES],
    info:"Pierre Feu dans l'enclos (Tranchage)." },
  { id:"safrania", name:"Safrania", kind:"ville", req:"prisme", lp:"t", x:600, y:375,
    enc:[["Kicklee","cadeau",null,"Dojo : un seul au choix entre Kicklee et Tygnon",[],"dojo"],
         ["Tygnon","cadeau",null,"Dojo : un seul au choix entre Kicklee et Tygnon",[],"dojo"],
         ["Lokhlass","cadeau",null,"Sylphe SARL, pendant la libération",["sylphe"]],
         ["Porygon","cadeau",null,"Homme près du Centre Pokémon, après la Sylphe SARL",["sylphe"]],
         ["Raichu d'Alola","echange",null,"Centre Pokémon : donne un Raichu (répétable)"]],
    info:"Pierre Lune cachée près de la maison de la copieuse." },
  { id:"route-7", name:"Route 7", kind:"route", req:"grotte", lp:"t", x:510, y:375,
    enc:[["Goupix","sol",19],["Roucool","sol",15],["Roucoups","sol",15],["Rattata","sol",15],["Rattatac","sol",15],["Rondoudou","sol",15],
         ["Abra","sol",4],["Feunard","sol",1],["Kadabra","sol",1],["Porygon","rare",null], ...SKY_ROUCOOL, ...SKY_RARES] },
  { id:"celadopole", name:"Céladopole", kind:"ville", req:"grotte", lp:"t", x:420, y:375,
    enc:[["Goupix d'Alola","echange",null,"Centre Pokémon : donne un Goupix (répétable)"]],
    info:"Centre Commercial (3e) : Pierres Feu, Foudre, Eau, Plante, Glace à 5 000 ₽. Pierre donne le Thé après Erika." },

  // ---- Sud-est (après la Poké Flûte) ---------------------------------------
  { id:"route-12", name:"Route 12", kind:"route", req:"flute", x:800, y:465,
    enc:[["Roucool","sol",20],["Roucoups","sol",20],["Chétiflor","sol",15],["Boustiflor","sol",15],["Krabby","sol",15],
         ["Canarticho","sol",10],["Krabboss","sol",5],LEVEINARD,
         ["Tentacool","eau",30],["Hypotrempe","eau",30],["Magicarpe","eau",30],["Tentacruel","eau",5],["Hypocéan","eau",5],
         ["Ronflex","fixe",null,"Bloque la route, Poké Flûte (niv. 34)"], ...SKY_ROUCOOL, ...SKY_RARES],
    info:"Pierre Eau au sol (Tranchage)." },
  { id:"route-13", name:"Route 13", kind:"route", req:"flute", x:760, y:585,
    enc:[["Roucool","sol",20],["Roucoups","sol",20],["Chétiflor","sol",15],["Boustiflor","sol",15],["Krabby","sol",15],
         ["Canarticho","sol",10],["Krabboss","sol",5],LEVEINARD,
         ["Tentacool","eau",30],["Hypotrempe","eau",30],["Magicarpe","eau",30],["Tentacruel","eau",5],["Hypocéan","eau",5],
         ...SKY_ROUCOOL, ...SKY_RARES] },
  { id:"route-14", name:"Route 14", kind:"route", req:"flute", lp:"b", x:700, y:680,
    enc:[["Roucool","sol",20],["Roucoups","sol",20],["Mimitoss","sol",15],["Chétiflor","sol",15],["Boustiflor","sol",15],
         ["Aéromite","sol",9],["Tauros","sol",5],["Scarabrute","sol",1],LEVEINARD, ...SKY_ROUCOOL, ...SKY_RARES] },
  { id:"route-15", name:"Route 15", kind:"route", req:"flute", lp:"b", x:610, y:680,
    enc:[["Roucool","sol",20],["Roucoups","sol",20],["Mimitoss","sol",15],["Chétiflor","sol",15],["Boustiflor","sol",15],
         ["Aéromite","sol",9],["Tauros","sol",5],["Scarabrute","sol",1],LEVEINARD, ...SKY_ROUCOOL, ...SKY_RARES] },
  { id:"route-16", name:"Route 16", kind:"route", req:"flute", lp:"t", x:320, y:375,
    enc:[["Doduo","sol",25],["Roucool","sol",20],["Roucoups","sol",20],["Rattata","sol",15],["Rattatac","sol",15],["Dodrio","sol",5],
         LEVEINARD,["Ronflex","fixe",null,"Bloque la route, Poké Flûte (niv. 34)"], ...SKY_ROUCOOL, ...SKY_RARES] },
  { id:"route-17", name:"Route 17", kind:"route", req:"flute", x:320, y:520,
    enc:[["Ponyta","sol",20],["Doduo","sol",20],["Psykokwak","sol",15],["Roucool","sol",10],["Roucoups","sol",10],
         ["Évoli","sol",5,"Seul Évoli sauvage du jeu : il en faut 4 (Évoli, Aquali, Voltali, Pyroli)"],
         ["Rattata","sol",5],["Rattatac","sol",5],["Galopa","sol",5],["Dodrio","sol",5],LEVEINARD, ...SKY_ROUCOOL, ...SKY_RARES] },
  { id:"route-18", name:"Route 18", kind:"route", req:"flute", lp:"b", x:420, y:680,
    enc:[["Roucool","sol",20],["Roucoups","sol",20],["Doduo","sol",20],["Rattata","sol",15],["Rattatac","sol",15],["Dodrio","sol",10],
         LEVEINARD,["Tentacool","eau",30],["Stari","eau",30],["Magicarpe","eau",30],["Tentacruel","eau",9],["Staross","eau",1],
         ...SKY_ROUCOOL, ...SKY_RARES] },
  { id:"parmanie", name:"Parmanie", kind:"ville", req:"flute", lp:"b", x:520, y:680,
    enc:[["Ossatueur d'Alola","echange",null,"Centre Pokémon : donne un Ossatueur (répétable)"]],
    info:"Parc GO (transferts depuis Pokémon GO), TS Navigation et TS Main-Forte." },

  // ---- Mer du sud ----------------------------------------------------------
  { id:"chenal-19", name:"Chenal 19", kind:"mer", req:"navigation", lp:"r", x:520, y:740,
    enc:[["Tentacool","eau",30],["Stari","eau",30],["Magicarpe","eau",30],["Tentacruel","eau",9],["Staross","eau",1],
         ["Lokhlass","rare-eau",null], ...SKY_ROUCOOL, ...SKY_RARES] },
  { id:"chenal-20", name:"Chenal 20", kind:"mer", req:"navigation", lp:"b", x:420, y:740,
    enc:[["Tentacool","eau",45],["Magicarpe","eau",45],["Tentacruel","eau",5],["Léviator","eau",5],
         ["Lokhlass","rare-eau",null], ...SKY_ROUCOOL, ...SKY_RARES] },
  { id:"iles-ecume", name:"Îles Écume", kind:"grotte", req:"navigation", lp:"b", x:330, y:740,
    enc:[["Otaria","sol",20],["Ramoloss","sol",20],["Nosferalto","sol",20],["Nosferapti","sol",16],["Lippoutou","sol",14],
         ["Lamantine","sol",10,"10 % aux sous-sols -3/-4"],["Flagadoss","sol",10,"10 % aux sous-sols -3/-4"],["Carapuce","rare",null],
         ["Kokiyas","eau",30,"Sous-sols -3/-4 (Main-Forte)",["mainforte"]],["Tentacool","eau",30,"Sous-sols -3/-4",["mainforte"]],
         ["Magicarpe","eau",30,"Sous-sols -3/-4",["mainforte"]],["Tentacruel","eau",9,"Sous-sols -3/-4",["mainforte"]],
         ["Crustabri","eau",1,"Sous-sols -3/-4",["mainforte"]],
         ["Artikodin","fixe",null,"Sous-sol -4 (Main-Forte pour bloquer les courants), niv. 50",["mainforte"]]],
    info:"Pierre Glace au sous-sol -2." },
  { id:"cramoisile", name:"Cramois'Île", kind:"ville", req:"navigation", lp:"t", x:230, y:740,
    enc:[["Miaouss d'Alola","echange",null,"Centre Pokémon : donne un Miaouss (répétable)"]],
    info:"Laboratoire : ressuscite Nautile (Amonita), Fossile Dôme (Kabuto) et Vieil Ambre (Ptéra)." },
  { id:"manoir", name:"Manoir Pokémon", kind:"grotte", req:"navigation", lp:"b", x:140, y:740,
    enc:[["Smogo","sol",40,"30 % au sous-sol"],["Rattata","sol",20],["Rattatac","sol",20],["Magmar","sol",14,"10 % au sous-sol"],
         ["Smogogo","sol",10,"10 % au sous-sol, 5 % ailleurs"],["Métamorph","sol",10,"10 % au SOUS-SOL, 1 % ailleurs"],LEVEINARD],
    info:"Clé Secrète au sous-sol (Arène d'Auguste). Pierre Feu au rez-de-chaussée." },
  { id:"chenal-21", name:"Chenal 21", kind:"mer", req:"navigation", lp:"r", x:230, y:650,
    enc:[["Roucoups","sol",20],["Rattatac","sol",20],["Saquedeneu","sol",15],["Boustiflor","sol",14],["Roucool","sol",10],["Rattata","sol",10],
         ["Chétiflor","sol",10],["Empiflor","sol",1],LEVEINARD,
         ["Tentacool","eau",30],["Stari","eau",30],["Magicarpe","eau",30],["Tentacruel","eau",9],["Staross","eau",1],
         ...SKY_ROUCOOL, ...SKY_RARES],
    info:"Saquedeneu : seul endroit du jeu. Pierre Eau au sol." },

  // ---- Fin de jeu ------------------------------------------------------------
  { id:"route-23", name:"Route 23", kind:"route", req:"terre", lp:"r", x:80, y:330,
    enc:[["Nidorina","sol",19],["Nidorino","sol",19],["Rapasdepic","sol",15],["Nœunœuf","sol",14],["Piafabec","sol",10],
         ["Nidoran♀","sol",10],["Nidoran♂","sol",10],["Nidoqueen","sol",1],["Nidoking","sol",1],["Noadkoko","sol",1],LEVEINARD,
         ["Ptitard","eau",45],["Magicarpe","eau",45],["Têtarte","eau",10], ...SKY_PIAFABEC, ...SKY_RARES],
    info:"Nœunœuf : seul endroit du jeu." },
  { id:"route-victoire", name:"Route Victoire", kind:"grotte", req:"terre", lp:"r", x:80, y:220,
    enc:[["Nosferalto","sol",15],["Machopeur","sol",15],["Gravalanch","sol",15],["Nosferapti","sol",10],["Machoc","sol",10],
         ["Racaillou","sol",10],["Onix","sol",10],["Rhinocorne","sol",10],["Rhinoféros","sol",5],LEVEINARD,
         ["Kicklee","rare",null,"1er étage"],["Tygnon","rare",null,"2e étage"],
         ["Sulfura","fixe",null,"1er étage, niv. 50"]],
    info:"Pierre Plante au rez-de-chaussée. Ossatueur n'y est PAS (contrairement au guide de Gemini)." },
  { id:"plateau-indigo", name:"Plateau Indigo", kind:"ville", req:"terre", lp:"r", x:80, y:110,
    enc:[["Noadkoko d'Alola","echange",null,"Centre Pokémon : donne un Noadkoko (répétable)"]] }
];

/* Liaisons dessinées sur la carte (paires d'id de zones). « dash » = tunnel
 * ou passage maritime. */
const LINKS = [
  ["bourg-palette","route-1"],["route-1","jadielle"],["jadielle","route-22"],["route-22","route-23"],
  ["route-23","route-victoire"],["route-victoire","plateau-indigo"],["jadielle","route-2"],["route-2","foret-de-jade"],
  ["foret-de-jade","argenta"],["argenta","route-3"],["route-3","mont-selenite"],["mont-selenite","route-4"],
  ["route-4","azuria"],["azuria","route-24"],["route-24","route-25"],["azuria","caverne-azuree","dash"],
  ["azuria","route-9"],["route-9","route-10"],["route-10","centrale","dash"],["route-10","grotte-sombre"],
  ["grotte-sombre","lavanville"],["lavanville","tour-pokemon"],["azuria","route-5"],["route-5","safrania"],
  ["safrania","route-6"],["route-6","carmin"],["carmin","route-11"],["route-11","cave-taupiqueur"],
  ["cave-taupiqueur","route-2","dash"],["route-11","route-12"],["lavanville","route-12"],["lavanville","route-8"],
  ["route-8","safrania"],["safrania","route-7"],["route-7","celadopole"],["celadopole","route-16"],
  ["route-16","route-17"],["route-17","route-18"],["route-18","parmanie"],["route-12","route-13"],
  ["route-13","route-14"],["route-14","route-15"],["route-15","parmanie"],["parmanie","chenal-19","dash"],
  ["chenal-19","chenal-20","dash"],["chenal-20","iles-ecume","dash"],["iles-ecume","cramoisile","dash"],
  ["cramoisile","manoir"],["cramoisile","chenal-21","dash"],["chenal-21","bourg-palette","dash"],
  ["route-5","route-6","dash"],["route-8","route-7","dash"]
];

/* --------------------------------------------------------------------------
 * 7. Sources hors zones.
 *    GO_ONLY : impossible dans Let's Go Évoli en solo → Pokémon GO → Parc GO.
 *    SPECIAL : cas particuliers.
 * ------------------------------------------------------------------------ */
const GO_ONLY_REASON = {
  "27":"Exclusif Let's Go Pikachu", "43":"Exclusif Let's Go Pikachu", "56":"Exclusif Let's Go Pikachu",
  "58":"Exclusif Let's Go Pikachu", "88":"Exclusif Let's Go Pikachu", "123":"Exclusif Let's Go Pikachu",
  "808":"Introuvable dans le jeu (Boîte Mystère de Pokémon GO)",
  "a27":"Échange réservé à la version Pikachu", "a88":"Échange réservé à la version Pikachu"
};
const SPECIAL = {
  "151": "Mew : Poké Ball Plus (ou un Mew déjà possédé). Pas de source dans le jeu."
};

/* Évolutions par échange : pas faisables en solo → il faut amener la forme
 * évoluée via le Parc GO. (Liste dérivée de EVOLUTIONS, ici pour mémoire.)
 *   Alakazam, Mackogneur, Grolem, Ectoplasma, Grolem d'Alola. */

/* Boutique (Centre Commercial de Céladopole, 3e étage) et pierres gratuites. */
/* req = jalon à partir duquel on peut s'en procurer (boutique ou au sol). */
const STONES = {
  "Pierre Feu":    { price:5000, req:"grotte",    free:"Route 8 (enclos, Tranchage), Manoir Pokémon (RdC)" },
  "Pierre Foudre": { price:5000, req:"grotte",    free:"Route 10 (près de la Centrale), Centrale" },
  "Pierre Eau":    { price:5000, req:"grotte",    free:"Route 12 (Tranchage), Chenal 21" },
  "Pierre Plante": { price:5000, req:"tranchage", free:"Route 2, Route Victoire (RdC)" },
  "Pierre Glace":  { price:5000, req:"grotte",    free:"Tour Pokémon (4e), Îles Écume (sous-sol -2)" },
  "Pierre Lune":   { price:null, req:"roche",     free:"Mont Sélénite (cratères du 2e sous-sol, une par jour), Safrania (cachée)" }
};

/* État initial proposé : repris du tableur que tu m'as envoyé (cases [x]),
 * SAUF Évoli (ton partenaire ne compte pas pour HOME). À vérifier dans le jeu. */
const IMPORTED_FROM_XLSX = [10,11,12,14,15,16,17,19,20,21,22,23,25,29,30,32,35,37,39,41,42,46,48,50,51,52,54,59,
                            66,74,75,96,98,104,111,113,122,129];

/* --------------------------------------------------------------------------
 * Export : un seul objet, lisible par le navigateur (window.LD_DATA) et par
 * Node pour les tests (module.exports).
 * ------------------------------------------------------------------------ */
const LD_DATA = { SPECIES_NAMES, ALOLA, EVOLUTIONS, MILESTONES, ZONES, LINKS,
                  GO_ONLY_REASON, SPECIAL, STONES, IMPORTED_FROM_XLSX };
if (typeof module !== 'undefined' && module.exports) module.exports = LD_DATA;
else window.LD_DATA = LD_DATA;
