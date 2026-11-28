/* Diamant Étincelant / Perle Scintillante : les données se chargent sans erreur,
 * chaque forme a une source, et les exclusivités sont dans le bon sens. */
import { describe, expect, it } from 'vitest';
import { createEngine } from '../src/games/engine';
import { bdspData } from '../src/games/bdsp/data';

for (const v of ['diamant', 'perle'] as const) {
  describe(`DEPS ${v}`, () => {
    const E = createEngine(bdspData(v));
    it('charge sans erreur de données', () => { expect(E.LOAD_ERRORS).toEqual([]); });
    it('chaque forme a une source, une évolution ou un cas particulier', () => {
      const D = E.D;
      const all = [...D.SPECIES_KEYS, ...D.EXTRA_KEYS];
      // Couverte : une source, un cas particulier, l'autre version, une évolution
      // d'une forme couverte, ou un œuf pondu par un membre couvert de la famille.
      const ok = new Set(all.filter(k => E.SOURCES[k].length || D.SPECIAL[k] || D.AWAY_REASON[k]));
      const root = (k: string) => { let b = k; while (D.EVOLUTIONS[b]) b = D.EVOLUTIONS[b].from; return b; };
      for (let pass = 0; pass < 4; pass++) for (const k of all) {
        if (D.EVOLUTIONS[k] && ok.has(D.EVOLUTIONS[k].from)) ok.add(k);
        if (root(k) === k && all.some(x => root(x) === k && ok.has(x))) ok.add(k);
      }
      const orphans = all.filter(k => !ok.has(k));
      expect(orphans).toEqual([]);
    });
  });
}

describe('DEPS : exclusivités', () => {
  it('Perle : Chenipan et Kranidos viennent de Diamant ; Diamant : Dinoclier vient de Perle', () => {
    expect(bdspData('perle').AWAY_REASON['10']).toBe('Exclusif Diamant Étincelant');
    expect(bdspData('perle').AWAY_REASON['408']).toBe('Exclusif Diamant Étincelant');
    expect(bdspData('diamant').AWAY_REASON['410']).toBe('Exclusif Perle Scintillante');
    expect(bdspData('perle').AWAY_REASON['484']).toBeUndefined(); // Palkia : dans Perle
  });
});

describe('DEPS : réponses Gemini intégrées', () => {
  const E = createEngine(bdspData('diamant'));
  it('Mew et Jirachi sont des cadeaux de Floraville', () => {
    for (const k of ['151', '385']) {
      expect(E.SOURCES[k].some(s => s.zone === 'floraville' && s.mode === 'cadeau')).toBe(true);
      expect(E.D.SPECIAL[k]).toBeUndefined();
    }
  });
  it('échange de Charbourg : on donne Machoc, on reçoit Abra', () => {
    expect(E.SOURCES['63'].find(s => s.mode === 'echange')?.give).toBe('66');
  });
  it('plus aucun « à vérifier » dans les notes', () => {
    expect(JSON.stringify(E.D)).not.toMatch(/à vérifier/i);
  });
});
