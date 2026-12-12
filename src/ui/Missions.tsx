/* ==========================================================================
 * Missions — Toutes les missions du jeu : l'histoire et les secondaires
 * --------------------------------------------------------------------------
 * Principales : cochées d'après l'histoire (la prochaine est ouverte).
 * Secondaires : à cocher ; « Utiles » d'abord (Pokémon qu'il te manque,
 * objets de ton plan). Chaque mission : qui la confie, objectifs,
 * récompenses, et le guide pas à pas s'il y en a un.
 * ========================================================================== */

import { useMemo, useState } from 'preact/hooks';
import { nameOf, type FormKey } from '../home/forms';
import { G } from '../games/current';
import { lg, setMission } from '../core/save';
import { hiddenCatch, onlySpecial, mainDoneUpTo, missionId, missionsOf, missionUse, namesFor, sourceUrl, MISSION_SOURCE, type Mission, type MissionKind, type MissionUse } from '../games/missions';
import { useApp } from './ctx';
import { Art, Icon } from './bits';
import { GuideButtons } from './Guide';
import { BattleButton, useMissionBattles } from './Battle';

/** Bouton « Missions » (seulement pour les jeux qui en ont). */
export function MissionsButton() {
  const { save, plan } = useApp();
  const [open, setOpen] = useState(false);
  const all = missionsOf(G.D.game);
  if (!all) return null;
  const done = mainDoneUpTo(G.D.game, plan.done) + Object.keys(lg(save).missions || {}).length;
  return <>
    <button type="button" class="btn btn-ghost btn-sm" onClick={() => setOpen(true)}>
      <Icon name="check" size={16} /> Missions ({done} / {all.main.length + all.side.length})
    </button>
    {open && <MissionsSheet onClose={() => setOpen(false)} />}
  </>;
}

type Filter = 'useful' | 'todo' | 'all';

