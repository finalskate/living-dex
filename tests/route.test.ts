import { describe, expect, it } from 'vitest';
import { dayTour, findRoute, stepText } from '../src/games/lgpe/route';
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
