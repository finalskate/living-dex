import { describe, expect, it } from 'vitest';
import { computePlan } from '../src/games/lgpe/engine';
import { MILESTONES } from '../src/games/lgpe/data';
import { buildThread, storyCount } from '../src/games/thread';
import { catchOne, defaultSave, lg, ownedMap, setLater, spareMap, type SaveData } from '../src/core/save';

const planOf = (s: SaveData) => {
  const g = s.games.lgpe;
  return computePlan({ owned: ownedMap(s), spare: spareMap(s), method: g.method, milestones: g.milestones, gifts: g.gifts, choices: g.choices, showAlola: g.showAlola });
};
const fresh = (upTo: string, zone: string) => {
  const s = defaultSave();
  s.specimens = [];
  const i = MILESTONES.findIndex(m => m.id === upTo);
  MILESTONES.slice(0, i + 1).forEach(m => { s.games.lgpe.milestones[m.id] = true; });
  lg(s).zone = zone;
  return s;
};

describe('fil de « Ma partie »', () => {
  it('ici, puis en chemin dans l’ordre du trajet, puis l’étape ; numéros continus', () => {
    const s = fresh('flute', 'tour-pokemon');
    const t = buildThread(planOf(s), s, 'tour-pokemon');
    expect(t.here.length).toBeGreaterThan(0);
    expect(t.here.every(x => x.zone === 'tour-pokemon')).toBe(true);
    expect(t.way?.milestone.id).toBe('sylphe');
    const stops = t.way!.stops;
    expect(stops.at(-1)!.zone).toBe('safrania');
    expect(stops.at(-1)!.items.some(x => x.kind === 'story')).toBe(true);
    expect(t.all.map(x => x.n)).toEqual(t.all.map((_, i) => i + 1));
    // Une capture n'apparaît qu'une fois sur tout le fil.
    const caps = t.all.filter(x => x.kind === 'capture').map(x => x.key);
    expect(new Set(caps).size).toBe(caps.length);
  });

  it('l’étape suivante : cadeau débloqué sur place, rangé après elle', () => {
    const s = fresh('flute', 'safrania');
    const t = buildThread(planOf(s), s, 'safrania');
    const last = t.way!.stops.at(-1)!;
    const story = last.items.find(x => x.kind === 'story')!;
    const after = last.items.filter(x => x.kind === 'after');
    expect(after.length).toBeGreaterThan(0);
    after.forEach(a => { expect(a.wait?.on).toBe(story); expect(a.n).toBeGreaterThan(story.n); });
  });

  it('évolution en attente d’une pierre ramassée sur le fil : juste après elle', () => {
    const s = fresh('prisme', 'mont-selenite');
    catchOne(s, '30'); catchOne(s, '30'); // Nidorina en double → Nidoqueen (Pierre Lune)
    const t = buildThread(planOf(s), s, 'mont-selenite');
    const evo = t.all.find(x => x.kind === 'evolve' && x.key === '31')!;
    expect(evo.wait?.on?.kind).toBe('item');
    expect(evo.wait!.on!.bag!.item).toBe('Pierre Lune');
    expect(evo.n).toBe(evo.wait!.on!.n + 1);
    expect(t.here).toContain(evo);
  });

  it('« Pas maintenant » : retiré du fil jusqu’à la prochaine étape cochée', () => {
    const s = fresh('flute', 'tour-pokemon');
    let t = buildThread(planOf(s), s, 'tour-pokemon');
    const first = t.here[0];
    setLater(s, first.id, storyCount(planOf(s)));
    t = buildThread(planOf(s), s, 'tour-pokemon');
    expect(t.all.some(x => x.id === first.id)).toBe(false);
    expect(t.later.some(x => x.id === first.id)).toBe(true);
    s.games.lgpe.milestones.sylphe = true;
    t = buildThread(planOf(s), s, 'tour-pokemon');
    expect(t.later.some(x => x.id === first.id)).toBe(false);
  });
});
