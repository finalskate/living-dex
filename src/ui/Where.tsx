/* ==========================================================================
 * Where — HOME → « Où trouver ce qui me manque ? »
 * --------------------------------------------------------------------------
 * Quel jeu lancer (tes sauvegardes, classées par ce qu'elles peuvent te
 * donner tout de suite), le sauvetage 3DS (Pokémon Bank ferme le 26/02/2027),
 * puis chaque Pokémon absent des boîtes HOME avec ses jeux. Calcul :
 * core/where.ts.
 * ========================================================================== */

import { useMemo, useState } from 'preact/hooks';
import { FORMS, nameOf, numLabel, type FormKey } from '../home/forms';
import { whereToFind, OBTAINABLE, type Offer, type OfferStatus, type WhereEntry, type WhereResult } from '../core/where';
import { BANK_END, GAME_BY_ID, type GameId } from '../core/catalog';
import { setActiveSlot } from '../core/save';
import type { GameView } from '../core/nav';
import { useApp } from './ctx';
import { BoxIcon, Icon } from './bits';
import { HomeDetail, useHome } from './Home';

/** Résultat mémorisé par sauvegarde (le calcul passe par le plan de chaque partie). */
let LAST: { save: unknown; res: WhereResult } | null = null;
export function useWhere(): WhereResult {
  const { save } = useApp();
  return useMemo(() => {
    if (LAST?.save !== save) LAST = { save, res: whereToFind(save) };
    return LAST.res;
  }, [save]);
}

export const OFFER_LABEL: Record<OfferStatus, string> = {
  now: 'Maintenant', later: 'Plus tard', away: 'Avec un ami', fresh: 'Sans partie', special: 'Cas particulier'
};
const OFFER_BADGE: Record<OfferStatus, string> = { now: 'badge-now', later: 'badge-later', away: 'badge-go', fresh: 'badge-game', special: 'badge-game' };

const bankDays = () => Math.ceil((BANK_END - Date.now()) / 864e5);

type Filter = 'all' | 'now' | 'later' | 'fresh' | '3ds' | 'none';
const FILTERS: [Filter, string][] = [['all', 'Tout'], ['now', 'Maintenant'], ['later', 'Plus tard'], ['fresh', 'Jeu sans partie'], ['3ds', 'Seulement 3DS'], ['none', 'Aucun de tes jeux']];
const best = (e: WhereEntry): OfferStatus | null => e.offers.find(o => OBTAINABLE.has(o.status))?.status ?? null;
const keep = (e: WhereEntry, f: Filter) => f === 'all' || (f === '3ds' ? e.only3ds : f === 'none' ? e.none : best(e) === f);

