import { describe, expect, it } from 'vitest';
import { computePlan } from '../src/games/lgpe/engine';
import { MILESTONES } from '../src/games/lgpe/data';
import { bagItems, evoItems, readyEvolutions, stillNeeded } from '../src/games/bag';
import { bagCount, catchOne, defaultSave, evolveSpareTo, ownedMap, pickItem, setBag, spareMap, undoEntry, type SaveData } from '../src/core/save';

const planOf = (s: SaveData) => {
  const g = s.games.lgpe;
  return computePlan({ owned: ownedMap(s), spare: spareMap(s), method: g.method, milestones: g.milestones, gifts: g.gifts, choices: g.choices, showAlola: g.showAlola });
};
const fresh = (upTo: string) => {
  const s = defaultSave();
  s.specimens = [];
  const i = MILESTONES.findIndex(m => m.id === upTo);
  MILESTONES.slice(0, i + 1).forEach(m => { s.games.lgpe.milestones[m.id] = true; });
  return s;
};

describe('sac', () => {
  it('Nidorina en double : la Pierre Lune sert à Nidoqueen, prête dès qu’elle est dans le sac', () => {
    const s = fresh('prisme');
    catchOne(s, '30'); catchOne(s, '30');
    let bag = bagItems(planOf(s), s);
    const lune = bag.find(b => b.item === 'Pierre Lune')!;
    expect(lune.have).toBe(0);
    expect(lune.uses.find(u => u.target === '31')?.ready).toBe(true);
    expect(stillNeeded(lune)).toBe(lune.need);
    expect(readyEvolutions(planOf(s), s).waiting.some(e => e.target === '31')).toBe(true);

    pickItem(s, 'Pierre Lune');
    expect(bagCount(s, 'Pierre Lune')).toBe(1);
    expect(s.log.at(-1)).toMatchObject({ kind: 'item', text: 'Pierre Lune', n: 1 });
    const ready = readyEvolutions(planOf(s), s).ready.find(e => e.target === '31')!;
    expect(ready.items).toEqual(['Pierre Lune']);
    bag = bagItems(planOf(s), s);
    expect(bag.find(b => b.item === 'Pierre Lune')!.have).toBe(1);
  });

  it('évoluer prend la pierre ; annuler l’évolution la rend', () => {
    const s = fresh('prisme');
    catchOne(s, '30'); catchOne(s, '30');
    setBag(s, 'Pierre Lune', 1);
    evolveSpareTo(s, '30', '31', ['31'], ['Pierre Lune']);
    expect(bagCount(s, 'Pierre Lune')).toBe(0);
    const e = s.log.at(-1)!;
    expect(e).toMatchObject({ kind: 'evolve', form: '31', items: ['Pierre Lune'] });
    expect(undoEntry(s, e.id)).toMatch(/Nidorina est revenu/);
    expect(bagCount(s, 'Pierre Lune')).toBe(1);
  });

  it('sans pierre dans le sac : l’évolution passe, rien n’est pris', () => {
    const s = fresh('prisme');
    catchOne(s, '30'); catchOne(s, '30');
    evolveSpareTo(s, '30', '31', ['31'], ['Pierre Lune']);
    expect(s.log.at(-1)!.items).toBeUndefined();
    expect(bagCount(s, 'Pierre Lune')).toBe(0);
  });

  it('annuler « ramassée » retire l’objet du sac', () => {
    const s = fresh('prisme');
    pickItem(s, 'Pierre Glace');
    pickItem(s, 'Pierre Glace');
    expect(bagCount(s, 'Pierre Glace')).toBe(2);
    undoEntry(s, s.log.at(-1)!.id);
    expect(bagCount(s, 'Pierre Glace')).toBe(1);
    setBag(s, 'Pierre Glace', 0);
    expect(s.games.lgpe.bag).toEqual({});
  });

  it('objets d’une chaîne et lieu de ramassage dans la zone', () => {
    expect(evoItems('133', '135')).toEqual(['Pierre Foudre']);
    expect(evoItems('25', '135')).toEqual([]);
    const s = fresh('envol');
    catchOne(s, '37-alola'); catchOne(s, '37-alola');
    const glace = bagItems(planOf(s), s, 'tour-pokemon').find(b => b.item === 'Pierre Glace')!;
    expect(glace.here?.note).toMatch(/4e étage/);
    expect(bagItems(planOf(s), s, 'route-8').find(b => b.item === 'Pierre Glace')!.here).toBeNull();
  });
});

describe('objets d’évolution : un lieu noté pour chacun', () => {
  it('FRLG, DEPS, Écarlate/Violet : chaque objet demandé par une évolution a sa fiche, aux zones et étapes connues', async () => {
    const { kitFor } = await import('../src/games/current');
    for (const [g, v] of [['frlg', 'rouge-feu'], ['bdsp', 'diamant'], ['sv', 'ecarlate'], ['swsh', 'bouclier']] as const) {
      const k = kitFor(g, v);
      const items = new Set(Object.values(k.D.EVOLUTIONS).map(e => e.how.item).filter((i): i is string => !!i));
      if (g === 'swsh') items.delete('Pomme Acidulée');        // exclusivité d'Épée
      for (const it of items) expect(k.D.STONES[it], `${g} ${it}`).toBeTruthy();
      for (const [it, st] of Object.entries(k.D.STONES)) {
        expect(k.D.MILESTONES.some(m => m.id === st.req), `${g} ${it} req`).toBe(true);
        if (g !== 'sv') st.spots.forEach(sp => expect(k.E.ZONE_BY_ID[sp.zone], `${g} ${it} @${sp.zone}`).toBeTruthy());
      }
    }
  });
});
