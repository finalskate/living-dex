/* ==========================================================================
 * Journal — frise de tes sessions de jeu, tous jeux confondus.
 * --------------------------------------------------------------------------
 * - « Multi-canaux » : chaque ligne porte son jeu (Let's Go, HOME, GO…) ;
 *   le filtre en haut garde un seul jeu (« mono-canal ») ou tous.
 * - Rangée par JOURS DE JEU (pas par jours du calendrier) : les jours sans
 *   jeu sont résumés par un séparateur « 12 jours sans jouer ».
 * - Les captures répétées à la suite sont regroupées (« Rattata ×12 »).
 * - Captures oubliées : ajout avec la date choisie ; chaque ligne peut changer
 *   de jour. Chaque ligne (capture, évolution, échange, départ, transfert,
 *   import…) s'annule ici, une à une (undoEntry).
 * - « Déjà là » (rattrapages sans date) : en gris, hors des comptes du jour.
 * ========================================================================== */

import { useMemo, useState } from 'preact/hooks';
import { keyByName, nameOf, type FormKey } from '../home/forms';
import { G } from '../games/current';
import { canUndo, catchOne, redate, setBall, undoEntry, type LogEntry } from '../core/save';
import { CHANNELS, CHANNEL_BY_ID, type Channel, type GameId } from '../core/games';
import { BALL_BY_ID, ballsFor, type BallId } from '../core/balls';
import { useApp } from './ctx';
import { BoxIcon, Icon } from './bits';

const DAY = 86400000;
/** Jour local AAAA-MM-JJ (le journal se lit en heure locale). */
export const localDay = (iso: string) => {
  const d = new Date(iso);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
const dayDate = (day: string) => new Date(day + 'T12:00:00');

function dayTitle(day: string) {
  const d = dayDate(day);
  const now = new Date();
  const diff = Math.round((dayDate(localDay(now.toISOString())).getTime() - d.getTime()) / DAY);
  if (diff === 0) return 'Aujourd’hui';
  if (diff === 1) return 'Hier';
  return d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: d.getFullYear() === now.getFullYear() ? undefined : 'numeric' });
}

/** Lignes qui ont une date et une Ball modifiables (un Pokémon obtenu). */
const EDITABLE: LogEntry['kind'][] = ['catch', 'gift', 'egg', 'go', 'friend'];
/** Ce qui compte comme « obtenu » ce jour-là (pas les rattrapages sans date). */
export const GOT: LogEntry['kind'][] = ['catch', 'gift', 'egg', 'go', 'friend', 'trade'];
/** Les évolutions comptent à part : le Pokémon était déjà là (par pierre,
 *  niveau, échange, ou lues par un import). */
export const isEvo = (e: LogEntry) => e.kind === 'evolve';
const plural = (n: number, one: string, many = one + 's') => `${n} ${n > 1 ? many : one}`;

interface Group { key: string; game: Channel; kind: LogEntry['kind']; form?: FormKey; entries: LogEntry[] }

/** Regroupe les lignes identiques qui se suivent (même jeu, type, forme). */
function groupEntries(list: LogEntry[]): Group[] {
  const out: Group[] = [];
  for (const e of list) {
    const last = out[out.length - 1];
    const same = last && last.game === e.game && last.kind === e.kind && last.form === e.form && EDITABLE.includes(e.kind);
    if (same) last.entries.push(e);
    else out.push({ key: e.id, game: e.game, kind: e.kind, form: e.form, entries: [e] });
  }
  return out;
}

/** Texte d'une ligne seule (recherche globale). */
export const entryText = (e: LogEntry) => groupText({ key: e.id, game: e.game, kind: e.kind, form: e.form, entries: [e] });
export { dayTitle };

