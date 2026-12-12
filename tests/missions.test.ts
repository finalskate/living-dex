/* Missions (Légendes Arceus) : données Poképédia, histoire cochée toute seule,
 * missions utiles au living dex, et case cochée → journal annulable. */
import { describe, expect, it } from 'vitest';
import { hiddenCatch, mainDoneUpTo, missionId, missionsOf, missionUse, namesFor, onlySpecial, unlockState } from '../src/games/missions';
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

describe('où et quand apparaît une mission secondaire', () => {
  it('chacune a un lieu et une condition (Pokébip)', () => {
    pla.side.forEach(m => { expect(m.where, `${m.n}`).toBeTruthy(); expect(m.unlock, `${m.n}`).toBeTruthy(); });
    const s22 = pla.side.find(m => m.n === 22)!;
    expect(s22.where).toMatch(/Rusti-Cité.*Pitris/);
  });
  const ctx = (mainDone: number, side: number[] = [], ms: string[] = []) => ({ mainDone, sideDone: (n: number) => side.includes(n), milestone: (id: string) => ms.includes(id) });
  const st = (u: string | undefined, c: ReturnType<typeof ctx>) => unlockState('pla', u, c);
  it('histoire : « Recevoir » dès la mission commencée, « Finir » une fois finie', () => {
    expect(st('Recevoir la mission principale 4', ctx(2))).toBe(false);
    expect(st('Recevoir la mission principale 4', ctx(3))).toBe(true);
    expect(st('Finir la mission principale 7', ctx(6))).toBe(false);
    expect(st('Finir la mission principale 7', ctx(7))).toBe(true);
    expect(st('-', ctx(0))).toBe(true);
    expect(st(undefined, ctx(20))).toBeNull();
  });
  it('autres missions secondaires, montures, Seigneurs, fin de l’histoire', () => {
    expect(st('Recevoir la mission principale 8 et finir la mission secondaire 5', ctx(7, []))).toBe(false);
    expect(st('Recevoir la mission principale 8 et finir la mission secondaire 5', ctx(7, [5]))).toBe(true);
    expect(st('Finir les missions secondaires 108 à 117', ctx(26, [108, 109, 110, 111, 112, 113, 114, 115, 116]))).toBe(false);
    expect(st('Finir les missions secondaires 37 et 38', ctx(26, [37, 38]))).toBe(true);
    expect(st('Obtenir la Monture Paragruel', ctx(9, [], ['nage']))).toBe(true);
    expect(st('Obtenir la Monture Paragruel', ctx(9, [], []))).toBe(false);
    expect(st('Apaiser Fragilady', ctx(8, [], ['lilligant']))).toBe(true);
    expect(st("Finir l'histoire principale (capturer Dialga & Palkia)", ctx(17))).toBe(false);
  });
  it('zone pas encore ouverte : plus tard, même sans condition', () => {
    expect(unlockState('pla', '-', ctx(2), 'Marais Carmin, Bivouac du Marais (Damas)')).toBe(false);
    expect(unlockState('pla', '-', ctx(8, [], ['marais']), 'Marais Carmin, Bivouac du Marais (Damas)')).toBe(true);
    expect(unlockState('pla', 'Recevoir la mission principale 4', ctx(3), 'Rusti-Cité, devant le siège (Émilion)')).toBe(true);
  });
  it('ce que l’appli ne suit pas reste « à voir », sauf si un morceau connu bloque', () => {
    expect(st('Battre Sabi et capturer un Goupix', ctx(20))).toBeNull();
    expect(st('Recevoir la mission principale 8 et parler à Imaj (même sans prendre de photo)', ctx(7))).toBeNull();
    expect(st('Recevoir la mission principale 8 et parler à Imaj (même sans prendre de photo)', ctx(2))).toBe(false);
  });
  it('toutes les conditions de la source se lisent sans erreur', () => {
    pla.side.forEach(m => expect([true, false, null]).toContain(st(m.unlock, ctx(27, Array.from({ length: 122 }, (_, i) => i + 1), kit.D.MILESTONES.map(x => x.id)))));
    // Partie finie, tout coché : aucune mission ne reste bloquée.
    const all = ctx(27, Array.from({ length: 122 }, (_, i) => i + 1), kit.D.MILESTONES.map(x => x.id));
    expect(pla.side.filter(m => st(m.unlock, all) === false).map(m => m.n)).toEqual([]);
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

describe('missions principales cochées à la main (entre deux étapes)', () => {
  it('la plus haute cochée compte, l’histoire aussi', async () => {
    const { mainDone } = await import('../src/games/missions');
    expect(mainDone('pla', new Set(['depart']), {})).toBe(2);
    expect(mainDone('pla', new Set(['depart']), { p6: true, s3: true })).toBe(6);
    expect(mainDone('pla', new Set(['depart', 'kleavor']), { p6: true })).toBe(7);
  });
});
