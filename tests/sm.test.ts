/* Soleil / Lune : les données se chargent sans erreur, chaque forme a une
 * source, chaque lieu PokéAPI est rangé dans une zone, et les exclusivités
 * sont dans le bon sens. */
import { describe, expect, it } from 'vitest';
import { createEngine } from '../src/games/engine';
import { smData, SM_MAIN, SM_EXTRA } from '../src/games/sm/data';
import gen from '../src/games/sm/encounters.gen.json';
import { readFileSync } from 'node:fs';

for (const v of ['soleil', 'lune'] as const) {
  describe(`Soleil / Lune ${v}`, () => {
    const E = createEngine(smData(v));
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

describe('Soleil / Lune : Pokédex et exclusivités', () => {
  it('Pokédex d’Alola : 302, formes d’Alola', () => {
    expect(SM_MAIN.size).toBe(302);
    expect(SM_MAIN.has('19-alola')).toBe(true);
    expect(SM_MAIN.has('19')).toBe(false);
  });
  it('pas de forme de Kanto de Raichu, Noadkoko, Ossatueur', () => {
    for (const k of ['26', '103', '105']) expect(SM_EXTRA).not.toContain(k);
  });
  it('chaque lieu PokéAPI avec des rencontres est rangé dans une zone', () => {
    const src = readFileSync('src/games/sm/data.ts', 'utf8');
    expect(Object.keys(gen.areas).filter(a => !src.includes(`"${a}"`))).toEqual([]);
  });
  it('Soleil : Solgaleo, Mouscoto, Katagami ; Lune : Lunala, Cancrelove, Bamboiselle', () => {
    for (const k of ['791', '794', '798', '37-alola', '408']) expect(smData('lune').AWAY_REASON[k]).toBe('Exclusif Soleil');
    for (const k of ['792', '795', '797', '27-alola', '410']) expect(smData('soleil').AWAY_REASON[k]).toBe('Exclusif Lune');
  });
  it('Scanner d’Îles : les 28 Pokémon ont un jour', () => {
    const scans = smData('soleil').ZONES.flatMap(z => z.enc).filter(e => e[1] === 'scan');
    expect(scans.length).toBe(28);
    expect(scans.filter(e => (e[3] ?? '').includes('le ?'))).toEqual([]);
  });
});
