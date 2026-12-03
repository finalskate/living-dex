/* ==========================================================================
 * Dex — grille de cartes (style TCG) + fiche du Pokémon sélectionné.
 * États validés : faisable maintenant = vive + cadre jaune ; je l'ai = atténuée
 * + coche verte ; via GO = silhouette + pointillés ; plus tard = atténuée.
 * ========================================================================== */

import { useMemo } from 'preact/hooks';
import { nameOf, numLabel, type FormKey } from '../home/forms';
import { useApp, type DexFilter } from './ctx';
import { Art, BallMark, Icon, Sparkles, TypeChips, typeVars } from './bits';
import { lg, isShiny, inBoxMap, keptOf } from '../core/save';
import { G } from '../games/current';
import { canBringBack } from '../core/home';
import { boxPlace, cardInfo, cardStatus, matchesQuery, type CardStatus } from './text';
import { Detail } from './Detail';
import type { Row } from '../games/types';

const FILTERS: [DexFilter, string][] = [
  ['all', 'Tout'], ['todo', 'Il me manque'], ['now', 'Faisable maintenant'], ['go', 'Ailleurs'], ['own', 'Je l’ai'], ['shiny', '✨ Shiny']
];
const show = (f: DexFilter, s: CardStatus, shiny: boolean) =>
  f === 'all' || (f === 'todo' && s !== 'own') || (f === 'shiny' ? shiny : f === s);

export function Dex({ embedded }: { embedded?: boolean }) {
  const { plan, ui, setUi, save, desktop } = useApp();
  const showAlola = lg(save).showAlola;

  const cards = useMemo(() => { const box = inBoxMap(save); return plan.rows.map(r => ({ r, s: cardStatus(r, plan, box), sh: isShiny(save, r.key) })); }, [plan, save]);
  const inGroup = (r: Row) => ui.dexGroup === 'all' || (ui.dexGroup === 'alola') === r.alola;
  const base = cards.filter(c => inGroup(c.r) && matchesQuery(c.r, ui.q));
  const counts = Object.fromEntries(FILTERS.map(([f]) => [f, base.filter(c => show(f, c.s, c.sh)).length]));
  const list = base.filter(c => show(ui.dexFilter, c.s, c.sh)).sort((a, b) => a.r.num - b.r.num || Number(a.r.alola) - Number(b.r.alola));

  const selected = ui.mon && plan.rows.some(r => r.key === ui.mon) ? ui.mon : (list.find(c => c.s === 'now') || list[0])?.r.key;

  return (
    <section class="dex" aria-label="Pokédex">
      <div class="dex-head">
        <div>
          {embedded ? <h2 class="h1">Pokédex</h2> : <h1 class="h1">Pokédex</h1>}
          <span class="note">{list.length} Pokémon affiché{list.length > 1 ? 's' : ''}{ui.q && ` · recherche « ${ui.q} »`}</span>
        </div>
        <label class="search search-inline">
          <Icon name="search" size={18} />
          <span class="sr">Filtrer par nom ou numéro</span>
          <input type="search" placeholder="Filtrer : nom ou n°" value={ui.q} onInput={e => setUi({ q: (e.target as HTMLInputElement).value })} />
        </label>
        <div class="filters" role="group" aria-label="Filtrer">
          {FILTERS.map(([f, l]) => [f, f === 'go' ? G.D.away.badge : f === 'own' && G.D.goal === 'dex' ? 'Au Pokédex' : l] as const).map(([f, label]) => (
            <button type="button" class={'pill' + (ui.dexFilter === f ? ' on' : '')} aria-pressed={ui.dexFilter === f}
              onClick={() => setUi({ dexFilter: f })}>{label} <span class="pill-n">{counts[f]}</span></button>
          ))}
          {showAlola && (
            <select class="pill pill-select" value={ui.dexGroup} aria-label="Groupe"
              onChange={e => setUi({ dexGroup: (e.target as HTMLSelectElement).value as any })}>
              <option value="all">{G.D.mainLabel} + {G.D.extra.short}</option><option value="kanto">{G.D.mainLabel}</option><option value="alola">{G.D.extra.short}</option>
            </select>
          )}
        </div>
      </div>

      <ul class="dex-legend" aria-label="Légende des cartes">
        <li><i class="lg-sw lg-now" />Cadre jaune : faisable maintenant</li>
        <li><i class="lg-sw lg-later" />Sans cadre : plus tard (après une étape de l’histoire)</li>
        <li><i class="lg-sw lg-go" />Silhouette : {G.D.game === 'lgpe' ? 'par le Parc GO ou avec un ami' : 'avec un ami (autre version, échange, starter non choisi)'}</li>
        <li><i class="lg-sw lg-own"><Icon name="check" size={10} stroke={3.4} /></i>Coche verte : {G.D.goal === 'dex' ? 'au Pokédex' : 'je l’ai'}</li>
        {desktop && <li><i class="lg-sw lg-sel" />Contour blanc : la carte affichée à droite</li>}
      </ul>

      <div class="dex-body">
        <div class="cards">
          {list.map(({ r, s, sh }) => <Card key={r.key} row={r} status={s} shiny={sh} sel={desktop && r.key === selected} />)}
          {!list.length && <p class="empty">Aucun Pokémon pour ces filtres.</p>}
        </div>
        {desktop && selected && <Detail k={selected} />}
      </div>
    </section>
  );
}

function Card({ row, status, sel, shiny }: { row: Row; status: CardStatus; sel: boolean; shiny: boolean }) {
  const { plan, openMon, save } = useApp();
  const k: FormKey = row.key;
  const inHome = status === 'own' && keptOf(save, k)?.loc === 'home';
  const back = status !== 'own' && G.D.goal !== 'dex' && canBringBack(save, k, G.D.game);
  const info = back ? 'Dans HOME · à ramener' : cardInfo(row, plan, status, boxPlace(k) + (inHome ? ' · dans HOME' : ''));
  const labels: Record<CardStatus, string> = { own: G.D.goal === 'dex' ? 'au Pokédex' : 'je l’ai', now: 'faisable maintenant', go: G.D.game === 'lgpe' ? 'via Pokémon GO' : 'avec un ami', later: 'plus tard' };
  return (
    <button type="button" class={`card card-${status}${shiny ? ' card-shiny' : ''}${sel ? ' sel' : ''}`} style={typeVars(k)} data-mon={k}
      onClick={() => openMon(k, true)} aria-label={`${nameOf(k)}, ${labels[status]}${back ? ', dans HOME, à ramener' : ''}${shiny ? ', chromatique' : ''}`}>
      <div class="card-win">
        <BallMark class="card-ball" />
        <span class="card-num">{numLabel(k)}</span>
        {status === 'own' && <span class="card-check"><Icon name="check" size={15} stroke={3.2} /></span>}
        {shiny && <Sparkles class="card-sparkles" />}
        <Art k={k} size={100} alt="" shiny={shiny} />
      </div>
      {shiny && <i class="card-foil" aria-hidden="true" />}
      <div class="card-plate">
        <span class="card-name">{nameOf(k)}</span>
        <span class="card-types"><TypeChips k={k} /></span>
        <span class="card-info">{info}</span>
      </div>
    </button>
  );
}
