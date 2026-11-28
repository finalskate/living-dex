/* ==========================================================================
 * games/bdsp/underground.ts — Cachettes des Grands Souterrains (DEPS)
 * --------------------------------------------------------------------------
 * Source : Poképédia, une page par cachette (lue le 28/11/2026). Chaque
 * cachette a des paliers qui s'ajoutent avec l'avancée de l'histoire
 * (Explorakit, CT Force, CT Anti-Brume, Badge Glaçon, CT Cascade, Pokédex
 * National) et des « apparitions rares » (grands Pokémon, avec leur taux).
 * (DE) = Diamant Étincelant seulement, (PS) = Perle Scintillante seulement.
 * La position (x, y) suit la région de Sinnoh au-dessus (indices des objets
 * des pages : sud-ouest, nord-est…) : c'est approximatif.
 * Les statues de la Base Secrète augmentent les apparitions d'un type.
 * ========================================================================== */

export type Tier = 'explorakit' | 'force' | 'antibrume' | 'glacon' | 'cascade' | 'national';
export interface Hideaway {
  id: string; name: string; x: number; y: number; lp?: 'r' | 'l' | 't' | 'b';
  tiers: Partial<Record<Tier, string>>;
  /** « Nom 80 % (DE) », « Nom 20 % (DE) / 25 % (PS) » */
  rare: string;
}

const FOREST_NAT = 'Bulbizarre, Chenipan (DE), Aspicot (PS), Rattata, Rattatac, Abo (DE), Nidoran♀, Nidorina, Nidoran♂, Nidorino, Mystherbe, Ortide, Paras, Mimitoss, Aéromite, Férosinge, Colossinge, Ptitard, Têtarte, Chétiflor, Boustiflor, Ramoloss (PS), Canarticho, Doduo, Insécateur (DE), Scarabrute (PS), Tauros, Germignon, Coxyclaque, Migalos, Wattouat, Lainergie, Granivol, Floravol, Tournegrin, Pomdepik, Caratroc, Teddiursa (PS), Debugant, Écrémeuh, Arcko, Nénupiot (PS), Lombre (PS), Grainipiot (DE), Pifeuil (DE), Ningale, Muciole, Lumivole, Vibraninf, Cacnea, Cacturne, Mangriff (DE), Séviper (PS), Kecleon (DE), Tropius, Absol, Tortipouss';
const RIVER_NAT = 'Bulbizarre, Carapuce, Chenipan (DE), Aspicot (PS), Rattata, Rattatac, Abo (DE), Nidoran♀, Nidorina, Nidoran♂, Nidorino, Mystherbe, Ortide, Mimitoss, Aéromite, Ptitard, Têtarte, Chétiflor, Boustiflor, Ramoloss (PS), Kokiyas, Osselait, Hypotrempe, Stari, Insécateur (DE), Scarabrute (PS), Tauros, Germignon, Kaiminus, Coxyclaque, Qwilfish, Caratroc, Corayon, Debugant, Arcko, Gobou, Nénupiot (PS), Lombre (PS), Grainipiot (DE), Pifeuil (DE), Arakdo, Ningale, Carvanha, Séléroc (PS), Solaroc (DE), Écrapince, Colhomard, Kecleon (DE), Coquiperl, Tortipouss, Tiplouf';
const NIGHT_NAT = 'Nidoran♀, Nidorina, Nidoran♂, Nidorino, Ramoloss (PS), Tadmorv, Soporifik, Krabby, Voltorbe, Osselait, Métamorph, Togepi, Natu, Qulbutoké, Snubbull, Démolosse, Lippouti, Élekid (DE), Medhyèna, Grahyèna, Tarsal, Kirlia, Ténéfix (PS), Mysdibule (DE), Muciole, Lumivole, Mangriff (DE), Séviper (PS), Séléroc (PS), Solaroc (DE), Balbuto, Branette, Skelénox, Téraclope, Absol, Draby (PS), Drackhaus (PS)';
const ROCK_NAT = 'Sabelette (PS), Sablaireau (PS), Osselait, Rhinocorne, Rhinoféros, Tauros, Fouinette, Fouinar, Scorplane (DE), Caratroc, Phanpy, Embrylex (DE), Ymphect (DE), Zigzaton, Galekid, Galegon, Chamallot, Camérupt, Kraknoix, Vibraninf, Cacnea, Cacturne, Balbuto, Terhal';
const FIRE_NAT = 'Salamèche, Goupix (PS), Caninos (DE), Héricendre, Fouinette, Fouinar, Limagma, Volcaropod, Magby (PS), Poussifeu, Chamallot, Camérupt, Chartor, Ouisticram';
const SWAMP_NAT = 'Bulbizarre, Chenipan (DE), Aspicot (PS), Abo (DE), Nidoran♀, Nidorina, Nidoran♂, Nidorino, Mystherbe, Ortide, Paras, Mimitoss, Aéromite, Chétiflor, Boustiflor, Tadmorv, Smogogo, Saquedeneu, Coxyclaque, Migalos, Pomdepik, Qwilfish, Cacnea, Cacturne, Mangriff (DE), Séviper (PS), Tropius, Bouldeneu';
const ICE_NAT = 'Magnéti, Otaria (DE), Lamantine (DE), Stari, Tauros, Loupio, Lanturn, Teddiursa (PS), Marcacrin, Cadoizo, Lippouti, Medhyèna, Grahyèna, Galekid, Galegon, Tylton, Stalgamin, Oniglali, Obalie, Phogleur, Kaimorse, Terhal';

