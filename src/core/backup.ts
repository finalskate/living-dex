/* ==========================================================================
 * core/backup.ts — Sauvegarde automatique dans un dossier (ex. OneDrive)
 * --------------------------------------------------------------------------
 * Tu choisis un dossier une fois ; ensuite l'appli y écrit seule :
 *   - living-dex.json                 → toujours la dernière version ;
 *   - historique/living-dex-AAAA-MM-JJ.json → une copie par jour (60 jours).
 * Hors ligne, ça marche aussi : c'est OneDrive qui enverra plus tard.
 * Chrome peut redemander l'autorisation d'écrire (après un redémarrage par
 * exemple) : l'appli affiche alors un bouton « Reprendre ».
 * Pas disponible sur téléphone (API absente) → rappel d'export à la place.
 * ========================================================================== */

import { createStore, get, set, del } from 'idb-keyval';
import type { SaveData } from './save';

const DB = createStore('living-dex', 'data');
const DIR_KEY = 'backup-dir';
const STATE_KEY = 'backup-state';
const KEEP_DAYS = 60;
/** Au plus une écriture toutes les 2 minutes (le dernier état est gardé). */
const MIN_GAP_MS = 2 * 60 * 1000;

export type BackupStatus = 'unsupported' | 'off' | 'ok' | 'needs-permission' | 'error';
export interface BackupState { status: BackupStatus; folder?: string; lastAt?: string; error?: string }

/* Types de l'API File System Access (pas tous dans lib.dom). */
type Perm = 'granted' | 'denied' | 'prompt';
interface DirHandle extends FileSystemDirectoryHandle {
  queryPermission(o: { mode: 'readwrite' }): Promise<Perm>;
  requestPermission(o: { mode: 'readwrite' }): Promise<Perm>;
}

export const backupSupported = () => typeof window !== 'undefined' && 'showDirectoryPicker' in window;

let dir: DirHandle | null = null;
let lastWrite = 0;
let timer: ReturnType<typeof setTimeout> | undefined;

export async function loadBackup(): Promise<BackupState> {
  if (!backupSupported()) return { status: 'unsupported' };
  try {
    dir = (await get<DirHandle>(DIR_KEY, DB)) || null;
    const st = (await get<BackupState>(STATE_KEY, DB)) || { status: 'off' };
    if (!dir) return { status: 'off' };
    const perm = await dir.queryPermission({ mode: 'readwrite' });
    return { ...st, folder: dir.name, status: perm === 'granted' ? 'ok' : 'needs-permission' };
  } catch (e) {
    return { status: 'error', error: String(e) };
  }
}

/** Choisir le dossier (doit venir d'un clic). */
export async function chooseFolder(): Promise<BackupState> {
  const picker = (window as any).showDirectoryPicker as (o: object) => Promise<DirHandle>;
  dir = await picker({ id: 'living-dex-backup', mode: 'readwrite', startIn: 'documents' });
  await set(DIR_KEY, dir, DB);
  return { status: 'ok', folder: dir.name };
}

/** Redonner l'autorisation d'écrire (doit venir d'un clic). */
export async function resumeBackup(): Promise<BackupState> {
  if (!dir) return { status: 'off' };
  const perm = await dir.requestPermission({ mode: 'readwrite' });
  return { status: perm === 'granted' ? 'ok' : 'needs-permission', folder: dir.name };
}

export async function forgetFolder(): Promise<BackupState> {
  dir = null;
  await del(DIR_KEY, DB);
  await del(STATE_KEY, DB);
  return { status: 'off' };
}

async function writeFile(parent: FileSystemDirectoryHandle, name: string, text: string) {
  const fh = await parent.getFileHandle(name, { create: true });
  const w = await fh.createWritable();
  await w.write(text);
  await w.close();
}

async function writeNow(data: SaveData): Promise<BackupState> {
  if (!dir) return { status: 'off' };
  const text = JSON.stringify(data, null, 1);
  const day = new Date().toISOString().slice(0, 10);
  await writeFile(dir, 'living-dex.json', text);
  const hist = await dir.getDirectoryHandle('historique', { create: true });
  await writeFile(hist, `living-dex-${day}.json`, text);
  // Ménage : on garde les 60 copies les plus récentes.
  const names: string[] = [];
  for await (const [name] of hist.entries()) if (/^living-dex-\d{4}-\d{2}-\d{2}\.json$/.test(name)) names.push(name);
  names.sort().reverse().slice(KEEP_DAYS).forEach(n => { hist.removeEntry(n).catch(() => {}); });
  lastWrite = Date.now();
  const st: BackupState = { status: 'ok', folder: dir.name, lastAt: new Date().toISOString() };
  await set(STATE_KEY, st, DB);
  return st;
}

/**
 * Sauvegarde (regroupée) après une modification. `force` = tout de suite
 * (bouton « Sauvegarder maintenant », fermeture de l'appli).
 */
export function scheduleBackup(data: SaveData, onState: (s: BackupState) => void, force = false) {
  if (!dir) return;
  clearTimeout(timer);
  const run = async () => {
    try {
      if (await dir!.queryPermission({ mode: 'readwrite' }) !== 'granted') { onState({ status: 'needs-permission', folder: dir!.name }); return; }
      onState(await writeNow(data));
    } catch (e) {
      onState({ status: 'error', folder: dir?.name, error: e instanceof Error ? e.message : String(e) });
    }
  };
  const wait = force ? 0 : Math.max(5000, MIN_GAP_MS - (Date.now() - lastWrite));
  timer = setTimeout(run, wait);
}

/** Jours depuis la dernière mise à l'abri (export JSON ou sauvegarde dossier). */
export function daysSinceSafe(data: SaveData, b: BackupState): number | null {
  const times = [data.meta.lastExportAt, b.lastAt].filter(Boolean).map(t => Date.parse(t!));
  if (!times.length) return null;
  return Math.floor((Date.now() - Math.max(...times)) / 86400000);
}
