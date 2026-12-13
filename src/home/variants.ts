/* ==========================================================================
 * home/variants.ts — Formes à collectionner dans HOME (onglet « Formes »)
 * --------------------------------------------------------------------------
 * À côté du Pokédex national (espèces + formes régionales), les formes qu'on
 * garde en boîte : lettres de Zarbi, motifs de Prismillon, couleurs de
 * Flabébé, coupes de Couafarel, tailles de Pitrouille, saisons…
 * Liste générée par scripts/fetch-forms.mjs (choix expliqués là-bas).
 *
 * Une forme est « dans HOME » si un Pokémon de HOME la porte (colonne
 * « Forme » de l'import Gemini, rangée dans Specimen.variant), ou si elle est
 * cochée à la main (SaveData.formsHave). Fonctions pures, testées.
 * ========================================================================== */

import gen from './variants.gen.json';
import { normalizeName } from './forms';
import type { SaveData } from '../core/save';

/** Id PokéAPI de la forme : « vivillon-marine », « unown-b », « rotom-wash ». */
export type VariantKey = string;

export interface Variant {
  id: VariantKey;
  /** Nom français de la forme (« Motif Rivage », « B », « Coupe Cœur »). */
  fr: string;
  en: string;
}
export interface VariantSpecies { n: number; name: string; forms: Variant[] }

export const VARIANT_SPECIES: VariantSpecies[] = (gen as { species: VariantSpecies[] }).species;
export const VARIANT_BY_N: Record<number, VariantSpecies> = Object.fromEntries(VARIANT_SPECIES.map(v => [v.n, v]));
export const VARIANT_BY_ID: Record<VariantKey, Variant & { n: number }> = Object.fromEntries(
  VARIANT_SPECIES.flatMap(sp => sp.forms.map(f => [f.id, { ...f, n: sp.n }])));
export const VARIANT_TOTAL = VARIANT_SPECIES.reduce((a, b) => a + b.forms.length, 0);

/** « Prismillon · Motif Rivage » ; « Zarbi B ». */
export function variantLabel(id: VariantKey): string {
  const v = VARIANT_BY_ID[id];
  if (!v) return id;
  const sp = VARIANT_BY_N[v.n].name;
  return v.fr.length <= 2 ? `${sp} ${v.fr}` : v.fr.startsWith(sp) ? v.fr : `${sp} · ${v.fr}`;
}

/** Artwork HOME de la forme, embarqué (public/sprites/forms, hors ligne). */
export const variantImg = (id: VariantKey) => `${import.meta.env.BASE_URL}sprites/forms/${id}.webp`;

/* ----- Lire la colonne « Forme » de l'import ------------------------------ */

/** Mots qui ne disent rien de la forme (« Motif », « Forme », « Coupe »…). */
const NOISE = new Set(['forme', 'form', 'motif', 'pattern', 'coupe', 'trim', 'cape', 'cloak', 'fleur', 'flower', 'taille', 'size',
  'style', 'noyau', 'core', 'casquette', 'cap', 'plumage', 'lettre', 'letter', 'mer', 'sea', 'de', 'du', 'des', 'd', 'la', 'le', 'l', 'en', 'sucre', 'fraise', 'strawberry', 'sweet', 'famille', 'family', 'of',
  'mode', 'couleur', 'color', 'colour', 'the']);
const words = (s: string) => normalizeName(s).replace(/[^a-z0-9!?%]+/g, ' ').split(' ').filter(w => w && !NOISE.has(w));

/** Dans l'ordre : le nom français, l'anglais, la fin de l'id PokéAPI. */
function keysOf(sp: VariantSpecies, f: Variant): string[] {
  const slug = f.id.slice(f.id.indexOf('-') + 1).replace(/-/g, ' ');
  const spWords = new Set(words(sp.name));
  return [f.fr, f.en, f.id === sp.forms[0].id ? '' : slug]
    .map(x => words(x).filter(w => !spWords.has(w)).join(' ')).filter(Boolean);
}

/**
 * Texte de la colonne « Forme » (ou parenthèse du nom) → forme de l'espèce.
 * Vide ou inconnu : undefined (la forme reste inconnue, jamais devinée).
 * « Normale », « Forme de base »… : la 1re forme (celle de base).
 */
export function matchVariant(n: number, raw: string): VariantKey | undefined {
  const sp = VARIANT_BY_N[n];
  const t = (raw || '').trim();
  if (!sp || !t) return undefined;
  // Zarbi : une seule lettre (« B », « Lettre D », « ! »), avant le tri des mots (« d », « l »).
  const letter = normalizeName(t).replace(/^(zarbi|unown|lettre|letter|forme|form)\s*/, '').trim();
  if (letter.length === 1) {
    const f = sp.forms.find(x => normalizeName(x.fr) === letter);
    if (f) return f.id;
  }
  const spWords = new Set(words(sp.name));
  const got = words(t).filter(w => !spWords.has(w)).join(' ');
  if (!got) return undefined;
  if (/^(normale?|base|de base|standard|classique|sauvage|natural)$/.test(got) && !sp.forms.some(f => keysOf(sp, f).includes(got))) return sp.forms[0].id;
  const exact = sp.forms.find(f => keysOf(sp, f).includes(got));
  if (exact) return exact.id;
  // Sinon : tous les mots lus se retrouvent dans un nom (« Rivage » ↔ « Motif Rivage »).
  const gw = got.split(' ');
  const hits = sp.forms.filter(f => keysOf(sp, f).some(k => { const kw = k.split(' '); return gw.every(w => kw.includes(w)); }));
  return hits.length === 1 ? hits[0].id : undefined;
}

/* ----- État de chaque forme ------------------------------------------------ */

/** home = un Pokémon de HOME la porte ; hand = cochée à la main ; missing. */
export type VariantState = 'home' | 'hand' | 'missing';

export function variantStates(s: SaveData): Record<VariantKey, VariantState> {
  const st: Record<VariantKey, VariantState> = {};
  for (const x of s.specimens) if (x.loc === 'home' && x.variant && VARIANT_BY_ID[x.variant]) st[x.variant] = 'home';
  for (const id of Object.keys(VARIANT_BY_ID)) if (!st[id]) st[id] = s.formsHave?.[id] ? 'hand' : 'missing';
  return st;
}

/** Pokémon de HOME de ces espèces dont la forme n'est pas connue (import
 *  d'avant la colonne « Forme », ou forme mal lue), par n°. */
export function unknownVariants(s: SaveData): Record<number, number> {
  const out: Record<number, number> = {};
  for (const x of s.specimens) {
    if (x.loc !== 'home' || (x.variant && VARIANT_BY_ID[x.variant])) continue;
    const n = Number.parseInt(x.form, 10);
    if (VARIANT_BY_N[n] && !x.form.includes('-')) out[n] = (out[n] || 0) + 1;
  }
  return out;
}

/** Coche / décoche une forme à la main. Renvoie le nouvel état. */
export function toggleVariant(s: SaveData, id: VariantKey): boolean {
  s.formsHave ||= {};
  if (s.formsHave[id]) { delete s.formsHave[id]; return false; }
  s.formsHave[id] = true;
  return true;
}
