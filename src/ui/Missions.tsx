/* ==========================================================================
 * Missions — Toutes les missions du jeu : l'histoire et les secondaires
 * --------------------------------------------------------------------------
 * Principales : cochées d'après l'histoire (la prochaine est ouverte).
 * Z-A avec Méga-Dimension : un onglet de plus pour les missions
 * extradimensionnelles, qui marchent pareil.
 * Secondaires : à cocher ; « Utiles » d'abord (Pokémon qu'il te manque,
 * objets de ton plan). Chaque mission : qui la confie, objectifs,
 * récompenses, et le guide pas à pas s'il y en a un.
 * ========================================================================== */

import { useMemo, useState } from 'preact/hooks';
import { nameOf, type FormKey } from '../home/forms';
import { G } from '../games/current';
import { lg, setMission } from '../core/save';
import { hiddenCatch, onlySpecial, unlockState, whereDlcUrl, whereUrl, mainDone, mainDoneUpTo, missionId, missionNo, missionsOf, missionUse, namesFor, sourceUrl, type Mission, type MissionKind, type MissionUse } from '../games/missions';
import { useApp } from './ctx';
import { Art, Icon } from './bits';
import { GuideButtons } from './Guide';
import { BattleButton, useMissionBattles } from './Battle';

/** Missions du jeu affiché, sans celles d'un DLC que la partie n'a pas. */
const gameMissions = () => missionsOf(G.D.game, G.dlc);

/** Bouton « Missions » (seulement pour les jeux qui en ont). */
export function MissionsButton() {
  const { save, plan } = useApp();
  const [open, setOpen] = useState(false);
  const all = gameMissions();
  if (!all) return null;
  const ms = lg(save).missions || {};
  const done = mainDone(G.D.game, plan.done, ms) + (all.extra.length ? mainDone(G.D.game, plan.done, ms, 'extra') : 0)
    + all.side.filter(m => ms[missionId('side', m.n)]).length;
  return <>
    <button type="button" class="btn btn-ghost btn-sm" onClick={() => setOpen(true)}>
      <Icon name="check" size={16} /> Missions ({done} / {all.main.length + all.extra.length + all.side.length})
    </button>
    {open && <MissionsSheet onClose={() => setOpen(false)} />}
  </>;
}

type Filter = 'useful' | 'now' | 'todo' | 'all';