export const HIDEAWAYS: Hideaway[] = [
  // ---- sud-ouest (sous Charbourg, Parc Rosa Rugosa) ------------------------
  { id: 'gs-prairie', name: 'Grotte de la Prairie', x: 395, y: 700,
    tiers: { explorakit: 'Nosferapti, Machoc, Cornèbre (DE), Chenipotte, Armulys (DE), Blindalys (PS), Rosélia, Keunotor, Crikzik, Lixy, Rozbouton, Apitrini, Ceribou, Laporeille',
      force: 'Nosferalto, Hoothoot, Castorno, Moufouette (DE), Moufflair (DE)', antibrume: 'Machopeur, Chaffreux (PS), Goinfrex', glacon: 'Luxio, Chaglam (PS)', national: FOREST_NAT },
    rare: 'Insécateur 80 % (DE), Scarabrute 80 % (PS), Absol 20 %' },
  { id: 'gs-ensoleillee', name: 'Caverne Ensoleillée', x: 330, y: 595,
    tiers: { explorakit: 'Nosferapti, Machoc, Cornèbre (DE), Chenipotte, Armulys (DE), Blindalys (PS), Rosélia, Keunotor, Crikzik, Lixy, Rozbouton, Apitrini, Ceribou, Laporeille',
      force: 'Nosferalto, Hoothoot, Castorno, Moufouette (DE), Moufflair (DE)', antibrume: 'Machopeur, Chaffreux (PS), Goinfrex', glacon: 'Luxio, Chaglam (PS)', national: FOREST_NAT },
    rare: 'Rhinocorne 70 %, Scorplane 30 % (DE), Teddiursa 30 % (PS)' },
  { id: 'gs-riviere', name: 'Grotte de la Rivière', x: 250, y: 650,
    tiers: { explorakit: 'Psykokwak, Cornèbre (DE), Chenipotte, Armulys (DE), Blindalys (PS), Keunotor, Crikzik, Rozbouton, Mustébouée, Laporeille, Cradopaud',
      force: 'Hoothoot, Barloche, Castorno, Moufouette (DE), Moufflair (DE)', antibrume: 'Goélise, Chaffreux (PS), Goinfrex', glacon: 'Tentacool, Tentacruel, Bekipan, Chaglam (PS), Griknot',
      cascade: 'Octillery, Barbicha, Carmache, Babimanta', national: RIVER_NAT },
    rare: 'Excelangue 70 %, Insécateur 30 % (DE), Scarabrute 30 % (PS)' },
  { id: 'gs-eaux', name: 'Grotte des Eaux Souterraines', x: 200, y: 725,
    tiers: { explorakit: 'Psykokwak, Keunotor, Mustébouée, Sancoki, Tritosor', force: 'Hoothoot, Barloche, Castorno', antibrume: 'Axoloto, Maraiste, Goélise',
      glacon: 'Tentacool, Tentacruel, Bekipan, Griknot', cascade: 'Octillery, Barbicha, Carmache, Babimanta',
      national: 'Carapuce, Ptitard, Têtarte, Ramoloss (PS), Canarticho, Otaria (DE), Lamantine (DE), Kokiyas, Hypotrempe, Stari, Tauros, Minidraco, Kaiminus, Coxyclaque, Loupio, Lanturn, Qwilfish, Corayon, Gobou, Nénupiot (PS), Lombre (PS), Arakdo, Carvanha, Écrapince, Colhomard, Coquiperl, Tiplouf' },
    rare: 'Excelangue 30 %, Tarsal 30 %, Tylton 30 %, Togepi 10 %' },
  { id: 'gs-marecage', name: 'Grotte du Marécage', x: 470, y: 750,
    tiers: { explorakit: 'Nosferapti, Rosélia, Rapion, Cradopaud', force: 'Nosferalto, Barloche', antibrume: 'Axoloto, Maraiste', glacon: 'Tentacool, Tentacruel', cascade: 'Barbicha', national: SWAMP_NAT },
    rare: 'Excelangue 50 % (DE) / 40 % (PS), Marcacrin 50 % (DE) / 40 % (PS), Scorplane 20 %' },
  { id: 'gs-miroir', name: 'Caverne du Miroir d’Eau', x: 175, y: 520,
    tiers: { explorakit: 'Psykokwak, Cornèbre (DE), Chenipotte, Armulys (DE), Blindalys (PS), Keunotor, Crikzik, Rozbouton, Mustébouée, Laporeille, Cradopaud',
      force: 'Hoothoot, Barloche, Castorno, Moufouette (DE), Moufflair (DE)', antibrume: 'Goélise, Chaffreux (PS), Goinfrex', glacon: 'Tentacool, Tentacruel, Bekipan, Chaglam (PS), Griknot',
      cascade: 'Octillery, Barbicha, Carmache, Babimanta', national: RIVER_NAT },
    rare: 'Excelangue 70 %, Insécateur 30 % (DE), Scarabrute 30 % (PS)' },
  // ---- centre -----------------------------------------------------------------
  { id: 'gs-nuit', name: 'Caverne de la Nuit Étoilée', x: 590, y: 420,
    tiers: { explorakit: 'Fantominus, Feuforêve (PS)', force: 'Méditikka, Korillon, Archéomire', antibrume: 'Kadabra, Girafarig', glacon: 'M. Mime', national: NIGHT_NAT },
    rare: 'Démolosse 20 % (DE) / 25 % (PS), Tarsal 20 % (DE) / 25 % (PS), Skelénox 20 % (DE) / 25 % (PS), Lippouti 15 %, Élekid 15 % (DE), Togepi 5 %, Absol 5 %' },
  { id: 'gs-piton', name: 'Caverne du Piton', x: 680, y: 300,
    tiers: { explorakit: 'Racaillou, Onix, Rapion', force: 'Archéomire', antibrume: 'Gravalanch, Hippopotas', national: ROCK_NAT },
    rare: 'Insécateur 80 % (DE), Scarabrute 80 % (PS), Absol 20 %' },
  { id: 'gs-spacieuse', name: 'Grotte Spacieuse', x: 760, y: 560,
    tiers: { explorakit: 'Nosferapti, Psykokwak, Machoc, Racaillou, Cornèbre (DE), Keunotor, Crikzik, Lixy, Rozbouton, Pachirisu, Laporeille',
      force: 'Nosferalto, Hoothoot, Castorno, Korillon, Moufouette (DE), Moufflair (DE)', antibrume: 'Machopeur, Gravalanch, Capumain, Goélise, Chaffreux (PS), Goinfrex',
      glacon: 'Bekipan, Luxio, Chaglam (PS)', cascade: 'Babimanta',
      national: 'Chenipan (DE), Aspicot (PS), Rattata, Rattatac, Sabelette (PS), Sablaireau (PS), Goupix (PS), Mystherbe, Ortide, Mimitoss, Aéromite, Férosinge, Colossinge, Caninos (DE), Ramoloss (PS), Magnéti, Canarticho, Doduo, Krabby, Voltorbe, Excelangue, Rhinocorne, Rhinoféros, Tauros, Fouinette, Fouinar, Natu, Teddiursa (PS), Démolosse, Debugant, Écrémeuh, Medhyèna, Grahyèna, Zigzaton, Skitty, Tylton, Écrapince, Colhomard, Absol, Draby (PS), Drackhaus (PS)' },
    rare: 'Magnéti 19 %, Excelangue 19 %, Rhinocorne 19 %, Démolosse 19 %, Tylton 19 %, Absol 5 %' },
  // ---- sud-est (sous Rivamar) ---------------------------------------------------
  { id: 'gs-rochers', name: 'Grotte des Rochers', x: 870, y: 610, lp: 'l',
    tiers: { explorakit: 'Racaillou, Onix, Rapion', force: 'Archéomire', antibrume: 'Gravalanch, Hippopotas', national: ROCK_NAT },
    rare: 'Rhinocorne 70 %, Scorplane 30 % (DE), Teddiursa 30 % (PS)' },
  { id: 'gs-sables', name: 'Grotte des Sables Ardents', x: 935, y: 515, lp: 'l',
    tiers: { explorakit: 'Onix, Rapion', force: 'Ponyta', antibrume: 'Hippopotas',
      national: 'Salamèche, Sabelette (PS), Sablaireau (PS), Goupix (PS), Caninos (DE), Rhinocorne, Rhinoféros, Héricendre, Limagma, Volcaropod, Démolosse, Magby (PS), Poussifeu, Chamallot, Camérupt, Chartor, Kraknoix, Ouisticram' },
    rare: 'Rhinocorne 50 % (DE) / 40 % (PS), Démolosse 50 % (DE) / 40 % (PS), Magby 20 % (PS)' },
  { id: 'gs-marais', name: 'Caverne du Marais Sans Fond', x: 820, y: 690, lp: 'l',
    tiers: { explorakit: 'Nosferapti, Rosélia, Rapion, Cradopaud', force: 'Nosferalto, Barloche', antibrume: 'Axoloto, Maraiste', glacon: 'Tentacool, Tentacruel', cascade: 'Barbicha', national: SWAMP_NAT },
    rare: 'Excelangue 40 % (DE) / 50 % (PS), Marcacrin 40 % (DE) / 50 % (PS), Scorplane 20 %' },
  // ---- nord-est (sous la Zone de Combat) ------------------------------------------
  { id: 'gs-magma', name: 'Grotte du Magma', x: 780, y: 150,
    tiers: { explorakit: 'Racaillou, Onix, Rapion', force: 'Ponyta', antibrume: 'Gravalanch',
      national: 'Salamèche, Goupix, Caninos, Héricendre, Fouinette, Fouinar, Limagma, Volcaropod, Magby, Poussifeu, Chamallot, Camérupt, Chartor, Ouisticram' },
    rare: 'Démolosse 100 % (DE) / 70 % (PS), Magby 30 % (PS)' },
  { id: 'gs-eblouissante', name: 'Grotte Éblouissante', x: 870, y: 105, lp: 'l',
    tiers: { explorakit: 'Fantominus, Feuforêve', force: 'Méditikka, Korillon, Archéomire', antibrume: 'Kadabra, Girafarig', glacon: 'M. Mime', national: NIGHT_NAT },
    rare: 'Démolosse 20 % (DE) / 25 % (PS), Tarsal 20 % (DE) / 25 % (PS), Skelénox 20 % (DE) / 25 % (PS), Lippouti 15 %, Élekid 15 % (DE), Togepi 5 %, Absol 5 %' },
  { id: 'gs-typhlosion', name: 'Caverne Typhlosion', x: 940, y: 200, lp: 'l',
    tiers: { explorakit: 'Racaillou, Onix, Rapion', force: 'Ponyta', antibrume: 'Gravalanch', national: FIRE_NAT },
    rare: 'Rhinocorne 50 % (DE) / 40 % (PS), Démolosse 50 % (DE) / 40 % (PS), Magby 20 % (PS)' },
  // ---- nord-ouest (sous Frimapic) -------------------------------------------------
  { id: 'gs-blizzard', name: 'Grotte du Blizzard', x: 330, y: 120,
    tiers: { explorakit: 'Machoc, Lixy, Pachirisu, Laporeille', force: 'Méditikka', antibrume: 'Machopeur, Goinfrex', glacon: 'M. Mime, Farfuret, Luxio, Blizzi',
      national: 'Magnéti, Otaria (DE), Lamantine (DE), Tauros, Fouinette, Fouinar, Wattouat, Lainergie, Teddiursa (PS), Marcacrin, Cadoizo, Debugant, Élekid (DE), Galekid, Galegon, Tylton, Stalgamin, Oniglali, Obalie (PS), Phogleur, Kaimorse (PS), Terhal' },
    rare: 'Magnéti 20 %, Marcacrin 20 %, Tylton 20 %, Teddiursa 15 % (PS), Élekid 15 % (DE), Stalgamin 15 %, Oniglali 15 %' },
  { id: 'gs-stalactites', name: 'Grotte des Stalactites', x: 440, y: 175,
    tiers: { explorakit: 'Laporeille', force: 'Archéomire', glacon: 'M. Mime, Farfuret, Blizzi', national: ICE_NAT },
    rare: 'Magnéti 20 %, Marcacrin 20 %, Tylton 20 %, Lippouti 15 %, Stalgamin 15 %, Oniglali 15 %' },
  { id: 'gs-glacier', name: 'Caverne du Glacier', x: 230, y: 200,
    tiers: { explorakit: 'Laporeille', force: 'Archéomire', glacon: 'M. Mime, Farfuret, Blizzi',
      national: 'Magnéti, Otaria (DE), Lamantine (DE), Stari, Tauros, Loupio, Lanturn, Teddiursa (PS), Marcacrin, Cadoizo, Lippouti, Medhyèna, Grahyèna, Galekid, Galegon, Tylton, Stalgamin, Oniglali, Obalie (PS), Phogleur (PS), Kaimorse, Terhal' },
    rare: 'Magnéti 20 %, Marcacrin 20 %, Tylton 20 %, Teddiursa 10 % (PS), Lippouti 10 %, Élekid 10 % (DE), Stalgamin 10 %, Oniglali 10 %' }
];

export const TIER_LABEL: Record<Tier, string> = {
  explorakit: 'dès l’Explorakit', force: 'après la CT Force', antibrume: 'après la CT Anti-Brume',
  glacon: 'après le Badge Glaçon', cascade: 'après la CT Cascade', national: 'après le Pokédex National (peu commun)'
};
