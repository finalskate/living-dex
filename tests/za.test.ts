/* Légendes Z-A : les données se chargent sans erreur, chaque forme a une
 * source (avec le DLC), les légendaires sont placés, Extra Illumis est à part. */
import { describe, expect, it } from 'vitest';
import { createEngine } from '../src/games/engine';
import { zaData, VOLCANION_KEYS } from '../src/games/za/data';

describe('Légendes Z-A', () => {
  const D = zaData(['megadimension']);
  const E = createEngine(D);
  it('charge sans erreur de données', () => { expect(E.LOAD_ERRORS).toEqual([]); });
  it('chaque forme a une source ou une évolution (avec Méga-Dimension)', () => {
    const all = [...D.SPECIES_KEYS, ...D.EXTRA_KEYS];
    const ok = new Set(all.filter(k => E.SOURCES[k].length));
    for (let pass = 0; pass < 4; pass++) for (const k of all) if (D.EVOLUTIONS[k] && ok.has(D.EVOLUTIONS[k].from)) ok.add(k);
    expect(all.filter(k => !ok.has(k))).toEqual([]);
    expect(D.AWAY_REASON).toEqual({});
  });
  it('Pokédex : Illumis 232 + Extra Illumis 132', () => {
    expect(VOLCANION_KEYS.size).toBe(D.SPECIES_KEYS.length);
    expect(D.SPECIES_KEYS.length).toBeGreaterThan(300);
    for (const k of ['26-alola', '79-galar', '618-galar']) expect(D.EXTRA_KEYS).toContain(k);
  });
  it('chaque objet d’évolution a une source', () => {
    const missing = Object.entries(D.EVOLUTIONS).filter(([, e]) => e.how.item && !D.STONES[e.how.item]).map(([to, e]) => `${to}:${e.how.item}`);
    expect(missing).toEqual([]);
  });
  it('légendaires et fabuleux placés avec leur jalon', () => {
    const enc = (zone: string, name: string) => D.ZONES.find(z => z.id === zone)?.enc.find(e => e[0] === name);
    expect(enc('wildzone11', 'Xerneas')![4]).toEqual(['m40']);
    expect(enc('wildzone20', 'Zygarde')![1]).toBe('fixe');
    expect(enc('dim-pilier', 'Rayquaza')![4]).toEqual(['e12']);
    expect(E.SOURCES['721'].length).toBeGreaterThan(0); // Volcanion
  });
  it('sans le DLC : Extra Illumis absent, ses Pokémon hors d’atteinte', () => {
    const B = zaData([]);
    expect(B.maps.length).toBe(1);
    expect(B.ZONES.some(z => z.map === 'extra')).toBe(false);
    expect(B.AWAY_REASON['384']).toMatch(/Méga-Dimension/);
  });
  it('zones sur leur carte', () => {
    for (const z of D.ZONES) { expect(z.x).toBeGreaterThan(0); expect(z.x).toBeLessThan(1000); expect(z.y).toBeGreaterThan(0); expect(z.y).toBeLessThan(860); }
    expect(D.ZONES.filter(z => /^wildzone/.test(z.id)).length).toBe(20);
  });
});
