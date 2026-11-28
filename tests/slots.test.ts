import { describe, expect, it } from 'vitest';
import {
  addSlot, catchOne, defaultSave, deleteSlot, evolve, lg, lgId, lgpeCharm, migrate, restartSlot,
  sendToHome, setActiveSlot, slotById, spareCount, type SaveData
} from '../src/core/save';
import { homeSummary } from '../src/core/home';
import { mergeSaves } from '../src/core/sync';

const fresh = () => { const s = defaultSave(); s.specimens = []; s.slots[0].reg = {}; return s; };

describe('sauvegardes multiples', () => {
  it('une ancienne sauvegarde (sans slots) garde sa partie sous l’id « lgpe »', () => {
    const old = defaultSave() as any;
    delete old.slots; delete old.active;
    old.specimens = [{ id: 'a', form: '25', loc: 'lgpe', kept: true }, { id: 'b', form: '150', loc: 'home', kept: true }];
    old.games = { lgpe: { ...old.games.lgpe, zone: 'azuria' } };
    const s = migrate(old);
    expect(s.slots.map(x => [x.id, x.game, x.version])).toEqual([['lgpe', 'lgpe', 'evoli']]);
    expect(lgId(s)).toBe('lgpe');
    expect(lg(s).zone).toBe('azuria');
    expect(Object.keys(s.slots[0].reg).sort()).toEqual(['150', '25']);
  });

  it('deux parties Let’s Go : réserves et progression séparées, Pokédex séparés', () => {
    const s = fresh();
    catchOne(s, '19'); catchOne(s, '19');                 // partie 1 : gardé + réserve
    const p2 = addSlot(s, { game: 'lgpe', version: 'pikachu', label: 'Compte 2' });
    expect(lgId(s)).toBe('lgpe');                          // la 1re reste jouée
    setActiveSlot(s, p2.id);
    expect(lg(s).zone).toBe('bourg-palette');
    expect(spareCount(s, '19')).toBe(0);                   // la réserve est dans l'autre partie
    catchOne(s, '19');                                     // partie 2 : réserve (déjà gardé ailleurs)
    expect(s.specimens.filter(x => x.loc === p2.id).map(x => x.kept)).toEqual([false]);
    expect(slotById(s, p2.id)!.reg['19']).toBe(true);
    expect(s.log.at(-1)!.slot).toBe(p2.id);
    evolve(s, '19', '20', true);
    expect(slotById(s, p2.id)!.reg['20']).toBe(true);
    expect(slotById(s, 'lgpe')!.reg['20']).toBeUndefined();
  });

  it('le transfert vers HOME garde l’origine ; recommencer vide la boîte, pas HOME', () => {
    const s = fresh();
    catchOne(s, '1'); catchOne(s, '4'); catchOne(s, '4');
    sendToHome(s, ['1']);
    expect(s.specimens.find(x => x.form === '1')).toMatchObject({ loc: 'home', from: 'lgpe' });
    const next = restartSlot(s, 'lgpe')!;
    expect(slotById(s, 'lgpe')!.archived).toBeTruthy();
    expect(lgId(s)).toBe(next.id);
    expect(s.specimens.map(x => x.form)).toEqual(['1']);    // Salamèche gardé + réserve perdus avec la partie
    expect(slotById(s, 'lgpe')!.reg['4']).toBe(true);       // historique du Pokédex conservé
  });

  it('charme chroma déduit du Pokédex de la partie', () => {
    const s = fresh();
    for (let n = 1; n <= 149; n++) s.slots[0].reg[String(n)] = true;
    expect(lgpeCharm(s)).toMatchObject({ done: 149, has: false });
    catchOne(s, '150');
    expect(lgpeCharm(s).has).toBe(true);
  });

  it('on ne supprime ni la 1re partie ni une partie déjà jouée', () => {
    const s = fresh();
    expect(deleteSlot(s, 'lgpe')).toBe(false);
    const p2 = addSlot(s, { game: 'swsh', version: 'epee', label: 'Compte 1', dlc: ['isolarmure'] });
    expect(s.active.swsh).toBe(p2.id);
    expect(deleteSlot(s, p2.id)).toBe(true);
    expect(s.active.swsh).toBeUndefined();
  });

  it('HOME compte les transferts à faire depuis chaque partie Let’s Go', () => {
    const s = fresh();
    catchOne(s, '1');
    const p2 = addSlot(s, { game: 'lgpe', version: 'pikachu', label: 'Compte 2' });
    setActiveSlot(s, p2.id);
    catchOne(s, '4');
    const t = homeSummary(s).transferBy;
    expect(t.map(x => x.n)).toEqual([1, 1]);
  });

  it('synchro : une partie ajoutée sur chaque appareil est gardée des deux côtés', () => {
    const base = fresh();
    const a: SaveData = structuredClone(base), b: SaveData = structuredClone(base);
    addSlot(a, { game: 'sv', version: 'violet', label: 'Compte 1' });
    addSlot(b, { game: 'swsh', version: 'epee', label: 'Compte 1' });
    const m = mergeSaves(base, a, b);
    expect(m.slots.map(x => x.game).sort()).toEqual(['lgpe', 'sv', 'swsh']);
  });
});