function MissionsSheet({ onClose }: { onClose: () => void }) {
  const { save, plan } = useApp();
  const all = missionsOf(G.D.game)!;
  const doneSide = lg(save).missions || {};
  const upTo = mainDoneUpTo(G.D.game, plan.done);
  const [tab, setTab] = useState<MissionKind>('main');
  const [filter, setFilter] = useState<Filter>('useful');
  const [q, setQ] = useState('');

  /** Ce que chaque mission apporte au living dex (Pokémon manquants, objets du plan). */
  const uses = useMemo(() => {
    const missing = new Set(plan.rows.filter(r => !r.owned).map(r => r.key));
    const items = new Set(plan.rows.filter(r => !r.owned && r.plan).flatMap(r => r.plan!.items));
    const names = namesFor(G.E.ALL_KEYS);
    const out: Record<string, MissionUse> = {};
    (['main', 'side'] as MissionKind[]).forEach(k => all[k].forEach(m => { const id = missionId(k, m.n); out[id] = missionUse(m, { missing, items, names, hidden: hiddenCatch(G.D.game, id), special: k => onlySpecial(G.E.SOURCES[k] || []) }); }));
    return out;
  }, [plan, all]);
  const isUseful = (id: string) => uses[id].forms.length + uses[id].items.length > 0;

  const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  const match = (m: Mission) => !q || norm(`${m.n} ${m.title} ${m.giver} ${m.desc} ${m.objectives.join(' ')} ${m.rewards.map(r => r.text).join(' ')}`).includes(norm(q));
  const side = all.side.filter(m => match(m) && (filter === 'all' || (!doneSide[missionId('side', m.n)] && (filter === 'todo' || isUseful(missionId('side', m.n))))));
  const usefulN = all.side.filter(m => !doneSide[missionId('side', m.n)] && isUseful(missionId('side', m.n))).length;
  const sideDone = Object.keys(doneSide).length;

  return (
    <div class="sheet-backdrop" onClick={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div class="sheet sheet-wide missions-sheet" role="dialog" aria-label="Missions">
        <div class="sheet-head"><span class="h2">Missions · {G.D.title}</span>
          <button type="button" class="icon-btn" onClick={onClose} aria-label="Fermer"><Icon name="close" /></button></div>
        <div class="chips" role="tablist">
          <button type="button" role="tab" aria-selected={tab === 'main'} class={'chip' + (tab === 'main' ? ' chip-on' : '')} onClick={() => setTab('main')}>Histoire · {upTo} / {all.main.length}</button>
          <button type="button" role="tab" aria-selected={tab === 'side'} class={'chip' + (tab === 'side' ? ' chip-on' : '')} onClick={() => setTab('side')}>Secondaires · {sideDone} / {all.side.length}</button>
        </div>

        {tab === 'main' ? <>
          <p class="note">Elles se cochent toutes seules quand tu coches les étapes de l’histoire (Ma partie → Prochaines étapes).</p>
          <ol class="plain-list mission-list">
            {all.main.map(m => <MissionRow m={m} kind="main" done={m.n <= upTo} current={m.n === upTo + 1} use={uses[missionId('main', m.n)]} />)}
          </ol>
        </> : <>
          <div class="mission-tools">
            <div class="chips">
              <button type="button" class={'chip' + (filter === 'useful' ? ' chip-on' : '')} onClick={() => setFilter('useful')}>Utiles pour ton living dex · {usefulN}</button>
              <button type="button" class={'chip' + (filter === 'todo' ? ' chip-on' : '')} onClick={() => setFilter('todo')}>À faire · {all.side.length - sideDone}</button>
              <button type="button" class={'chip' + (filter === 'all' ? ' chip-on' : '')} onClick={() => setFilter('all')}>Toutes</button>
            </div>
            <input class="input" type="search" placeholder="Chercher : n°, Pokémon, objet, personnage…" value={q} onInput={e => setQ((e.target as HTMLInputElement).value)} />
          </div>
          {filter === 'useful' && <p class="note">Celles qui te rapportent un objet de ton plan, ou un Pokémon qu’il te manque (en récompense, ou à attraper pour la faire).</p>}
          <ol class="plain-list mission-list">
            {side.map(m => <MissionRow m={m} kind="side" done={!!doneSide[missionId('side', m.n)]} use={uses[missionId('side', m.n)]} />)}
          </ol>
          {!side.length && <p class="note">{q ? 'Aucune mission ne correspond.' : filter === 'useful' ? 'Plus aucune mission utile à faire ✓' : 'Toutes faites ✓'}</p>}
        </>}
        <p class="note">Missions : <a href={sourceUrl(G.D.game)} target="_blank" rel="noopener">{MISSION_SOURCE}</a>. Le jeu ne dit pas toujours où une mission secondaire apparaît : cherche la personne qui la confie (point d’exclamation sur la carte).</p>
      </div>
    </div>
  );
}

function MissionRow({ m, kind, done, current, use }: { m: Mission; kind: MissionKind; done: boolean; current?: boolean; use: MissionUse }) {
  const { act, openMon } = useApp();
  const id = missionId(kind, m.n);
  const [open, setOpen] = useState(!!current);
  const label = `${kind === 'main' ? 'Mission' : 'Mission secondaire'} ${m.n} : ${m.title}`;
  const toggle = () => act(d => { setMission(d, id, !done, label); }, done ? `${label} décochée` : `${label} faite ✓`);
  const usefulItems = new Set(use.items);
  const fights = useMissionBattles(id);
  return (
    <li class={'mission' + (done ? ' is-done' : '') + (current ? ' is-current' : '')}>
      <div class="mission-head">
        {kind === 'side'
          ? <input type="checkbox" checked={done} onChange={toggle} aria-label={`${label} : faite`} />
          : <span class={'mission-state'} aria-label={done ? 'faite' : current ? 'en cours' : 'à venir'}>{done ? <Icon name="check" size={16} stroke={3} /> : current ? '▶' : ''}</span>}
        <button type="button" class="mission-title" aria-expanded={open} onClick={() => setOpen(o => !o)}>
          <span class="num">{m.n}</span>
          <b>{m.title}</b>
          {!done && (use.forms.length > 0 || use.items.length > 0) && <span class="badge badge-now">utile</span>}
          <Icon name="chevron" size={14} />
        </button>
      </div>
      {!done && (use.forms.length > 0 || use.items.length > 0) && (
        <div class="mission-use">
          {use.forms.map((k: FormKey) => <button type="button" class="chip" onClick={() => openMon(k)}><Art k={k} size={24} /> {nameOf(k)}</button>)}
          {use.items.map(it => <span class="chip">{it}</span>)}
        </div>
      )}
      {open && (
        <div class="mission-body">
          {m.giver && m.giver !== '???' && <span class="note">Confiée par {m.giver}</span>}
          <p class="mission-desc">{m.desc}</p>
          <ol class="mission-steps">{m.objectives.map(o => <li>{o}</li>)}</ol>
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
