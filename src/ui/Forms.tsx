/* ==========================================================================
 * Forms — HOME : les formes à collectionner (onglet « Formes »)
 * --------------------------------------------------------------------------
 * Lettres de Zarbi, motifs de Prismillon, couleurs de Flabébé, coupes de
 * Couafarel… Une boîte par espèce, un compteur à part (le Pokédex national
 * ne bouge pas). Une forme est verte si un Pokémon de HOME la porte (import
 * Gemini, colonne « Forme »), cochée si on l'a notée à la main : un appui la
 * coche ou la décoche (annulable). « Comment les avoir » : une fiche par
 * espèce (home/variant-tips.ts, d'après Poképédia).
 * ========================================================================== */

import { useMemo, useState } from 'preact/hooks';
import { normalizeName } from '../home/forms';
import {
  VARIANT_SPECIES, VARIANT_TOTAL, toggleVariant, unknownVariants, variantImg, variantLabel, variantStates,
  type Variant, type VariantState
} from '../home/variants';
import { VARIANT_TIPS, pokepediaUrl } from '../home/variant-tips';
import { useApp } from './ctx';
import { Icon } from './bits';

type Filter = 'all' | 'missing' | 'have';
const FILTERS: [Filter, string][] = [['all', 'Toutes'], ['missing', 'Il me manque'], ['have', 'Je l’ai']];
const STATE_LABEL: Record<VariantState, string> = { home: 'dans HOME', hand: 'cochée à la main', missing: 'il me manque' };

/** Compteur des formes (Résumé HOME). */
export function useFormsCount() {
  const { save } = useApp();
  return useMemo(() => {
    const st = variantStates(save);
    return { have: Object.values(st).filter(x => x !== 'missing').length, total: VARIANT_TOTAL };
  }, [save]);
}

export function HomeForms() {
  const { save, act, toast } = useApp();
  const st = useMemo(() => variantStates(save), [save]);
  const unknown = useMemo(() => unknownVariants(save), [save]);
  const [filter, setFilter] = useState<Filter>('all');
  const [q, setQ] = useState('');
  const have = Object.values(st).filter(x => x !== 'missing').length;
  const unknownTotal = Object.values(unknown).reduce((a, b) => a + b, 0);
  const keep = (f: Variant) => filter === 'all' || (filter === 'missing' ? st[f.id] === 'missing' : st[f.id] !== 'missing');
  const nq = normalizeName(q);
  const list = VARIANT_SPECIES
    .filter(sp => !nq || normalizeName(sp.name).includes(nq) || String(sp.n) === nq.replace(/^#?0*/, ''))
    .map(sp => ({ sp, forms: sp.forms.filter(keep) }))
    .filter(x => x.forms.length);
  const counts: Record<Filter, number> = {
    all: VARIANT_TOTAL, have, missing: VARIANT_TOTAL - have
  };

  const tap = (f: Variant) => {
    if (st[f.id] === 'home') { toast(`${variantLabel(f.id)} : un Pokémon de HOME l’a déjà (import)`); return; }
    act(d => `${variantLabel(f.id)} : ${toggleVariant(d, f.id) ? 'cochée' : 'décochée'}`);
  };

  return (
    <section class="forms-view" aria-label="Formes à collectionner">
      <div class="panel forms-head">
        <div>
          <h1 class="h1">Formes</h1>
          <span class="note">{have} / {VARIANT_TOTAL} formes · {VARIANT_SPECIES.length} espèces</span>
        </div>
        <div class="forms-bar" role="progressbar" aria-valuemin={0} aria-valuemax={VARIANT_TOTAL} aria-valuenow={have}>
          <span style={{ width: `${(have / VARIANT_TOTAL) * 100}%` }} />
        </div>
        <p class="note">Les formes qu’on garde en boîte, à côté du Pokédex national (qui ne change pas) : lettres de Zarbi, motifs de Prismillon, couleurs de Flabébé, coupes de Couafarel, tailles de Pitrouille… Sans les différences mâle / femelle ; Charmilly : les 9 crèmes. Pas les formes de combat ni celles qui tiennent à un objet (Arceus, Silvallié, Giratina…).
          {' '}Vert = un Pokémon de HOME a cette forme ; un appui coche ou décoche une forme à la main.</p>
        {unknownTotal > 0 && <p class="note forms-unknown"><Icon name="warn" size={16} /> <span><b>{unknownTotal}</b> Pokémon de HOME de ces espèces ont une forme inconnue (importés avant que l’appli lise la colonne « Forme »). Réimporte tes boîtes HOME (Import → HOME · mes Pokémon) pour les ranger, ou coche ici en attendant.</span></p>}
        <div class="filters" role="group" aria-label="Filtrer">
          {FILTERS.map(([f, label]) => (
            <button type="button" class={'pill' + (filter === f ? ' on' : '')} aria-pressed={filter === f} onClick={() => setFilter(f)}>
              {label} <span class="pill-n">{counts[f]}</span>
            </button>
          ))}
          <label class="search search-inline">
            <Icon name="search" size={18} />
            <span class="sr">Filtrer par espèce</span>
            <input type="search" placeholder="Espèce ou n°" value={q} onInput={e => setQ((e.target as HTMLInputElement).value)} />
          </label>
        </div>
      </div>

      {list.map(({ sp, forms }) => {
        const done = sp.forms.filter(f => st[f.id] !== 'missing').length;
        return (
          <section class="panel forms-box" aria-label={sp.name} key={sp.n}>
            <div class="box-head">
              <span class="h3">{sp.name}</span>
              <span class="note">#{String(sp.n).padStart(3, '0')} · {done} / {sp.forms.length}{unknown[sp.n] ? ` · ${unknown[sp.n]} dans HOME, forme inconnue` : ''}</span>
            </div>
            {VARIANT_TIPS[sp.n] && (
              <details class="forms-how">
                <summary>Comment les avoir</summary>
                <p class="note">{VARIANT_TIPS[sp.n]}{' '}
                  <a href={pokepediaUrl(sp.name)} target="_blank" rel="noopener noreferrer">Source : Poképédia</a></p>
              </details>
            )}
            <div class="htiles forms-tiles">
              {forms.map(f => {
                const s = st[f.id];
                return (
                  <button type="button" key={f.id} class={`htile htile-${s === 'missing' ? 'missing' : 'home'}${s === 'hand' ? ' htile-hand' : ''}`}
                    onClick={() => tap(f)} aria-label={`${variantLabel(f.id)} : ${STATE_LABEL[s]}`} aria-pressed={s !== 'missing'}>
                    <img class="forms-img" src={variantImg(f.id)} alt="" width={64} height={64} loading="lazy" draggable={false} />
                    <span class="htile-name" title={f.fr}>{f.fr}</span>
                    {s !== 'missing' && <span class="htile-mark"><Icon name="check" size={12} stroke={3.4} /></span>}
                  </button>
                );
              })}
            </div>
          </section>
        );
      })}
      {!list.length && <p class="empty">Aucune forme pour ces filtres.</p>}
    </section>
  );
}
