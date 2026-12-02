/* Un living dex PAR JEU dans HOME : un Bulbizarre gardé pour Let's Go n'en
 * remplit pas la case de Rouge Feu (il faut un Pokémon transféré depuis chaque jeu). */
import { describe, expect, it } from 'vitest';
import { addSlot, catchOne, defaultSave, isKept, migrate, ownedMap, originGame, sendToHome, setPlaying } from '../src/core/save';
import { homeStates, homeSummary } from '../src/core/home';
import { mergeSaves } from '../src/core/sync';

const fresh = () => { const s = defaultSave(); s.specimens = []; return s; };

describe('living dex par jeu', () => {
  it('chaque jeu garde le sien', () => {
    const s = fresh();
    const fr = addSlot(s, { game: 'frlg', version: 'rouge-feu', label: 'Test' });
    setPlaying('lgpe');
    expect(catchOne(s, '1').kept).toBe(true);
    setPlaying('frlg');
    expect(isKept(s, '1')).toBe(false);
    const sp = catchOne(s, '1');
    expect(sp.kept).toBe(true);
    expect(sp.from).toBe(fr.id);
    expect(catchOne(s, '1').kept).toBe(false); // 2e de Rouge Feu : réserve
    expect(ownedMap(s, 'frlg')['1']).toBe(true);
    expect(ownedMap(s, 'lgpe')['1']).toBe(true);
    setPlaying('lgpe');
  });
  it('le jeu d’origine suit le Pokémon dans HOME', () => {
    const s = fresh();
    setPlaying('lgpe');
    const sp = catchOne(s, '25');
    delete sp.from; // ancienne sauvegarde (avant les origines)
    sendToHome(s, ['25'], 'lgpe');
    expect(sp.loc).toBe('home');
    expect(originGame(s, sp)).toBe('lgpe');
    expect(ownedMap(s, 'lgpe')['25']).toBe(true);
    expect(homeStates(s)['25']).toBe('home');
  });
  it('importé de HOME avec le logo du jeu : ancienne partie, il ne remplit pas la case', async () => {
    const { countsFor, HOME_GAME_DEX_BY_ID, homeGameStates } = await import('../src/core/home');
    const s = fresh();
    setPlaying('lgpe');
    const old = { id: 'h', form: '4', loc: 'home', kept: true, came: 'lgpe', mark: 'lgpe' } as const;
    s.specimens.push({ ...old });
    const sp = catchOne(s, '4');            // celui de la partie suivie
    expect(sp.kept).toBe(true);
    expect(ownedMap(s, 'lgpe')['4']).toBe(true);
    expect(originGame(s, s.specimens[0])).toBeNull();
    // Le Pokédex Let's Go de HOME, lui, le compte bien (logo + marque Let's Go).
    expect(countsFor(s, s.specimens[0], 'lgpe')).toBe(true);
    expect(homeGameStates(s, HOME_GAME_DEX_BY_ID.lgpe)[4]).toBe('home');
    const s2 = fresh();
    s2.specimens.push({ ...old });
    expect(ownedMap(s2, 'lgpe')['4']).toBeUndefined();
  });
  it('migration : l’origine est notée pour ce qui est encore en boîte', () => {
    const s: any = fresh();
    s.specimens = [{ id: 'a', form: '4', loc: 'lgpe', kept: true }];
    expect(migrate(s).specimens[0].from).toBe('lgpe');
  });
  it('HOME : living dex de chaque jeu = transférés depuis ce jeu', () => {
    const s = fresh();
    addSlot(s, { game: 'frlg', version: 'rouge-feu', label: 'Test' });
    setPlaying('lgpe');
    catchOne(s, '1'); sendToHome(s, ['1'], 'lgpe');
    setPlaying('frlg');
    catchOne(s, '4');
    setPlaying('lgpe');
    const pg = homeSummary(s).perGame;
    const lg = pg.find(x => x.game === 'lgpe')!, fr = pg.find(x => x.game === 'frlg')!;
    expect(lg.inHome).toBe(1);
    expect(fr.inHome).toBe(0);
    expect(fr.waiting).toBe(1);
  });
  it('synchro : un gardé par forme ET par jeu', () => {
    const a = fresh();
    addSlot(a, { game: 'frlg', version: 'rouge-feu', label: 'Test' });
    const base = structuredClone(a), b = structuredClone(a);
    setPlaying('lgpe'); catchOne(a, '1');
    setPlaying('frlg'); catchOne(b, '1');
    setPlaying('lgpe');
    const m = mergeSaves(base, a, b);
    expect(m.specimens.filter(x => x.kept && x.form === '1')).toHaveLength(2);
  });
});

describe('Celebi (HOME) : seuls les transferts comptent', () => {
  it('le Pokédex de la partie ne suffit pas, le transfert oui', async () => {
    const { celebiCount, celebiWaiting } = await import('../src/core/home');
    const s = fresh();
    const fr = addSlot(s, { game: 'frlg', version: 'rouge-feu', label: 'Test' });
    setPlaying('frlg');
    catchOne(s, '1'); catchOne(s, '4');
    expect(celebiCount(s)).toBe(0);      // enregistrés dans la partie, rien dans HOME
    expect(celebiWaiting(s)).toBe(2);
    sendToHome(s, ['1'], fr.id);
    expect(celebiCount(s)).toBe(1);
    expect(celebiWaiting(s)).toBe(1);
    setPlaying('lgpe');
    catchOne(s, '4'); sendToHome(s, ['4']); // venu de Let's Go : ne compte pas
    expect(celebiCount(s)).toBe(1);
  });
});