function groupText(g: Group): string {
  const e = g.entries[0];
  const n = g.entries.length;
  const name = e.form ? nameOf(e.form) : '';
  const news = g.entries.filter(x => x.kept).length;
  const tail = news ? (n > 1 ? ` · ${news} nouveau${news > 1 ? 'x' : ''}` : ' · nouveau ✓') : ' · en double';
  switch (g.kind) {
    case 'catch': return `${name}${n > 1 ? ` ×${n}` : ''} capturé${tail}`;
    case 'gift': return `${name}${n > 1 ? ` ×${n}` : ''} reçu en cadeau${tail}`;
    case 'egg': return `${name}${n > 1 ? ` ×${n}` : ''} éclos d’un œuf${tail}`;
    case 'go': return e.game === 'go' || e.game === 'lgpe' ? `${name}${n > 1 ? ` ×${n}` : ''} arrivé du Parc GO${tail}` : `${name}${n > 1 ? ` ×${n}` : ''} reçu d’un ami (échange)${tail}`;
    case 'friend': return `${name}${n > 1 ? ` ×${n}` : ''} reçu (échange, cadeau)${tail}`;
    case 'have': return `${name}${n > 1 ? ` ×${n}` : ''} noté sans date (déjà là)${tail}`;
    case 'gone': return `${nameOf(e.snap?.form || e.form!)} parti (échangé, relâché)`;
    case 'trade': return `Échange : ${nameOf(e.from!)} → ${name}`;
    case 'evolve': return `${nameOf(e.from!)} a évolué en ${name}${(e.tools || e.items)?.length ? ` (${(e.tools || e.items)!.join(', ')})` : ''}${e.kept ? ' · nouveau ✓' : ''}`;
    case 'shiny': return `✨ ${name} chromatique !`;
    case 'milestone': return e.mission ? `Mission faite : ${e.text}` : `Étape : ${e.text}`;
    case 'import': return e.text || 'Import';
    case 'item': return `${e.text}${(e.n || 1) > 1 ? ` ×${e.n}` : ''} ramassée${(e.n || 1) > 1 ? 's' : ''} · dans ton sac`;
    case 'home': return e.text ? e.text : e.n === 1 && e.form ? `${name} transféré dans HOME` : `${e.n} Pokémon transférés dans HOME`;
    case 'event': return `Distribution récupérée : ${e.text}`;
  }
  return '';
}
export const KIND_ICON: Record<LogEntry['kind'], string> = {
  catch: 'plus', gift: 'gift', egg: 'gift', go: 'go', friend: 'trade', have: 'check', gone: 'arrow', trade: 'trade', evolve: 'evolve', shiny: 'sparkle', milestone: 'star', home: 'home', import: 'upload', item: 'evolve', event: 'gift'
};

/**
 * Détail d'un import : les Pokémon ajoutés, retirés et ceux qui ont évolué
 * (tels qu'ils sont maintenant). Sert au journal et à « Dernièrement ».
 */
export function ImportDetail({ e, max }: { e: LogEntry; max?: number }) {
  const { save, openMon } = useApp();
  const byId = new Map(save.specimens.map(x => [x.id, x]));
  const added = (e.specs || []).map(id => byId.get(id)?.form).filter((k): k is FormKey => !!k);
  const removed = (e.undo?.removed || []).map(x => x.form);
  const evolved = (e.undo?.changed || []).map(([id, from]) => [from, byId.get(id)?.form] as const).filter(([, to]) => !!to) as [FormKey, FormKey][];
  const icons = (ks: FormKey[]) => {
    const show = max ? ks.slice(0, max) : ks;
    return <span class="imp-mons">{show.map(k => <button type="button" class="tl-icon" onClick={() => openMon(k)} aria-label={`Fiche de ${nameOf(k)}`} title={nameOf(k)}><BoxIcon k={k} scale={1} /></button>)}
      {ks.length > show.length && <span class="note">+{ks.length - show.length}</span>}</span>;
  };
  if (!added.length && !removed.length && !evolved.length) return <span class="note">Rien n’a changé (ou les Pokémon ont été retirés depuis).</span>;
  return (
    <div class="imp-detail">
      {added.length > 0 && <div class="imp-line"><b class="imp-tag ok">+{added.length}</b>{icons(added)}</div>}
      {removed.length > 0 && <div class="imp-line"><b class="imp-tag bad">−{removed.length}</b>{icons(removed)}</div>}
      {evolved.length > 0 && <div class="imp-line"><b class="imp-tag">évolués</b><span class="note">{evolved.map(([a, b]) => `${nameOf(a)} → ${nameOf(b)}`).join(' · ')}</span></div>}
    </div>
  );
}

