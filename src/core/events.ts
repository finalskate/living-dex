/* ==========================================================================
 * core/events.ts — Événements, distributions et codes (jeux, HOME, GO)
 * --------------------------------------------------------------------------
 * Le fichier events.json est fabriqué par scripts/fetch-events.mjs (au
 * lancement sur le PC, chaque jour en ligne si l'appli est hébergée). Ici :
 *   - le charger (réseau si possible) et le garder pour le hors-ligne ;
 *   - le croiser avec la collection : « il te manque Celebi → cadeau HOME » ;
 *   - classer : en cours / bientôt fini / à venir.
 * ========================================================================== */

import { get, set } from 'idb-keyval';
import { DB } from './store';
import { FORMS, type FormKey } from '../home/forms';
import type { HomeState } from './home';
import { speciesState } from './dexes';

export interface EventMon { n: number; form?: FormKey; shiny?: boolean; lvl?: number }
export interface GameEvent {
  id: string;
  kind: 'gift' | 'home' | 'go';
  title: string;
  /** Type d'événement GO (Journée Communauté…). */
  type?: string;
  en?: string;
  mons: EventMon[];
  games: string[];
  start: string | null;   // AAAA-MM-JJ
  end: string | null;
  startAt?: string | null; // GO : heure locale
  endAt?: string | null;
  method?: string;        // Code, Internet, Sur place, En jeu
  code?: string;
  region: 'global' | 'europe';
  link: string;
  note?: string;
  source: string;
}
export interface EventsFile {
  generated: string;
  sources: { id: string; name: string; ok: boolean; at: string | null; n?: number; error?: string }[];
  events: GameEvent[];
}

/**
 * Adresse en ligne du fichier, mis à jour chaque jour par GitHub (vide tant
 * que ce n'est pas publié). Lue d'abord ; sinon le fichier servi avec l'appli.
 */
export const EVENTS_REMOTE = 'https://raw.githubusercontent.com/finalskate/living-dex/master/public/events.json';
const CACHE_KEY = 'events-cache';

export async function loadEvents(): Promise<{ file: EventsFile | null; from: 'network' | 'cache' | 'none' }> {
  const urls = [EVENTS_REMOTE, `${import.meta.env.BASE_URL}events.json`].filter(Boolean);
  const files: EventsFile[] = [];
  for (const url of urls) {
    try {
      const res = await fetch(url, { cache: 'no-cache' });
      if (!res.ok) continue;
      const f = await res.json() as EventsFile;
      if (f?.events) files.push(f);
    } catch { /* hors ligne */ }
  }
  const best = mergeEventFiles(files);
  const cached = await get<EventsFile>(CACHE_KEY, DB).catch(() => undefined);
  if (best && (!cached || best.generated >= cached.generated)) {
    set(CACHE_KEY, best, DB).catch(() => {});
    return { file: best, from: 'network' };
  }
  return cached ? { file: cached, from: 'cache' } : { file: best, from: best ? 'network' : 'none' };
}

/**
 * Fusion source par source : chaque source (Serebii, LeekDuck…) est prise
 * dans le fichier où elle a été lue avec succès le plus récemment. Ex. :
 * GitHub ne joint pas Serebii mais le PC si → Serebii vient du PC, GO du
 * fichier en ligne.
 */
export function mergeEventFiles(files: EventsFile[]): EventsFile | null {
  if (!files.length) return null;
  if (files.length === 1) return files[0];
  const ids = [...new Set(files.flatMap(f => f.sources.map(s => s.id)))];
  const sources: EventsFile['sources'] = [];
  const events: GameEvent[] = [];
  for (const id of ids) {
    const fresh = (f: EventsFile) => f.sources.find(s => s.id === id)?.at || '';
    const okFirst = (f: EventsFile) => (f.sources.find(s => s.id === id)?.ok ? 1 : 0);
    const pick = files.slice().sort((a, b) => okFirst(b) - okFirst(a) || fresh(b).localeCompare(fresh(a)))[0];
    sources.push(pick.sources.find(s => s.id === id)!);
    events.push(...pick.events.filter(e => e.source === id));
  }
  const generated = files.map(f => f.generated).sort().pop()!;
  return { ...files[0], generated, sources, events };
}

/** Sur le PC (serveur local) : relance la collecte. Renvoie false si impossible ici. */
export async function refreshEvents(): Promise<boolean> {
  try {
    const res = await fetch('/__living-dex/events-refresh', { method: 'POST' });
    return res.ok;
  } catch { return false; }
}

/* ----- Classement ---------------------------------------------------------- */

export type EventPhase = 'now' | 'soon-over' | 'upcoming' | 'over';
const day = (d = new Date()) => d.toISOString().slice(0, 10);

export function phaseOf(e: GameEvent, today = day()): EventPhase {
  if (e.end && e.end < today) return 'over';
  if (e.start && e.start > today) return 'upcoming';
  if (e.end) {
    const left = (Date.parse(e.end) - Date.parse(today)) / 864e5;
    if (left <= 7) return 'soon-over';
  }
  return 'now';
}

export const formOfMon = (m: EventMon): FormKey => (m.form && FORMS[m.form] ? m.form : String(m.n));

/** Ce que l'événement t'apporte : formes qui te manquent dans HOME. */
export function usefulMons(e: GameEvent, st: Record<FormKey, HomeState>): FormKey[] {
  return e.mons.map(formOfMon).filter(k => FORMS[k] && (k.includes('-') ? st[k] === 'missing' : speciesState(FORMS[k].n, st) === 'missing'));
}

/** Un cadeau (jeu / HOME) qui t'apporte un Pokémon manquant et que tu n'as pas pris. */
export function isUseful(e: GameEvent, st: Record<FormKey, HomeState>, got: Record<string, string>): boolean {
  if (got[e.id]) return false;
  return usefulMons(e, st).length > 0;
}

const MONTHS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
export function frDate(iso: string | null, withYear = false): string {
  if (!iso) return '';
  const [y, m, d] = iso.split('-').map(Number);
  return `${d} ${MONTHS[m - 1]}${withYear ? ' ' + y : ''}`;
}
export function whenText(e: GameEvent, today = day()): string {
  const ph = phaseOf(e, today);
  const y = (iso: string | null) => !!iso && iso.slice(0, 4) !== today.slice(0, 4);
  if (ph === 'upcoming') return `à partir du ${frDate(e.start, y(e.start))}${e.end ? ` jusqu’au ${frDate(e.end, y(e.end))}` : ''}`;
  if (!e.end) return e.start ? `depuis le ${frDate(e.start, y(e.start))}, sans date de fin` : 'sans date de fin';
  if (e.start === e.end) return e.end === today ? 'aujourd’hui' : `le ${frDate(e.end, y(e.end))}`;
  const left = Math.round((Date.parse(e.end) - Date.parse(today)) / 864e5);
  return left === 0 ? 'dernier jour aujourd’hui' : `jusqu’au ${frDate(e.end, y(e.end))}${left <= 7 ? ` (encore ${left} j)` : ''}`;
}
