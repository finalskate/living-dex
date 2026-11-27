/* Types des données et du plan de Let's Go (voir data.ts / engine.ts). */

import type { FormKey } from '../../home/forms';

export interface EvoHow { lvl?: number; item?: string; trade?: boolean; candy?: boolean }
export interface Evolution { from: FormKey; how: EvoHow }

/** `where` = zone où l'on accomplit le jalon (pour proposer « J'y vais »). */
export interface Milestone { id: string; label: string; hint: string; where?: string }

export type EncMode =
  | 'sol' | 'eau' | 'ciel' | 'rare' | 'rare-eau' | 'rare-ciel'
  | 'fixe' | 'cadeau' | 'echange' | 'fossile' | 'achat';

/** [nom FR, mode, taux %, note?, jalons en plus?, groupe de cadeaux?] */
export type Encounter = [string, EncMode, number | null, string?, string[]?, string?];

export interface Zone {
  id: string; name: string; kind: 'ville' | 'route' | 'grotte' | 'mer'; req: string;
  x: number; y: number; lp?: 'r' | 'l' | 't' | 'b';
  enc: Encounter[]; info?: string;
}

/** Pierre évolutive : prix à Céladopole (null = pas en vente), jalon pour
 *  l'acheter, endroits où la ramasser (texte + zones structurées). */
export interface Stone { price: number | null; req: string; free: string; spots: { zone: string; note: string; daily?: boolean }[] }

/** Une source d'obtention d'une forme dans une zone. */
export interface Source {
  zone: string; zoneName: string; mode: EncMode; rate: number | null; note: string;
  req: string[]; group: string | null; giftId: string | null;
}

export type Method = 'capture' | 'cadeau' | 'fixe' | 'echange' | 'evolution' | 'go' | 'special';
export type Via = 'capture' | 'reserve' | 'cadeau' | 'go' | 'fixe' | 'special';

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
  showAlola: boolean;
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
  fixedTodo: FixedTodo[];
  evolveNow: { target: FormKey; from: FormKey; steps: Step[] }[];
  specialTodo: { key: FormKey; text: string }[];
  itemsNeeded: Record<string, number>;
  zoneNeeds: Record<string, ZoneNeeds>;
  stats: {
    total: number; owned: number; speciesTotal: number; speciesOwned: number;
    alolaTotal: number; alolaOwned: number; toCatch: number; toCatchNow: number; goCount: number;
  };
  done: Set<string>;
}
