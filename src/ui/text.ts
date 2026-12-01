/* ==========================================================================
 * ui/text.ts — Libellés dérivés du plan (sans JSX, testables)
 * Tout passe par G (le jeu affiché) : G.E = moteur, G.D = données.
 * ========================================================================== */

import { nameOf, type FormKey } from '../home/forms';
import { G } from '../games/current';
import { howText } from '../games/engine';
import type { EncMode, Plan, Row, Source, Step } from '../games/types';

const blockingMilestone = (s: Source, d: Set<string>) => G.E.blockingMilestone(s, d);
const isOpen = (s: Source, d: Set<string>) => G.E.isOpen(s, d);
const milestoneLabel = (id: string) => G.E.milestoneLabel(id);

export const MODE_LABEL: Record<EncMode, string> = {
  sol: 'herbes / sol', eau: 'surf', ciel: 'ciel', rare: 'apparition rare', 'rare-eau': 'rare (surf)',
  'rare-ciel': 'rare (ciel)', canne: 'Canne', 'super-canne': 'Super Canne', 'mega-canne': 'Méga Canne', 'eclate-roc': 'Éclate-Roc',
  fixe: 'rencontre fixe', cadeau: 'cadeau', echange: 'échange', fossile: 'fossile', achat: 'achat', oeuf: 'œuf',
  radar: 'Poké Radar', essaim: 'essaim', miel: 'Arbre à Miel', souterrain: 'Grands Souterrains', quotidien: 'Pokémon du jour',
  raid: 'Raid Dynamax', aventure: 'Aventure Dynamax', baie: 'arbre à baies',
  arbre: 'arbre qui tremble', minerai: 'gisement qui tremble', distorsion: 'distorsion spatio-temporelle',
  apparition: 'apparition massive', 'mega-apparition': 'Mégapparition', alpha: 'Pokémon Alpha',
  dimension: 'dimension sauvage (Extra Illumis)',
  sos: 'appel à l’aide (SOS)', scan: 'Scanner des Îles', plage: 'Poké Loisir', breche: 'Ultra-Brèche',
  horde: 'horde (5 Pokémon)', safari: 'Safari des Amis',
  dexnav: 'DexNav (caché)', plongee: 'sous l’eau (Plongée)', mirage: 'Lieu Mirage',
  'coup-boule': 'Coup d’Boule (arbres)', concours: 'Concours de Capture d’Insectes'
};

export const isRareMode = (m: EncMode) => m.startsWith('rare');

export function rateLabel(rate: number | null, mode: EncMode): string {
  if (isRareMode(mode)) return 'rare';
  if (mode === 'achat') return 'achat';
  if (mode === 'fossile') return 'fossile';
  // Ultra-Soleil / Ultra-Lune : un jour par semaine, ou au hasard dans une brèche.
  if (mode === 'scan') return 'un jour fixe';
  if (mode === 'breche') return 'au hasard';
  // X / Y : le Safari d'un ami (type et Pokémon fixés par son code ami).
  if (mode === 'safari') return 'selon tes amis';
  // Rubis Oméga / Saphir Alpha : DexNav (pas de taux), Lieux Mirage (un par jour, au hasard).
  if (mode === 'dexnav') return 'DexNav';
  if (mode === 'mirage') return typeof rate === 'number' ? `${rate} %, un jour au hasard` : 'un jour au hasard';
  // Cachettes : estimation (on voit 5 à 10 Pokémon à la fois).
  if (mode === 'souterrain' && typeof rate === 'number') return `≈ ${rate} %`;
  // Monde ouvert (Écarlate / Violet) : pas de taux publiés, fréquence déduite des cases où il apparaît.
  if (G.D.rateWords && typeof rate === 'number' && WILD_WORDS.has(mode)) return rate >= 30 ? 'fréquent' : rate >= 12 ? 'courant' : 'peu fréquent';
  return typeof rate === 'number' ? `${rate} %` : '—';
}
const WILD_WORDS = new Set<EncMode>(['sol', 'eau', 'ciel']);
/** Taux « faible » : à signaler en rouge. */
export const rateLow = (rate: number | null, mode: EncMode) => isRareMode(mode) || (typeof rate === 'number' && rate < 5);

