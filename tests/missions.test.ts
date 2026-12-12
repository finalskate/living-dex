/* Missions (Légendes Arceus) : données Poképédia, histoire cochée toute seule,
 * missions utiles au living dex, et case cochée → journal annulable. */
import { describe, expect, it } from 'vitest';
import { hiddenCatch, mainDoneUpTo, missionId, missionsOf, missionUse, namesFor, onlySpecial } from '../src/games/missions';
import { kitFor } from '../src/games/current';
import { canUndo, defaultSave, lg, setMission, setPlaying, undoEntry } from '../src/core/save';

const pla = missionsOf('pla')!;
const kit = kitFor('pla');
const names = namesFor(kit.E.ALL_KEYS);
const all = new Set(kit.E.ALL_KEYS);
const use = (kind: 'main' | 'side', n: number, missing = all, items = new Set<string>()) => {
  const m = pla[kind].find(x => x.n === n)!;
  return missionUse(m, { missing, items, names, hidden: hiddenCatch('pla', missionId(kind, n)), special: k => onlySpecial(kit.E.SOURCES[k] || []) });
};

describe('missions de Légendes Arceus', () => {
  it('27 principales et 122 secondaires, numérotées sans trou, avec objectifs', () => {
    expect(pla.main.map(m => m.n)).toEqual(Array.from({ length: 27 }, (_, i) => i + 1));
    expect(pla.side.map(m => m.n)).toEqual(Array.from({ length: 122 }, (_, i) => i + 1));
    [...pla.main, ...pla.side].forEach(m => { expect(m.title).toBeTruthy(); expect(m.objectives.length, m.title).toBeGreaterThan(0); });
    expect(missionsOf('lgpe')).toBeNull();
  });
  it('l’histoire coche les principales : rien au départ, 7 après Hachécateur', () => {
    expect(mainDoneUpTo('pla', new Set())).toBe(0);
    expect(mainDoneUpTo('pla', new Set(['depart', 'kleavor']))).toBe(7);
    expect(mainDoneUpTo('pla', new Set(['depart', 'kleavor', 'volo']))).toBe(26);
    // Chaque jalon de l'appli est connu de la table (sauf les Mégapparitions, secondaires).
    kit.D.MILESTONES.filter(m => m.id !== 'aube').forEach(m => expect(mainDoneUpTo('pla', new Set([m.id])), m.id).toBeGreaterThan(0));
  });
  it('utiles : Goupix d’Alola en récompense, Giratina à attraper, Spiritomb (Flammes Étranges), Cresselia', () => {
    expect(use('side', 83).forms).toContain('37-alola');
    expect(use('side', 91).forms).toContain('487');
    expect(use('side', 22).forms).toEqual(['442']);
    expect(use('main', 23).forms).toEqual(['488']);
    expect(use('main', 21).forms.sort()).toEqual(['480', '481', '482']);
    // Déjà là : plus utile.
    expect(use('side', 91, new Set()).forms).toEqual([]);
  });
  it('pas utiles : attraper un Pokémon sauvage courant (Keunotor, l’étrange Ponyta)', () => {
    expect(use('main', 2).forms).toEqual([]);
    expect(use('side', 19).forms).toEqual([]);
  });
  it('utiles : un objet de ton plan (Fil de Liaison)', () => {
    expect(use('side', 64, new Set(), new Set(['Fil de Liaison'])).items).toEqual(['Fil de Liaison']);
    expect(use('side', 64, new Set(), new Set()).items).toEqual([]);
  });
  it('Goupix d’Alola n’est pas pris pour Goupix', () => {
    const u = use('side', 83);
    expect(u.forms).not.toContain('37');
  });
});

describe('cocher une mission secondaire', () => {
  it('journal, puis annulation depuis le journal', () => {
    const s = defaultSave(); setPlaying('pla');
    setMission(s, 's83', true, 'Mission secondaire 83 : Des Goupix blancs comme la neige');
    expect(lg(s).missions).toEqual({ s83: true });
    const e = s.log[s.log.length - 1];
    expect(e.mission).toBe('s83');
    expect(canUndo(s, e)).toBe(true);
    undoEntry(s, e.id);
    expect(lg(s).missions?.s83).toBeUndefined();
    expect(s.log.some(x => x.mission === 's83')).toBe(false);
  });
  it('décocher retire sa ligne', () => {
    const s = defaultSave(); setPlaying('pla');
    setMission(s, 's1', true, 'x');
    setMission(s, 's1', false, 'x');
    expect(lg(s).missions?.s1).toBeUndefined();
    expect(s.log.some(x => x.mission === 's1')).toBe(false);
  });
});
