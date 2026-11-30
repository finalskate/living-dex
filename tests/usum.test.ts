/* Ultra-Soleil / Ultra-Lune : les données se chargent sans erreur, chaque
 * forme a une source, et les exclusivités sont dans le bon sens. */
import { describe, expect, it } from 'vitest';
import { createEngine } from '../src/games/engine';
import { usumData, USUM_MAIN } from '../src/games/usum/data';

for (const v of ['ultra-soleil', 'ultra-lune'] as const) {
  describe(`USUL ${v}`, () => {
    const E = createEngine(usumData(v));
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
      const ids = new Set(D0().ZONES.map(z => z.id));
      const linked = new Set(D0().LINKS.flatMap(l => [l.a, l.b]));
      expect([...ids].filter(z => !linked.has(z))).toEqual([]);
      expect([...linked].filter(z => !ids.has(z))).toEqual([]);
    });
    const D0 = () => E.D;
  });
}

describe('USUL : Pokédex et exclusivités', () => {
  it('Pokédex d’Alola : 403, formes d’Alola', () => {
    expect(USUM_MAIN.size).toBe(403);
    expect(USUM_MAIN.has('19-alola')).toBe(true);
    expect(USUM_MAIN.has('19')).toBe(false);
  });
  it('formes de Kanto de Raichu, Noadkoko, Ossatueur en plus (Ultra-Dimension)', () => {
    const D = usumData('ultra-soleil');
    for (const k of ['26', '103', '105']) expect(D.EXTRA_KEYS).toContain(k);
    expect(D.EVOLUTIONS['26'].how.note).toMatch(/Ultra-Dimension/);
  });
  it('Ultra-Soleil : Ho-Oh et Solgaleo ; Ultra-Lune : Lugia et Lunala', () => {
    expect(usumData('ultra-lune').AWAY_REASON['250']).toBe('Exclusif Ultra-Soleil');
    expect(usumData('ultra-lune').AWAY_REASON['791']).toBe('Exclusif Ultra-Soleil');
    expect(usumData('ultra-soleil').AWAY_REASON['249']).toBe('Exclusif Ultra-Lune');
    expect(usumData('ultra-soleil').AWAY_REASON['792']).toBe('Exclusif Ultra-Lune');
  });
});