/* ----- Statut d'une carte du Pokédex --------------------------------------- */
export type CardStatus = 'own' | 'now' | 'go' | 'later';

/** Une étape se fait avec quelqu'un (évolution par échange, avec un ami). */
export const needsFriend = (row: Row) => !!row.plan?.steps.some(s => s.type === 'evolution' && s.how.trade);

export function cardStatus(row: Row, plan: Plan, inBox?: Record<FormKey, boolean>): CardStatus {
  if (row.owned) return 'own';
  if (row.method === 'go' || row.method === 'special' || needsFriend(row)) return 'go';
  // Rouge Feu… : une chaîne qui part d'un Pokémon reçu d'un ami se fait aussi « avec un ami ».
  if (G.D.game !== 'lgpe' && row.plan?.via === 'go') return 'go';
  return G.E.doableNow(row, plan, inBox) ? 'now' : 'later';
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
  if (p.via === 'oeuf' && G.D.breeding && !plan.done.has(G.D.breeding.req)) return G.D.breeding.req;
  for (const st of p.steps) {
    if (st.type === 'echange') {
      const src = G.E.SOURCES[st.to].find(x => x.mode === 'echange');
      if (src && !isOpen(src, plan.done)) return blockingMilestone(src, plan.done);
    } else if (st.how.item && !st.how.trade) {
      const req = G.D.STONES[st.how.item]?.req;
      if (req && !plan.done.has(req)) return req;
    }
  }
  return null;
}

/** Meilleures sources ouvertes, une par zone. */
export function openSources(key: FormKey, plan: Plan, n = 3): Source[] {
  const seen = new Set<string>();
  return G.E.catchSources(key).filter(s => isOpen(s, plan.done))
    .sort((a, b) => (b.rate ?? 0.5) - (a.rate ?? 0.5))
    .filter(s => (seen.has(s.zone) ? false : (seen.add(s.zone), true))).slice(0, n);
}

const srcShort = (s: Source) => `${s.zoneName} ${rateLabel(s.rate, s.mode)}${s.mode === 'eau' ? ' (surf)'
  : s.mode.endsWith('canne') || s.mode === 'eclate-roc' ? ` (${MODE_LABEL[s.mode]})` : ''}`;

/** Ligne d'info courte sous le nom d'une carte. */
export function cardInfo(row: Row, plan: Plan, status: CardStatus, place?: string): string {
  if (status === 'own') return G.D.goal === 'dex' ? 'Au Pokédex' : place || 'Je l’ai';
  const p = row.plan;
  if (!p) return '';
  if (status === 'go') {
    const st = p.steps.find(x => x.type === 'evolution' && x.how.trade);
    if (st) return `${nameOf(st.from)} → échange avec un ami`;
    return G.D.AWAY_REASON[row.key] || (row.method === 'special' ? 'Cas particulier' : G.D.game === 'lgpe' ? 'Via Pokémon GO' : G.D.away.badge);
  }
  if (status === 'later') {
    const b = rowBlocker(row, plan);
    return b ? `Plus tard · ${milestoneLabel(b)}` : 'Plus tard';
  }
  const last = p.steps[p.steps.length - 1];
  if (last?.type === 'evolution') return `${nameOf(last.from)} → ${howText(last.how)}`;
  if (last?.type === 'echange') return `Échange · ${last.where}`;
  if (p.via === 'reserve') return 'En double : il remplit la case';
  if (p.via === 'oeuf') return `Œuf · ${G.D.breeding?.where ?? 'Pension'}`;
  if (p.via === 'cadeau') return `Cadeau · ${p.gift?.zoneName ?? ''}`;
  if (p.via === 'fixe') return `Fixe · ${p.fixed?.find(s => isOpen(s, plan.done))?.zoneName ?? ''}`;
  const s = openSources(p.raw, plan, 1)[0];
  return s ? srcShort(s) : 'Capture';
}

