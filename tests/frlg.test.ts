/* Rouge Feu / Vert Feuille : données chargées sans erreur, plan cohérent. */
import { describe, expect, it } from 'vitest';
import { kitFor } from '../src/games/current';
import type { EngineState } from '../src/games/types';

const base = (over: Partial<EngineState> = {}): EngineState => ({
  owned: {}, spare: {}, method: {}, milestones: {}, gifts: {}, choices: {}, showAlola: true, ...over
});
const ALL = (k: ReturnType<typeof kitFor>) => Object.fromEntries(k.D.MILESTONES.map(m => [m.id, true]));

describe('Rouge Feu / Vert Feuille', () => {
  for (const v of ['rouge-feu', 'vert-feuille']) {
    const K = kitFor('frlg', v);
    it(`${v} : aucune erreur de données`, () => {
      expect(K.E.LOAD_ERRORS).toEqual([]);
    });
    it(`${v} : chaque zone et chaque passage existent`, () => {
      for (const l of K.D.LINKS) { expect(K.E.ZONE_BY_ID[l.a], l.a).toBeTruthy(); expect(K.E.ZONE_BY_ID[l.b], l.b).toBeTruthy(); }
      for (const m of K.D.MILESTONES) if (m.where) expect(K.E.ZONE_BY_ID[m.where], m.where).toBeTruthy();
    });
  }
  it('exclusivités : Goupix en Vert Feuille, Abo en Rouge Feu', () => {
    expect(kitFor('frlg', 'rouge-feu').D.AWAY_REASON['37']).toBe('Exclusif Vert Feuille');
    expect(kitFor('frlg', 'vert-feuille').D.AWAY_REASON['23']).toBe('Exclusif Rouge Feu');
    expect(kitFor('frlg', 'rouge-feu').E.catchSources('23').length).toBeGreaterThan(0);
  });
  it('starter pas encore choisi : les trois sont proposés, aucun n’est imposé', () => {
    const K = kitFor('frlg', 'rouge-feu');
    const p = K.E.computePlan(base());
    const row = (k: string) => p.rows.find(r => r.key === k)!;
    for (const k of ['1', '4', '7']) {
      expect(row(k).plan!.via, k).toBe('cadeau');
      expect(row(k).note, k).toMatch(/Au choix/);
    }
    expect(p.askChoice.map(c => c.group)).toEqual(['starter']);
    expect(p.giftTodo.filter(g => g.src?.group === 'starter').map(g => g.key).sort()).toEqual(['1', '4', '7']);
  });
  it('living dex : starter choisi, sa lignée vient d’œufs, les deux autres d’un ami', () => {
    const K = kitFor('frlg', 'rouge-feu');
    const p = K.E.computePlan(base({ milestones: ALL(K), choices: { starter: '1' } }));
    const row = (k: string) => p.rows.find(r => r.key === k)!;
    expect(p.askChoice).toEqual([]);
    expect(row('1').plan!.via).toBe('cadeau');
    expect(row('3').plan!.via).toBe('oeuf');
    expect(row('3').plan!.steps.map(s => s.to)).toEqual(['2', '3']);
    // Un Salamèche reçu d'un ami suffit : le reste de sa lignée vient d'œufs.
    expect(row('4').plan!.via).toBe('go');
    expect(row('6').plan!.via).toBe('oeuf');
    expect(p.eggTodo['1'].count).toBe(2);
    expect(p.rows.map(r => r.key)).toEqual(K.E.ALL_KEYS);
  });
  it('living dex : un Pokémon par case (Florizarre depuis l’Herbizarre en réserve)', () => {
    const K = kitFor('frlg', 'rouge-feu');
    const p = K.E.computePlan(base({ milestones: ALL(K), owned: { '1': true, '2': true }, spare: { '2': 1 } }));
    const ven = p.rows.find(r => r.key === '3')!;
    expect(ven.plan!.via).toBe('reserve');
    expect(p.evolveNow.some(e => e.target === '3' && e.from === '2')).toBe(true);
  });
  it('évolution par échange : on attrape la base, l’ami fait l’aller-retour', () => {
    const K = kitFor('frlg', 'rouge-feu');
    const p = K.E.computePlan(base({ milestones: ALL(K), choices: { starter: '1' } }));
    const ala = p.rows.find(r => r.key === '65')!;
    expect(ala.method).toBe('evolution');
    expect(ala.plan!.steps.some(s => s.type === 'evolution' && s.how.trade)).toBe(true);
  });
  it('Évoli offert une fois : il est gardé, ses évolutions viennent d’œufs', () => {
    const K = kitFor('frlg', 'vert-feuille');
    const p = K.E.computePlan(base({ milestones: ALL(K), choices: { starter: '1' } }));
    const row = (k: string) => p.rows.find(r => r.key === k)!;
    expect(row('133').plan!.via).toBe('cadeau');
    for (const k of ['134', '135', '136']) expect(row(k).plan!.via, k).toBe('oeuf');
  });
  it('un cadeau garde sa source (Lokhlass, Magicarpe)', () => {
    const K = kitFor('frlg', 'rouge-feu');
    const p = K.E.computePlan(base({ milestones: { roche: true }, gifts: { starter: true } }));
    for (const k of ['131', '129']) {
      const r = p.rows.find(x => x.key === k)!;
      if (r.plan!.via === 'cadeau') expect(r.plan!.gift, k).toBeTruthy();
    }
    expect(p.giftTodo.every(g => g.src)).toBe(true);
  });
  it('début de partie : itinéraire Bourg Palette → Argenta', () => {
    const K = kitFor('frlg', 'rouge-feu');
    const r = K.R.findRoute('bourg-palette', 'argenta', new Set(['depart']))!;
    expect(r.ok).toBe(true);
    expect(r.steps.map(s => s.to)).toEqual(['route-1', 'jadielle', 'route-2', 'foret-de-jade', 'argenta']);
  });
});
