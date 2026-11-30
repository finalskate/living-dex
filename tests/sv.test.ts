/* Écarlate / Violet : les données se chargent sans erreur, chaque forme a une
 * source, les exclusivités sont dans le bon sens, les DLC s'activent. */
import { describe, expect, it } from 'vitest';
import { createEngine } from '../src/games/engine';
import { svData, MELOETTA_KEYS } from '../src/games/sv/data';

const ALL = ['masque', 'disque'];
for (const v of ['ecarlate', 'violet'] as const) {
  describe(`ÉV ${v} (deux DLC)`, () => {
    const E = createEngine(svData(v, ALL));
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

describe('ÉV : exclusivités, DLC, HOME', () => {
  it('Koraidon dans Écarlate, Miraidon dans Violet ; Larvitar en Écarlate, Draby en Violet', () => {
    expect(svData('violet', ALL).AWAY_REASON['1007']).toBe('Exclusif Écarlate');
    expect(svData('ecarlate', ALL).AWAY_REASON['1008']).toBe('Exclusif Violet');
    expect(svData('violet', ALL).AWAY_REASON['246']).toBe('Exclusif Écarlate');
    expect(svData('ecarlate', ALL).AWAY_REASON['371']).toBe('Exclusif Violet');
    expect(svData('ecarlate', ALL).AWAY_REASON['246']).toBeUndefined();
  });
  it('sans DLC : pas de carte ni de zone de DLC, leurs Pokémon sont signalés', () => {
    const D = svData('ecarlate', []);
    expect(D.maps.map(m => m.id)).toEqual(['paldea']);
    expect(D.ZONES.some(z => z.map !== 'paldea')).toBe(false);
    expect(D.AWAY_REASON['1017']).toMatch(/Masque/); // Ogerpon
    expect(D.AWAY_REASON['1024']).toMatch(/Disque/); // Terapagos
    expect(createEngine(D).LOAD_ERRORS).toEqual([]);
  });
  it('Meloetta chromatique : 240 de Myrtille seulement (sans Serpente-Eau, Vert-de-Fer, Pêchaminus)', () => {
    expect(MELOETTA_KEYS.has('1024')).toBe(true);
    for (const k of ['1009', '1010', '1025']) expect(MELOETTA_KEYS.has(k)).toBe(false);
  });
  it('formes de Paldea : Tauros (trois races), Axoloto → Terraiste ; sans Disque Indigo, Tauros de Paldea représente l’espèce', () => {
    const D = svData('ecarlate', ALL);
    const keys = [...D.SPECIES_KEYS, ...D.EXTRA_KEYS];
    for (const k of ['194-paldea', '128-paldea-combat', '128-paldea-blaze', '128-paldea-aqua']) expect(keys).toContain(k);
    expect(D.EVOLUTIONS['980'].from).toBe('194-paldea');
    expect(createEngine(svData('violet', ALL)).SOURCES['128-paldea-aqua'].length).toBeGreaterThan(0);
    expect(svData('violet', ALL).AWAY_REASON['128-paldea-blaze']).toBe('Exclusif Écarlate');
  });
  it('l’eau demande la Nage ; les zones sont placées sur leur carte', () => {
    const D = svData('violet', ALL);
    expect(D.ZONES.filter(z => z.kind === 'mer').every(z => z.req === 'nage')).toBe(true);
    for (const z of D.ZONES) { expect(z.x).toBeGreaterThan(0); expect(z.x).toBeLessThan(1000); expect(z.y).toBeGreaterThan(15); expect(z.y).toBeLessThan(860); }
  });
  it("chaque objet d’évolution non échangé a une source (sinon l’évolution serait bloquée)", () => {
    for (const v of ['ecarlate', 'violet'] as const) {
      const D = svData(v, ALL);
      const missing = Object.entries(D.EVOLUTIONS)
        .filter(([to, e]) => e.how.item && !e.how.trade && !D.AWAY_REASON[to] && !D.STONES[e.how.item])
        .map(([to, e]) => `${to}:${e.how.item}`);
      expect(missing).toEqual([]);
    }
  });
  it('réponses Gemini : quêtes de Lithia, 2e Koraidon, Pêchaminus à Jaderaude, objets introuvables', () => {
    const D = svData('violet', ALL);
    const enc = (zone: string, name: string) => D.ZONES.find(z => z.id === zone)!.enc.find(e => e[0] === name);
    expect(enc('areazero', 'Miraidon')![3]).toMatch(/niv\. 72/);
    expect(enc('areazero', 'Chef-de-Fer')![4]).toEqual(['zero', 'myrtille200']);
    expect(enc('timelesswoods', 'Ursaking')![4]).toEqual(['septentria150']);
    expect(enc('mossuitown', 'Caninos de Hisui')![1]).toBe('cadeau');
    expect(enc('mossuitown', 'Pêchaminus')![3]).toMatch(/Cadeau Mystère/);
    expect(enc('coastalbiome', 'Meloetta')![4] ?? []).toEqual([]);
    expect(D.EVOLUTIONS['900']).toBeUndefined(); // Obsidienne
    expect(D.EVOLUTIONS['901']).toBeUndefined(); // Bloc de Tourbe
    expect(D.STONES['Griffe Rasoir'].req).toBe('b4');
    expect(createEngine(D).SOURCES['58-hisui'].length).toBeGreaterThan(0);
    const all = JSON.stringify(D);
    expect(all).not.toMatch(/à vérifier/);
    expect(all).not.toMatch(/Délibird & Cie/);
  });
});
