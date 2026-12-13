/* Légendes Arceus : les 107 Flammes Étranges, à cocher dans la partie. */
import { describe, expect, it } from 'vitest';
import { defaultSave, lg, migrate, setWisp } from '../src/core/save';
import { useKit, kitFor } from '../src/games/current';
import { plaToMap } from '../src/games/pla/data';
import { PITRIS, WISPS, WISP_REGIONS, WISP_TOTAL, nextPitris, wispsFound } from '../src/games/pla/wisps';

describe('Flammes Étranges', () => {
  it('107 flammes : 7 à Rusti-Cité, 20 par grande zone, sur la carte', () => {
    expect(WISP_TOTAL).toBe(107);
    expect(new Set(WISPS.map(w => w.id)).size).toBe(107);
    for (const r of WISP_REGIONS) expect(WISPS.filter(w => w.region === r.id)).toHaveLength(r.id === 'jubilife' ? 7 : 20);
    for (const w of WISPS.filter(w => w.region !== 'jubilife')) {
      const [x, y] = plaToMap(w.x!, w.z!);
      expect(x).toBeGreaterThan(0); expect(x).toBeLessThan(1000);
      expect(y).toBeGreaterThan(20); expect(y).toBeLessThan(850);
      expect(w.near).toBeTruthy();
    }
  });

  it('cochées dans la partie, gardées par la migration', () => {
    useKit(kitFor('pla'));
    const s = defaultSave();
    const a = WISPS[0].id, b = WISPS[50].id;
    setWisp(s, a, true); setWisp(s, b, true);
    expect(wispsFound(lg(s).wisps)).toBe(2);
    setWisp(s, a, false);
    expect(wispsFound(lg(s).wisps)).toBe(1);
    expect(wispsFound(lg(migrate(JSON.parse(JSON.stringify(s)))).wisps)).toBe(1);
  });

  it('prochaine récompense de Pitris', () => {
    expect(nextPitris(0)).toEqual(PITRIS[0]);
    expect(nextPitris(30)?.[0]).toBe(40);
    expect(nextPitris(100)).toBeNull();
  });
});