function MissionsSheet({ onClose }: { onClose: () => void }) {
  const { save, plan } = useApp();
  const all = gameMissions()!;
  const doneSide = lg(save).missions || {};
  /** Fini d'après les étapes de l'histoire (non décochable ici), et en tout (avec les missions cochées à la main). */
  const byStory = { main: mainDoneUpTo(G.D.game, plan.done), extra: mainDoneUpTo(G.D.game, plan.done, 'extra') };
  const upTo = { main: mainDone(G.D.game, plan.done, doneSide), extra: mainDone(G.D.game, plan.done, doneSide, 'extra') };
  const [tab, setTab] = useState<MissionKind>('main');
  const [filter, setFilter] = useState<Filter>('useful');
  const [q, setQ] = useState('');

  /** Ce que chaque mission apporte au living dex (Pokémon manquants, objets du plan). */
  const uses = useMemo(() => {
    const missing = new Set(plan.rows.filter(r => !r.owned).map(r => r.key));
    const items = new Set(plan.rows.filter(r => !r.owned && r.plan).flatMap(r => r.plan!.items));
    const names = namesFor(G.E.ALL_KEYS);
    const out: Record<string, MissionUse> = {};
    (['main', 'extra', 'side'] as MissionKind[]).forEach(k => all[k].forEach(m => { const id = missionId(k, m.n); out[id] = missionUse(m, { missing, items, names, hidden: hiddenCatch(G.D.game, id), special: k => onlySpecial(G.E.SOURCES[k] || []) }); }));
    return out;
  }, [plan, all]);
  const isUseful = (id: string) => uses[id].forms.length + uses[id].items.length > 0;

  const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  const match = (m: Mission) => !q || norm(`${missionNo(m)} ${m.title} ${m.giver} ${m.where || ''} ${m.desc} ${m.objectives.join(' ')} ${m.rewards.map(r => r.text).join(' ')}`).includes(norm(q));
  /** Disponible d'après l'histoire : oui, non, ou on ne sait pas (autre condition). */
  const ctx = { mainDone: upTo.main, extraDone: upTo.extra, sideDone: (n: number) => !!doneSide[missionId('side', n)], milestone: (id: string) => plan.done.has(id) };
  const avail = (m: Mission) => unlockState(G.D.game, m.unlock, ctx, m.where);
  const rank = (m: Mission) => doneSide[missionId('side', m.n)] ? 3 : avail(m) === true ? 0 : avail(m) === null ? 1 : 2;
  const side = all.side
    .filter(m => match(m) && (filter === 'all' || (!doneSide[missionId('side', m.n)] && (filter === 'todo' || (filter === 'now' ? avail(m) === true : isUseful(missionId('side', m.n)))))))
    .sort((a, b) => rank(a) - rank(b) || a.n - b.n);
  const nowN = all.side.filter(m => !doneSide[missionId('side', m.n)] && avail(m) === true).length;
  const usefulN = all.side.filter(m => !doneSide[missionId('side', m.n)] && isUseful(missionId('side', m.n))).length;
  const sideDone = all.side.filter(m => doneSide[missionId('side', m.n)]).length;
  const story = tab === 'side' ? null : tab;

  return (
    <div class="sheet-backdrop" onClick={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div class="sheet sheet-wide missions-sheet" role="dialog" aria-label="Missions">
        <div class="sheet-head"><span class="h2">Missions · {G.D.title}</span>
          <button type="button" class="icon-btn" onClick={onClose} aria-label="Fermer"><Icon name="close" /></button></div>
        <div class="chips" role="tablist">
          <button type="button" role="tab" aria-selected={tab === 'main'} class={'chip' + (tab === 'main' ? ' chip-on' : '')} onClick={() => setTab('main')}>Histoire · {upTo.main} / {all.main.length}</button>
          {all.extra.length > 0 && <button type="button" role="tab" aria-selected={tab === 'extra'} class={'chip' + (tab === 'extra' ? ' chip-on' : '')} onClick={() => setTab('extra')}>Extra Illumis · {upTo.extra} / {all.extra.length}</button>}
          <button type="button" role="tab" aria-selected={tab === 'side'} class={'chip' + (tab === 'side' ? ' chip-on' : '')} onClick={() => setTab('side')}>Secondaires · {sideDone} / {all.side.length}</button>
        </div>

        {story ? <>
          <p class="note">{story === 'extra'
            ? 'Les missions extradimensionnelles de Méga-Dimension. Elles se cochent avec les étapes du DLC ; entre deux, coche la dernière finie : celles d’avant comptent aussi.'
            : 'Elles se cochent avec les étapes de l’histoire. Entre deux étapes, coche la dernière mission finie : celles d’avant comptent aussi.'}</p>
          <ol class="plain-list mission-list">
            {all[story].map(m => <MissionRow m={m} kind={story} done={m.n <= upTo[story]} locked={m.n <= byStory[story]} current={m.n === upTo[story] + 1} use={uses[missionId(story, m.n)]} />)}
          </ol>
        </> : <>
          <div class="mission-tools">
            <div class="chips">
              <button type="button" class={'chip' + (filter === 'useful' ? ' chip-on' : '')} onClick={() => setFilter('useful')}>Utiles pour ton living dex · {usefulN}</button>
              <button type="button" class={'chip' + (filter === 'now' ? ' chip-on' : '')} onClick={() => setFilter('now')}>Disponibles maintenant · {nowN}</button>
              <button type="button" class={'chip' + (filter === 'todo' ? ' chip-on' : '')} onClick={() => setFilter('todo')}>À faire · {all.side.length - sideDone}</button>
              <button type="button" class={'chip' + (filter === 'all' ? ' chip-on' : '')} onClick={() => setFilter('all')}>Toutes</button>
            </div>
            <input class="input" type="search" placeholder="Chercher : n°, Pokémon, objet, personnage…" value={q} onInput={e => setQ((e.target as HTMLInputElement).value)} />
          </div>
          {filter === 'useful' && <p class="note">Celles qui te rapportent un objet de ton plan, ou un Pokémon qu’il te manque (en récompense, ou à attraper pour la faire).</p>}
          <ol class="plain-list mission-list">
            {side.map(m => <MissionRow m={m} kind="side" done={!!doneSide[missionId('side', m.n)]} avail={avail(m)} use={uses[missionId('side', m.n)]} />)}
          </ol>
          {!side.length && <p class="note">{q ? 'Aucune mission ne correspond.' : filter === 'useful' ? 'Plus aucune mission utile à faire ✓' : 'Toutes faites ✓'}</p>}
        </>}
        {tab === 'side' && G.D.game === 'pla' && <p class="note">Une mission débloquée n’apparaît pas encore (surtout à Rusti-Cité) ? Fais une sortie de capture et reviens au village : elle sera là.</p>}
        <p class="note">Missions : <a href={sourceUrl(G.D.game)} target="_blank" rel="noopener">Poképédia</a>{whereUrl(G.D.game) && <> ; {G.D.game === 'pla' ? 'où et quand' : 'quand'} apparaît chaque mission secondaire : <a href={whereUrl(G.D.game)} target="_blank" rel="noopener">Pokébip</a>{whereDlcUrl(G.D.game) && all.side.some(m => m.dlc) && <> (<a href={whereDlcUrl(G.D.game)} target="_blank" rel="noopener">DLC</a>)</>}</>}.</p>
      </div>
    </div>
  );
}

const KIND_LABEL: Record<MissionKind, string> = { main: 'Mission', extra: 'Mission extradimensionnelle', side: 'Mission secondaire' };

function MissionRow({ m, kind, done, locked, current, avail, use }: { m: Mission; kind: MissionKind; done: boolean; locked?: boolean; current?: boolean; avail?: boolean | null; use: MissionUse }) {
  const { act, openMon } = useApp();
  const id = missionId(kind, m.n);
  const [open, setOpen] = useState(!!current);
  const label = `${KIND_LABEL[kind]} ${missionNo(m)} : ${m.title}`;
  // Principale décochée : elle et celles d'après (cochées à la main) ne sont plus faites.
  const toggle = () => act(d => {
    const pre = missionId(kind, 0).slice(0, -1);
    if (kind !== 'side' && done) Object.keys(lg(d).missions || {}).filter(k => new RegExp(`^${pre}\\d+$`).test(k) && Number(k.slice(1)) >= m.n).forEach(k => setMission(d, k, false, ''));
    else setMission(d, id, !done, label);
  }, done ? `${label} décochée` : `${label} faite ✓`);
  const usefulItems = new Set(use.items);
  const fights = useMissionBattles(id);
  // Lieu : Pokébip y met déjà la personne (Arceus), Poképédia non (Z-A).
  const where = m.where && (m.giver && m.giver !== '???' && !m.where.includes(m.giver) ? `${m.where} (${m.giver})` : m.where);
  return (
    <li class={'mission' + (done ? ' is-done' : '') + (current ? ' is-current' : '')}>
      <div class="mission-head">
        {kind === 'side' || !locked
          ? <input type="checkbox" checked={done} onChange={toggle} aria-label={`${label} : faite`} />
          : <span class={'mission-state'} title="Cochée par une étape de l’histoire" aria-label="faite (étape de l’histoire)"><Icon name="check" size={16} stroke={3} /></span>}
        <button type="button" class="mission-title" aria-expanded={open} onClick={() => setOpen(o => !o)}>
          <span class="num">{missionNo(m)}</span>
          <b>{m.title}</b>
          {!done && (use.forms.length > 0 || use.items.length > 0) && <span class="badge badge-now">utile</span>}
          <Icon name="chevron" size={14} />
        </button>
      </div>
      {kind === 'side' && !done && where && (
        <div class="mission-where">
          <Icon name="pin" size={14} /><span>{where}</span>
          {avail === true ? <span class="badge badge-own">disponible</span>
            : avail === false ? <span class="badge badge-later">plus tard{m.unlock && m.unlock !== '-' ? ` : ${m.unlock}` : ' : zone pas encore ouverte'}</span>
            : m.unlock ? <span class="note">· {m.unlock}</span> : null}
        </div>
      )}
      {!done && (use.forms.length > 0 || use.items.length > 0) && (
        <div class="mission-use">
          {use.forms.map((k: FormKey) => <button type="button" class="chip" onClick={() => openMon(k)}><Art k={k} size={24} /> {nameOf(k)}</button>)}
          {use.items.map(it => <span class="chip">{it}</span>)}
        </div>
      )}
      {open && (
        <div class="mission-body">
          {m.giver && m.giver !== '???' && !(kind === 'side' && where) && <span class="note">Confiée par {m.giver}</span>}
          {kind === 'side' && m.unlock && <span class="note">Apparaît : {m.unlock === '-' ? 'sans condition, dès que la zone est ouverte' : m.unlock}</span>}
          <p class="mission-desc">{m.desc}</p>
          {m.objectives.length > 0 && <ol class="mission-steps">{m.objectives.map(o => <li>{o}</li>)}</ol>}
          {m.rewards.length > 0 && (
            <div class="mission-rewards"><span class="eyebrow">Récompenses</span>
              {m.rewards.map(r => <span class={'chip' + (r.links.some(l => usefulItems.has(l)) ? ' chip-on' : '')}>{r.text}</span>)}
            </div>
          )}
          <GuideButtons missions={[id]} items={use.items} forms={use.forms} />
          {fights.length > 0 && <div><BattleButton battles={fights} /></div>}
        </div>
      )}
    </li>
  );
}
