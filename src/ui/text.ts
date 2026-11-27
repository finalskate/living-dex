/* ==========================================================================
 * ui/text.ts — Libellés dérivés du plan (sans JSX, testables)
 * ========================================================================== */

import { nameOf, type FormKey } from '../home/forms';
import * as D from '../games/lgpe/data';
import {
  SOURCES, ALL_KEYS, ALOLA_KEYS, SPECIES_KEYS, blockingMilestone, doableNow, howText, isOpen,
  milestoneLabel, catchSources
} from '../games/lgpe/engine';
import type { EncMode, Plan, Row, Source, Step } from '../games/lgpe/types';

export const MODE_LABEL: Record<EncMode, string> = {
  sol: 'herbes / sol', eau: 'surf', ciel: 'ciel', rare: 'apparition rare', 'rare-eau': 'rare (surf)',
  'rare-ciel': 'rare (ciel)', fixe: 'rencontre fixe', cadeau: 'cadeau', echange: 'échange', fossile: 'fossile', achat: 'achat'
};

export const isRareMode = (m: EncMode) => m.startsWith('rare');

export function rateLabel(rate: number | null, mode: EncMode): string {
  if (isRareMode(mode)) return 'rare';
  if (mode === 'achat') return 'achat';
  if (mode === 'fossile') return 'fossile';
  return typeof rate === 'number' ? `${rate} %` : '—';
}
/** Taux « faible » : à signaler en rouge. */
export const rateLow = (rate: number | null, mode: EncMode) => isRareMode(mode) || (typeof rate === 'number' && rate < 5);

/* ----- Statut d'une carte du Pokédex --------------------------------------- */
export type CardStatus = 'own' | 'now' | 'go' | 'later';

export function cardStatus(row: Row, plan: Plan): CardStatus {
  if (row.owned) return 'own';
  if (row.method === 'go' || row.method === 'special') return 'go';
  return doableNow(row, plan) ? 'now' : 'later';
}

/** Jalon qui bloque une cible pas encore faisable. */
export function rowBlocker(row: Row, plan: Plan): string | null {
  const p = row.plan;
  if (!p) return null;
  if (p.via === 'capture') {
    const c = plan.captureList.find(x => x.key === p.raw);
    if (c && !c.open.length) return c.nextMilestone;
  }
  if (p.via === 'cadeau' && p.gift && !isOpen(p.gift, plan.done)) return blockingMilestone(p.gift, plan.done);
  if (p.via === 'fixe' && p.fixed?.length && !p.fixed.some(s => isOpen(s, plan.done))) return blockingMilestone(p.fixed[0], plan.done);
  for (const st of p.steps) {
    if (st.type === 'echange') {
      const src = SOURCES[st.to].find(x => x.mode === 'echange');
      if (src && !isOpen(src, plan.done)) return blockingMilestone(src, plan.done);
    } else if (st.how.item) {
      const req = D.STONES[st.how.item]?.req;
      if (req && !plan.done.has(req)) return req;
    }
  }
  return null;
}

/** Meilleures sources ouvertes, une par zone. */
export function openSources(key: FormKey, plan: Plan, n = 3): Source[] {
  const seen = new Set<string>();
  return catchSources(key).filter(s => isOpen(s, plan.done))
    .sort((a, b) => (b.rate ?? 0.5) - (a.rate ?? 0.5))
    .filter(s => (seen.has(s.zone) ? false : (seen.add(s.zone), true))).slice(0, n);
}

const srcShort = (s: Source) => `${s.zoneName} ${rateLabel(s.rate, s.mode)}${s.mode === 'eau' ? ' (surf)' : ''}`;

/** Ligne d'info courte sous le nom d'une carte. */
export function cardInfo(row: Row, plan: Plan, status: CardStatus, place?: string): string {
  if (status === 'own') return place || 'Gardé';
  const p = row.plan;
  if (!p) return '';
  if (status === 'go') return D.GO_ONLY_REASON[row.key] || (row.method === 'special' ? 'Cas particulier' : 'Via Pokémon GO');
  if (status === 'later') {
    const b = rowBlocker(row, plan);
    return b ? `Plus tard · ${milestoneLabel(b)}` : 'Plus tard';
  }
  const last = p.steps[p.steps.length - 1];
  if (last?.type === 'evolution') return `${nameOf(last.from)} → ${howText(last.how)}`;
  if (last?.type === 'echange') return `Échange · ${last.where}`;
  if (p.via === 'reserve') return 'En réserve : à garder';
  if (p.via === 'cadeau') return `Cadeau · ${p.gift?.zoneName ?? ''}`;
  if (p.via === 'fixe') return `Fixe · ${p.fixed?.find(s => isOpen(s, plan.done))?.zoneName ?? ''}`;
  const s = openSources(p.raw, plan, 1)[0];
  return s ? srcShort(s) : 'Capture';
}

