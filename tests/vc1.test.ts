/* Rouge / Bleu / Jaune (Console virtuelle) : données chargées sans erreur, plan cohérent. */
import { describe, expect, it } from 'vitest';
import { kitFor } from '../src/games/current';
import type { EngineState } from '../src/games/types';

const base = (over: Partial<EngineState> = {}): EngineState => ({
  owned: {}, spare: {}, method: {}, milestones: {}, gifts: {}, choices: {}, showAlola: true, ...over
});
const ALL = (k: ReturnType<typeof kitFor>) => Object.fromEntries(k.D.MILESTONES.map(m => [m.id, true]));

describe('Rouge / Bleu / Jaune', () => {
  for (const v of ['rouge', 'bleu', 'jaune']) {
    const K = kitFor('vc1', v);
    it(`${v} : aucune erreur de données`, () => {
      expect(K.version).toBe(v);
      expect(K.E.LOAD_ERRORS).toEqual([]);
    });
    it(`${v} : chaque zone et chaque passage existent, chaque zone est reliée`, () => {
      for (const l of K.D.LINKS) { expect(K.E.ZONE_BY_ID[l.a], l.a).toBeTruthy(); expect(K.E.ZONE_BY_ID[l.b], l.b).toBeTruthy(); }
      for (const m of K.D.MILESTONES) if (m.where) expect(K.E.ZONE_BY_ID[m.where], m.where).toBeTruthy();
      const linked = new Set(K.D.LINKS.flatMap(l => [l.a, l.b]));
      for (const z of K.D.ZONES) expect(linked.has(z.id), z.id).toBe(true);
    });
    it(`${v} : les 151 de Kanto seulement, chacun a un plan`, () => {
      const p = K.E.computePlan(base({ milestones: ALL(K), choices: { starter: '1', 'fossile-ms': '138', dojo: '106' } }));
      expect(p.rows.length).toBe(151);
      for (const r of p.rows) expect(r.plan, r.key).toBeTruthy();
      expect(p.eggTodo).toEqual({});
    });
  }
  it('exclusivités : Abo en Rouge, Sabelette en Bleu, Jaune sans Abo ni Miaouss', () => {
    expect(kitFor('vc1', 'bleu').D.AWAY_REASON['23']).toMatch(/^Exclusif Rouge/);
    expect(kitFor('vc1', 'rouge').D.AWAY_REASON['27']).toMatch(/^Exclusif Bleu/);
    expect(kitFor('vc1', 'jaune').D.AWAY_REASON['23']).toBe('Exclusif Rouge');
    expect(kitFor('vc1', 'jaune').D.AWAY_REASON['52']).toBe('Exclusif Bleu');
    expect(kitFor('vc1', 'rouge').E.catchSources('23').length).toBeGreaterThan(0);
  });
  it('Rouge / Bleu : le starter est à choisir ; Jaune : Pikachu, puis les trois starters offerts', () => {
    const r = kitFor('vc1', 'rouge').E.computePlan(base());
    expect(r.askChoice.map(c => c.group)).toEqual(['starter']);
    const KJ = kitFor('vc1', 'jaune');
    const j = KJ.E.computePlan(base({ milestones: ALL(KJ) }));
    expect(j.askChoice).toEqual([]);
    for (const k of ['1', '4', '7', '25']) expect(j.rows.find(x => x.key === k)!.plan!.via, k).toBe('cadeau');
  });
  it('Jaune : Raichu ne vient pas du Pikachu de départ', () => {
    const KJ = kitFor('vc1', 'jaune');
    const p = KJ.E.computePlan(base({ milestones: ALL(KJ) }));
    expect(p.rows.find(x => x.key === '26')!.plan!.via).toBe('go');
    expect(KJ.D.AWAY_REASON['26']).toMatch(/Pikachu/);
  });
  it('un seul Évoli : il est gardé, ses évolutions viennent d’un ami', () => {
    const K = kitFor('vc1', 'rouge');
    const p = K.E.computePlan(base({ milestones: ALL(K), choices: { starter: '1' } }));
    const row = (k: string) => p.rows.find(r => r.key === k)!;
    expect(row('133').plan!.via).toBe('cadeau');
    for (const k of ['134', '135', '136']) expect(row(k).plan!.via, k).toBe('go');
  });
  it('évolution par échange : on attrape la base, l’ami fait l’aller-retour', () => {
    const K = kitFor('vc1', 'bleu');
    const p = K.E.computePlan(base({ milestones: ALL(K), choices: { starter: '7' } }));
    const ala = p.rows.find(r => r.key === '65')!;
    expect(ala.method).toBe('evolution');
    expect(ala.plan!.steps.some(s => s.type === 'evolution' && s.how.trade)).toBe(true);
  });
  it('échanges internes : le Pokémon à donner est connu (M. Mime contre Abra / Mélofée)', () => {
    const give = (v: string) => kitFor('vc1', v).E.ZONE_BY_ID['route-2'].enc.find(e => e[0] === 'M. Mime')![6];
    expect(give('rouge')).toBe('Abra');
    expect(give('jaune')).toBe('Mélofée');
  });
  it('Mew : cas particulier (bug de Mew), Mewtwo après la Ligue', () => {
    const K = kitFor('vc1', 'rouge');
    expect(K.D.SPECIAL['151']).toMatch(/bug de Mew/);
    expect(K.E.ZONE_BY_ID['caverne-azuree'].req).toBe('ligue');
  });
});
