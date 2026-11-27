import { describe, expect, it } from 'vitest';
import { dayTour, findRoute, stepText, neighbors, suggestNext, routeSummary } from '../src/games/lgpe/route';
import * as D from '../src/games/lgpe/data';

const ALL = new Set(['depart', ...D.MILESTONES.map(m => m.id)]);
const UPTO = (id: string) => new Set(['depart', ...D.MILESTONES.slice(0, D.MILESTONES.findIndex(m => m.id === id) + 1).map(m => m.id)]);

describe('itinéraire', () => {
  it('chaque passage relie des zones qui existent', () => {
    const ids = new Set(D.ZONES.map(z => z.id));
    D.LINKS.forEach(l => { expect(ids.has(l.a), l.a).toBe(true); expect(ids.has(l.b), l.b).toBe(true); });
  });
  it('toutes les zones sont atteignables depuis Bourg Palette en fin de jeu', () => {
    D.ZONES.forEach(z => expect(findRoute('bourg-palette', z.id, ALL)?.ok, z.id).toBe(true));
  });
  it('en fin de jeu, Cramois’Île depuis Carmin passe par le vol ou le surf', () => {
    const r = findRoute('carmin', 'cramoisile', ALL)!;
    expect(r.ok).toBe(true);
    expect(r.steps.some(s => s.via === 'fly' || s.via === 'surf')).toBe(true);
  });
  it('sans TS Navigation, Cramois’Île dit ce qu’il manque', () => {
    const r = findRoute('carmin', 'cramoisile', UPTO('flute'))!;
    expect(r.ok).toBe(false);
    expect(r.missing.map(n => n.id)).toContain('navigation');
  });
  it('la corniche de la Route 4 ne se remonte pas', () => {
    const r = findRoute('azuria', 'mont-selenite', UPTO('cascade'))!;
    expect(r.ok).toBe(true);
    expect(r.steps.map(s => s.to)).not.toContain('route-4');
  });
  it('avant le Thé, le Souterrain contourne Safrania', () => {
    const r = findRoute('route-5', 'route-6', UPTO('grotte'))!;
    expect(r.ok).toBe(true);
    expect(r.steps[0].via).toBe('tunnel');
    expect(stepText(r.steps[0])).toBe('Passe sous terre jusqu’à Route 6');
  });
  it('tournée : commence ici si utile, puis enchaîne des zones ouvertes', () => {
    const t = dayTour('carmin', [{ id: 'carmin', useful: 2, score: 5 }, { id: 'route-11', useful: 3, score: 9 }, { id: 'iles-ecume', useful: 1, score: 2 }], UPTO('foudre'));
    expect(t[0].zone).toBe('carmin');
    expect(t.map(s => s.zone)).toEqual(['carmin', 'route-11']);
  });
});

describe('zones voisines et suite conseillée', () => {
  const done = new Set(['depart', 'roche', 'cascade', 'billet', 'tranchage', 'foudre', 'lumiere', 'grotte']);
  it('Mont Sélénite → Route 4 en sens unique', () => {
    expect(neighbors('route-4', done).some(n => n.id === 'mont-selenite')).toBe(false);
    expect(neighbors('mont-selenite', done).some(n => n.id === 'route-4')).toBe(true);
  });
  it('un passage fermé dit ce qui manque', () => {
    const n = neighbors('route-23', new Set([...done, 'terre'])).find(x => x.id === 'route-victoire');
    expect(n?.open).toBe(false);
    expect(n?.missing.map(m => m.id)).toContain('mainforte');
  });
  it('la zone voisine passe devant une zone un peu plus riche mais lointaine', () => {
    const s = suggestNext('azuria', [{ id: 'route-24', score: 10 }, { id: 'route-8', score: 12 }], done);
    expect(s[0].id).toBe('route-24');
  });
});
describe('suite conseillée : même direction regroupée', () => {
  it('Route 25 derrière Route 24 → « puis »', () => {
    const done = new Set(['depart', 'roche', 'cascade']);
    const s = suggestNext('azuria', [{ id: 'route-24', score: 10 }, { id: 'route-25', score: 10 }, { id: 'route-4', score: 3 }], done);
    expect(s.map(x => x.id)).toEqual(['route-24', 'route-4']);
    expect(s[0].then).toEqual(['route-25']);
    expect(routeSummary(s[0].route)).toBe('à 1 étape, juste à côté');
  });
});
