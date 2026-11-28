/* ==========================================================================
 * core/sync.ts — Synchronisation PC ↔ téléphone par un Gist GitHub
 * --------------------------------------------------------------------------
 * Chaque appareil garde SA sauvegarde (IndexedDB, marche hors ligne). Quand
 * il y a du réseau, on fusionne avec le fichier du Gist :
 *
 *   fusion à 3 points = base (dernier état synchronisé, gardé sur l'appareil)
 *                     + local (cet appareil) + distant (le Gist)
 *
 *   - un élément changé d'un seul côté → ce côté gagne ;
 *   - ajouté d'un côté → gardé (captures faites sur les deux appareils : toutes) ;
 *   - supprimé d'un côté (annulation) et intact de l'autre → supprimé ;
 *   - changé des deux côtés différemment → cet appareil gagne (rare).
 * Les listes d'objets à `id` (spécimens, journal) sont fusionnées élément par
 * élément. Rien à ajouter dans le reste du code : la fusion compare les états.
 *
 * Le jeton GitHub (droit « gist » seulement) reste sur l'appareil, jamais dans
 * la sauvegarde ni dans le Gist. Le Gist garde aussi l'historique des versions.
 * ========================================================================== */

import { get, set, del } from 'idb-keyval';
import { DB } from './store';
import { migrate, originGame, type SaveData } from './save';

export const SYNC_FILE = 'living-dex-sync.json';
const DESCRIPTION = 'Living Dex — synchronisation entre appareils (ne pas renommer le fichier)';
const API = 'https://api.github.com';

export interface SyncConf { token: string; gistId: string; login: string }
export type SyncStatus =
  | { state: 'off' }
  | { state: 'syncing'; login: string; lastAt?: string }
  | { state: 'ok'; login: string; gistId: string; lastAt: string }
  | { state: 'offline'; login: string; lastAt?: string }
  | { state: 'error'; login: string; error: string; lastAt?: string };

/* ----- Fusion à trois points ------------------------------------------------ */

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
const same = (a: unknown, b: unknown) => a === b || JSON.stringify(a) === JSON.stringify(b);
const idList = (v: unknown): v is { id: string }[] =>
  Array.isArray(v) && v.every(x => isObj(x) && typeof x.id === 'string');

export function merge3(base: unknown, local: unknown, remote: unknown): unknown {
  if (same(local, remote)) return local;
  if (same(local, base)) return remote;
  if (same(remote, base)) return local;
  // Changé des deux côtés : on descend dans la structure si possible.
  if (isObj(local) && isObj(remote)) {
    const b = isObj(base) ? base : {};
    const out: Record<string, unknown> = {};
    for (const k of new Set([...Object.keys(local), ...Object.keys(remote)])) {
      const v = merge3(b[k], local[k], remote[k]);
      if (v !== undefined) out[k] = v;
    }
    return out;
  }
  if ((local === undefined || idList(local)) && (remote === undefined || idList(remote))) {
    const L = new Map((local as { id: string }[] || []).map(x => [x.id, x]));
    const R = new Map((remote as { id: string }[] || []).map(x => [x.id, x]));
    const B = new Map((idList(base) ? base : []).map(x => [x.id, x]));
    const order = [...R.keys(), ...[...L.keys()].filter(k => !R.has(k))];
    const out: unknown[] = [];
    for (const id of order) {
      const v = merge3(B.get(id), L.get(id), R.get(id));
      if (v !== undefined) out.push(v);
    }
    return out;
  }
  return local;
}

/**
 * Fusion de deux sauvegardes + remise en ordre : un seul « gardé » par forme et par jeu
 * (si les deux appareils ont capturé le même Pokémon manquant, le second
 * devient une réserve), journal trié par date.
 */
