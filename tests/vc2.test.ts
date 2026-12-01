/* Or / Argent / Cristal (Console virtuelle) : données chargées sans erreur, plan cohérent. */
import { describe, expect, it } from 'vitest';
import { kitFor } from '../src/games/current';
import type { EngineState } from '../src/games/types';

const base = (over: Partial<EngineState> = {}): EngineState => ({
  owned: {}, spare: {}, method: {}, milestones: {}, gifts: {}, choices: {}, showAlola: true, ...over
});
const ALL = (k: ReturnType<typeof kitFor>) => Object.fromEntries(k.D.MILESTONES.map(m => [m.id, true]));
const enc = (v: string, zone: string) => kitFor('vc2', v).E.ZONE_BY_ID[zone].enc;

describe('Or / Argent / Cristal', () => {
  for (const v of ['or', 'argent', 'cristal']) {
    const K = kitFor('vc2', v);
    it(`${v} : aucune erreur de données`, () => {
      expect(K.version).toBe(v);
      expect(K.E.LOAD_ERRORS).toEqual([]);
    });
    it(`${v} : chaque zone et chaque passage existent, chaque zone est reliée`, () => {
      for (const l of K.D.LINKS) { expect(K.E.ZONE_BY_ID[l.a], l.a).toBeTruthy(); expect(K.E.ZONE_BY_ID[l.b], l.b).toBeTruthy(); }
      for (const m of K.D.MILESTONES) if (m.where) expect(K.E.ZONE_BY_ID[m.where], m.where).toBeTruthy();
      for (const s of Object.values(K.D.STONES)) for (const sp of s.spots) expect(K.E.ZONE_BY_ID[sp.zone], sp.zone).toBeTruthy();
      const linked = new Set(K.D.LINKS.flatMap(l => [l.a, l.b]));
      for (const z of K.D.ZONES) expect(linked.has(z.id), z.id).toBe(true);
    });
    it(`${v} : les 251, chacun a un plan ; les bébés éclosent à la Pension`, () => {
      const p = K.E.computePlan(base({ milestones: ALL(K), choices: { starter: '155' } }));
      expect(p.rows.length).toBe(251);
      for (const r of p.rows) expect(r.plan, r.key).toBeTruthy();
      for (const k of ['172', '173', '174', '238', '239', '240']) expect(p.rows.find(r => r.key === k)!.plan!.via, k).toBe('oeuf');
    });
    it(`${v} : starters de Kanto, fossiles, oiseaux, Mewtwo : Capsule Temps`, () => {
      for (const k of ['1', '4', '7', '138', '140', '144', '145', '146', '150']) expect(K.D.AWAY_REASON[k], k).toMatch(/Capsule Temps/);
      expect(K.D.SPECIAL['151']).toMatch(/Capsule Temps/);
    });
  }
  it('exclusivités : Caninos / Goupix, Teddiursa / Phanpy ; Cristal sans Wattouat ni Girafarig', () => {
    expect(kitFor('vc2', 'argent').D.AWAY_REASON['58']).toMatch(/^Exclusif Or/);
    expect(kitFor('vc2', 'or').D.AWAY_REASON['37']).toBe('Exclusif Argent');
    expect(kitFor('vc2', 'or').D.AWAY_REASON['231']).toMatch(/^Exclusif Argent/);
    expect(kitFor('vc2', 'argent').D.AWAY_REASON['216']).toMatch(/^Exclusif Or/);
    expect(kitFor('vc2', 'cristal').D.AWAY_REASON['179']).toBe('Exclusif Or / Argent');
    expect(kitFor('vc2', 'cristal').D.AWAY_REASON['203']).toBe('Exclusif Or / Argent');
  });
  it('le starter est à choisir parmi les trois de Johto', () => {
    const p = kitFor('vc2', 'or').E.computePlan(base());
    expect(p.askChoice.map(c => c.group)).toEqual(['starter']);
    expect(p.askChoice[0].keys.sort()).toEqual(['152', '155', '158']);
  });
  it('légendaires par version : Ho-Oh niv. 40 dans Or, Lugia niv. 40 dans Argent, Suicune fixe et Celebi dans Cristal', () => {
    expect(enc('or', 'tour-carillon').find(e => e[0] === 'Ho-Oh')![3]).toMatch(/niv\. 40/);
    expect(enc('argent', 'tourb-iles').find(e => e[0] === 'Lugia')![3]).toMatch(/niv\. 40/);
    expect(enc('cristal', 'tour-carillon').some(e => e[0] === 'Suicune')).toBe(true);
    expect(enc('cristal', 'tour-cendree').some(e => e[0] === 'Suicune')).toBe(false);
    expect(enc('cristal', 'bois-aux-chenes').find(e => e[0] === 'Celebi')![4]).toEqual(['ligue']);
    expect(kitFor('vc2', 'or').D.SPECIAL['251']).toMatch(/Cristal/);
  });
  it('heure du jour : Hoothoot la nuit sur la Route 29', () => {
    const h = enc('or', 'route-29').find(e => e[0] === 'Hoothoot' && e[1] === 'sol')!;
    expect(h[3]).toMatch(/seulement la nuit/);
  });
  it('essaims : seulement les Pokémon propres à l’essaim (Insolourdo à l’Antre Noir)', () => {
    const sw = enc('or', 'antre-noir').filter(e => e[1] === 'essaim').map(e => e[0]);
    expect(sw).toEqual(['Insolourdo']);
  });
  it('échanges internes par version (Machoc contre Soporifik / Abra)', () => {
    const give = (v: string) => enc(v, 'doublonville').find(e => e[0] === 'Machoc')![6];
    expect(give('or')).toBe('Soporifik');
    expect(give('cristal')).toBe('Abra');
    expect(enc('cristal', 'route-14').find(e => e[0] === 'Ptéra')![6]).toBe('Leveinard');
  });
  it('Togepi : Œuf Mystère ; Togetic pond (Aérien / Fée), le 2e Togepi vient d’un œuf', () => {
    const K = kitFor('vc2', 'or');
    const p = K.E.computePlan(base({ milestones: ALL(K), choices: { starter: '152' } }));
    expect(p.rows.find(r => r.key === '175')!.plan!.via).toBe('cadeau');
    expect(p.rows.find(r => r.key === '176')!.plan!.via).toBe('oeuf');
  });
  it('Ho-Oh de Cristal : après la Ligue (et les trois chiens) ; ailes à garder dans le Sac', () => {
    const ho = enc('cristal', 'tour-carillon').find(e => e[0] === 'Ho-Oh')!;
    expect(ho[4]).toEqual(['ligue']);
    expect(ho[3]).toMatch(/Sac/);
    expect(enc('cristal', 'parc-naturel').find(e => e[0] === 'Insécateur')![3]).toMatch(/niv\. 13-14/);
  });
  it('Kanto après la Ligue : l’Aquaria relie Oliville à Carmin', () => {
    const K = kitFor('vc2', 'or');
    expect(K.D.LINKS.some(l => l.via === 'boat' && l.a === 'oliville' && l.b === 'carmin')).toBe(true);
    expect(K.E.ZONE_BY_ID['carmin'].req).toBe('kanto');
    expect(K.E.ZONE_BY_ID['carmin'].map).toBe('kanto');
  });
});
