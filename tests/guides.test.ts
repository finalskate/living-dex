/* Guides pas à pas : chaque guide pointe vers des zones, objets et Pokémon
 * qui existent dans son jeu, ses images viennent de Poképédia, et le sac /
 * la fiche les retrouvent. */
import { describe, expect, it } from 'vitest';
import { kitFor, useKit } from '../src/games/current';
import { gameGuides, guidesFor } from '../src/games/guides';

const KITS = [kitFor('lgpe'), kitFor('frlg', 'rouge-feu'), kitFor('frlg', 'vert-feuille'), kitFor('pla'), kitFor('za', 'za', ['megadimension']),
  // Guides générés d'après les pages de lieux de Poképédia (guides/items.ts).
  kitFor('vc1', 'jaune'), kitFor('vc2', 'cristal'), kitFor('xy', 'x'), kitFor('oras', 'rubis'), kitFor('sm', 'soleil'),
  kitFor('usum', 'ultra-soleil'), kitFor('bdsp', 'diamant'), kitFor('swsh', 'epee', ['isolarmure', 'couronneige']),
  // Écarlate / Violet : avec et sans les extensions (zones de Septentria / Myrtille masquées).
  kitFor('sv', 'ecarlate', ['masque', 'disque']), kitFor('sv', 'violet')];

describe('guides pas à pas', () => {
  for (const kit of KITS) {
    it(`${kit.id} : zones, objets, Pokémon et images existent`, () => {
      useKit(kit);
      const guides = gameGuides();
      expect(guides.length).toBeGreaterThan(0);
      const zones = new Set(kit.D.ZONES.map(z => z.id));
      const ids = new Set<string>();
      for (const g of guides) {
        expect(ids.has(g.id)).toBe(false); ids.add(g.id);
        expect(g.items?.length || g.forms?.length).toBeTruthy();
        g.items?.forEach(i => expect(kit.D.STONES[i], `${g.id} : objet ${i}`).toBeTruthy());
        g.forms?.forEach(f => expect(kit.E.ALL_KEYS.includes(f), `${g.id} : forme ${f}`).toBe(true));
        expect(g.spots.length).toBeGreaterThan(0);
        expect(g.sources.length).toBeGreaterThan(0);
        for (const s of g.spots) {
          if (s.zone) expect(zones.has(s.zone), `${g.id} : zone ${s.zone}`).toBe(true);
          expect(s.steps.length).toBeGreaterThan(0);
          s.images?.forEach(img => {
            expect(img.src).toMatch(/^https:\/\/www\.pokepedia\.fr\/images\/[0-9a-f]\/[0-9a-f]{2}\//);
            expect(img.page).toMatch(/^https:\/\/www\.pokepedia\.fr\/Fichier:/);
            expect(img.caption.length).toBeGreaterThan(5);
          });
        }
      }
    });
  }

  it('Arceus : la mission 22 et Spiritomb mènent au guide des Flammes ; Pierre Glace à sa photo', () => {
    useKit(kitFor('pla'));
    expect(guidesFor({ missions: ['s22'] }).map(g => g.id)).toEqual(['pla-flammes']);
    expect(guidesFor({ forms: ['442'] }).map(g => g.id)).toEqual(['pla-flammes']);
    expect(guidesFor({ items: ['Fil de Liaison'] }).map(g => g.id)).toContain('pla-flammes');
    const ice = guidesFor({ items: ['Pierre Glace'] });
    expect(ice).toHaveLength(1);
    expect(ice[0].spots[0].images?.[0].src).toMatch(/pokepedia/);
  });

  it('le sac et la fiche trouvent le bon guide', () => {
    useKit(kitFor('lgpe'));
    expect(guidesFor({ items: ['Pierre Lune'] }).map(g => g.id)).toEqual(['lgpe-pierre-lune']);
    expect(guidesFor({ forms: ['148'] }).map(g => g.id)).toEqual(['lgpe-minidraco']);
    expect(guidesFor({ items: ['Pierre Feu'] })).toEqual([]);
    useKit(kitFor('frlg', 'vert-feuille'));
    // Vert Feuille : Scarabrute au Parc Safari, pas d'Airmure au Canyon Sesor.
    expect(guidesFor({ forms: ['127'] }).map(g => g.id)).toEqual(['frlg-safari']);
    expect(guidesFor({ forms: ['227'] })).toEqual([]);
    useKit(kitFor('frlg', 'rouge-feu'));
    expect(guidesFor({ forms: ['123'] }).map(g => g.id)).toEqual(['frlg-safari']);
    expect(guidesFor({ forms: ['227'] }).map(g => g.id)).toEqual(['frlg-canyon-sesor']);
  });
});

describe('guides de Légendes Z-A', () => {
  it('chaque pierre d’évolution a ses endroits photographiés ; la mission 75 mène au Bracelet Galanoa', () => {
    useKit(kitFor('za', 'za', ['megadimension']));
    for (const p of ['Pierre Feu', 'Pierre Eau', 'Pierre Plante', 'Pierre Lune', 'Pierre Nuit']) {
      const g = guidesFor({ items: [p] });
      expect(g, p).toHaveLength(1);
      expect(g[0].spots.some(s => s.images?.length), p).toBe(true);
    }
    expect(guidesFor({ missions: ['s75'] }).map(g => g.title).sort()).toEqual(['Bracelet Galanoa', 'Couronne Galanoa']);
    expect(guidesFor({ items: ['Pierre Glace'] })[0].spots.map(s => s.title)).toContain('Valcyan, 4e arrondissement');
  });
});
