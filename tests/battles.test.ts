/* Forces et faiblesses : table des types selon la génération, et aide-mémoire
 * des grands combats (équipes Poképédia). */
import { describe, expect, it } from 'vitest';
import { chartGen, defense, effect, typesIn, typesExisting, bestStab } from '../src/core/typechart';
import { battlesHere, battlesOf, bestAttackTypes, monKey, picksFor } from '../src/games/battles';
import { kitFor } from '../src/games/current';

describe('table des types', () => {
  it('6e génération et après', () => {
    expect(effect('sol', ['electrik', 'vol'], 6)).toBe(0);
    expect(effect('glace', ['dragon', 'vol'], 6)).toBe(4);
    expect(effect('dragon', ['fee'], 6)).toBe(0);
    expect(effect('spectre', ['acier'], 6)).toBe(1);
    // Dracaufeu : ×4 Roche, immunisé Sol.
    const d = defense(typesIn('6', 6), 6);
    expect(d.x4).toEqual(['roche']);
    expect(d.zero).toEqual(['sol']);
    expect(d.quarter).toEqual(expect.arrayContaining(['plante', 'insecte']));
  });
  it('2e à 5e génération : pas de Fée, Acier résiste à Spectre et Ténèbres', () => {
    expect(typesExisting(2)).not.toContain('fee');
    expect(effect('spectre', ['acier'], 2)).toBe(0.5);
    expect(effect('tenebres', ['acier'], 2)).toBe(0.5);
    expect(typesIn('35', 2)).toEqual(['normal']); // Mélofée
    expect(typesIn('282', chartGen(3))).toEqual(['psy']); // Gardevoir (Rouge Feu)
    expect(typesIn('35', 6)).toEqual(['fee']);
  });
  it('1re génération : Insecte / Poison, Spectre sur Psy, Glace sur Feu, Magnéti', () => {
    expect(typesExisting(1)).toHaveLength(15);
    expect(effect('insecte', ['poison'], 1)).toBe(2);
    expect(effect('poison', ['insecte'], 1)).toBe(2);
    expect(effect('spectre', ['psy'], 1)).toBe(0);
    expect(effect('glace', ['feu'], 1)).toBe(1);
    expect(effect('glace', ['feu'], 2)).toBe(0.5);
    expect(typesIn('81', 1)).toEqual(['electrik']);
    expect(typesIn('81', 2)).toEqual(['electrik', 'acier']);
  });
  it('bonus de même type : le meilleur des deux types', () => {
    expect(bestStab(['eau', 'sol'], ['feu'], 6)).toBe(2);
    expect(bestStab(['normal'], ['spectre'], 6)).toBe(0);
  });
});

describe('grands combats de Let’s Go', () => {
  const kit = kitFor('lgpe');
  it('chaque combat a un jalon et une zone qui existent, et une équipe complète', () => {
    const all = battlesOf('lgpe');
    expect(all.length).toBeGreaterThanOrEqual(15);
    for (const b of all) {
      expect(kit.D.MILESTONES.some(m => m.id === b.milestone), b.id).toBe(true);
      expect(kit.E.ZONE_BY_ID[b.zone], b.id).toBeTruthy();
      expect(b.team.length, b.id).toBeGreaterThan(0);
      for (const m of b.team) {
        expect(monKey(m), m.name).toBeTruthy();
        expect(m.types.length, m.name).toBeGreaterThan(0);
        m.moves.forEach(x => expect(x.type, x.name).toBeTruthy());
      }
    }
  });
  it('le Maître dépend de la version (partenaire de Trace)', () => {
    const p = battlesOf('lgpe', 'pikachu').filter(b => b.id === 'trace');
    const e = battlesOf('lgpe', 'evoli').filter(b => b.id === 'trace');
    expect(p).toHaveLength(1);
    expect(e).toHaveLength(1);
    expect(p[0].team.map(m => m.name)).not.toEqual(e[0].team.map(m => m.name));
  });
  it('Olga (Glace / Eau) : Électrik et Combat en tête, Pikachu proposé, Dracaufeu prévenu', () => {
    const olga = battlesOf('lgpe').find(b => b.id === 'olga')!;
    const best = bestAttackTypes(olga.team, 6).slice(0, 3).map(x => x.type);
    expect(best).toEqual(expect.arrayContaining(['electrik']));
    const picks = picksFor(olga.team, ['25', '6', '129'], 6);
    expect(picks[0].key).toBe('25');
    expect(picks.find(p => p.key === '129')).toBeUndefined(); // Magicarpe : rien de super efficace
    const drac = picks.find(p => p.key === '6');
    if (drac) expect(drac.fears.length).toBeGreaterThan(0);
  });
  it('une famille : on propose le plus évolué que tu as', () => {
    const olga = battlesOf('lgpe').find(b => b.id === 'olga')!;
    const picks = picksFor(olga.team, ['81', '82', '25'], 6, k => kit.D.EVOLUTIONS[k]?.from).map(p => p.key);
    expect(picks).toContain('82');
    expect(picks).not.toContain('81');
  });
  it('Plateau Indigo : la Ligue avant, la revanche après (Trace n’en a pas : il reste)', () => {
    const all = battlesOf('lgpe', 'evoli');
    const before = battlesHere(all, 'plateau-indigo', () => false);
    const after = battlesHere(all, 'plateau-indigo', () => true);
    expect(before.map(b => b.id)).toEqual(['olga', 'aldo', 'agatha', 'peter', 'trace']);
    expect(before.some(b => b.rematch)).toBe(false);
    expect(after.map(b => b.id)).toEqual(['olga', 'aldo', 'agatha', 'peter', 'trace']);
    expect(after.filter(b => b.rematch).map(b => b.id)).toEqual(['olga', 'aldo', 'agatha', 'peter']);
    expect(after[0].team[0].level).toBeGreaterThan(before[0].team[0].level!);
  });
  it('Abri, Mur Lumière… ne comptent pas comme une menace', () => {
    const koga = battlesOf('lgpe').find(b => b.id === 'koga')!;
    expect(koga.team.flatMap(m => m.moves).find(x => x.name === 'Abri')?.status).toBe(true);
  });
});
