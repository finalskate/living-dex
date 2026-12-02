/* Sauvetage 3DS : cartouches déclarées d'un clic, étapes cochées, ce que seule la 3DS donne. */
import { describe, expect, it } from 'vitest';
import { defaultSave, migrate } from '../src/core/save';
import { whereToFind } from '../src/core/where';
import { kitFor } from '../src/games/current';
import { addCartridge, cartridges, isDone, rescueGroups, rescueProgress, rescueSteps, toggleRescue } from '../src/core/rescue';

const fresh = () => { const s = defaultSave(); s.specimens = []; return s; };

describe('sauvetage 3DS', () => {
  it('déclare une cartouche, histoire finie', () => {
    const s = fresh();
    const slot = addCartridge(s, 'usum', 'ultra-lune', true);
    const ms = kitFor('usum', 'ultra-lune').D.MILESTONES;
    expect(ms.every(m => s.games[slot.id].milestones[m.id])).toBe(true);
    expect(cartridges(s).find(c => c.game === 'usum' && c.version === 'ultra-lune')!.slot?.id).toBe(slot.id);
    // Sans « histoire finie » : rien de coché.
    const y = addCartridge(s, 'xy', 'y', false);
    expect(Object.keys(s.games[y.id].milestones)).toHaveLength(0);
    // La Console virtuelle passe par Poké Transporter.
    expect(cartridges(s).find(c => c.game === 'vc2')!.transporter).toBe(true);
  });

  it('coche les étapes, une par cartouche', () => {
    const s = fresh();
    const slot = addCartridge(s, 'oras', 'rubis', true);
    expect(rescueSteps(s)).toContain(`bank:${slot.id}`);
    const before = rescueProgress(s);
    toggleRescue(s, `bank:${slot.id}`);
    expect(isDone(s, `bank:${slot.id}`)).toBe(true);
    expect(rescueProgress(s).done).toBe(before.done + 1);
    toggleRescue(s, `bank:${slot.id}`);
    expect(isDone(s, `bank:${slot.id}`)).toBe(false);
    // Gardé par la migration (sauvegarde et import).
    toggleRescue(s, 'home-move');
    expect(isDone(migrate(JSON.parse(JSON.stringify(s))), 'home-move')).toBe(true);
  });

  it('range ce que seule la 3DS donne sous une seule cartouche', () => {
    const s = fresh();
    addCartridge(s, 'usum', 'ultra-soleil', true);
    const w = whereToFind(s);
    const groups = rescueGroups(w);
    const keys = groups.flatMap(g => [...g.now, ...g.later, ...g.fresh].map(x => x.key));
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys.length).toBe(w.entries.filter(e => e.only3ds).length);
    // La cartouche déclarée passe avant les jeux sans partie.
    if (groups.some(g => g.slot)) expect(groups[0].slot).not.toBeNull();
  });
});
