/* X / Y : les données se chargent sans erreur, chaque forme a une source,
 * chaque lieu PokéAPI est rangé dans une zone, les exclusivités sont dans le
 * bon sens, et l'oiseau légendaire suit le starter. */
import { describe, expect, it } from 'vitest';
import { createEngine } from '../src/games/engine';
import { xyData, XY_MAIN, XY_EXTRA } from '../src/games/xy/data';
import gen from '../src/games/xy/encounters.gen.json';
import { readFileSync } from 'node:fs';

for (const v of ['x', 'y'] as const) {
  describe(`X / Y ${v}`, () => {
    const E = createEngine(xyData(v));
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
    it('chaque zone est reliée (itinéraire)', () => {
      const ids = new Set(E.D.ZONES.map(z => z.id));
      const linked = new Set(E.D.LINKS.flatMap(l => [l.a, l.b]));
      expect([...ids].filter(z => !linked.has(z))).toEqual([]);
      expect([...linked].filter(z => !ids.has(z))).toEqual([]);
    });
  });
}

describe('X / Y : Pokédex, exclusivités, choix', () => {
  it('Pokédex de Kalos : 457 espèces', () => { expect(XY_MAIN.size).toBe(457); });
  it('fossiles d’autres régions en plus', () => {
    for (const k of ['138', '345', '408', '564']) expect(XY_EXTRA).toContain(k);
  });
  it('chaque lieu PokéAPI avec des rencontres est rangé dans une zone', () => {
    const src = readFileSync('src/games/xy/data.ts', 'utf8');
    expect(Object.keys(gen.areas).filter(a => !src.includes(`"${a}"`))).toEqual([]);
  });
  it('X : Xerneas, Fluvetin ; Y : Yveltal, Flabébé… dans le bon sens', () => {
    for (const k of ['716', '684', '692', '345']) expect(xyData('y').AWAY_REASON[k]).toBe('Exclusif X');
    for (const k of ['717', '682', '690', '138']) expect(xyData('x').AWAY_REASON[k]).toBe('Exclusif Y');
  });
  it('réponses Gemini : anciens fossiles après la Ligue, Vieil Ambre tout de suite, Vol avec le badge d’Amaro', () => {
    const D = xyData('x');
    const cave = D.ZONES.find(z => z.id === 'grotte-etincelante')!;
    const fossil = (n: string) => cave.enc.find(e => e[0] === n)!;
    expect(fossil('Kranidos')[4]).toEqual(['ligue']);
    expect(fossil('Ptéra')[4] || []).toEqual([]);
    expect(D.flyMilestone).toBe('amaro');
    expect(D.MILESTONES.find(m => m.id === 'surf')!.where).toBe('yantreizh');
    expect(D.ZONES.find(z => z.id === 'route-7')!.req).toBe('flute');
  });
  it('l’oiseau légendaire suit le starter', () => {
    const E = createEngine(xyData('x'));
    const state = { owned: {}, spare: {}, method: {}, milestones: Object.fromEntries(E.D.MILESTONES.map(m => [m.id, true])),
      gifts: { starter: true }, choices: { starter: '653' }, showAlola: false };
    const rows = Object.fromEntries(E.computePlan(state).rows.map(r => [r.key, r]));
    expect(rows['145'].plan?.via).toBe('fixe');
    expect(rows['144'].plan?.via).not.toBe('fixe');
    expect(rows['146'].plan?.via).not.toBe('fixe');
  });
});
