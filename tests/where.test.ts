/* « Où trouver ce qui me manque ? » : offres de chaque sauvegarde et des jeux sans sauvegarde. */
import { describe, expect, it } from 'vitest';
import { addSlot, defaultSave, homeAdd, setPlaying } from '../src/core/save';
import { whereToFind } from '../src/core/where';

const fresh = () => { const s = defaultSave(); s.specimens = []; return s; };

describe('où trouver', () => {
  it('une sauvegarde donne ses Pokémon, maintenant ou plus tard', () => {
    const s = fresh();
    const t0 = performance.now();
    const w = whereToFind(s);
    const ms = performance.now() - t0;
    expect(ms).toBeLessThan(8000);
    // Let's Go (sauvegarde par défaut) : Roucool tout de suite, Mewtwo plus tard.
    const pidgey = w.byKey['16'].offers.find(o => o.game === 'lgpe')!;
    expect(pidgey.status).toBe('now');
    const mewtwo = w.byKey['150'].offers.find(o => o.game === 'lgpe')!;
    expect(mewtwo.status).toBe('later');
    expect(mewtwo.text).toMatch(/après/);
    // Jeux sans sauvegarde : partie neuve.
    expect(w.byKey['16'].offers.some(o => o.game === 'frlg' && o.status === 'fresh')).toBe(true);
    const lg = w.bySlot.find(r => r.game === 'lgpe')!;
    expect(lg.now.length).toBeGreaterThan(20);
    console.log(`whereToFind : ${Math.round(ms)} ms, ${w.entries.length} formes, ${w.entries.filter(e => e.only3ds).length} seulement 3DS, ${w.entries.filter(e => e.none).length} aucun jeu`);
  });

  it('ce qui est dans HOME n’est plus cherché', () => {
    const s = fresh();
    homeAdd(s, '25');
    expect(whereToFind(s).byKey['25']).toBeUndefined();
  });

  it('exclusivités de version et 3DS seule', () => {
    const s = fresh();
    const w = whereToFind(s);
    // Victini : aucun jeu de l'appli ne le donne (événement).
    expect(w.byKey['494'].none).toBe(true);
    // Celebi : Cristal (Console virtuelle) seulement, donc 3DS.
    expect(w.byKey['251'].only3ds).toBe(true);
    expect(w.byKey['251'].offers[0].text).toMatch(/Cristal seulement/);
    // Silvallié : on fait évoluer le seul Type:0 de la partie (pour HOME, ça suffit).
    expect(w.byKey['773'].none).toBe(false);
    // Avec une sauvegarde Ultra-Lune, l'offre vient de la partie.
    addSlot(s, { game: 'usum', version: 'ultra-lune', label: 'Test' });
    setPlaying('lgpe');
    const w2 = whereToFind(s);
    expect(w2.byKey['803'].offers.some(o => o.slot && o.game === 'usum')).toBe(true);
    const us = w2.bySlot.find(r => r.game === 'usum')!;
    expect(us.now.length + us.later.length).toBeGreaterThan(100);
    expect(w2.byKey['803'].offers.find(o => o.game === 'usum')!.text).toMatch(/Ultra-Lune|cadeau|après/);
  });
});
