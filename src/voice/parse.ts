/* ==========================================================================
 * voice/parse.ts — Comprendre une phrase transcrite (sans IA)
 * --------------------------------------------------------------------------
 * Whisper écrit ce qu'il entend ; on retrouve ensuite les mots utiles par
 * comparaison approximative avec des listes connues (noms des Pokémon du jeu,
 * Balls, zones, jeux). Tolère les petites fautes (« Ratata », « super bal »).
 * ========================================================================== */

/** Minuscules, sans accents ni ponctuation, symboles ♀/♂ dits à voix haute. */
export function norm(s: string): string {
  return s.toLowerCase()
    .replace(/♀/g, ' femelle').replace(/♂/g, ' male').replace(/œ/g, 'oe').replace(/æ/g, 'ae')
    .normalize('NFD').replace(/\p{Diacritic}/gu, '')
    .replace(/\bm\.\s*/g, 'monsieur ')
    .replace(/[^a-z0-9]+/g, ' ').trim();
}

const NUM: Record<string, number> = {
  un: 1, une: 1, deux: 2, trois: 3, quatre: 4, cinq: 5, six: 6, sept: 7, huit: 8, neuf: 9, dix: 10,
  onze: 11, douze: 12, treize: 13, quatorze: 14, quinze: 15, seize: 16, 'dix sept': 17, 'dix huit': 18,
  'dix neuf': 19, vingt: 20, 'vingt et un': 21, 'vingt deux': 22, 'vingt trois': 23, 'vingt quatre': 24, 'vingt cinq': 25
};
/** « route douze » → « route 12 » (les nombres composés d'abord). */
export function digits(s: string): string {
  return Object.keys(NUM).sort((a, b) => b.length - a.length)
    .reduce((t, w) => t.replace(new RegExp(`\\b${w}\\b`, 'g'), String(NUM[w])), s);
}

/**
 * Écriture « phonétique » grossière du français : ce qui sonne pareil s'écrit
 * pareil (« osselet »/« Osselait », « Boosty Floor »/« Boustiflor »,
 * « sac de noeuf »/« Saquedeneu »). Les espaces tombent : Whisper coupe
 * souvent un nom en deux mots (« fantôme minus »).
 */
export function sound(s: string): string {
  return s
    .replace(/\bx\b/g, 'ekS')                                    // « X-langue » : la lettre dite (S protégé)
    .replace(/ph/g, 'f').replace(/qu|ck|cq/g, 'k').replace(/c(?=[aou ]|$)/g, 'k').replace(/c(?=[eiy])/g, 's')
    .replace(/gu(?=[eiy])/g, 'g').replace(/x/g, 'kS').replace(/oo/g, 'ou').replace(/oi/g, 'wa').replace(/ou(?=[aeio])/g, 'w')
    .replace(/eau|au/g, 'o').replace(/oeu|eu|oe/g, 'e')
    .replace(/(ai|ei|ay|ey)(t|s|e)?\b/g, 'e').replace(/ai|ei/g, 'e').replace(/e[tzr]\b/g, 'e')
    .replace(/y/g, 'i').replace(/h/g, '')
    .replace(/[stxdpf]\b/g, '')                                    // lettres finales muettes
    .replace(/e/g, '')                                             // « e » muet ou flottant (Saquedeneu / sac de noeuf)
    .replace(/\s+/g, '').toLowerCase().replace(/(.)\1+/g, '$1');
}

function lev(a: string, b: string): number {
  const m = a.length, n = b.length;
  if (!m) return n;
  if (!n) return m;
  let prev = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i++) {
    const cur = [i];
    for (let j = 1; j <= n; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    prev = cur;
  }
  return prev[n];
}
/** Ressemblance 0..1 (1 = identique), sur l'écriture et sur le son. */
export function similar(a: string, b: string): number {
  const r = (x: string, y: string) => 1 - lev(x, y) / Math.max(x.length, y.length, 1);
  return Math.max(r(a, b), r(sound(a), sound(b)));
}

export interface Candidate<T> { value: T; names: string[] }
export interface Found<T> { value: T; score: number; start: number; end: number }

/**
 * Cherche dans `text` (déjà normalisé) le meilleur candidat : on compare
 * chaque suite de 1 à 4 mots à chaque nom connu.
 */
export function findBest<T>(text: string, cands: Candidate<T>[], min = 0.74): Found<T> | null {
  const words = text.split(' ').filter(Boolean);
  let best: Found<T> | null = null;
  const prepared = cands.map(c => ({ value: c.value, names: c.names.map(norm) }));
  for (let i = 0; i < words.length; i++) {
    for (let len = 1; len <= 4 && i + len <= words.length; len++) {
      const chunk = words.slice(i, i + len).join(' ');
      for (const c of prepared) {
        for (const name of c.names) {
          if (Math.abs(name.length - chunk.length) > Math.max(4, name.length * 0.45)) continue;
          // Un nom plus long (« rattata d alola ») gagne à score égal.
          const sc = similar(chunk, name) + len * 0.001;
          if (sc >= min && (!best || sc > best.score)) best = { value: c.value, score: sc, start: i, end: i + len };
        }
      }
    }
  }
  return best;
}

/** Retire ces mots (positions) du texte. */
export function without(text: string, f: { start: number; end: number } | null): string {
  if (!f) return text;
  const w = text.split(' ');
  return [...w.slice(0, f.start), ...w.slice(f.end)].join(' ');
}

/** Retire le mot code s'il a été transcrit (« living dex », « livingdex », « living desk »…). */
export function stripWake(text: string): string {
  return text.replace(/^(ok |hey |eh )?(l[ie]v[iy]ng?\s*d[eéai]+(x|ks|cs|k|sk|ckx?)?|living|leaving dex)\b\s*/, '').trim();
}
