import { describe, expect, it } from 'vitest';
import { computePlan } from '../src/games/lgpe/engine';
import { zoneTips } from '../src/games/lgpe/tips';
import { MILESTONES } from '../src/games/lgpe/data';
import { catchOne, defaultSave, ownedMap, spareMap, type SaveData } from '../src/core/save';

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

describe('astuces de zone', () => {
  it('Route 8 : Pierre Feu à ramasser (pour Feunard…) et combo pour Feunard', () => {
    const s = fresh('grotte');
    const texts = zoneTips('route-8', planOf(s), s, []).map(t => t.text);
    expect(texts.some(t => t.startsWith('Pierre Feu à ramasser ici') && t.includes('Feunard'))).toBe(true);
    expect(texts.some(t => t.startsWith('Feunard n\'apparaît qu\'à 1 %') && t.includes('combo'))).toBe(true);
  });
  it('Céladopole : liste de courses chiffrée', () => {
    const s = fresh('grotte');
    const shop = zoneTips('celadopole', planOf(s), s, []).find(t => t.text.startsWith('Courses'));
    expect(shop?.text).toMatch(/Pierre Glace ×\d.*₽/);
  });
  it('Mont Sélénite : la Pierre Lune réapparaît chaque jour', () => {
    const s = fresh('roche');
    const t = zoneTips('mont-selenite', planOf(s), s, []).find(x => x.text.startsWith('Pierre Lune'));
    expect(t?.text).toContain('chaque jour');
  });
});

describe('pierres : Pokémon déjà gardé', () => {
  it('Feunard gardé → plus cité pour la Pierre Feu', () => {
    const s = fresh('grotte');
    catchOne(s, '38');
    const t = zoneTips('route-8', planOf(s), s, []).find(x => x.text.startsWith('Pierre Feu'));
    expect(t?.text).not.toContain('Feunard');
  });
});

describe('astuces de la boutique : une seule ligne pour les objets pas vendus', () => {
  it('tous les jeux : au plus une ligne « Pas vendus », qui renvoie au Sac', async () => {
    const { kitFor, useKit, KIT_GAMES } = await import('../src/games/current');
    const { setPlaying, inBoxMap } = await import('../src/core/save');
    const { zoneTips: tipsOf } = await import('../src/games/tips');
    for (const game of KIT_GAMES) {
      const s = defaultSave(); s.specimens = [];
      setPlaying(game);
      const kit = kitFor(game); useKit(kit);
      const g = s.games[game] || s.games.lgpe;
      const done = Object.fromEntries(kit.D.MILESTONES.map(m => [m.id, true]));
      const plan = kit.E.computePlan({ owned: {}, spare: {}, method: g.method, milestones: done, gifts: {}, choices: {}, showAlola: false, inBox: inBoxMap(s) });
      const tips = tipsOf(kit.D.shop.zone, plan, s, []);
      const notSold = tips.filter(t => t.text.startsWith('Pas vendu'));
      expect(notSold.length, game).toBeLessThanOrEqual(1);
      notSold.forEach(t => { expect(t.bag).toBe(true); expect(t.text.length, game).toBeLessThan(160); });
      expect(tips.length, game).toBeLessThan(8);
    }
  });
});
