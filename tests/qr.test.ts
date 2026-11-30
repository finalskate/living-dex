/* Codes QR (Soleil / Lune, Ultra-Soleil / Ultra-Lune) : chaque code désigne
 * une forme connue, sa grille est complète et a bien les trois repères d'un
 * code QR ; Magearna existe pour les trois régions. Et les réponses Gemini
 * intégrées (Poké Loisir, pierres de Malié, rencontres fixes). */
import { describe, expect, it } from 'vitest';
import qr from '../src/games/usum/qr.gen.json';
import { FORMS } from '../src/home/forms';
import { createEngine } from '../src/games/engine';
import { usumData } from '../src/games/usum/data';

const codes = qr.codes as { k: string; r?: string; m: string; w: number; f?: string; sh?: number; g?: string }[];
const bitsOf = (c: { m: string; w: number }) => {
  const b = Buffer.from(c.m, 'base64');
  return (x: number, y: number) => (b[(y * c.w + x) >> 3] >> (7 - ((y * c.w + x) & 7))) & 1;
};
/** Repère 7 × 7 : bord noir, anneau blanc, cœur 3 × 3 noir. */
const finder = (bit: (x: number, y: number) => number, x0: number, y0: number) => {
  for (let y = 0; y < 7; y++) for (let x = 0; x < 7; x++) {
    const ring = Math.max(Math.abs(x - 3), Math.abs(y - 3));
    if (bit(x0 + x, y0 + y) !== (ring === 2 ? 0 : 1)) return false;
  }
  return true;
};

describe('codes QR', () => {
  it('383 codes du Pokédex et Magearna pour 3 régions', () => {
    expect(codes.filter(c => !c.r).length).toBeGreaterThanOrEqual(380);
    expect(codes.filter(c => c.k === '801' && c.r).map(c => c.r).sort()).toEqual(['eu', 'jp', 'us']);
  });
  it('chaque code désigne une forme connue', () => {
    expect(codes.filter(c => !FORMS[c.k]).map(c => c.k)).toEqual([]);
  });
  it('grilles complètes avec leurs trois repères', () => {
    for (const c of codes) {
      expect(Buffer.from(c.m, 'base64').length).toBe(Math.ceil(c.w * c.w / 8));
      const bit = bitsOf(c);
      expect(finder(bit, 0, 0) && finder(bit, c.w - 7, 0) && finder(bit, 0, c.w - 7)).toBe(true);
    }
  });
  it('pas deux fois le même code', () => {
    expect(new Set(codes.map(c => c.m)).size).toBe(codes.length);
  });
});

describe('USUL : réponses Gemini', () => {
  const us = usumData('ultra-soleil'), um = usumData('ultra-lune');
  it('Poké Loisir s’ouvre après Kiawe', () => {
    expect(us.ZONES.find(z => z.id === 'poke-loisir')!.req).toBe('kiawe');
  });
  it('Malié : Pierre Éclat dans Ultra-Soleil, Pierre Nuit dans Ultra-Lune, après Danh', () => {
    expect(us.STONES['Pierre Éclat'].req).toBe('danh');
    expect(us.STONES['Pierre Nuit'].req).toBe('poni');
    expect(um.STONES['Pierre Nuit'].req).toBe('danh');
    expect(um.STONES['Pierre Éclat'].free).not.toContain('Malié');
  });
  it('rencontres fixes de l’École des Dresseurs et d’Ekaeka', () => {
    const E = createEngine(us);
    for (const k of ['92', '425', '760', '97']) expect(E.SOURCES[k].some(s => s.mode === 'fixe')).toBe(true);
  });
});
