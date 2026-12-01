/* ==========================================================================
 * games/types.ts — Types communs à tous les modules de jeu
 * --------------------------------------------------------------------------
 * Un module de jeu (Let's Go, Rouge Feu / Vert Feuille…) fournit ses DONNÉES
 * sous la forme `GameData` ; le moteur commun (games/engine.ts) en tire le
 * plan, l'itinéraire (games/route.ts), les échanges et les astuces. L'écran
 * lit le module de la sauvegarde jouée via games/current.ts.
 * ========================================================================== */

import type { FormKey } from '../home/forms';

/** Évolution : niveau, objet (pierre), échange (éventuellement en tenant un objet),
 *  bonheur, bonbons de GO (Let's Go). */
export interface EvoHow { lvl?: number; item?: string; trade?: boolean; candy?: boolean; friend?: boolean; note?: string }
export interface Evolution { from: FormKey; how: EvoHow }

/** `where` = zone où l'on accomplit le jalon (pour proposer « J'y vais »). */
export interface Milestone { id: string; label: string; hint: string; where?: string }

export type EncMode =
  | 'sol' | 'eau' | 'ciel' | 'rare' | 'rare-eau' | 'rare-ciel'
  | 'canne' | 'super-canne' | 'mega-canne' | 'eclate-roc'
  /* Diamant Étincelant / Perle Scintillante : Poké Radar, essaims, Arbres à Miel,
   * cachettes des Grands Souterrains, Pokémon du jour (Grand Marais, Jardin Trophée). */
  | 'radar' | 'essaim' | 'miel' | 'souterrain' | 'quotidien'
  /* Épée / Bouclier : Raids Dynamax (antres), Aventure Dynamax (Grand Antre), arbres à baies. */
  | 'raid' | 'aventure' | 'baie'
  /* Légendes Arceus : arbres et gisements qui tremblent, distorsions spatio-temporelles,
   * apparitions massives (et Mégapparitions, après l’histoire), Pokémon Alpha (points fixes). */
  | 'arbre' | 'minerai' | 'distorsion' | 'apparition' | 'mega-apparition' | 'alpha'
  /* Légendes Z-A (Méga-Dimension) : dimensions sauvages d'Extra Illumis (failles, Donut d'Anya). */
  | 'dimension'
  /* Ultra-Soleil / Ultra-Lune : appels à l'aide (SOS), Scanner des Îles, visiteurs de Poké Loisir, Ultra-Brèches. */
  | 'sos' | 'scan' | 'plage' | 'breche'
  /* X / Y : hordes (5 Pokémon d'un coup), Safari des Amis (Batisques, selon les amis inscrits). */
  | 'horde' | 'safari'
  /* Rubis Oméga / Saphir Alpha : DexNav (Pokémon cachés, après le Pokédex national), sous l'eau (Plongée), Lieux Mirage (un par jour, en volant). */
  | 'dexnav' | 'plongee' | 'mirage'
  /* Or / Argent / Cristal : Coup d'Boule dans les arbres, Concours de Capture d'Insectes (Parc Naturel). */
  | 'coup-boule' | 'concours'
  | 'fixe' | 'cadeau' | 'echange' | 'fossile' | 'achat' | 'oeuf';

/** [nom FR, mode, taux %, note?, jalons en plus?, groupe de cadeaux?, échange : nom du Pokémon à donner?] */
export type Encounter = [string, EncMode, number | null, string?, string[]?, string?, string?];

export interface Zone {
  id: string; name: string; kind: 'ville' | 'route' | 'grotte' | 'mer'; req: string;
  x: number; y: number; lp?: 'r' | 'l' | 't' | 'b';
  /** Carte où la zone est dessinée (absent = la première carte du jeu). */
  map?: string;
  enc: Encounter[]; info?: string;
}

/** Passage entre deux zones. via : surf | tunnel (souterrain, grotte de
 *  passage) | bridge (pont / jetée) | boat (bateau, entre deux cartes) |
 *  descente (vers une carte souterraine : Grands Souterrains) | train ;
 *  absent = à pied. req : jalons exigés EN PLUS de celui de la zone
 *  d'arrivée. oneway : de a vers b seulement. note : précision affichée. */