export function Journal() {
  const { save, ui, setUi } = useApp();
  const filter = ui.journalGame;
  const [adding, setAdding] = useState(false);

  const used = useMemo(() => new Set(save.log.map(e => e.game)), [save.log]);
  const days = useMemo(() => {
    const list = save.log.filter(e => filter === 'all' || e.game === filter)
      .slice().sort((a, b) => b.at.localeCompare(a.at));
    const map = new Map<string, LogEntry[]>();
    list.forEach(e => { const d = localDay(e.at); (map.get(d) || map.set(d, []).get(d)!).push(e); });
    return [...map.entries()];
  }, [save.log, filter]);

  const shown = save.log.filter(e => filter === 'all' || e.game === filter);
  const catches = shown.filter(e => GOT.includes(e.kind)).length;
  const evos = shown.filter(isEvo).length;
  const news = shown.filter(e => e.kept && e.kind !== 'have').length;
  const lastDay = days[0]?.[0];
  const since = lastDay ? Math.round((dayDate(localDay(new Date().toISOString())).getTime() - dayDate(lastDay).getTime()) / DAY) : null;

  return (
    <div class="journal">
      <div class="panel journal-head">
        <div>
          <h1 class="h1">Journal</h1>
          <p class="note">
            {days.length ? [plural(days.length, 'jour') + ' de jeu', `${catches} Pokémon obtenu${catches > 1 ? 's' : ''}`, evos ? plural(evos, 'évolution') : '', news ? plural(news, 'nouveau', 'nouveaux') + ' au Pokédex' : ''].filter(Boolean).join(' · ') : 'Rien encore : chaque +1, cadeau, évolution ou jalon s’inscrit ici.'}
            {since !== null && since > 0 && ` · dernière session il y a ${since} jour${since > 1 ? 's' : ''}`}
          </p>
        </div>
        <button type="button" id="journal-add" class="btn btn-yellow btn-sm" onClick={() => setAdding(a => !a)}><Icon name="plus" size={16} stroke={3} /> Capture oubliée</button>
      </div>
      <div class="chips journal-filter" role="group" aria-label="Filtrer par jeu">
        <button type="button" class={'chip' + (filter === 'all' ? ' chip-on' : '')} aria-pressed={filter === 'all'} onClick={() => setUi({ journalGame: 'all' })}>Tous les jeux</button>
        {CHANNELS.filter(c => used.has(c.id) || c.ready).map(c => (
          <button type="button" class={'chip' + (filter === c.id ? ' chip-on' : '')} aria-pressed={filter === c.id} onClick={() => setUi({ journalGame: c.id })}>
            <span class="game-dot" style={{ background: c.color }} />{c.short}
          </button>
        ))}
      </div>
      {adding && <AddForgotten onDone={() => setAdding(false)} />}
      <ol class="timeline">
        {days.map(([day, entries], i) => {
          const prev = days[i + 1]?.[0];
          const gap = prev ? Math.round((dayDate(day).getTime() - dayDate(prev).getTime()) / DAY) - 1 : 0;
          return <>
            <DayCard day={day} entries={entries} />
            {gap > 0 && <li class="tl-gap" aria-label={`${gap} jours sans jouer`}><span>{gap === 1 ? '1 jour sans jouer' : `${gap} jours sans jouer`}</span></li>}
          </>;
        })}
      </ol>
    </div>
  );
}

