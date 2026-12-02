/* ==========================================================================
 * RewardBar — « Ma partie » : récompense de HOME pour le Pokédex du jeu
 * (Celebi, Manaphy, Keldeo, Meloetta, Amovénus, Volcanion chromatiques).
 * HOME ne lit pas le Pokédex de la partie : seuls comptent les Pokémon venus
 * du jeu et déposés dans HOME. Une ligne de REWARDS par jeu.
 * ========================================================================== */

import { celebiCount, celebiWaiting, homeDexProgress } from '../core/home';
import { DEX_BY_ID } from '../core/dexes';
import type { GameId } from '../core/catalog';
import type { SaveData } from '../core/save';
import { KELDEO_KEYS } from '../games/swsh/data';
import { MELOETTA_KEYS } from '../games/sv/data';
import { ENAMORUS_KEYS } from '../games/pla/data';
import { VOLCANION_KEYS } from '../games/za/data';
import { useApp } from './ctx';
import { Bar } from './bits';

/** Diamant / Perle : les 150 de Sinnoh, sans Manaphy. */
const SINNOH_150 = new Set(DEX_BY_ID.bdsp.parts[0].species.filter(n => n !== 490).map(String));

interface Reward {
  /** Libellé de la barre (« prêts à … » est ajouté s'il y en a). */
  label: string;
  /** « transférer » (Rouge Feu) ou « déposer ». */
  verb: string;
  title: string;
  progress: (s: SaveData) => { done: number; total: number; waiting: number };
}

const AFTER = 'ensuite, onglet Jeux de HOME → confirmer';

const REWARDS: Partial<Record<GameId, Reward>> = {
  frlg: {
    label: 'Celebi (HOME) · 150 de Kanto transférés', verb: 'transférer',
    title: 'HOME ne lit pas le Pokédex de la partie : seuls les Pokémon transférés depuis Rouge Feu / Vert Feuille comptent',
    progress: s => ({ done: celebiCount(s), total: 150, waiting: celebiWaiting(s) })
  },
  bdsp: {
    label: 'Manaphy chromatique (HOME) · 150 de Sinnoh déposés', verb: 'déposer',
    title: 'Seuls comptent les Pokémon attrapés ou éclos dans Diamant Étincelant / Perle Scintillante et déposés dans HOME',
    progress: s => homeDexProgress(s, 'bdsp', SINNOH_150)
  },
  swsh: {
    label: 'Keldeo chromatique (HOME) · Galar, Isolarmure, Couronneige déposés', verb: 'déposer',
    title: 'Seuls comptent les Pokémon attrapés ou éclos dans Épée / Bouclier (et leurs DLC) et déposés dans HOME ; Zarude ne compte pas',
    progress: s => homeDexProgress(s, 'swsh', KELDEO_KEYS, undefined, true)
  },
  sv: {
    label: 'Meloetta chromatique (HOME) · Paldea, Septentria, Myrtille déposés', verb: 'déposer',
    title: 'Seuls comptent les Pokémon attrapés ou éclos dans Écarlate / Violet (et leurs DLC) et déposés dans HOME ; Serpente-Eau, Vert-de-Fer et Pêchaminus ne comptent pas',
    progress: s => homeDexProgress(s, 'sv', MELOETTA_KEYS, undefined, true)
  },
  pla: {
    label: 'Amovénus chromatique (HOME) · Hisui déposés', verb: 'déposer',
    title: `Seuls comptent les Pokémon attrapés dans Légendes Arceus et déposés dans HOME ; ${AFTER} (Cadeau Mystère, une fois par compte Nintendo)`,
    progress: s => homeDexProgress(s, 'pla', ENAMORUS_KEYS, undefined, true)
  },
  za: {
    label: 'Volcanion chromatique (HOME) · Illumis, Extra Illumis déposés', verb: 'déposer',
    title: `Seuls comptent les Pokémon attrapés dans Légendes Z-A et déposés dans HOME ; le Pokédex des Méga-Évolutions (en jeu) compte aussi ; ${AFTER}`,
    progress: s => homeDexProgress(s, 'za', VOLCANION_KEYS, undefined, true)
  }
};

/** Barre de la récompense HOME du jeu affiché (rien si le jeu n'en a pas). */
export function RewardBar({ game }: { game: string }) {
  const { save } = useApp();
  const r = REWARDS[game as GameId];
  if (!r) return null;
  const p = r.progress(save);
  return (
    <div class="pbar" title={r.title}>
      <div><span>{r.label}{p.waiting ? ` · ${p.waiting} prêts à ${r.verb}` : ''}</span><b>{p.done} / {p.total}</b></div>
      <Bar value={p.done} total={p.total} color="var(--ok, #3aa55d)" />
    </div>
  );
}
