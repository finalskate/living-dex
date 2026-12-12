/* ==========================================================================
 * core/typechart.ts — Faiblesses et résistances, selon la génération du jeu
 * --------------------------------------------------------------------------
 * Table des types de la 6e génération à aujourd'hui, et ses deux variantes :
 *   - 2e à 5e génération : pas de type Fée ; Acier résiste à Spectre et Ténèbres ;
 *   - 1re génération (Jaune) : ni Ténèbres, ni Acier, ni Fée ; Insecte et
 *     Poison super efficaces l'un sur l'autre ; Spectre sans effet sur Psy
 *     (le bug d'origine) ; Glace neutre sur Feu.
 * Types des Pokémon : ceux d'aujourd'hui (PokéAPI), sauf les Pokémon devenus
 * Fée en 6e génération et Magnéti / Magnéton (Électrik seul en 1re génération).
 * ========================================================================== */

import { typesOf, type FormKey, type TypeId } from '../home/forms';

export type { TypeId };

export const ALL_TYPES: TypeId[] = ['normal', 'feu', 'eau', 'plante', 'electrik', 'glace', 'combat', 'poison', 'sol',
  'vol', 'psy', 'insecte', 'roche', 'spectre', 'dragon', 'tenebres', 'acier', 'fee'];

type Row = { x2?: TypeId[]; half?: TypeId[]; zero?: TypeId[] };

/** Attaque → défenseur (6e génération et après). */
const CHART: Record<TypeId, Row> = {
  normal: { half: ['roche', 'acier'], zero: ['spectre'] },
  feu: { x2: ['plante', 'glace', 'insecte', 'acier'], half: ['feu', 'eau', 'roche', 'dragon'] },
  eau: { x2: ['feu', 'sol', 'roche'], half: ['eau', 'plante', 'dragon'] },
  plante: { x2: ['eau', 'sol', 'roche'], half: ['feu', 'plante', 'poison', 'vol', 'insecte', 'dragon', 'acier'] },
  electrik: { x2: ['eau', 'vol'], half: ['electrik', 'plante', 'dragon'], zero: ['sol'] },
  glace: { x2: ['plante', 'sol', 'vol', 'dragon'], half: ['feu', 'eau', 'glace', 'acier'] },
  combat: { x2: ['normal', 'glace', 'roche', 'tenebres', 'acier'], half: ['poison', 'vol', 'psy', 'insecte', 'fee'], zero: ['spectre'] },
  poison: { x2: ['plante', 'fee'], half: ['poison', 'sol', 'roche', 'spectre'], zero: ['acier'] },
  sol: { x2: ['feu', 'electrik', 'poison', 'roche', 'acier'], half: ['plante', 'insecte'], zero: ['vol'] },
  vol: { x2: ['plante', 'combat', 'insecte'], half: ['electrik', 'roche', 'acier'] },
  psy: { x2: ['combat', 'poison'], half: ['psy', 'acier'], zero: ['tenebres'] },
  insecte: { x2: ['plante', 'psy', 'tenebres'], half: ['feu', 'combat', 'poison', 'vol', 'spectre', 'acier', 'fee'] },
  roche: { x2: ['feu', 'glace', 'vol', 'insecte'], half: ['combat', 'sol', 'acier'] },
  spectre: { x2: ['psy', 'spectre'], half: ['tenebres'], zero: ['normal'] },
  dragon: { x2: ['dragon'], half: ['acier'], zero: ['fee'] },
  tenebres: { x2: ['psy', 'spectre'], half: ['combat', 'tenebres', 'fee'] },
  acier: { x2: ['glace', 'roche', 'fee'], half: ['feu', 'eau', 'electrik', 'acier'] },
  fee: { x2: ['combat', 'dragon', 'tenebres'], half: ['feu', 'poison', 'acier'] }
};

/** Variante de table : 1 (1re gén.), 2 (2e à 5e), 6 (6e et après). */
export type ChartGen = 1 | 2 | 6;
export const chartGen = (gen: number): ChartGen => gen <= 1 ? 1 : gen <= 5 ? 2 : 6;

export function typesExisting(gen: ChartGen): TypeId[] {
  if (gen === 6) return ALL_TYPES;
  if (gen === 2) return ALL_TYPES.filter(t => t !== 'fee');
  return ALL_TYPES.filter(t => t !== 'fee' && t !== 'tenebres' && t !== 'acier');
}

/** Efficacité d'une attaque de type `atk` sur UN type défenseur. */
function single(atk: TypeId, def: TypeId, gen: ChartGen): number {
  if (gen === 1) {
    if (atk === 'insecte' && def === 'poison') return 2;
    if (atk === 'poison' && def === 'insecte') return 2;
    if (atk === 'spectre' && def === 'psy') return 0;
    if (atk === 'glace' && def === 'feu') return 1;
  }
  if (gen === 2 && def === 'acier' && (atk === 'spectre' || atk === 'tenebres')) return 0.5;
  const r = CHART[atk];
  if (r.zero?.includes(def)) return 0;
  if (r.x2?.includes(def)) return 2;
  if (r.half?.includes(def)) return 0.5;
  return 1;
}

/** Multiplicateur d'une attaque sur un Pokémon (un ou deux types). */
export const effect = (atk: TypeId, def: TypeId[], gen: ChartGen): number =>
  def.reduce((m, d) => m * single(atk, d, gen), 1);

/** Pokémon devenus Fée (ou autre) en 6e génération : leurs types d'avant. */
const BEFORE_GEN6: Record<string, TypeId[]> = {
  '35': ['normal'], '36': ['normal'], '173': ['normal'], '39': ['normal'], '40': ['normal'], '174': ['normal'],
  '122': ['psy'], '439': ['psy'], '175': ['normal'], '176': ['normal', 'vol'], '468': ['normal', 'vol'],
  '209': ['normal'], '210': ['normal'], '183': ['eau'], '184': ['eau'], '298': ['normal'], '303': ['acier'],
  '280': ['psy'], '281': ['psy'], '282': ['psy'], '546': ['plante'], '547': ['plante']
};
const GEN1: Record<string, TypeId[]> = { '81': ['electrik'], '82': ['electrik'] };

/** Types d'un Pokémon dans un jeu de cette génération. */
export function typesIn(k: FormKey, gen: ChartGen): TypeId[] {
  if (gen === 1 && GEN1[k]) return GEN1[k];
  if (gen < 6 && BEFORE_GEN6[k]) return BEFORE_GEN6[k];
  return typesOf(k);
}

export interface Defense { x4: TypeId[]; x2: TypeId[]; half: TypeId[]; quarter: TypeId[]; zero: TypeId[] }

/** Faiblesses / résistances d'un Pokémon de types `def`. */
export function defense(def: TypeId[], gen: ChartGen): Defense {
  const d: Defense = { x4: [], x2: [], half: [], quarter: [], zero: [] };
  for (const a of typesExisting(gen)) {
    const m = effect(a, def, gen);
    if (m === 0) d.zero.push(a);
    else if (m >= 4) d.x4.push(a);
    else if (m === 2) d.x2.push(a);
    else if (m === 0.5) d.half.push(a);
    else if (m <= 0.25) d.quarter.push(a);
  }
  return d;
}

/** Meilleur multiplicateur des attaques de ses propres types (même type = bonus) sur `def`. */
export const bestStab = (own: TypeId[], def: TypeId[], gen: ChartGen): number =>
  Math.max(...own.map(t => effect(t, def, gen)));
