/* ==========================================================================
 * core/store.ts — Persistance locale (IndexedDB) et copies de secours
 * --------------------------------------------------------------------------
 * - La sauvegarde vit dans IndexedDB (fonctionne hors ligne, sur PC et sur
 *   téléphone). Écriture à chaque modification (regroupée sur 300 ms).
 * - Une copie automatique par jour est gardée (les 14 derniers jours) :
 *   restaurable depuis les Réglages en cas de fausse manip.
 * - Export / import JSON manuels pour passer d'un appareil à l'autre.
 * ========================================================================== */

import { createStore, get, set } from 'idb-keyval';
import { defaultSave, migrate, type SaveData } from './save';

const KEY = 'save-v2';
const SNAP_KEY = 'snapshots-v2';
const MAX_SNAPSHOTS = 14;
/* Base dédiée : sur GitHub Pages, toutes les applis d'un même compte
 * (ex. « Cran ») partagent l'origine <compte>.github.io, donc la même base
 * IndexedDB par défaut. Une base à nous évite tout mélange. */
export const DB = createStore('living-dex', 'data');

export interface Snapshot { day: string; at: string; data: SaveData }

export async function loadSave(): Promise<{ data: SaveData; fresh: boolean }> {
  try {
    const s = await get<SaveData>(KEY, DB);
    if (s) return { data: migrate(s), fresh: false };
    // Ancienne base partagée (versions d'avant le 27/11/2026) : on récupère.
    const old = await get<SaveData>(KEY);
    if (old) {
      await set(KEY, old, DB);
      const snaps = await get<Snapshot[]>(SNAP_KEY);
      if (snaps) await set(SNAP_KEY, snaps, DB);
      return { data: migrate(old), fresh: false };
    }
  } catch (e) {
    console.warn('IndexedDB illisible', e);
  }
  return { data: defaultSave(), fresh: true };
}

let timer: ReturnType<typeof setTimeout> | undefined;
let pending: SaveData | null = null;

/** Écrit la sauvegarde (regroupe les écritures rapprochées). */
export function persist(data: SaveData, onDone: (ok: boolean) => void) {
  pending = data;
  clearTimeout(timer);
  timer = setTimeout(async () => {
    const d = pending!;
    pending = null;
    try {
      await set(KEY, d, DB);
      await snapshot(d);
      onDone(true);
    } catch (e) {
      console.error(e);
      onDone(false);
    }
  }, 300);
}

/** Écrit tout de suite ce qui est en attente (fermeture de l'onglet). */
export function flush() {
  if (!pending) return;
  clearTimeout(timer);
  set(KEY, pending, DB).catch(() => {});
  pending = null;
}

async function snapshot(d: SaveData) {
  const day = new Date().toISOString().slice(0, 10);
  const snaps = (await get<Snapshot[]>(SNAP_KEY, DB)) || [];
  const rest = snaps.filter(s => s.day !== day);
  // On garde la PREMIÈRE version du jour : elle sert de point de retour.
  const today = snaps.find(s => s.day === day) || { day, at: new Date().toISOString(), data: d };
  await set(SNAP_KEY, [today, ...rest].sort((a, b) => b.day.localeCompare(a.day)).slice(0, MAX_SNAPSHOTS), DB);
}

export async function listSnapshots(): Promise<Snapshot[]> {
  return (await get<Snapshot[]>(SNAP_KEY, DB)) || [];
}

export function downloadJson(data: SaveData) {
  const blob = new Blob([JSON.stringify(data, null, 1)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `living-dex-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/* ----- Préférences d'affichage (propres à l'appareil) ----------------------- */
export function loadPref<T>(name: string, fallback: T): T {
  try {
    const raw = localStorage.getItem('ld-pref-' + name);
    return raw ? { ...fallback, ...JSON.parse(raw) } : fallback;
  } catch { return fallback; }
}
export function savePref(name: string, value: unknown) {
  try { localStorage.setItem('ld-pref-' + name, JSON.stringify(value)); } catch { /* navigation privée */ }
}