export interface Link { a: string; b: string; via?: 'surf' | 'tunnel' | 'bridge' | 'boat' | 'descente' | 'train'; req?: string[]; oneway?: boolean; note?: string }

/** Pierre évolutive : prix à la boutique (null = pas en vente), jalon pour
 *  l'acheter, endroits où la ramasser (texte + zones structurées). */
export interface Stone { price: number | null; req: string; free: string; spots: { zone: string; note: string; daily?: boolean }[] }

/** Une source d'obtention d'une forme dans une zone. */
export interface Source {
  zone: string; zoneName: string; mode: EncMode; rate: number | null; note: string;
  req: string[]; group: string | null; giftId: string | null;
  /** Échange interne : le Pokémon à donner. */
  give: FormKey | null;
}

export type Method = 'capture' | 'cadeau' | 'fixe' | 'echange' | 'evolution' | 'go' | 'special' | 'oeuf';
export type Via = 'capture' | 'reserve' | 'cadeau' | 'go' | 'fixe' | 'special' | 'oeuf';

export type Step =
  | { type: 'evolution'; from: FormKey; to: FormKey; how: EvoHow }
  | { type: 'echange'; from: FormKey; to: FormKey; where: string };

export interface UnitPlan {
  raw: FormKey; via: Via; steps: Step[]; items: string[];
  gift?: Source; fixed?: Source[];
}

/** État du joueur lu par le moteur (dérivé de la sauvegarde). */
export interface EngineState {
  owned: Record<FormKey, boolean>;
  spare: Record<FormKey, number>;
  method: Record<FormKey, Method>;
  milestones: Record<string, boolean>;
  gifts: Record<string, boolean>;
  choices: Record<string, FormKey>;
  /** Afficher le groupe « en plus » du jeu (formes d'Alola, Pokédex national…). */
  showAlola: boolean;
  /** Formes présentes dans la boîte de la sauvegarde (parents possibles pour un œuf). */
  inBox?: Record<FormKey, boolean>;
}

export interface Row {
  key: FormKey; name: string; num: number; alola: boolean; owned: boolean;
  options: Method[]; method: Method | null; auto: Method | null; forced: boolean;
  plan: UnitPlan | null; note: string;
}

export interface CaptureNeed {
  key: FormKey; name: string; num: number; count: number; for: FormKey[];
  open: Source[]; locked: Source[]; nextMilestone: string | null; rare: boolean;
}

export interface ZoneNeedItem { key: FormKey; name: string; count: number; rate: number | null; mode: EncMode; note?: string; only?: boolean }
export interface GiftTodo { key: FormKey; src: Source | undefined; forKey?: FormKey }
export interface TradeTodo { key: FormKey; give: FormKey; where: string; src: Source }
export interface FixedTodo { key: FormKey; srcs: Source[] }
export interface ZoneNeeds {
  open: ZoneNeedItem[]; locked: ZoneNeedItem[]; score: number;
  gifts: GiftTodo[]; trades: TradeTodo[]; fixed: { key: FormKey; src: Source }[];
  /** Prévus autrement mais rencontrables ici : à attraper si on les croise. */
  bonus: (ZoneNeedItem & { saves: Step[]; from: FormKey })[];
}

export interface Plan {
  rows: Row[];
  captureList: CaptureNeed[];
  giftTodo: GiftTodo[];
  tradeTodo: TradeTodo[];
  goTodo: Record<FormKey, { count: number; for: FormKey[] }>;
  /** Œufs à faire pondre (Pension) : forme qui éclot → combien, pour quelles cibles. */
  eggTodo: Record<FormKey, { count: number; for: FormKey[] }>;
  fixedTodo: FixedTodo[];
  evolveNow: { target: FormKey; from: FormKey; steps: Step[] }[];
  specialTodo: { key: FormKey; text: string }[];
  itemsNeeded: Record<string, number>;
  zoneNeeds: Record<string, ZoneNeeds>;
  /** Choix à faire (starter) : un seul des membres, proposé tant qu'il n'est pas fait. */
  askChoice: { group: string; keys: FormKey[]; src: Source }[];
  stats: {
    total: number; owned: number; speciesTotal: number; speciesOwned: number;
    alolaTotal: number; alolaOwned: number; toCatch: number; toCatchNow: number; goCount: number;
  };
  done: Set<string>;
}

