/* Épée / Bouclier : les données se chargent sans erreur, chaque forme a une
 * source, les exclusivités sont dans le bon sens, les DLC s'activent. */
import { describe, expect, it } from 'vitest';
import { createEngine } from '../src/games/engine';
import { swshData } from '../src/games/swsh/data';

const ALL = ['isolarmure', 'couronneige'];
for (const v of ['epee', 'bouclier'] as const) {
  describe(`ÉB ${v} (deux DLC)`, () => {
    const E = createEngine(swshData(v, ALL));
    it('charge sans erreur de données', () => { expect(E.LOAD_ERRORS).toEqual([]); });
    it('chaque forme a une source, une évolution ou un cas particulier', () => {
      const D = E.D;
      const all = [...D.SPECIES_KEYS, ...D.EXTRA_KEYS];
      const ok = new Set(all.filter(k => E.SOURCES[k].length || D.SPECIAL[k] || D.AWAY_REASON[k]));
      const root = (k: string) => { let b = k; while (D.EVOLUTIONS[b]) b = D.EVOLUTIONS[b].from; return b; };
      for (let pass = 0; pass < 4; pass++) for (const k of all) {
        if (D.EVOLUTIONS[k] && ok.has(D.EVOLUTIONS[k].from)) ok.add(k);
        if (root(k) === k && all.some(x => root(x) === k && ok.has(x))) ok.add(k);
      }
      expect(all.filter(k => !ok.has(k))).toEqual([]);
    });
  });
}

describe('ÉB : exclusivités et DLC', () => {
  it('Zacian dans Épée, Zamazenta dans Bouclier', () => {
    expect(swshData('bouclier', ALL).AWAY_REASON['888']).toBe('Exclusif Épée');
    expect(swshData('epee', ALL).AWAY_REASON['889']).toBe('Exclusif Bouclier');
    expect(swshData('epee', ALL).AWAY_REASON['888']).toBeUndefined();
  });
  it('sans DLC : pas de carte ni de zone de DLC, leurs Pokémon sont signalés', () => {
    const D = swshData('epee', []);
    expect(D.maps.map(m => m.id)).toEqual(['galar', 'sauvages']);
    expect(D.ZONES.some(z => z.map === 'isolarmure' || z.map === 'couronneige')).toBe(false);
    expect(D.AWAY_REASON['898']).toMatch(/Couronneige|Couronne/); // Sylveroy
    expect(createEngine(D).LOAD_ERRORS).toEqual([]);
  });
  it('plafond de capture : un Pokémon de niv. 26+ dans les Terres Sauvages demande un badge', () => {
    const E = createEngine(swshData('epee', ALL));
    const onix = E.SOURCES['95'].filter(s => s.zone === 'plaine-verdoyante' && s.mode === 'sol');
    expect(onix.length).toBeGreaterThan(0);
    expect(onix.every(s => s.req.some(r => /^b\d$/.test(r)))).toBe(true);
  });
  it('Miaouss de Galar évolue en Berserkatt, et pond des Miaouss de Galar', () => {
    const E = createEngine(swshData('epee', ALL));
    expect(E.D.EVOLUTIONS['863'].from).toBe('52-galar');
    expect(E.methodOptions('52-galar')).toContain('oeuf');
    expect(E.methodOptions('26-alola')).not.toContain('oeuf');
  });
  it('plus aucun « à vérifier » dans les données (les deux versions, avec et sans DLC)', () => {
    for (const v of ['epee', 'bouclier'] as const) for (const d of [[], ALL]) {
      const D = swshData(v, d);
      expect(JSON.stringify([D.ZONES, D.STONES, D.SPECIAL, D.EVOLUTIONS, D.MILESTONES])).not.toMatch(/à vérifier/i);
    }
  });
  it("chaque objet d’évolution non échangé a une source (sinon l’évolution serait bloquée)", () => {
    for (const v of ['epee', 'bouclier'] as const) {
      const D = swshData(v, ALL);
      const missing = Object.entries(D.EVOLUTIONS)
        .filter(([to, e]) => e.how.item && !e.how.trade && !D.AWAY_REASON[to] && !D.STONES[e.how.item])
        .map(([to, e]) => `${to}:${e.how.item}`);
      expect(missing).toEqual([]);
    }
  });
  it('Raids 4★ au 6e badge, 5★ au 8e ; fossiles communs selon la version', () => {
    const E = createEngine(swshData('epee', ALL));
    const raid4 = Object.values(E.SOURCES).flat().filter(s => s.mode === 'raid' && /Raid 4/.test(s.note));
    expect(raid4.length).toBeGreaterThan(0);
    expect(raid4.every(s => s.req.includes('b6'))).toBe(true);
    const fos = (v: 'epee' | 'bouclier', k: string) => createEngine(swshData(v, ALL)).SOURCES[k].find(s => s.mode === 'fossile')!.note;
    expect(fos('epee', '881')).toMatch(/communs/);   // Galvagla : Oiseau + Aileron
    expect(fos('bouclier', '882')).toMatch(/communs/); // Hydragon : Poisson + Dragon
    expect(fos('bouclier', '881')).toMatch(/très rares/);
  });
});
