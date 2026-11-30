/* « Je l'ai / En double / Il me manque » : la case remplie est DÉDUITE (settle),
 * chaque action s'inscrit au journal et s'annule ligne par ligne. */
import { describe, expect, it } from 'vitest';
import {
  canUndo, catchOne, defaultSave, evolve, goneSpecimen, isKept, keptOf, markShiny, migrate, pinSpecimen,
  specimensOf, undoEntry, type SaveData
} from '../src/core/save';

/** Let's Go vierge (pas les cochés du tableur). */
const fresh = (): SaveData => { const s = defaultSave(); s.specimens = []; return s; };
const forms = (s: SaveData, f: string) => s.specimens.filter(x => x.form === f);

describe('case remplie déduite', () => {
  it('le premier remplit la case, le suivant est en double ; un nouveau venu ne délogue pas l’ancien', () => {
    const s = fresh();
    const a = catchOne(s, '52');
    const b = catchOne(s, '52');
    expect([a.kept, b.kept]).toEqual([true, false]);
    const c = catchOne(s, '52', { kind: 'have' });   // noté sans date
    expect(c.at).toBeUndefined();
    expect(keptOf(s, '52')!.id).toBe(a.id);
  });

  it('évolution : un double évolue d’abord, la case de départ reste remplie', () => {
    const s = fresh();
    catchOne(s, '52'); catchOne(s, '52');
    const msg = evolve(s, '52', '53');
    expect(isKept(s, '52')).toBe(true);
    expect(isKept(s, '53')).toBe(true);
    expect(msg).toContain('nouveau ✓');
    expect(msg).not.toContain('manque');
  });

  it('le BUG d’avant : le Miaouss qui remplissait la case évolue, le double prend sa place', () => {
    const s = fresh();
    const a = catchOne(s, '52');
    const b = catchOne(s, '52');
    evolve(s, '52', '53', a.id);
    expect(keptOf(s, '52')!.id).toBe(b.id);
    expect(keptOf(s, '53')!.id).toBe(a.id);
  });

  it('évolué depuis un Pokémon jamais noté : le Persian est créé quand même, l’annulation l’efface', () => {
    const s = fresh();
    evolve(s, '52', '53');
    expect(isKept(s, '53')).toBe(true);
    const e = s.log.at(-1)!;
    expect(e.made).toBe(true);
    expect(undoEntry(s, e.id)).toContain('effacé');
    expect(forms(s, '53')).toHaveLength(0);
  });

  it('un Persian déjà là + un Miaouss qui évolue : le nouveau Persian est en double', () => {
    const s = fresh();
    const p = catchOne(s, '53');
    catchOne(s, '52');
    expect(evolve(s, '52', '53')).toContain('en double');
    expect(keptOf(s, '53')!.id).toBe(p.id);
    expect(isKept(s, '52')).toBe(false);
  });

  it('chromatique : il passe devant ; « c’est lui qui compte » choisit à la main', () => {
    const s = fresh();
    const a = catchOne(s, '16');
    const b = catchOne(s, '16');
    markShiny(s, b.id);
    expect(keptOf(s, '16')!.id).toBe(b.id);
    pinSpecimen(s, a.id);
    expect(keptOf(s, '16')!.id).toBe(a.id);
    expect(specimensOf(s, '16').map(x => x.kept)).toEqual([true, false]);
  });
});

describe('journal : chaque ligne s’annule', () => {
  it('défaire une évolution rend le Miaouss', () => {
    const s = fresh();
    catchOne(s, '52');
    evolve(s, '52', '53');
    const e = s.log.at(-1)!;
    expect(canUndo(s, e)).toBe(true);
    undoEntry(s, e.id);
    expect(isKept(s, '52')).toBe(true);
    expect(forms(s, '53')).toHaveLength(0);
    expect(s.log.some(x => x.id === e.id)).toBe(false);
  });

  it('parti puis revenu (la copie dans le journal)', () => {
    const s = fresh();
    const a = catchOne(s, '52', { ball: 'super' as any });
    expect(goneSpecimen(s, a.id)).toContain('il te manque');
    expect(isKept(s, '52')).toBe(false);
    const e = s.log.at(-1)!;
    expect(e.kind).toBe('gone');
    undoEntry(s, e.id);
    expect(keptOf(s, '52')!.id).toBe(a.id);
    expect(keptOf(s, '52')!.ball).toBe('super');
  });

  it('annuler une capture : le double reprend la case', () => {
    const s = fresh();
    const a = catchOne(s, '52');
    const b = catchOne(s, '52');
    undoEntry(s, s.log.find(e => e.spec === a.id)!.id);
    expect(keptOf(s, '52')!.id).toBe(b.id);
  });
});

describe('ancienne sauvegarde (gardé coché à la main)', () => {
  it('case vide avec une réserve : la réserve la remplit ; un ancien gardé plus récent reste choisi', () => {
    const s = fresh();
    s.meta.model = undefined;
    s.specimens = [
      { id: 'm1', form: '52', loc: 'lgpe', from: 'lgpe', kept: false, at: '2026-11-20T10:00:00Z' }, // réserve orpheline
      { id: 'r1', form: '16', loc: 'lgpe', from: 'lgpe', kept: false, at: '2026-11-01T10:00:00Z' }, // réserve plus ancienne
      { id: 'r2', form: '16', loc: 'lgpe', from: 'lgpe', kept: true, at: '2026-11-25T10:00:00Z' }   // gardé choisi
    ];
    const m = migrate(s);
    expect(m.meta.model).toBe(3);
    expect(keptOf(m, '52')!.id).toBe('m1');
    expect(keptOf(m, '16')!.id).toBe('r2');
    expect(m.specimens.filter(x => x.kept).length).toBe(2);
  });
});
