/* Contexte partagé par tous les écrans : sauvegarde, plan calculé, actions. */

import { createContext } from 'preact';
import { useContext } from 'preact/hooks';
import type { SaveData } from '../core/save';
import type { Plan } from '../games/lgpe/types';
import type { FormKey } from '../home/forms';
import type { Channel } from '../core/games';
import type { BackupState } from '../core/backup';

export type Tab = 'session' | 'map' | 'dex' | 'boxes' | 'journal' | 'go' | 'settings';
export type DexFilter = 'all' | 'todo' | 'now' | 'go' | 'own' | 'shiny';

export interface UiPrefs {
  tab: Tab;
  dexFilter: DexFilter;
  dexGroup: 'all' | 'kanto' | 'alola';
  q: string;
  mon: FormKey | null;     // fiche ouverte
  mapZone: string | null;  // zone affichée sur la carte
  mapLocked: boolean;      // montrer les zones pas encore accessibles
  journalGame: Channel | 'all'; // filtre du journal (un jeu ou tous)
}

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
  /** +1 capturé (gardé si manquant, sinon réserve) ; le toast propose « ✨ Shiny ».
   *  Renvoie l'id du spécimen créé. */
  catchMon: (k: FormKey) => string;
  replaceSave: (d: SaveData, message: string) => void;
  openMon: (k: FormKey) => void;
  openZone: (id: string) => void;
  toast: (message: string) => void;
  /** Sauvegarde automatique dans un dossier (OneDrive). */
  backup: BackupState;
  backupDo: (what: 'choose' | 'resume' | 'now' | 'forget') => void;
}

export interface ToastAction { label: string; run: () => void }

export const Ctx = createContext<AppApi>(null as unknown as AppApi);
export const useApp = () => useContext(Ctx);