const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/œ/g, 'oe');
const matchQ = (k: FormKey, q: string) => !q || norm(nameOf(k)).includes(norm(q.trim())) || String(FORMS[k]?.n) === q.trim().replace(/^#?0*/, '');

export function WhereView() {
  const { ui, setUi, desktop } = useApp();
  const w = useWhere();
  const [filter, setFilter] = useState<Filter>('all');
  const [q, setQ] = useState('');
  const [limit, setLimit] = useState(60);
  const counts = Object.fromEntries(FILTERS.map(([f]) => [f, w.entries.filter(e => keep(e, f)).length])) as Record<Filter, number>;
  const list = w.entries.filter(e => keep(e, filter) && matchQ(e.key, q));
  const sel = ui.mon && w.byKey[ui.mon] ? ui.mon : list[0]?.key;

  return (
    <section class="where" aria-label="Où trouver ce qui me manque">
      <div class="where-main">
        <div class="where-head">
          <h1 class="h1">Où trouver ce qui me manque</h1>
          <p class="note"><b>{w.entries.length}</b> forme{w.entries.length > 1 ? 's' : ''} absente{w.entries.length > 1 ? 's' : ''} de tes boîtes HOME :
            {' '}<b>{counts.now}</b> faisable{counts.now > 1 ? 's' : ''} maintenant dans une de tes parties, <b>{counts.later}</b> plus tard,
            {' '}<b>{counts.fresh}</b> dans un jeu où tu n’as pas de partie, <b>{counts.none}</b> dans aucun jeu de l’appli.</p>
        </div>

        <PlayTonight w={w} />
        <Rescue w={w} />

        <h2 class="h2">Pokémon par Pokémon</h2>
        <label class="search search-inline">
          <Icon name="search" size={18} />
          <span class="sr">Filtrer par nom ou numéro</span>
          <input type="search" placeholder="Nom ou n°" value={q} onInput={e => { setQ((e.target as HTMLInputElement).value); setLimit(60); }} />
        </label>
        <div class="filters" role="group" aria-label="Filtrer">
          {FILTERS.map(([f, label]) => (
            <button type="button" class={'pill' + (filter === f ? ' on' : '')} aria-pressed={filter === f}
              onClick={() => { setFilter(f); setLimit(60); }}>{label} <span class="pill-n">{counts[f]}</span></button>
          ))}
        </div>
        <div class="where-list">
          {list.slice(0, limit).map(e => <WhereRow e={e} sel={desktop && e.key === sel} onClick={() => setUi({ mon: e.key })} />)}
          {!list.length && <p class="empty">Aucun Pokémon pour ces filtres.</p>}
          {list.length > limit && <button type="button" class="btn btn-ghost" onClick={() => setLimit(l => l + 120)}>Afficher plus ({list.length - limit} de plus)</button>}
        </div>
        <p class="note">D’après les jeux de l’appli et l’avancement noté dans chacune de tes parties. Pokémon GO et les événements ne sont pas comptés ici (voir l’onglet Événements et le filtre « Dans ton GO » du Pokédex).</p>
      </div>
      {desktop && sel && <HomeDetail k={sel} />}
    </section>
  );
}

/** Une ligne : le Pokémon, son meilleur jeu, combien d'autres. */
function WhereRow({ e, sel, onClick }: { e: WhereEntry; sel: boolean; onClick: () => void }) {
  const o = e.offers.find(x => OBTAINABLE.has(x.status)) || e.offers[0];
  const others = e.offers.filter(x => x !== o && OBTAINABLE.has(x.status)).length;
  return (
    <button type="button" class={'where-row' + (sel ? ' sel' : '')} onClick={onClick} aria-label={`${nameOf(e.key)} : où le trouver`}>
      <BoxIcon k={e.key} scale={1} />
      <span class="where-text">
        <b>{nameOf(e.key)} <span class="note">{numLabel(e.key)}</span>
          {e.state === 'seen' && <span class="badge hbadge-seen">plus en boîte</span>}
          {e.inGo && <span class="badge badge-go">dans ton GO</span>}
          {e.only3ds && <span class="badge badge-later">3DS seulement</span>}</b>
        <span class="note">{o ? <><b>{o.name}</b> · {o.text}</> : 'Aucun jeu de l’appli : événement, Pokémon GO ou échange.'}{others > 0 && ` · +${others} autre${others > 1 ? 's' : ''} jeu${others > 1 ? 'x' : ''}`}</span>
      </span>
      {o && <span class={'badge ' + OFFER_BADGE[o.status]}>{OFFER_LABEL[o.status]}</span>}
    </button>
  );
}

/** « Quel jeu lancer ce soir ? » : tes parties, classées. */
function PlayTonight({ w }: { w: WhereResult }) {
  const { act, setGame } = useApp();
  const [all, setAll] = useState(false);
  const useful = w.bySlot.filter(r => r.now.length + r.later.length > 0);
  const days = bankDays();
  const fresh = useMemo(() => {
    const n: Partial<Record<GameId, number>> = {};
    for (const e of w.entries) for (const g of new Set(e.offers.filter(o => o.status === 'fresh').map(o => o.game))) n[g] = (n[g] || 0) + 1;
    return (Object.entries(n) as [GameId, number][]).sort((a, b) => b[1] - a[1]);
  }, [w]);
  const shown = all ? useful : useful.slice(0, 4);
  return (
    <div class="panel where-play">
      <h2 class="h2">Quel jeu lancer ?</h2>
      <p class="note">Tes parties, classées par le nombre de Pokémon absents de HOME qu’elles peuvent te donner <b>tout de suite</b>.</p>
      {shown.map(r => {
        const g = GAME_BY_ID[r.game];
        return (
          <div class="where-game">
            <span class="game-dot" style={{ background: g.color }} />
            <span class="where-text">
              <b>{r.name} {r.platform === '3ds' && days > 0 && <span class="badge badge-later">3DS · {days} j avant la fin de Bank</span>}</b>
              <span class="note"><b>{r.now.length}</b> maintenant · {r.later.length} plus tard{r.unique.length > 0 && <> · dont <b>{r.unique.length}</b> que seul ce jeu peut te donner</>}</span>
              {r.now.length > 0 && <span class="where-icons">{r.now.slice(0, 12).map(k => <BoxIcon k={k} scale={1} />)}{r.now.length > 12 && <span class="note">+{r.now.length - 12}</span>}</span>}
            </span>
            <button type="button" class="btn btn-yellow btn-sm" onClick={() => { act(d => { setActiveSlot(d, r.slot); }, `Tu joues : ${g.short} · ${r.name}`); setGame(r.game as GameView, 'session'); }}>Jouer</button>
          </div>
        );
      })}
      {useful.length > 4 && <button type="button" class="btn btn-ghost btn-sm" onClick={() => setAll(a => !a)}>{all ? 'Moins' : `Les ${useful.length} parties`}</button>}
      {!useful.length && <p class="note">Aucune de tes parties ne peut te donner un Pokémon qui manque : regarde les jeux sans partie ci-dessous.</p>}
      {fresh.length > 0 && <>
        <span class="eyebrow">Jeux sans partie dans l’appli</span>
        <p class="note">Ce qu’une partie (neuve ou déjà commencée, à déclarer) pourrait te donner :</p>
        <div class="chips">{fresh.map(([g, n]) => (
          <button type="button" class="btn btn-ghost btn-sm" onClick={() => setGame(g as GameView, 'session')} title="Déclarer une partie de ce jeu">
            <span class="game-dot" style={{ background: GAME_BY_ID[g].color }} /> {GAME_BY_ID[g].short} <b>{n}</b>{GAME_BY_ID[g].platform === '3ds' ? ' (3DS)' : ''}
          </button>
        ))}</div>
      </>}
    </div>
  );
}

/** Sauvetage 3DS : ce qui est encore sur tes cartouches, ce que seule la 3DS peut donner. */
function Rescue({ w }: { w: WhereResult }) {
  const { save, setUi } = useApp();
  const { sum } = useHome();
  const days = bankDays();
  if (days <= 0) return null;
  const waiting = sum.transferBy.filter(t => t.n > 0 && GAME_BY_ID[t.game]?.platform === '3ds');
  const only = w.entries.filter(e => e.only3ds);
  const has3ds = save.slots.some(x => !x.archived && GAME_BY_ID[x.game]?.platform === '3ds');
  return (
    <div class="panel where-rescue">
      <h2 class="h2">Sauvetage 3DS <span class="badge badge-later">{days} jour{days > 1 ? 's' : ''}</span></h2>
      <p class="note">Pokémon Bank ferme le <b>26 février 2027 à 4 h</b> : ensuite, plus rien ne passe de la 3DS à HOME.</p>
      {waiting.length > 0 && <p class="note"><b>Encore sur tes cartouches :</b> {waiting.map(t => `${t.name} ${t.n}`).join(' · ')}. À transférer en premier.</p>}
      <p class="note">{only.length
        ? <>Pour le Pokédex national de HOME, la 3DS n’est indispensable que pour <b>{only.length}</b> forme{only.length > 1 ? 's' : ''} (hors Pokémon GO et événements) :</>
        : <>Pour le Pokédex national de HOME, tout ce qui te manque se trouve aussi sur Switch (hors événements).</>}</p>
      {only.length > 0 && <div class="icon-row">{only.map(e => (
        <button type="button" class="slot" title={`${nameOf(e.key)} : ${e.offers.filter(o => OBTAINABLE.has(o.status)).map(o => o.name).join(', ')}`} onClick={() => setUi({ mon: e.key })}><BoxIcon k={e.key} scale={1} /></button>
      ))}</div>}
      {!has3ds && <p class="note">Déclare tes parties 3DS (Réglages → Mes sauvegardes) pour voir exactement ce que tes cartouches peuvent donner.</p>}
    </div>
  );
}

/** Fiche HOME : « Où le trouver dans tes jeux ». */
export function WhereOffers({ k }: { k: FormKey }) {
  const w = useWhere();
  const e = w.byKey[k];
  if (!e) return null;
  if (!e.offers.length) return <p class="note">Aucun jeu de l’appli ne le donne : événement, Pokémon GO ou échange.</p>;
  return (
    <ul class="where-offers">
      {e.offers.map((o: Offer) => (
        <li><span class={'badge ' + OFFER_BADGE[o.status]}>{OFFER_LABEL[o.status]}</span> <b>{o.name}</b>{o.platform === '3ds' ? ' (3DS)' : ''} · <span class="note">{o.text}</span></li>
      ))}
    </ul>
  );
}
