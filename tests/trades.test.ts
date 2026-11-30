import { describe, expect, it } from 'vitest';
import { computePlan } from '../src/games/lgpe/engine';
import { townTrades } from '../src/games/lgpe/trades';
import { defaultSave, keptOf, ownedMap, spareMap, tradeIn, type SaveData } from '../src/core/save';
import { COMMANDS } from '../src/voice/commands';
import { norm } from '../src/voice/parse';

const planOf = (s: SaveData) => {
  const g = s.games.lgpe;
  return computePlan({ owned: ownedMap(s), spare: spareMap(s), method: g.method, milestones: g.milestones, gifts: g.gifts, choices: g.choices, showAlola: g.showAlola });
};
const lavanville = (s: SaveData) => townTrades('lavanville', planOf(s), s).find(t => t.get === '50-alola')!;

describe('échanges internes (Lavanville)', () => {
  it('il en faut deux : un Taupiqueur d’Alola à garder, un pour Triopikeur d’Alola', () => {
    const s = defaultSave();
    s.specimens = s.specimens.filter(x => !['50', '51', '50-alola', '51-alola'].includes(x.form));
    const t = lavanville(s);
    expect(t.give).toBe('50');
    expect(t.need).toBe(2);
    expect(t.for.sort()).toEqual(['50-alola', '51-alola']);
    expect([t.giveSpare, t.giveKept]).toEqual([0, false]);
  });
  it('donne un double d’abord ; sinon le seul part, et le toast le dit', () => {
    const s = defaultSave();
    s.specimens = s.specimens.filter(x => !['50', '50-alola'].includes(x.form));
    s.specimens.push({ id: 'k', form: '50', loc: 'lgpe', kept: true }, { id: 'r', form: '50', loc: 'lgpe', kept: false });
    expect(tradeIn(s, '50', '50-alola')).toBe("Taupiqueur d'Alola reçu, nouveau ✓");
    expect(keptOf(s, '50')!.id).toBe('k');
    expect(tradeIn(s, '50', '50-alola')).toMatch(/en double.*seul Taupiqueur est parti/);
    expect(keptOf(s, '50')).toBeUndefined();
  });
  it('une fois tout fait, l’échange reste proposé comme astuce (need 0)', () => {
    const s = defaultSave();
    s.specimens.push({ id: 'a', form: '50-alola', loc: 'lgpe', kept: true }, { id: 'b', form: '51-alola', loc: 'lgpe', kept: true });
    expect(lavanville(s).need).toBe(0);
  });
});

describe('voix : échange', () => {
  const trade = COMMANDS.find(c => c.id === 'trade')!;
  it.each([
    ['échange Taupiqueur contre Taupiqueur d’Alola', '50-alola'],
    ['j’ai échangé un Taupiqueur', '50-alola'],
    ['échange un Racaillou contre un Racaillou d’Alola', '74-alola']
  ])('%s', (phrase, key) => {
    expect(trade.match(norm(phrase))?.value).toBe(key);
  });
});
