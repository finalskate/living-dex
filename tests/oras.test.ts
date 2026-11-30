/* Rubis Oméga / Saphir Alpha : les données se chargent sans erreur, chaque
 * forme a une source, chaque lieu (Serebii, PokéAPI) est rangé dans une zone,
 * les exclusivités sont dans le bon sens, et les choix (starter, fossile)
 * restent des choix. */
import { describe, expect, it } from 'vitest';
import { createEngine } from '../src/games/engine';
import { orasData, ORAS_MAIN, ORAS_EXTRA } from '../src/games/oras/data';
import gen from '../src/games/oras/encounters.gen.json';
import { readFileSync } from 'node:fs';

for (const v of ['rubis', 'saphir'] as const) {
  describe(`ROSA ${v}`, () => {
    const E = createEngine(orasData(v));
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
    it('chaque pierre ou objet renvoie à des zones qui existent', () => {
      const ids = new Set(E.D.ZONES.map(z => z.id));
      for (const s of Object.values(E.D.STONES)) for (const sp of s.spots) if (!sp.zone.startsWith('planque')) expect(ids).toContain(sp.zone);
    });
  });
}

describe('ROSA : Pokédex, exclusivités, choix', () => {
  it('Pokédex de Hoenn : 211 espèces', () => { expect(ORAS_MAIN.size).toBe(211); });
  it('légendaires des Lieux Mirage et starters des autres régions en plus', () => {
    for (const k of ['243', '480', '638', '646', '152', '387', '495', '138', '410']) expect(ORAS_EXTRA).toContain(k);
  });
  it('chaque lieu avec des rencontres est rangé dans une zone', () => {
    const src = readFileSync('src/games/oras/data.ts', 'utf8');
    expect(Object.keys(gen.areas).filter(a => !a.startsWith('mirage-spot-') && !src.includes(`"${a}"`))).toEqual([]);
  });
  it('Rubis Oméga : Groudon, Ho-Oh, Zangoose ; Saphir Alpha : Kyogre, Lugia, Seviper', () => {
    for (const k of ['383', '250', '335', '273', '410']) expect(orasData('saphir').AWAY_REASON[k]).toBe('Exclusif Rubis Oméga');
    for (const k of ['382', '249', '336', '270', '408']) expect(orasData('rubis').AWAY_REASON[k]).toBe('Exclusif Saphir Alpha');
  });
  it('les planques suivent la version', () => {
    expect(orasData('rubis').ZONES.some(z => z.id === 'planque-magma')).toBe(true);
    expect(orasData('rubis').ZONES.some(z => z.id === 'planque-aqua')).toBe(false);
    expect(orasData('saphir').ZONES.some(z => z.id === 'planque-aqua')).toBe(true);
  });
  it('le starter est demandé, pas pris d’office', () => {
    const E = createEngine(orasData('rubis'));
    const state = { owned: {}, spare: {}, method: {}, milestones: {}, gifts: {}, choices: {}, showAlola: false };
    const plan = E.computePlan(state);
    expect(plan.askChoice.map(c => c.group)).toContain('starter');
  });
});
