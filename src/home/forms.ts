/* ==========================================================================
 * home/forms.ts — Référentiel des Pokémon (toutes générations)
 * --------------------------------------------------------------------------
 * Une « forme » = une entrée du Pokédex de HOME : l'espèce ("26") ou une
 * forme distincte ("26-alola"). Données générées par scripts/fetch-pokeapi.mjs.
 * ========================================================================== */

import gen from './pokemon.gen.json';

/** "25" = Pikachu ; "26-alola" = Raichu d'Alola. */
export type FormKey = string;

export type TypeId =
  | 'normal' | 'feu' | 'eau' | 'plante' | 'electrik' | 'glace' | 'combat' | 'poison' | 'sol'
  | 'vol' | 'psy' | 'insecte' | 'roche' | 'spectre' | 'dragon' | 'tenebres' | 'acier' | 'fee';

export interface FormInfo {
  n: number;          // numéro national
  name: string;       // nom français
  en?: string;        // nom anglais (import tolérant)
  types: TypeId[];
  gen: number;
  art: number;        // id PokéAPI pour les sprites
}

/** Graphies officielles que PokéAPI simplifie. */
const NAME_FIX: Record<FormKey, string> = { '102': 'Nœunœuf' };

export const FORMS: Record<FormKey, FormInfo> = {};
for (const [k, f] of Object.entries(gen.forms as Record<FormKey, FormInfo>)) {
  FORMS[k] = { ...f, name: NAME_FIX[k] ?? f.name.replace(/’/g, "'") };
}

export const nameOf = (k: FormKey): string => FORMS[k]?.name ?? k;
export const dexNum = (k: FormKey): number => FORMS[k]?.n ?? Number.parseInt(k, 10);
export const typesOf = (k: FormKey): TypeId[] => FORMS[k]?.types ?? ['normal'];
export const isRegional = (k: FormKey): boolean => k.includes('-');
export const numLabel = (k: FormKey): string => '#' + String(dexNum(k)).padStart(3, '0');

/** Comparaison de noms tolérante (accents, ligatures, apostrophes, casse). */
export function normalizeName(s: string): string {
  return s.toLowerCase().replace(/œ/g, 'oe').replace(/[’']/g, "'")
    .normalize('NFD').replace(/\p{Diacritic}/gu, '').trim();
}

const BY_NAME = new Map<string, FormKey>();
for (const [k, f] of Object.entries(FORMS)) BY_NAME.set(normalizeName(f.name), k);
export const keyByName = (name: string): FormKey | undefined => BY_NAME.get(normalizeName(name));
const BY_EN = new Map<string, FormKey>();
for (const [k, f] of Object.entries(FORMS)) if (f.en) BY_EN.set(normalizeName(f.en), k);
/** Nom anglais (« Charmander », « Alolan Diglett ») → forme. */
export const keyByEnName = (name: string): FormKey | undefined => BY_EN.get(normalizeName(name));

/* ----- Sprites ---------------------------------------------------------------
 * Formes des jeux suivis : images EMBARQUÉES dans l'appli (public/sprites,
 * générées par `npm run sprites`) → aucune connexion nécessaire.
 * Autres formes (HOME, plus tard) : dépôt PokeAPI/sprites, mis en cache par le
 * service worker à la première vue. */
import bundled from './sprites.gen.json';
/** Artwork embarqué : formes des jeux suivis. Icône embarquée : toutes. */
const LOCAL_ART = new Set<FormKey>((bundled as { art: FormKey[] }).art);
const LOCAL_ICON = new Set<FormKey>((bundled as { icon: FormKey[] }).icon);
const BASE = import.meta.env.BASE_URL;
const SPRITES = 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon';
export const isBundled = (k: FormKey) => LOCAL_ART.has(k);
/** Artwork officiel : la seule série qui couvre tout (1025 + formes).
 *  Hors des jeux suivis, il vient d'internet (repli sur l'icône hors ligne). */
export const artUrl = (k: FormKey, shiny = false) => LOCAL_ART.has(k)
  ? `${BASE}sprites/${shiny ? 'art-shiny' : 'art'}/${k}.webp`
  : `${SPRITES}/other/official-artwork/${shiny ? 'shiny/' : ''}${FORMS[k]?.art ?? dexNum(k)}.png`;
/** Icône de boîte (40×30, à afficher à l'échelle ×2 en pixelated). */
export const iconUrl = (k: FormKey) => LOCAL_ICON.has(k)
  ? `${BASE}sprites/icon/${k}.png`
  : `${SPRITES}/versions/generation-vii/icons/${FORMS[k]?.art ?? dexNum(k)}.png`;

/* ----- Types : libellés et couleurs (données, pas un thème) -------------- */
export const TYPE_LABEL: Record<TypeId, string> = {
  normal: 'Normal', feu: 'Feu', eau: 'Eau', plante: 'Plante', electrik: 'Électrik', glace: 'Glace',
  combat: 'Combat', poison: 'Poison', sol: 'Sol', vol: 'Vol', psy: 'Psy', insecte: 'Insecte',
  roche: 'Roche', spectre: 'Spectre', dragon: 'Dragon', tenebres: 'Ténèbres', acier: 'Acier', fee: 'Fée'
};
/** Couleur vive (dégradés de cartes) et couleur sombre (pastilles lisibles). */
export const TYPE_COLOR: Record<TypeId, [string, string]> = {
  normal: ['#A8A77A', '#6d6c4a'], feu: ['#EE8130', '#b5520f'], eau: ['#6390F0', '#2f5fc4'],
  plante: ['#7AC74C', '#3f7f1f'], electrik: ['#F7D02C', '#8a7000'], glace: ['#96D9D6', '#2f8682'],
  combat: ['#C22E28', '#9e1f1a'], poison: ['#A33EA1', '#7d2a7b'], sol: ['#E2BF65', '#8a6a1c'],
  vol: ['#A98FF3', '#6a50c0'], psy: ['#F95587', '#b8204f'], insecte: ['#A6B91A', '#5f6b0c'],
  roche: ['#B6A136', '#76671c'], spectre: ['#735797', '#4d3670'], dragon: ['#6F35FC', '#4a1ec2'],
  tenebres: ['#705746', '#4a392d'], acier: ['#B7B7CE', '#5e5e78'], fee: ['#D685AD', '#a4467a']
};