/** Une carte du jeu (Kanto, Îles Sevii…) : le décor est choisi par `terrain`. */
export interface MapDef { id: string; name: string; terrain: string }

/**
 * Tout ce qu'un module de jeu fournit. Les champs « texte » permettent au
 * moteur et aux écrans de parler du bon jeu sans le nommer en dur.
 */
export interface GameData {
  /** Jeu du catalogue (core/catalog.ts). */
  game: string;
  /** Version dont viennent les tables de rencontre. */
  version: string;
  /** Nom court affiché (« Let’s Go Évoli », « Rouge Feu »). */
  title: string;
  /** Pokédex principal du jeu, et groupe « en plus » (formes d'Alola, national). */
  SPECIES_KEYS: FormKey[];
  EXTRA_KEYS: FormKey[];
  extra: { label: string; short: string; hint: string };
  /** Le groupe principal : « Kanto », etc. */
  mainLabel: string;
  EVOLUTIONS: Record<FormKey, Evolution>;
  MILESTONES: Milestone[];
  ZONES: Zone[];
  LINKS: Link[];
  ACCESS_TEXT: Record<string, string>;
  ZONE_ACCESS_TEXT: Record<string, Record<string, string>>;
  /** Pourquoi une forme n'est pas faisable en solo (exclusivité de l'autre version…). */
  AWAY_REASON: Record<FormKey, string>;
  SPECIAL: Record<FormKey, string>;
  STONES: Record<string, Stone>;
  /** Boutique de pierres. */
  shop: { zone: string; text: string };
  /** Jalons exigés implicitement par un mode de rencontre (surf, cannes…). */
  MODE_REQ: Partial<Record<EncMode, string[]>>;
  /** Jalon du vol (itinéraire : vol vers une ville déjà accessible). */
  flyMilestone: string | null;
  /** Jalon du surf (passages en surfant). */
  surfMilestone: string;
  /** Ce qui n'est pas faisable seul : libellés et étapes (Parc GO, échange avec un ami…). */
  away: { method: string; badge: string; reason: string; steps: (raw: FormKey) => string[] };
  /** Évolutions par échange : faisables avec un ami (aller-retour) plutôt qu'inaccessibles. */
  tradeEvoFriend: boolean;
  /** Reproduction : jalon de la Pension, zone, formes qui ne pondent pas. */
  breeding?: { req: string; zone: string; where: string; noEgg: FormKey[];
    /** Les formes régionales de base pondent leur forme (Épée / Bouclier : Miaouss de Galar…). */
    regionalEggs?: boolean };
  /** Échange interne : texte du lieu (« au Centre Pokémon de … »). */
  tradePlace: (zoneName: string) => string;
  maps: MapDef[];
  /**
   * But du plan dans ce jeu. 'living' : un spécimen gardé par forme (living
   * dex, Let's Go). 'dex' : chaque forme enregistrée au Pokédex de la partie
   * (récompenses DANS le jeu ; HOME, lui, ne compte que les transferts) — une évolution garde la forme d'avant enregistrée,
   * donc une lignée ne coûte qu'un Pokémon. owned = enregistrés, spare = tout
   * ce qui est dans la boîte de la partie.
   */
  goal: 'living' | 'dex';
  /** Groupes de cadeaux « un seul au choix » à DEMANDER tant que le choix
   *  n'est pas fait (starter) : chaque membre est proposé, aucun n'est
   *  choisi d'office. Absent : le premier besoin prend le cadeau (Let's Go). */
  askChoice?: string[];
  /** Groupes dont le choix découle d'un autre (X / Y : l'oiseau légendaire et le starter
   *  échangé par Shauna dépendent du starter) : membre de `from` choisi → membre de `group`. */
  choiceLinks?: { group: string; from: string; map: Record<FormKey, FormKey> }[];
  /** Barre de chasse (combo, Parfum, Charme Chroma) : Let's Go seulement. */
  hunt: boolean;
  /** Taux sauvages estimés (monde ouvert, Écarlate / Violet) : affichés en mots
   *  (« fréquent », « courant », « peu fréquent ») plutôt qu'en %. */
  rateWords?: boolean;
}
