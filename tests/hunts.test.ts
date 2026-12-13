/* Légendes Arceus : Flammes Étranges et Zarbi, à cocher dans la partie. */
import { describe, expect, it } from 'vitest';
import { defaultSave, lg, migrate, setHunt } from '../src/core/save';
import { plaToMap } from '../src/games/pla/data';
import { HUNTS, HUNT_REGIONS, PITRIS, huntFound, nextPitris } from '../src/games/pla/hunts';

const onMap = (x: number, z: number) => {
  const [px, py] = plaToMap(x, z);
  return px > 0 && px < 1000 && py > 20 && py < 850;
};

describe('Flammes Étranges et Zarbi', () => {
  it('107 flammes : 7 à Rusti-Cité, 20 par grande zone, sur la carte', () => {
    const w = HUNTS.wisps.points;
    expect(w).toHaveLength(107);
    expect(new Set(w.map(p => p.id)).size).toBe(107);
    for (const r of HUNT_REGIONS) expect(w.filter(p => p.region === r.id)).toHaveLength(r.id === 'jubilife' ? 7 : 20);
    for (const p of w.filter(p => p.region !== 'jubilife')) { expect(onMap(p.x!, p.z!)).toBe(true); expect(p.near).toBeTruthy(); }
  });

  it('28 Zarbi : chaque lettre une fois, H, W et ? à Rusti-Cité, 5 par grande zone', () => {
    const u = HUNTS.unown.points;
    expect(u.map(p => p.mark).join('')).toBe('ABCDEFGHIJKLMNOPQRSTUVWXYZ!?');
    expect(u.filter(p => p.region === 'jubilife').map(p => p.mark).sort()).toEqual(['?', 'H', 'W']);
    for (const r of HUNT_REGIONS.filter(r => r.id !== 'jubilife')) expect(u.filter(p => p.region === r.id)).toHaveLength(5);
    for (const p of u.filter(p => p.region !== 'jubilife')) expect(onMap(p.x!, p.z!)).toBe(true);
  });

  it('cochés dans la partie, chaque liste à part, gardés par la migration', () => {
    const s = defaultSave();
    const a = HUNTS.wisps.points[0].id, b = HUNTS.wisps.points[50].id, z = HUNTS.unown.points[7].id;
    setHunt(s, 'wisps', a, true); setHunt(s, 'wisps', b, true); setHunt(s, 'unown', z, true);
    expect(huntFound('wisps', lg(s).wisps)).toBe(2);
    expect(huntFound('unown', lg(s).unown)).toBe(1);
    setHunt(s, 'wisps', a, false);
    const back = lg(migrate(JSON.parse(JSON.stringify(s))));
    expect(huntFound('wisps', back.wisps)).toBe(1);
    expect(huntFound('unown', back.unown)).toBe(1);
  });

  it('prochaine récompense de Pitris', () => {
    expect(nextPitris(0)).toEqual(PITRIS[0]);
    expect(nextPitris(30)?.[0]).toBe(40);
    expect(nextPitris(100)).toBeNull();
  });
});
