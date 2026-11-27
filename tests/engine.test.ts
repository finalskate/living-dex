/* Non-régression : le moteur TS doit produire le même plan que la v1 (JS). */

import { createRequire } from 'node:module';
import { describe, expect, it } from 'vitest';
import { computePlan, LOAD_ERRORS, ALL_KEYS, RULES } from '../src/games/lgpe/engine';
import { IMPORTED_FROM_XLSX, MILESTONES } from '../src/games/lgpe/data';
import type { EngineState } from '../src/games/lgpe/types';

const require = createRequire(import.meta.url);
const V1 = require('./v1/engine.cjs');

// Clés v1 « a26 » ↔ clés v2 « 26-alola ».
const toV1 = (k: string) => k.endsWith('-alola') ? 'a' + k.split('-')[0] : k;
const fromV1 = (k: string) => k.startsWith('a') ? k.slice(1) + '-alola' : k;
const mapKeys = <T>(o: Record<string, T>, f: (k: string) => string) =>
  Object.fromEntries(Object.entries(o).map(([k, v]) => [f(k), v]));

function v1State(s: EngineState) {
  return { ...s, owned: mapKeys(s.owned, toV1), spare: mapKeys(s.spare, toV1), method: mapKeys(s.method, toV1),
    choices: s.choices, gifts: Object.fromEntries(Object.entries(s.gifts).map(([g, v]) => [g.replace(/:(\d+)-alola$/, ':a$1'), v])) };
}

/** Résumé comparable d'un plan (v1 ou v2), en clés v2. */
function summary(p: any, conv: (k: string) => string) {
  return {
    rows: p.rows.map((r: any) => [conv(r.key), r.owned, r.method, r.auto, r.plan && conv(r.plan.raw), r.plan && r.plan.via,
      r.plan && r.plan.steps.map((s: any) => `${s.type}:${conv(s.from)}>${conv(s.to)}`).join(','), r.note]),
    capture: p.captureList.map((c: any) => [conv(c.key), c.count, c.for.map(conv).join(','), c.open.map((s: any) => s.zone).join(','), c.nextMilestone]),
    go: Object.entries(p.goTodo).map(([k, g]: any) => [conv(k), g.count]),
    gifts: p.giftTodo.map((g: any) => [conv(g.key), g.src && g.src.giftId]),
    trades: p.tradeTodo.map((t: any) => conv(t.key)),
    items: p.itemsNeeded,
    zones: Object.entries(p.zoneNeeds).map(([z, n]: any) => [z, Math.round(n.score * 1000), n.open.map((x: any) => conv(x.key) + 'x' + x.count).join(',')]),
    stats: p.stats
  };
}

const base = (over: Partial<EngineState> = {}): EngineState => ({
  owned: {}, spare: {}, method: {}, milestones: {}, gifts: {}, choices: {}, showAlola: true, ...over
});
const allMilestones = Object.fromEntries(MILESTONES.map(m => [m.id, true]));
const xlsxOwned = Object.fromEntries(IMPORTED_FROM_XLSX.map(n => [String(n), true]));

const CASES: Record<string, EngineState> = {
  'vide': base(),
  'import du tableur (état par défaut)': base({
    owned: xlsxOwned, gifts: { 'carmin:59': true },
    milestones: { roche: true, cascade: true, billet: true, tranchage: true, foudre: true, lumiere: true }
  }),
  'fin de jeu, sans Alola': base({ milestones: allMilestones, showAlola: false }),
  'fin de jeu + réserves + choix': base({
    milestones: allMilestones, owned: xlsxOwned, spare: { '111': 1, '23': 2, '74': 1, '19': 1 },
    choices: { dojo: '106', 'fossile-ms': '140' }, gifts: { 'azuria:1': true }
  }),
  'méthodes forcées': base({
    milestones: { roche: true, cascade: true }, method: { '112': 'capture', '26-alola': 'go', '59': 'cadeau', '24': 'go' }
  })
};

describe('moteur Let\'s Go', () => {
  it('charge les données sans erreur', () => {
    expect(LOAD_ERRORS).toEqual([]);
    expect(V1.LOAD_ERRORS).toEqual([]);
    expect(ALL_KEYS.length).toBe(171);
  });

  // Règles v1 (easyRate = 5) pour la comparaison ; les règles actuelles sont
  // testées à part ci-dessous.
  for (const [name, state] of Object.entries(CASES)) {
    it(`même plan que la v1 : ${name}`, () => {
      const keep = RULES.easyRate;
      RULES.easyRate = 5;
      let v2;
      try { v2 = summary(computePlan(state), k => k); } finally { RULES.easyRate = keep; }
      const v1 = summary(V1.computePlan(v1State(state)), fromV1);
      expect(v2).toEqual(v1);
    });
  }

  it('faire évoluer consomme un spécimen (Abo + Arbok = 2 Abo)', () => {
    const p = computePlan(base({ milestones: { roche: true } }));
    expect(p.captureList.find(c => c.key === '23')?.count).toBe(2);
  });

  it('Roucarnage (5 % dans le ciel) : évolution d’un Roucoups plutôt que capture', () => {
    const milestones = { roche: true, cascade: true, billet: true, tranchage: true, foudre: true, lumiere: true, grotte: true };
    const p = computePlan(base({ milestones }));
    const row = p.rows.find(r => r.key === '18')!;
    expect(row.auto).toBe('evolution');
    expect(row.plan?.raw).toBe('17');
    // … et il reste proposé « si tu le croises » sur la Route 8, avec Feunard.
    const bonus = p.zoneNeeds['route-8'].bonus.map(b => b.key);
    expect(bonus).toContain('18');
    expect(bonus).toContain('38');
  });

  it('au début du jeu, Roucarnage reste une capture tant que Roucoups n’est pas attrapable', () => {
    const p = computePlan(base());
    expect(p.rows.find(r => r.key === '17')!.auto).toBe('capture');
  });
});
