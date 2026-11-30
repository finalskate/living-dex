/* Légendes Arceus : les données se chargent sans erreur, chaque forme a une
 * source, les formes de Hisui remplacent l'espèce, les légendaires sont placés. */
import { describe, expect, it } from 'vitest';
import { createEngine } from '../src/games/engine';
import { plaData, ENAMORUS_KEYS } from '../src/games/pla/data';

describe('Légendes Arceus', () => {
  const D = plaData();
  const E = createEngine(D);
  it('charge sans erreur de données', () => { expect(E.LOAD_ERRORS).toEqual([]); });
  it('chaque forme a une source ou une évolution', () => {
    const all = [...D.SPECIES_KEYS, ...D.EXTRA_KEYS];
    const ok = new Set(all.filter(k => E.SOURCES[k].length));
    for (let pass = 0; pass < 4; pass++) for (const k of all) if (D.EVOLUTIONS[k] && ok.has(D.EVOLUTIONS[k].from)) ok.add(k);
    expect(all.filter(k => !ok.has(k))).toEqual([]);
    expect(Object.keys(D.AWAY_REASON)).toEqual([]);
  });
  it('Pokédex de Hisui : 242 espèces, formes de Hisui à la place de l’espèce', () => {
    expect(D.SPECIES_KEYS.length).toBe(242);
    expect(ENAMORUS_KEYS.size).toBe(242);
    for (const k of ['58-hisui', '157-hisui', '211-hisui', '570-hisui', '713-hisui']) expect(D.SPECIES_KEYS).toContain(k);
    expect(D.SPECIES_KEYS).toContain('215');
    expect(D.EXTRA_KEYS).toContain('215-hisui');
    expect(D.EVOLUTIONS['903'].from).toBe('215-hisui');
    expect(D.EVOLUTIONS['904'].from).toBe('211-hisui');
    expect(D.EVOLUTIONS['59-hisui'].from).toBe('58-hisui');
  });
  it('chaque objet d’évolution a une source', () => {
    const missing = Object.entries(D.EVOLUTIONS).filter(([, e]) => e.how.item && !D.STONES[e.how.item]).map(([to, e]) => `${to}:${e.how.item}`);
    expect(missing).toEqual([]);
  });
  it('légendaires et fabuleux placés avec leur jalon', () => {
    const enc = (zone: string, name: string) => D.ZONES.find(z => z.id === zone)?.enc.find(e => e[0] === name);
    expect(enc('templeofsinnoh', 'Arceus')![4]).toEqual(['volo']);
    expect(enc('scarletbog', 'Amovénus')![1]).toBe('fixe');
    expect(enc('seasidehollow', 'Phione')).toBeTruthy();
    expect(E.SOURCES['442'].length).toBeGreaterThan(0); // Spiritomb
    expect(E.SOURCES['201'].length).toBeGreaterThan(0); // Zarbi
  });
  it('zones sur leur carte, Rusti-Cité reliée aux bivouacs', () => {
    for (const z of D.ZONES) { expect(z.x).toBeGreaterThan(0); expect(z.x).toBeLessThan(1000); expect(z.y).toBeGreaterThan(0); expect(z.y).toBeLessThan(860); }
    expect(D.LINKS.filter(l => l.a === 'jubilifevillage' || l.b === 'jubilifevillage').length).toBeGreaterThanOrEqual(5);
    expect(new Set(D.ZONES.map(z => z.map)).size).toBe(5);
  });
});
