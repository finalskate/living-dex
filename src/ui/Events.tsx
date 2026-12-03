/* ==========================================================================
 * Events — Distributions, codes et événements (jeux, HOME, Pokémon GO)
 * --------------------------------------------------------------------------
 * « Utiles pour moi » d'abord : un cadeau qui apporte un Pokémon qui te manque
 * dans HOME. Puis tout le reste, en cours / bientôt fini / à venir.
 * Hors ligne : la dernière liste reçue (avec sa date).
 * ========================================================================== */

import { useEffect, useMemo, useState } from 'preact/hooks';
import { FORMS, nameOf } from '../home/forms';
import { formOfMon, isUseful, loadEvents, phaseOf, refreshEvents, usefulMons, whenText, frDate, type EventsFile, type GameEvent } from '../core/events';
import { setEventGot } from '../core/save';
import { CHANNELS, type Channel } from '../core/games';
import { useApp } from './ctx';
import { useHome } from './Home';
import { BoxIcon, Icon } from './bits';

const FILTERS: [NonNullable<ReturnType<typeof useApp>['ui']['eventsFilter']>, string][] = [
  ['useful', 'Utiles pour moi'], ['games', 'Jeux & HOME'], ['go', 'Pokémon GO'], ['all', 'Tout']
];
const PHASES: [ReturnType<typeof phaseOf>, string][] = [['soon-over', 'Bientôt fini'], ['now', 'En cours'], ['upcoming', 'À venir']];

const norm = (t: string) => ` ${t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()} `;
/** Canal du journal d'une distribution : le jeu de l'appli qu'elle cite (le nom le
 *  plus long l'emporte : « Rouge Feu » avant « Rouge »), sinon HOME. */
function eventChannel(e: GameEvent): Channel {
  if (e.kind === 'home') return 'home';
  const names = e.games.map(norm);
  let best: Channel = 'home', len = 0;
  for (const c of CHANNELS) {
    if (c.id === 'go' || c.id === 'home') continue;
    for (const a of [c.name, ...c.aliases].map(norm)) if (a.length > len && names.some(n => n.includes(a))) { best = c.id; len = a.length; }
  }
  return best;
}

/** Charge la liste une fois par ouverture de l'appli (partagé entre écrans). */
let memo: Promise<{ file: EventsFile | null; from: string }> | null = null;
export function useEvents() {
  const [state, setState] = useState<{ file: EventsFile | null; from: string } | null>(null);
  useEffect(() => { (memo ||= loadEvents()).then(setState); }, []);
  const reload = () => { memo = loadEvents(); return memo.then(setState); };
  return { file: state?.file ?? null, from: state?.from ?? 'loading', reload };
}

/** Nombre de cadeaux utiles en cours (pour le résumé HOME). */
export function useUsefulCount(): number {
  const { save } = useApp();
  const { st } = useHome();
  const { file } = useEvents();
  return useMemo(() => (file?.events || []).filter(e => e.kind !== 'go' && phaseOf(e) !== 'over' && phaseOf(e) !== 'upcoming' && isUseful(e, st, save.eventsGot)).length, [file, st, save.eventsGot]);
}

