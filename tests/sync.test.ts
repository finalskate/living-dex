import { describe, expect, it } from 'vitest';
import { merge3, mergeSaves } from '../src/core/sync';
import { catchOne, defaultSave, undoSpecimen, keptOf } from '../src/core/save';

const fresh = () => { const s = defaultSave(); s.specimens = []; return s; };
const clone = <T>(x: T): T => structuredClone(x);

describe('fusion à trois points', () => {
  it('scalaires : le côté qui a changé gagne', () => {
    expect(merge3({ a: 1, b: 1 }, { a: 2, b: 1 }, { a: 1, b: 3 })).toEqual({ a: 2, b: 3 });
  });
  it('listes à id : ajouts des deux côtés, suppression d’un côté', () => {
    const base = [{ id: 'x', v: 1 }, { id: 'y', v: 1 }];
    const local = [{ id: 'x', v: 1 }, { id: 'y', v: 1 }, { id: 'l', v: 1 }];
    const remote = [{ id: 'y', v: 2 }, { id: 'r', v: 1 }];
    expect(merge3(base, local, remote)).toEqual([{ id: 'y', v: 2 }, { id: 'r', v: 1 }, { id: 'l', v: 1 }]);
  });
});

describe('sauvegardes PC + téléphone', () => {
  it('captures faites hors ligne sur les deux appareils : toutes gardées, un seul gardé par forme', () => {
    const base = fresh();
    const pc = clone(base), phone = clone(base);
    catchOne(pc, '19', { at: '2026-11-28T10:00:00.000Z' });
    catchOne(phone, '19', { at: '2026-11-28T11:00:00.000Z' });
    catchOne(phone, '16', { at: '2026-11-28T11:05:00.000Z' });
    const m = mergeSaves(base, pc, phone);
    expect(m.specimens.filter(s => s.form === '19').length).toBe(2);
    expect(m.specimens.filter(s => s.form === '19' && s.kept).length).toBe(1);
    expect(keptOf(m, '19')?.at).toBe('2026-11-28T10:00:00.000Z');
    expect(m.log.length).toBe(3);
    expect(m.log.map(e => e.at)).toEqual([...m.log.map(e => e.at)].sort());
  });
  it('une capture annulée sur un appareil disparaît aussi de l’autre', () => {
    const base = fresh();
    const a = catchOne(base, '19');
    const pc = clone(base), phone = clone(base);
    undoSpecimen(pc, a.id);
    const m = mergeSaves(base, pc, phone);
    expect(m.specimens.find(s => s.id === a.id)).toBeUndefined();
    expect(m.log.some(e => e.spec === a.id)).toBe(false);
  });
  it('première synchro (pas de base) : on additionne', () => {
    const pc = fresh(), phone = fresh();
    catchOne(pc, '19'); catchOne(phone, '16');
    pc.games.lgpe.zone = 'route-7'; phone.games.lgpe.zone = 'azuria';
    const m = mergeSaves(null, pc, phone);
    expect(m.specimens.map(s => s.form).sort()).toEqual(['16', '19']);
    expect(m.games.lgpe.zone).toBe('route-7');
  });
});
