/* Journal : chaque action de la partie s'y inscrit (et s'annule), les comptes
 * suivent (évolutions par pierre comprises). */
import { describe, expect, it } from 'vitest';
import {
  addSlot, bringBack, catchOne, defaultSave, evolveSpareTo, homeAdd, markShiny, sendToHome, setEventGot,
  setMilestone, setPlaying, undoEntry, type SaveData
} from '../src/core/save';
import { finishStory, toggleRescue } from '../src/core/rescue';

const fresh = (): SaveData => { const s = defaultSave(); s.specimens = []; return s; };

describe('journal complet', () => {
  it('évolution par pierre : la pierre est notée, même si elle n’était pas dans le sac', () => {
    const s = fresh();
    catchOne(s, '30'); catchOne(s, '30');
    evolveSpareTo(s, '30', '31', ['31'], ['Pierre Lune']);
    const e = s.log.at(-1)!;
    expect(e).toMatchObject({ kind: 'evolve', from: '30', form: '31', tools: ['Pierre Lune'], kept: true });
    expect(e.items).toBeUndefined();  // rien pris dans le sac : rien à rendre
  });

  it('« Ramené dans la partie » depuis HOME : une ligne, annulable', () => {
    const s = fresh();
    catchOne(s, '25');
    sendToHome(s, ['25']);
    bringBack(s, '25');
    const e = s.log.at(-1)!;
    expect(e).toMatchObject({ kind: 'home', game: 'lgpe', form: '25' });
    expect(s.specimens.find(x => x.form === '25')!.loc).toBe('lgpe');
    undoEntry(s, e.id);
    expect(s.specimens.find(x => x.form === '25')!.loc).toBe('home');
  });

  it('chromatique sans ligne de capture (noté dans HOME) : canal HOME, pas Let’s Go', () => {
    const s = fresh();
    homeAdd(s, '6');
    const sp = s.specimens.find(x => x.form === '6')!;
    markShiny(s, sp.id);
    expect(s.log.at(-1)).toMatchObject({ kind: 'shiny', game: 'home' });
  });

  it('décocher une étape n’efface pas celle d’un autre jeu au même libellé', () => {
    const s = fresh();
    setMilestone(s, 'x', true, 'Badge Roche');
    const fr = addSlot(s, { game: 'frlg', version: 'rouge-feu', label: 'RF' });
    setPlaying('frlg');
    try {
      s.active.frlg = fr.id;
      setMilestone(s, 'x', true, 'Badge Roche');
      setMilestone(s, 'x', false, 'Badge Roche');
      const left = s.log.filter(e => e.kind === 'milestone');
      expect(left).toHaveLength(1);
      expect(left[0].game).toBe('lgpe');
    } finally { setPlaying('lgpe'); }
  });

  it('distribution récupérée : une ligne ; décochée ou annulée, elle s’en va', () => {
    const s = fresh();
    setEventGot(s, { id: 'ev1', title: 'Mew', game: 'home', form: '151' }, true);
    expect(s.eventsGot.ev1).toBeTruthy();
    expect(s.log.at(-1)).toMatchObject({ kind: 'event', ev: 'ev1', text: 'Mew' });
    setEventGot(s, { id: 'ev1', title: 'Mew', game: 'home' }, false);
    expect(s.log.some(e => e.kind === 'event')).toBe(false);
    setEventGot(s, { id: 'ev1', title: 'Mew', game: 'home' }, true);
    undoEntry(s, s.log.at(-1)!.id);
    expect(s.eventsGot.ev1).toBeUndefined();
    expect(s.log.some(e => e.kind === 'event')).toBe(false);
  });

  it('histoire finie d’un clic et étapes du sauvetage 3DS : au journal', () => {
    const s = fresh();
    const slot = addSlot(s, { game: 'usum', version: 'ultra-lune', label: 'Cartouche' });
    finishStory(s, slot);
    expect(s.log.at(-1)).toMatchObject({ kind: 'milestone', game: 'usum' });
    const n = s.log.length;
    finishStory(s, slot);   // déjà finie : pas de seconde ligne
    expect(s.log).toHaveLength(n);
    toggleRescue(s, 'bank:x', true, 'Ultra-Lune → Bank');
    expect(s.log.at(-1)).toMatchObject({ kind: 'milestone', game: 'home', text: 'Sauvetage 3DS : Ultra-Lune → Bank' });
    toggleRescue(s, 'bank:x', false, 'Ultra-Lune → Bank');
    expect(s.log.some(e => e.text?.startsWith('Sauvetage'))).toBe(false);
  });
});

describe('audit', () => {
  it('« Ramené » vise CE Pokémon, pas le premier de HOME d’un autre jeu', () => {
    const s = fresh();
    const fr = addSlot(s, { game: 'frlg', version: 'rouge-feu', label: 'RF' });
    catchOne(s, '1');                          // Let's Go
    sendToHome(s, ['1']);
    const other = { id: 'x1', form: '1', loc: 'home' as const, kept: true, from: fr.id };
    s.specimens.unshift(other);                // un Bulbizarre de Rouge Feu, rangé avant
    const mine = s.specimens.find(x => x.form === '1' && x.from === 'lgpe')!;
    expect(bringBack(s, '1', mine.id)).toMatch(/Let/);
    expect(s.specimens.find(x => x.id === 'x1')!.loc).toBe('home');
    expect(mine.loc).toBe('lgpe');
  });

  it('recommencer une partie s’inscrit au journal', async () => {
    const { restartSlot } = await import('../src/core/save');
    const s = fresh();
    restartSlot(s, 'lgpe');
    expect(s.log.at(-1)).toMatchObject({ kind: 'milestone', game: 'lgpe' });
  });
});