/* ----- Plan détaillé d'une cible -------------------------------------------- */
export function stepText(st: Step): string {
  if (st.type === 'evolution') {
    if (st.how.trade) return `Échange ${nameOf(st.from)} avec un ami${st.how.item ? ` (en tenant ${st.how.item})` : ''} : il évolue en ${nameOf(st.to)} et l’ami te le renvoie`;
    return `Fais évoluer ${nameOf(st.from)} en ${nameOf(st.to)} (${howText(st.how)})`;
  }
  return `Échange ${nameOf(st.from)} contre ${nameOf(st.to)} ${G.D.tradePlace(st.where)}`;
}

/** Œuf : quoi faire pondre et avec quel parent. */
export function eggText(raw: FormKey): string {
  const fam = G.E.familyOf(raw).map(x => x.k).filter(k => k !== raw);
  const parents = fam.length ? `un ${nameOf(fam[0])}${fam.length > 1 ? ' (ou un autre de la famille)' : ''}` : `un ${nameOf(raw)}`;
  return `Fais pondre un œuf de ${nameOf(raw)} à la ${G.D.breeding?.where ?? 'Pension'} : dépose ${parents} avec Métamorph (ou un partenaire compatible), puis fais éclore l’œuf en marchant`;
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
  else if (p.via === 'reserve') out.push(`Utilise ton ${nameOf(p.raw)} en double`);
  else if (p.via === 'cadeau') {
    const g = p.gift || plan.giftTodo.find(x => x.key === p.raw)?.src;
    out.push(`Reçois ${nameOf(p.raw)} en cadeau${g ? ` — ${g.zoneName} : ${g.note}` : ''}`);
  } else if (p.via === 'fixe') {
    (p.fixed || []).forEach(s => out.push(`Rencontre fixe — ${s.zoneName} : ${s.note}`));
  } else if (p.via === 'oeuf') {
    out.push(eggText(p.raw));
  } else if (p.via === 'go') {
    const reason = G.D.AWAY_REASON[p.raw];
    if (G.D.game === 'lgpe') out.push(`Attrape ${nameOf(p.raw)} dans Pokémon GO${reason ? ` (${reason.toLowerCase()})` : ''}`);
    else out.push(`Obtiens ${nameOf(p.raw)} hors de ta partie${reason ? ` (${reason.toLowerCase()})` : ''}`);
    G.D.away.steps(p.raw).forEach(t => out.push(t));
  } else if (p.via === 'special') out.push(G.D.SPECIAL[row.key]);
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
    const how = !st ? '' : st.type === 'evolution' ? ` · ${howText(st.how)}` : ` · échange ${G.D.tradePlace(st.where)}`;
    parts.push(`Pour ${nameOf(t)}${how}`);
  });
  return parts.join(' + ') || 'Utile';
}

/* ----- Emplacements HOME (boîtes de 30, ordre du Pokédex) ------------------- */
export const BOX_SIZE = 30;
export function boxLayout(showAlola: boolean): FormKey[][] {
  const boxes: FormKey[][] = [];
  const main = G.E.SPECIES_KEYS, extra = G.E.ALOLA_KEYS;
  for (let i = 0; i < main.length; i += BOX_SIZE) boxes.push(main.slice(i, i + BOX_SIZE));
  if (showAlola) for (let i = 0; i < extra.length; i += BOX_SIZE) boxes.push(extra.slice(i, i + BOX_SIZE));
  return boxes;
}
const POS_BY: Record<string, Record<FormKey, [number, number]>> = {};
function posMap() {
  if (!POS_BY[G.id]) {
    const pos: Record<FormKey, [number, number]> = {};
    boxLayout(true).forEach((b, bi) => b.forEach((k, si) => { pos[k] = [bi + 1, si + 1]; }));
    POS_BY[G.id] = pos;
  }
  return POS_BY[G.id];
}
export const boxPos = (k: FormKey) => posMap()[k];
export const boxPlace = (k: FormKey) => { const p = posMap()[k]; return p ? `Boîte ${p[0]} · case ${p[1]}` : ''; };

export const gameKeys = (showAlola: boolean) => (showAlola ? G.E.ALL_KEYS : G.E.SPECIES_KEYS);

/** Recherche par nom (sans accents) ou numéro. */
export function matchesQuery(row: Row, q: string): boolean {
  if (!q) return true;
  const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/œ/g, 'oe');
  const nq = norm(q.trim());
  return norm(row.name).includes(nq) || String(row.num) === nq.replace(/^#?0*/, '');
}