export function Events() {
  const { ui, setUi, save, toast } = useApp();
  const { st } = useHome();
  const { file, from, reload } = useEvents();
  const [busy, setBusy] = useState(false);
  const f = ui.eventsFilter || 'useful';

  const list = useMemo(() => (file?.events || []).filter(e => {
    if (phaseOf(e) === 'over') return false;
    if (f === 'go') return e.kind === 'go';
    if (f === 'games') return e.kind !== 'go';
    if (f === 'useful') return e.kind !== 'go' ? isUseful(e, st, save.eventsGot) : usefulMons(e, st).length > 0;
    return true;
  }), [file, f, st, save.eventsGot]);
  const counts = useMemo(() => Object.fromEntries(FILTERS.map(([id]) => [id, (file?.events || []).filter(e => phaseOf(e) !== 'over' && (
    id === 'go' ? e.kind === 'go' : id === 'games' ? e.kind !== 'go' : id === 'useful' ? (e.kind !== 'go' ? isUseful(e, st, save.eventsGot) : usefulMons(e, st).length > 0) : true)).length])), [file, st, save.eventsGot]);

  async function refresh() {
    setBusy(true);
    const ok = await refreshEvents();
    await reload();
    setBusy(false);
    toast(ok ? 'Événements mis à jour' : navigator.onLine ? 'Mise à jour impossible ici : liste en ligne relue' : 'Hors ligne : dernière liste gardée');
  }

  const gen = file ? new Date(file.generated) : null;
  const age = gen ? Math.floor((Date.now() - gen.getTime()) / 864e5) : null;
  const failed = file?.sources.filter(s => !s.ok) || [];

  return (
    <div class="events-view">
      <div class="panel events-head">
        <div>
          <h1 class="h1">Événements & codes</h1>
          <p class="note">
            Distributions des jeux et de HOME (Serebii) et événements Pokémon GO (LeekDuck), pour le monde et l’Europe.
            {gen && <> Liste du {frDate(gen.toISOString().slice(0, 10), true)}{age! > 0 && ` (il y a ${age} j)`}{from === 'cache' && ' · hors ligne'}.</>}
          </p>
          {failed.length > 0 && <p class="note warn-txt"><Icon name="warn" size={14} /> {failed.map(s => s.name).join(', ')} : liste de la dernière lecture réussie (ce site refuse parfois les mises à jour automatiques ; ton PC le relit au lancement).</p>}
        </div>
        <button type="button" class="btn btn-ghost btn-sm" disabled={busy} onClick={refresh}><Icon name="undo" size={16} /> {busy ? 'Mise à jour…' : 'Actualiser'}</button>
      </div>

      <div class="filters" role="group" aria-label="Filtrer les événements">
        {FILTERS.map(([id, label]) => (
          <button type="button" class={'pill' + (f === id ? ' on' : '')} aria-pressed={f === id} onClick={() => setUi({ eventsFilter: id })}>
            {label} <span class="pill-n">{counts[id]}</span>
          </button>
        ))}
      </div>

      {from === 'loading' && <p class="empty">Chargement…</p>}
      {from === 'none' && <p class="empty">Pas encore de liste : connecte-toi à internet puis « Actualiser ».</p>}
      {file && !list.length && <p class="empty">{f === 'useful' ? 'Aucun cadeau en cours ne t’apporte un Pokémon manquant. Regarde « Tout » pour le reste.' : 'Rien pour ce filtre.'}</p>}

      {PHASES.map(([ph, label]) => {
        const items = list.filter(e => phaseOf(e) === ph);
        if (!items.length) return null;
        return (
          <section class="events-sec" aria-label={label}>
            <h2 class="h2">{label} <span class="note">{items.length}</span></h2>
            <div class="events-grid">{items.map(e => <EventCard e={e} />)}</div>
          </section>
        );
      })}
      <p class="note">Les codes uniques (cartes, magasins) ne sont pas publics : la fiche dit seulement comment les obtenir. Vérifie toujours sur la page source avant de te déplacer.</p>
    </div>
  );
}

function EventCard({ e }: { e: GameEvent }) {
  const { save, act, openMon, toast } = useApp();
  const { st } = useHome();
  const useful = new Set(usefulMons(e, st));
  const got = save.eventsGot[e.id];
  const ph = phaseOf(e);
  const mons = e.mons.slice(0, 12);
  return (
    <article class={'panel event-card ev-' + e.kind + (got ? ' ev-got' : '') + (useful.size && !got ? ' ev-useful' : '')}>
      <div class="ev-top">
        <span class="ev-games">{e.type ? <span class="badge">{e.type}</span> : null}{e.games.map(g => <span class="badge badge-game">{g}</span>)}</span>
        <span class={'ev-when' + (ph === 'soon-over' ? ' warn-txt' : '')}><Icon name="calendar" size={14} /> {whenText(e)}</span>
      </div>
      <h3 class="h3">{e.title}</h3>
      {mons.length > 0 && (
        <div class="ev-mons">
          {mons.map(m => {
            const k = formOfMon(m);
            if (!FORMS[k]) return null;
            return (
              <button type="button" class={'ev-mon' + (useful.has(k) ? ' missing' : '')} onClick={() => openMon(k)} title={`${nameOf(k)}${m.shiny ? ' (peut être chromatique)' : ''}${useful.has(k) ? ' — il te manque' : ''}`}>
                <BoxIcon k={k} scale={1} />
                <span>{nameOf(k)}{m.shiny && e.kind !== 'go' ? ' ✨' : ''}{m.lvl ? ` N.${m.lvl}` : ''}</span>
              </button>
            );
          })}
          {e.mons.length > mons.length && <span class="note">+{e.mons.length - mons.length}</span>}
        </div>
      )}
      {useful.size > 0 && !got && <p class="ev-why"><Icon name="star" size={14} /> Il te manque {[...useful].map(nameOf).join(', ')} dans HOME</p>}
      {e.note && <p class="note">{e.note}</p>}
      <div class="ev-foot">
        {e.method && <span class="note">{e.method}{e.region === 'europe' ? ' · Europe' : ''}</span>}
        {e.code && <button type="button" class="chip" onClick={() => navigator.clipboard?.writeText(e.code!).then(() => toast(`Code ${e.code} copié`))}><Icon name="copy" size={14} /> {e.code}</button>}
        <a class="chip" href={e.link} target="_blank" rel="noopener noreferrer"><Icon name="link" size={14} /> Détails</a>
        {e.kind !== 'go' && (
          <button type="button" class={'chip' + (got ? ' chip-on' : '')} aria-pressed={!!got}
            onClick={() => act(d => { setEventGot(d, { id: e.id, title: e.title, game: eventChannel(e), form: mons.map(formOfMon).find(k => FORMS[k]) }, !got); }, got ? 'Marqué comme pas récupéré' : 'Récupéré ✓')}>
            <Icon name="check" size={14} stroke={2.6} /> {got ? 'Récupéré' : 'Je l’ai récupéré'}
          </button>
        )}
      </div>
    </article>
  );
}
