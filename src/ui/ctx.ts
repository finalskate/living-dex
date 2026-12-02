/* Contexte partagé par tous les écrans : sauvegarde, plan calculé, actions. */

import { createContext } from 'preact';
import { useContext } from 'preact/hooks';
import type { SaveData } from '../core/save';
import type { Plan } from '../games/types';
import type { FormKey } from '../home/forms';
import type { Channel } from '../core/games';
import type { BackupState } from '../core/backup';
import type { SyncStatus } from '../core/sync';
import type { HomeState } from '../core/home';
import type { GameView, Tab, View } from '../core/nav';
import type { QrStart } from './QrCodes';

export type { GameView, Tab, View } from '../core/nav';
export type DexFilter = 'all' | 'todo' | 'now' | 'go' | 'own' | 'shiny';

export interface UiPrefs {
  /** Jeu affiché (sélecteur) : un module de jeu (Let's Go, Rouge Feu…) ou HOME. */
  game: View;
  /** Dernier module de jeu affiché (écrans de jeu ouverts depuis HOME). */
  lastGame: GameView;
  tab: Tab;
  dexFilter: DexFilter;
  dexGroup: 'all' | 'kanto' | 'alola';
  q: string;
  mon: FormKey | null;     // fiche ouverte
  mapZone: string | null;  // zone affichée sur la carte
  mapLocked: boolean;      // montrer les zones pas encore accessibles
  journalGame: Channel | 'all'; // filtre du journal (un jeu ou tous)
  /** 'go' = pas encore dans HOME, mais dans ton stockage GO importé. */
  homeFilter: HomeState | 'all' | 'go';
  homeGen: number | 'forms' | 'all';
  /** Saisie rapide dans le Pokédex national : un appui = change l'état. */
  homeQuick: boolean;
  /** Pokédex affiché dans HOME : 'national' ou l'id d'un Pokédex de jeu / région (core/dexes). */
  homeDex: string;
  /** Événements : filtre (tout, utiles pour moi, GO, jeux & HOME). */
  eventsFilter: 'useful' | 'all' | 'go' | 'games';
  /** Import Gemini : boîtes HOME, Pokédex HOME, boîte Let's Go, stockage GO. */
  importKind: ImportKind;
  /** « Toute l'histoire » ouverte (étapes, choix, cadeaux) dans Ma partie. */
  story?: boolean;
}
/** 'lgpe' = ancien nom de 'game' (préférences déjà enregistrées). */
export type ImportKind = 'boxes' | 'dex' | 'gamedex' | 'game' | 'lgpe' | 'go';

export interface AppApi {
  save: SaveData;
  plan: Plan;
  ui: UiPrefs;
  desktop: boolean;
  savedOk: boolean | null;
  setUi: (patch: Partial<UiPrefs>) => void;
  /** Modifie la sauvegarde (sur une copie), enregistre, affiche un toast annulable.
   *  `fn` peut renvoyer le message du toast. */
  act: (fn: (d: SaveData) => string | void, message?: string, action?: ToastAction) => void;
  /** +1 capturé (nouveau s'il manquait, sinon en double) ; le toast propose « ✨ Shiny ».
   *  Renvoie l'id du spécimen créé. */
  catchMon: (k: FormKey) => string;
  replaceSave: (d: SaveData, message: string) => void;
  /** Fiche d'un Pokémon. `here` = clic depuis le Pokédex lui-même (on ne change pas d'écran). */
  openMon: (k: FormKey, here?: boolean) => void;
  openZone: (id: string) => void;
  /** Change de jeu (Let's Go / HOME) ; `tab` = écran d'arrivée. */
  setGame: (g: View, tab?: Tab) => void;
  /** Ouvre un écran et y montre un élément (sélecteur CSS), surligné. */
  reveal: (tab: Tab, selector: string) => void;
  /** Recherche globale (Ctrl+K), éventuellement pré-remplie. */
  openSearch: (q?: string) => void;
  toast: (message: string) => void;
  /** Codes QR (Soleil / Lune, Ultra-Soleil / Ultra-Lune) : un mode ou le code d'un Pokémon. */
  openQr: (start?: QrStart) => void;
  /** Sauvegarde automatique dans un dossier (OneDrive). */
  backup: BackupState;
  backupDo: (what: 'choose' | 'resume' | 'now' | 'forget') => void;
  /** Synchronisation entre appareils (Gist GitHub). */
  sync: SyncStatus;
  syncDo: (what: 'connect' | 'now' | 'disconnect', token?: string) => Promise<void>;
}

export interface ToastAction { label: string; run: () => void }

export const Ctx = createContext<AppApi>(null as unknown as AppApi);
export const useApp = () => useContext(Ctx);