export function mergeSaves(base: SaveData | null, local: SaveData, remote: SaveData): SaveData {
  const strip = (s: SaveData | null) => s && { ...s, meta: undefined };
  const m = merge3(strip(base), strip(local), strip(remote)) as SaveData;
  const keptBy = new Map<string, SaveData['specimens'][number]>();
  const rank = (x: SaveData['specimens'][number]) => (x.loc === 'home' ? '0' : '1') + (x.at || '');
  for (const sp of m.specimens) {
    if (!sp.kept) continue;
    // Un gardé par forme ET par jeu d'origine (chaque jeu a son living dex).
    const key = sp.form + '|' + originGame(m, sp);
    const cur = keptBy.get(key);
    if (!cur) { keptBy.set(key, sp); continue; }
    const [win, lose] = rank(sp) < rank(cur) ? [sp, cur] : [cur, sp];
    lose.kept = false;
    keptBy.set(key, win);
  }
  m.log = m.log.slice().sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : 0));
  const updatedAt = [local.meta.updatedAt, remote.meta.updatedAt].sort().pop()!;
  m.meta = { ...local.meta, updatedAt };
  return m;
}

/* ----- GitHub ----------------------------------------------------------------- */

async function gh(token: string, path: string, init: RequestInit = {}) {
  const res = await fetch(API + path, {
    ...init, cache: 'no-store',
    headers: { Accept: 'application/vnd.github+json', Authorization: `Bearer ${token}`, 'X-GitHub-Api-Version': '2022-11-28', ...(init.body ? { 'Content-Type': 'application/json' } : {}) }
  });
  if (res.status === 401) throw new Error('jeton refusé (expiré ou révoqué ?)');
  if (res.status === 403 || res.status === 404) throw new Error(`accès refusé au Gist (${res.status}) : le jeton a-t-il le droit « gist » ?`);
  if (!res.ok) throw new Error(`GitHub a répondu ${res.status}`);
  return res.json();
}

async function readGist(conf: SyncConf): Promise<SaveData | null> {
  const g = await gh(conf.token, `/gists/${conf.gistId}`);
  const f = g.files?.[SYNC_FILE];
  if (!f) return null;
  const text: string = f.truncated ? await (await fetch(f.raw_url, { cache: 'no-store' })).text() : f.content;
  return text.trim() ? migrate(JSON.parse(text)) : null;
}

function writeGist(conf: SyncConf, data: SaveData) {
  return gh(conf.token, `/gists/${conf.gistId}`, { method: 'PATCH', body: JSON.stringify({ files: { [SYNC_FILE]: { content: JSON.stringify(data, null, 1) } } }) });
}

/** Vérifie le jeton, retrouve le Gist de synchro (ou le crée, secret). */
export async function connect(token: string, current: SaveData): Promise<SyncConf> {
  token = token.trim();
  const user = await gh(token, '/user');
  let gistId = '';
  for (let page = 1; page <= 5 && !gistId; page++) {
    const list = await gh(token, `/gists?per_page=100&page=${page}`) as { id: string; files: Record<string, unknown> }[];
    gistId = list.find(g => g.files && SYNC_FILE in g.files)?.id || '';
    if (list.length < 100) break;
  }
  if (!gistId) {
    const g = await gh(token, '/gists', { method: 'POST', body: JSON.stringify({ description: DESCRIPTION, public: false, files: { [SYNC_FILE]: { content: JSON.stringify(current, null, 1) } } }) });
    gistId = g.id;
  }
  const conf = { token, gistId, login: user.login as string };
  await set('sync-conf', conf, DB);
  await del('sync-base', DB);   // 1re fusion : on additionne les deux côtés
  return conf;
}

export const loadConf = () => get<SyncConf>('sync-conf', DB).catch(() => undefined);
export async function disconnect() { await del('sync-conf', DB); await del('sync-base', DB); }

/**
 * Un tour de synchro. Renvoie la sauvegarde fusionnée (`changed` = elle
 * diffère de `local`, à appliquer dans l'appli).
 */
export async function syncOnce(conf: SyncConf, local: SaveData): Promise<{ merged: SaveData; changed: boolean }> {
  const base = (await get<SaveData>('sync-base', DB).catch(() => undefined)) || null;
  const remote = await readGist(conf);
  const merged = remote ? mergeSaves(base, local, remote) : local;
  if (!remote || !same({ ...merged, meta: 0 }, { ...remote, meta: 0 })) await writeGist(conf, merged);
  await set('sync-base', merged, DB);
  return { merged, changed: !same({ ...merged, meta: 0 }, { ...local, meta: 0 }) };
}

export const gistUrl = (conf: { login: string; gistId: string }) => `https://gist.github.com/${conf.login}/${conf.gistId}`;