function DayCard({ day, entries }: { day: string; entries: LogEntry[] }) {
  // Lignes du plus récent au plus ancien (comme les jours), regroupées.
  const groups = groupEntries(entries);
  const perGame = new Map<Channel, { n: number; evo: number; news: number; shiny: number; imported: number }>();
  entries.forEach(e => {
    const s = perGame.get(e.game) || { n: 0, evo: 0, news: 0, shiny: 0, imported: 0 };
    if (GOT.includes(e.kind)) s.n++;
    if (isEvo(e)) s.evo++;
    if (e.kind === 'import') s.imported += e.specs?.length || 0;
    if (e.kept && e.kind !== 'have') s.news++;
    if (e.kind === 'shiny') s.shiny++;
    perGame.set(e.game, s);
  });
  return (
    <li class="tl-day">
      <span class="tl-dot" aria-hidden="true" />
      <div class="panel tl-card">
        <div class="tl-head">
          <span class="h3 tl-title">{dayTitle(day)}</span>
          <span class="chips">
            {[...perGame.entries()].map(([g, s]) => (
              <span class="chip chip-static"><span class="game-dot" style={{ background: CHANNEL_BY_ID[g]?.color }} />
                {CHANNEL_BY_ID[g]?.short}{s.n ? ` · ${s.n} obtenu${s.n > 1 ? 's' : ''}` : ''}{s.evo ? ` · ${plural(s.evo, 'évolution')}` : ''}{s.news ? ` · ${s.news} nouveau${s.news > 1 ? 'x' : ''}` : ''}{s.imported ? ` · +${s.imported} par import` : ''}{s.shiny ? ` · ✨${s.shiny}` : ''}
              </span>
            ))}
          </span>
        </div>
        <ul class="tl-list">{groups.map(g => <GroupRow g={g} />)}</ul>
      </div>
    </li>
  );
}

function GroupRow({ g }: { g: Group }) {
  const { act, save, openMon } = useApp();
  const [open, setOpen] = useState(false);
  const editable = EDITABLE.includes(g.kind);
  const isImport = g.kind === 'import';
  const single = g.entries.length === 1 && !editable && canUndo(save, g.entries[0]);
  const shinyIds = new Set(save.log.filter(e => e.kind === 'shiny').map(e => e.spec));
  return (
    <li class={'tl-row kind-' + g.kind} data-log={g.entries.map(e => e.id).join(' ')}>
      <div class="tl-line">
        <span class="game-dot" style={{ background: CHANNEL_BY_ID[g.game]?.color }} title={CHANNEL_BY_ID[g.game]?.name} />
        {g.form ? <button type="button" class="tl-icon" onClick={() => openMon(g.form!)} aria-label={`Fiche de ${nameOf(g.form)}`}><BoxIcon k={g.form} scale={1} /></button>
          : <span class="tl-icon"><Icon name={KIND_ICON[g.kind]} size={18} /></span>}
        <span class="tl-text">{groupText(g)}{g.entries.some(e => shinyIds.has(e.spec)) && g.kind !== 'shiny' ? ' ✨' : ''}</span>
        <span class="tl-time">{new Date(g.entries[0].at).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}</span>
        {single && <button type="button" class="icon-btn tl-more" title="Annuler cette ligne" aria-label={`Annuler : ${groupText(g)}`}
          onClick={() => act(d => undoEntry(d, g.entries[0].id) || 'Impossible : le Pokémon a changé depuis')}><Icon name="undo" size={16} /></button>}
        {(editable || isImport) && <button type="button" class="icon-btn tl-more" aria-expanded={open} aria-label="Détails" onClick={() => setOpen(o => !o)}><Icon name="chevron" size={16} /></button>}
      </div>
      {isImport && <div class="tl-import"><ImportDetail e={g.entries[0]} max={open ? undefined : 14} /></div>}
      {open && editable && (
        <ul class="tl-detail">
          {g.entries.map(e => {
            const sp = save.specimens.find(x => x.id === e.spec);
            return (
              <li>
                <input type="date" value={localDay(e.at)} aria-label="Jour de la capture" max={localDay(new Date().toISOString())}
                  onChange={ev => {
                    const v = (ev.target as HTMLInputElement).value;
                    if (!v) return;
                    const t = new Date(e.at);
                    const at = new Date(`${v}T${String(t.getHours()).padStart(2, '0')}:${String(t.getMinutes()).padStart(2, '0')}:00`).toISOString();
                    act(d => { redate(d, e.id, at); }, `Déplacé au ${dayDate(v).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })}`);
                  }} />
                {sp && <BallSelect value={sp.ball ?? null} onChange={b => act(d => { setBall(d, sp.id, b); }, b ? `${BALL_BY_ID[b].name} notée` : 'Ball retirée')} />}
                {canUndo(save, e)
                  ? <button type="button" class="btn btn-ghost btn-sm" onClick={() => act(d => undoEntry(d, e.id))}><Icon name="undo" size={14} /> Annuler</button>
                  : <span class="note">Pokémon déjà échangé ou parti</span>}
              </li>
            );
          })}
        </ul>
      )}
    </li>
  );
}

