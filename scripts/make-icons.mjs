/* Génère public/icon-192.png et icon-512.png (Pokéball sur fond bleu nuit),
 * sans dépendance : rastérisation maison suréchantillonnée + PNG via zlib. */
import { writeFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';

const crcTable = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc = buf => { let c = 0xffffffff; for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type), data]);
  const c = Buffer.alloc(4); c.writeUInt32BE(crc(td));
  return Buffer.concat([len, td, c]);
}
const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));

/** Couleur d'un point (u, v) dans [0, 24]² — même dessin que icon.svg. */
function color(u, v) {
  const d = Math.hypot(u - 12, v - 12);
  if (d > 9.6) return hex('#1d2b53');
  if (d > 9) return hex('#0a0b0f');
  if (d < 2.8) return hex('#ffffff');
  if (d < 4) return hex('#0a0b0f');
  if (Math.abs(v - 12) < 0.8) return hex('#0a0b0f');
  return v < 12 ? hex('#e3350d') : hex('#ffffff');
}

function png(size) {
  const ss = 4, raw = Buffer.alloc(size * (size * 4 + 1));
  for (let y = 0; y < size; y++) {
    raw[y * (size * 4 + 1)] = 0;
    for (let x = 0; x < size; x++) {
      const acc = [0, 0, 0];
      for (let sy = 0; sy < ss; sy++) for (let sx = 0; sx < ss; sx++) {
        const c = color(((x + (sx + 0.5) / ss) / size) * 24, ((y + (sy + 0.5) / ss) / size) * 24);
        acc[0] += c[0]; acc[1] += c[1]; acc[2] += c[2];
      }
      const o = y * (size * 4 + 1) + 1 + x * 4;
      raw[o] = acc[0] / (ss * ss); raw[o + 1] = acc[1] / (ss * ss); raw[o + 2] = acc[2] / (ss * ss); raw[o + 3] = 255;
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0); ihdr.writeUInt32BE(size, 4); ihdr[8] = 8; ihdr[9] = 6;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}
for (const s of [192, 512]) writeFileSync(new URL(`../public/icon-${s}.png`, import.meta.url), png(s));
console.log('icônes OK');
