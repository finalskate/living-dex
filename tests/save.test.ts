import { describe, expect, it } from 'vitest';
import { catchOne, defaultSave, markShiny, migrate, redate, sendToHome, shinyOdds, undoSpecimen, isKept, keptOf } from '../src/core/save';

const fresh = () => { const s = defaultSave(); s.specimens = []; return s; };

describe('journal et combo', () => {
  it('une capture écrit le journal, gardée puis réserve, combo qui monte', () => {
    const s = fresh();
    catchOne(s, '19');
    catchOne(s, '19');
    expect(s.log.map(e => [e.kind, e.form, e.kept])).toEqual([['catch', '19', true], ['catch', '19', false]]);
    expect(s.games.lgpe.combo).toEqual({ form: '19', n: 2 });
    catchOne(s, '16');
    expect(s.games.lgpe.combo).toEqual({ form: '16', n: 1 });
  });
  it('cadeau et capture oubliée ne touchent pas au combo', () => {
    const s = fresh();
    catchOne(s, '19');
    catchOne(s, '1', { kind: 'gift' });
    catchOne(s, '16', { at: '2026-11-20T15:00:00.000Z' });
    expect(s.games.lgpe.combo).toEqual({ form: '19', n: 1 });
    expect(s.log[2].at).toBe('2026-11-20T15:00:00.000Z');
  });
  it('la Ball en main est appliquée aux captures sauvages', () => {
    const s = fresh();
    s.games.lgpe.ball = 'hyper';
    expect(catchOne(s, '19').ball).toBe('hyper');
    expect(catchOne(s, '1', { kind: 'gift' }).ball).toBeUndefined();
    expect(catchOne(s, '20', { ball: 'super' }).ball).toBe('super');
  });
  it('annuler une capture gardée promeut la réserve et nettoie le journal', () => {
    const s = fresh();
    const a = catchOne(s, '19');
    catchOne(s, '19');
    undoSpecimen(s, a.id);
    expect(isKept(s, '19')).toBe(true);
    expect(s.log.filter(e => e.spec === a.id)).toEqual([]);
  });
  it('shiny : une seule ligne par spécimen, au jour de la capture', () => {
    const s = fresh();
    const a = catchOne(s, '19', { at: '2026-11-01T10:00:00.000Z' });
    markShiny(s, a.id);
    markShiny(s, a.id);
    const sh = s.log.filter(e => e.kind === 'shiny');
    expect(sh.length).toBe(1);
    expect(sh[0].at).toBe('2026-11-01T10:00:00.000Z');
    redate(s, s.log[0].id, '2026-11-02T10:00:00.000Z');
    expect(keptOf(s, '19')!.at).toBe('2026-11-02T10:00:00.000Z');
    expect(s.log.find(e => e.kind === 'shiny')!.at).toBe('2026-11-02T10:00:00.000Z');
  });
  it('transfert HOME journalisé avec le nombre', () => {
    const s = fresh();
    catchOne(s, '19'); catchOne(s, '16');
    sendToHome(s, ['19', '16']);
    expect(s.log.at(-1)).toMatchObject({ game: 'home', kind: 'home', n: 2 });
  });
  it('chances de shiny Let’s Go', () => {
    expect(shinyOdds(0, false, false)).toBe(4096);
    expect(shinyOdds(11, false, false)).toBe(1024);
    expect(shinyOdds(21, false, false)).toBe(512);
    expect(shinyOdds(31, true, true)).toBe(273);
  });
  it('une ancienne sauvegarde sans journal est complétée', () => {
    const old: any = defaultSave();
    delete old.log; delete old.games.lgpe.combo; delete old.games.lgpe.ball;
    const m = migrate(old);
    expect(m.log).toEqual([]);
    expect(m.games.lgpe.combo).toBeNull();
    expect(m.games.lgpe.zone).toBe('grotte-sombre');
  });
});