export function BallSelect({ value, onChange, label = 'Ball' }: { value: BallId | null; onChange: (b: BallId | null) => void; label?: string }) {
  return (
    <label class="select-wrap ball-select">
      <span class="sr">{label}</span>
      <select value={value || ''} onChange={e => onChange(((e.target as HTMLSelectElement).value || null) as BallId | null)}>
        <option value="">Ball ?</option>
        {ballsFor(G.D.game as GameId).map(b => <option value={b.id}>{b.name}</option>)}
      </select>
    </label>
  );
}

/** Ajouter une capture oubliée, à la date choisie. */
function AddForgotten({ onDone }: { onDone: () => void }) {
  const { act } = useApp();
  const today = localDay(new Date().toISOString());
  const [name, setName] = useState('');
  const [day, setDay] = useState(today);
  const [shiny, setShiny] = useState(false);
  const [ball, setBallState] = useState<BallId | null>(null);
  const key = keyByName(name);
  const valid = !!key && G.E.ALL_KEYS.includes(key);
  function submit(e: Event) {
    e.preventDefault();
    if (!valid) return;
    const now = new Date();
    const at = day === today ? now.toISOString()
      : new Date(`${day}T${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}:00`).toISOString();
    act(d => { const sp = catchOne(d, key!, { at: day === today ? undefined : at, ball, shiny }); return `${nameOf(key!)} ajouté au ${dayTitle(day).toLowerCase()} — ${sp.kept ? 'nouveau ✓' : 'en double'}`; });
    setName(''); setShiny(false);
  }
  return (
    <form class="panel add-forgotten" onSubmit={submit}>
      <span class="eyebrow">Capture oubliée · {G.D.title}</span>
      <div class="add-row">
        <label class="field-inline"><span class="sr">Pokémon</span>
          <input list="lgpe-names" placeholder="Nom du Pokémon" value={name} onInput={e => setName((e.target as HTMLInputElement).value)} autoFocus />
        </label>
        <datalist id="lgpe-names">{G.E.ALL_KEYS.map(k => <option value={nameOf(k)} />)}</datalist>
        <input type="date" value={day} max={today} onChange={e => setDay((e.target as HTMLInputElement).value || today)} aria-label="Jour de la capture" />
        <BallSelect value={ball} onChange={setBallState} />
        <label class="chk"><input type="checkbox" checked={shiny} onChange={e => setShiny((e.target as HTMLInputElement).checked)} /> ✨ Shiny</label>
        <button type="submit" class="btn btn-yellow btn-sm" disabled={!valid}>Ajouter</button>
        <button type="button" class="btn btn-ghost btn-sm" onClick={onDone}>Fermer</button>
      </div>
      {name && !valid && <span class="note">Pas dans le Pokédex de {G.D.title} (vérifie l’orthographe).</span>}
    </form>
  );
}