/* ----- Plan détaillé d'une cible -------------------------------------------- */
export function stepText(st: Step): string {
  if (st.type === 'evolution') return `Fais évoluer ${nameOf(st.from)} en ${nameOf(st.to)} (${howText(st.how)})`;
  return `Échange ${nameOf(st.from)} contre ${nameOf(st.to)} au Centre Pokémon de ${st.where}`;
}

export function whereText(key: FormKey, plan: Plan): string {
  const open = openSources(key, plan);
  if (open.length) return open.map(srcShort).join(', ');
  const c = plan.captureList.find(x => x.key === key);
  if (c?.nextMilestone) return `plus tard : ${milestoneLabel(c.nextMilestone)}`;
  return 'aucune source sauvage';
}

export function planSteps(row: Row, plan: Plan): string[] {
  const p = row.plan;
  if (!p) return [];
  const out: string[] = [];
  if (p.via === 'capture') out.push(`Attrape ${nameOf(p.raw)} — ${whereText(p.raw, plan)}`);
  else if (p.via === 'reserve') out.push(`Utilise ton ${nameOf(p.raw)} en réserve`);
  else if (p.via === 'cadeau') {
    const g = p.gift || plan.giftTodo.find(x => x.key === p.raw)?.src;
    out.push(`Reçois ${nameOf(p.raw)} en cadeau${g ? ` — ${g.zoneName} : ${g.note}` : ''}`);
  } else if (p.via === 'fixe') {
    (p.fixed || []).forEach(s => out.push(`Rencontre fixe — ${s.zoneName} : ${s.note}`));
  } else if (p.via === 'go') {
    const reason = D.GO_ONLY_REASON[p.raw];
    out.push(`Attrape ${nameOf(p.raw)} dans Pokémon GO${reason ? ` (${reason.toLowerCase()})` : ''}`);
    out.push('Transfère-le au Parc GO de Parmanie (après la Poké Flûte), puis attrape-le');
  } else if (p.via === 'special') out.push(D.SPECIAL[row.key]);
  p.steps.forEach(st => out.push(stepText(st)));
  if (row.note) out.push(row.note);
  return out;
}

/** Pourquoi attraper cette espèce dans la zone (« Pour Rhinoféros · niv. 42 »). */
export function whyText(key: FormKey, forKeys: FormKey[], plan: Plan): string {
  const parts: string[] = [];
  if (forKeys.includes(key)) parts.push('À garder');
  const others = Array.from(new Set(forKeys.filter(k => k !== key)));
  others.forEach(t => {
    const row = plan.rows.find(r => r.key === t);
    const st = row?.plan?.steps.find(s => s.from === key);
    const how = !st ? '' : st.type === 'evolution' ? ` · ${howText(st.how)}` : ` · échange à ${st.where}`;
    parts.push(`Pour ${nameOf(t)}${how}`);
  });
  return parts.join(' + ') || 'Utile';
}

/* ----- Emplacements HOME (boîtes de 30, ordre du Pokédex) ------------------- */
export const BOX_SIZE = 30;
export function boxLayout(showAlola: boolean): FormKey[][] {
  const boxes: FormKey[][] = [];
  for (let i = 0; i < SPECIES_KEYS.length; i += BOX_SIZE) boxes.push(SPECIES_KEYS.slice(i, i + BOX_SIZE));
  if (showAlola) boxes.push(ALOLA_KEYS.slice());
  return boxes;
}
const POS: Record<FormKey, [number, number]> = {};
boxLayout(true).forEach((b, bi) => b.forEach((k, si) => { POS[k] = [bi + 1, si + 1]; }));
export const boxPos = (k: FormKey) => POS[k];
export const boxPlace = (k: FormKey) => POS[k] ? `Boîte ${POS[k][0]} · case ${POS[k][1]}` : '';

export const gameKeys = (showAlola: boolean) => (showAlola ? ALL_KEYS : SPECIES_KEYS);

/** Recherche par nom (sans accents) ou numéro. */
export function matchesQuery(row: Row, q: string): boolean {
  if (!q) return true;
  const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/œ/g, 'oe');
  const nq = norm(q.trim());
  return norm(row.name).includes(nq) || String(row.num) === nq.replace(/^#?0*/, '');
}
