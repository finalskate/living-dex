/* Ramener un Pokémon de HOME dans sa partie : Let's Go n'accepte que ses
 * propres Pokémon (logo Let's Go) ; les jeux aller-retour acceptent tout. */
import { describe, expect, it } from 'vitest';
import { bringFromHome, defaultSave, lgId, originGame, ownedMap, setPlaying, undoEntry, type Specimen } from '../src/core/save';
import { canBringBack, homeOthers, homeReturn } from '../src/core/home';

const fresh = () => { const s = defaultSave(); s.specimens = []; return s; };
const inHome = (o: Partial<Specimen>): Specimen => ({ id: Math.random().toString(36).slice(2), form: '85', loc: 'home', kept: true, ...o });

describe('ramener de HOME', () => {
  it('Let’s Go : seulement le logo Let’s Go', () => {
    expect(homeReturn(inHome({ came: 'lgpe' }), 'lgpe').ok).toBe(true);
    expect(homeReturn(inHome({ came: 'go' }), 'lgpe').ok).toBe(false);
    expect(homeReturn(inHome({ came: 'swsh' }), 'lgpe').ok).toBe(false);
    expect(homeReturn(inHome({}), 'lgpe').ok).toBe(false);          // logo pas lu
    expect(homeReturn(inHome({ came: 'lgpe' }), 'sv').ok).toBe(true); // aller-retour
    expect(homeReturn(inHome({ came: 'lgpe' }), 'xy').ok).toBe(false); // 3DS : jamais
  });

  it('Dodrio d’une ancienne partie : à ramener, puis il remplit la case ; annulable', () => {
    const s = fresh();
    setPlaying('lgpe');
    const d = inHome({ came: 'lgpe', cameVer: 'evoli', mark: 'lgpe' });
    s.specimens.push(d);
    expect(ownedMap(s, 'lgpe')['85']).toBeUndefined();
    expect(canBringBack(s, '85', 'lgpe')).toBe(true);
    expect(homeOthers(s, '85', 'lgpe')).toHaveLength(1);
    expect(bringFromHome(s, d.id, lgId(s))).toMatch(/nouveau/);
    expect(d.loc).toBe(lgId(s));
    expect(d.came).toBeUndefined();
    expect(originGame(s, d)).toBe('lgpe');
    expect(ownedMap(s, 'lgpe')['85']).toBe(true);
    expect(canBringBack(s, '85', 'lgpe')).toBe(false);
    const e = s.log[s.log.length - 1];
    expect(undoEntry(s, e.id)).toMatch(/retourné dans HOME/);
    const back = s.specimens.find(x => x.id === d.id)!;
    expect(back.loc).toBe('home');
    expect(back.came).toBe('lgpe');
    expect(ownedMap(s, 'lgpe')['85']).toBeUndefined();
  });
});
