/* ==========================================================================
 * Panneaux de « Ma partie » : progression, carte autour, vers l’étape suivante, pas pressé, dernièrement, œufs.
 * Extrait de Session.tsx (« Ma partie »).
 * ========================================================================== */

import { useMemo } from 'preact/hooks';
import { nameOf, type FormKey } from '../home/forms';
import { G } from '../games/current';
import { lg, lgId, catchOne, evolveSpareTo, setMilestone, originGame, inBoxMap, setLater, canUndo, undoEntry, type LogEntry } from '../core/save';
import { type Thread, type ThreadItem } from '../games/thread';
import { ImportDetail, KIND_ICON, dayTitle, entryText, localDay } from './Journal';
import { readyEvolutions, usedItems } from '../games/bag';
import { hasQrScanner } from './QrCodes';
import { MapCanvas, mapOf } from './MapView';
import { RewardBar } from './RewardBar';
import { useApp, type UiPrefs } from './ctx';
import { Art, Icon, Bar, BoxIcon } from './bits';
import { stepText } from './text';
import type { Plan } from '../games/types';
import { rankedZones } from './rankZones';
import { BattleButton, gameBattles, useBattleDone } from './Battle';
import { MissionsButton } from './Missions';
import { WispsButton } from './Wisps';
import { FilItem, FilProps, ItemIcon, itemKey, itemLabel } from './SessionFil';

/* Le jeu affiché (G) : données, moteur, itinéraire. */
const milestoneLabel = (id: string) => G.E.milestoneLabel(id);

/* ----- Ta partie en un coup d'œil ---------------------------------------------- */

/** Progression + les 2 prochaines étapes à cocher + « Toute l'histoire ». */
export function ProgressPanel({ onDone }: { onDone: (id: string) => void }) {
  const { save, plan, act, setUi, openQr } = useApp();
  const g = lg(save);
  const pct = Math.round(100 * plan.stats.owned / plan.stats.total);
  const todo = G.D.MILESTONES.filter(m => m.id !== 'depart' && !plan.done.has(m.id));
  const doneN = G.D.MILESTONES.length - todo.length;
  // Chromatiques de CE jeu (comme le Bilan), pas de toute la collection.
  const shinies = save.specimens.filter(x => x.kept && x.shiny && originGame(save, x) === G.D.game).length;
  const unlocks = (id: string) => plan.captureList.filter(c => c.nextMilestone === id).reduce((n, c) => n + c.count, 0);
  const won = useBattleDone();
  const battles = gameBattles(save).filter(b => !b.rematch && !won(b));
  return (
    <section class="panel progress-mini" aria-label="Progression">
      <div class="panel-head">
        <span class="eyebrow">Ma partie · {G.D.title}</span>
        <button type="button" class="link-btn" onClick={() => setUi({ tab: 'bilan' })}>Bilan →</button>
      </div>
      <div class="pm-big"><span class="h2">{plan.stats.owned} <small>/ {plan.stats.total}</small></span><span class="note">{G.D.game === 'lgpe' ? 'au Pokédex Let’s Go de HOME' : `au Pokédex ${G.D.title}`}</span><b class="pm-pct">{pct} %</b></div>
      <Bar value={plan.stats.owned} total={plan.stats.total} />
      <div class="progress-bars">
        {g.showAlola && plan.stats.alolaTotal > 0 && <div class="pbar"><div><span>{G.D.extra.label}</span><b>{plan.stats.alolaOwned} / {plan.stats.alolaTotal}</b></div>
          <Bar value={plan.stats.alolaOwned} total={plan.stats.alolaTotal} color="var(--alola)" /></div>}
        <RewardBar game={G.D.game} />
        {hasQrScanner() && <button type="button" class="chip qr-open" onClick={() => openQr('scan')}><Icon name="qr" size={16} /> Codes QR · Scanner des Îles, Magearna</button>}
        {shinies > 0 && <span class="note shiny-count">✨ {shinies} chromatique{shinies > 1 ? 's' : ''}</span>}
      </div>

      <span class="eyebrow pm-steps">Prochaines étapes</span>
      {todo.length ? todo.slice(0, 2).map(m => {
        const where = m.where ? G.E.ZONE_BY_ID[m.where] : null;
        const n = unlocks(m.id);
        const fights = battles.filter(b => b.milestone === m.id);
        return <>
          <label class="step-check" data-ms={m.id}>
            <input type="checkbox" checked={false} onChange={() => { act(d => { setMilestone(d, m.id, true, m.label); }, `Étape faite : ${m.label}`); onDone(m.id); }} />
            <span class="step-body"><b>{m.label}</b>
              <span class="note">{[where?.name, n ? `débloque ${n} capture${n > 1 ? 's' : ''}` : m.hint].filter(Boolean).join(' · ')}</span></span>
          </label>
          {fights.length > 0 && <div class="step-battle"><BattleButton battles={fights} /></div>}
        </>;
      }) : <p class="note">Toute l’histoire est faite ✓</p>}
      <button type="button" id="open-story" class="btn btn-ghost btn-sm" onClick={() => setUi({ story: true })}>Toute l’histoire, choix et cadeaux ({doneN} / {G.D.MILESTONES.length})</button>
      <MissionsButton />
      <WispsButton />
    </section>
  );
}

/** Extrait de carte centré sur ta zone et ses voisines + « Si tu bouges ». */
export function AroundPanel({ ranked }: { ranked: ReturnType<typeof rankedZones> }) {
  const { save, plan, act, setUi, ui } = useApp();
  const Z = G.E.ZONE_BY_ID;
  const cur = lg(save).zone;
  const here = Z[cur];
  const mapId = mapOf(here);
  // Voisines à pied, en surf, par un souterrain… (le vol mènerait partout : pas dans l'extrait).
  const near = G.R.neighbors(cur, plan.done).filter(n => n.via !== 'fly');
  const sugg = G.R.suggestNext(cur, ranked.map(r => ({ id: r.z.id, score: r.score })), plan.done, 2);
  const byId = new Map(ranked.map(r => [r.z.id, r]));
  const pick = (id: string) => { if (id !== cur) act(d => { lg(d).zone = id; }, `Tu es ici : ${Z[id].name}`); };
  const view = useMemo(() => {
    const pts = [cur, ...near.map(n => n.id)].map(id => Z[id]).filter(z => z && mapOf(z) === mapId);
    if (!pts.length) return '0 20 1000 830';
    const xs = pts.map(z => z.x), ys = pts.map(z => z.y);
    const pad = 70;
    let w = Math.max(...xs) - Math.min(...xs) + 2 * pad, h = Math.max(...ys) - Math.min(...ys) + 2 * pad;
    w = Math.max(w, 380, h * 1.4);
    h = Math.max(h, w * 0.55);
    const cx = (Math.max(...xs) + Math.min(...xs)) / 2, cy = (Math.max(...ys) + Math.min(...ys)) / 2;
    return `${Math.round(cx - w / 2)} ${Math.round(cy - h / 2)} ${Math.round(w)} ${Math.round(h)}`;
  }, [cur, mapId, near.map(n => n.id).join()]);
  if (!here) return null;
  return (
    <section class="panel around" aria-label="Autour de toi">
      <div class="panel-head">
        <span class="eyebrow">Autour de toi</span>
        <button type="button" class="link-btn" onClick={() => setUi({ tab: 'map', mapZone: null })}>Carte entière →</button>
      </div>
      <div class="mini-map">
        <MapCanvas class="map" viewBox={view} mapId={mapId} zoneId={null} hereId={cur} label="Autour de toi : touche une zone pour y aller"
          visible={id => ui.mapLocked || plan.done.has(Z[id].req)} onPick={pick} tripSteps={sugg[0]?.route.steps || []} />
      </div>
      <span class="note">Touche une zone pour y aller · en pointillés : le trajet conseillé.</span>
      {sugg.length > 0 && <>
        <span class="eyebrow">Si tu bouges</span>
        <ul class="zone-list">
          {sugg.map((s, i) => {
            const r = byId.get(s.id)!;
            return (
              <li><button type="button" class={'zone-item' + (i === 0 ? ' first' : '')} onClick={() => pick(s.id)}>
                <Icon name={i === 0 ? 'star' : 'pin'} size={18} />
                <span class="zone-name">{r.z.name}<small class="zone-dist">{r.n.open.slice(0, 3).map(x => x.name).join(', ') || 'cadeaux, échanges'} · {G.R.routeSummary(s.route)}</small></span>
                <span class="zone-count">{r.useful}</span>
              </button></li>
            );
          })}
        </ul>
      </>}
    </section>
  );
}

/**
 * Vers l'étape d'histoire suivante : chaque zone du trajet, dans l'ordre, avec
 * ce qu'il y a à y faire (numéroté à la suite d'« ici »), puis l'étape et ce
 * qu'elle débloque sur place, puis un aperçu de l'étape d'après.
 */
export function WayPanel({ thread, ...p }: { thread: Thread } & FilProps) {
  const { save, act } = useApp();
  const way = thread.way;
  if (!way) return null;
  const cur = lg(save).zone;
  const Z = G.E.ZONE_BY_ID;
  const where = way.where ? Z[way.where] : null;
  const atTarget = where?.id === cur;
  const go = (id: string) => act(d => { lg(d).zone = id; }, `Tu es ici : ${Z[id].name}`);
  const route = way.route;
  return (
    <section class="panel next-step" aria-label="Vers l’étape suivante">
      <div class="ns-top">
        <div class="ns-body">
          <span class="eyebrow">{atTarget ? 'L’étape suivante se fait ici' : 'Vers l’étape suivante'}</span>
          <span class="h2">{where && !atTarget ? `${where.name}` : way.milestone.label}</span>
          {where && !atTarget && <span class="note milestone-where"><Icon name="pin" size={14} /> {route ? G.R.routeSummary(route, 5) : 'trajet inconnu'}
            {route && !route.ok ? ` · il manque : ${route.missing.map(m => m.text).join(', ')}` : ''}</span>}
        </div>
        {where && !atTarget && <div class="ns-actions"><button type="button" class="btn btn-ghost btn-sm" onClick={() => go(where.id)}>J’y vais</button></div>}
      </div>
      {way.stops.map(s => {
        const z = Z[s.zone];
        const isHere = s.zone === cur;
        return (
          <div class="fil-stop" key={s.zone || 'step'}>
            {z && !isHere && (
              <div class="leg">
                <span class="leg-name">{s.target ? <Icon name="pin" size={14} /> : null}{z.name}</span>
                <button type="button" class="link-btn" onClick={() => go(s.zone)}>J’y suis</button>
              </div>
            )}
            <div class="targets">{s.items.map(it => <FilItem key={itemKey(it)} it={it} compact={!isHere && it.kind !== 'story'} {...p} />)}</div>
          </div>
        );
      })}
      {thread.then && (
        <div class="fil-then">
          <span class="eyebrow">Ensuite</span>
          <span><b>{thread.then.milestone.label}</b><span class="note">{thread.then.milestone.where && Z[thread.then.milestone.where] ? ` · ${Z[thread.then.milestone.where].name}` : ''}{thread.then.milestone.hint ? ` · ${thread.then.milestone.hint}` : ''}</span></span>
          {thread.then.unlocks > 0 && <span class="badge badge-later">+{thread.then.unlocks}</span>}
        </div>
      )}
    </section>
  );
}

/** « Pas pressé » : évolutions sans objet, en attente d'objet, échange puis évolution, captures plus tard. */
export function LaterPanel({ evo, snoozed }: { evo: ReturnType<typeof readyEvolutions>; snoozed: ThreadItem[] }) {
  const { plan, act, openMon } = useApp();
  const later: Record<string, { key: FormKey; count: number }[]> = {};
  plan.captureList.filter(c => !c.open.length && c.nextMilestone).forEach(c => {
    (later[c.nextMilestone!] = later[c.nextMilestone!] || []).push({ key: c.key, count: c.count });
  });
  const laterIds = Object.keys(later).sort((a, b) => G.E.MILESTONE_INDEX[a] - G.E.MILESTONE_INDEX[b]);
  const n = evo.noItem.length + evo.waiting.length + evo.viaTrade.length;
  if (!n && !laterIds.length && !snoozed.length) return null;
  const evoRow = (e: Plan['evolveNow'][number], done?: boolean, extra?: string) => (
    <li key={e.target} class="evo-row">
      <button type="button" class="evo-mons link" onClick={() => openMon(e.target)} aria-label={`Fiche de ${nameOf(e.target)}`}><Art k={e.from} size={40} /><Icon name="arrow" size={16} /><Art k={e.target} size={40} /></button>
      <span class="evo-text">{e.steps.map(stepText).join(', puis ')}{extra && <span class="note"> · {extra}</span>}</span>
      {done && <button type="button" class="btn btn-ghost btn-sm" onClick={() => act(d => { evolveSpareTo(d, e.from, e.target, e.steps.map(st => st.to), usedItems(e.steps)); }, `${nameOf(e.target)} ✓`)}>Fait</button>}
    </li>
  );
  const parts = [
    snoozed.length ? `${snoozed.length} mis de côté` : '',
    evo.noItem.length ? `${evo.noItem.length} par niveau` : '',
    evo.waiting.length ? `${evo.waiting.length} en attente d’objet` : '',
    evo.viaTrade.length ? `${evo.viaTrade.length} échange${evo.viaTrade.length > 1 ? 's' : ''} puis évolution` : '',
    laterIds.length ? `${laterIds.length} étape${laterIds.length > 1 ? 's' : ''} à venir` : ''
  ].filter(Boolean);
  return (
    <details class="panel later-panel">
      <summary><span class="eyebrow">Pas pressé</span><span class="note">{parts.join(' · ')}</span><Icon name="chevron" size={16} /></summary>
      {snoozed.length > 0 && <><span class="h4">Mis de côté (« Pas maintenant ») · ils reviennent après ta prochaine étape d’histoire</span>
        <div class="chips">{snoozed.map(it => (
          <button type="button" class="chip" title="Remettre sur le fil" onClick={() => act(d => { setLater(d, it.id, null); }, `${itemLabel(it)} remis sur le fil`)}>
            {it.key ? <BoxIcon k={it.key} scale={1} /> : it.bag ? <ItemIcon item={it.bag.item} size={16} /> : null}
            {itemLabel(it)}{it.zone && G.E.ZONE_BY_ID[it.zone] ? <span class="note"> · {G.E.ZONE_BY_ID[it.zone].name}</span> : null} <Icon name="undo" size={14} />
          </button>
        ))}</div></>}
      {evo.noItem.length > 0 && <><span class="h4">Évolutions sans objet (niveau, affection…) · tu as le double</span><ul class="plain-list">{evo.noItem.map(e => evoRow(e, true))}</ul></>}
      {evo.waiting.length > 0 && <><span class="h4">En attente d’un objet (voir le sac)</span><ul class="plain-list">{evo.waiting.map(e => evoRow(e, false, `il faut : ${e.items.join(', ')}`))}</ul></>}
      {evo.viaTrade.length > 0 && <><span class="h4">Échange puis évolution · tu as le Pokémon à donner</span><ul class="plain-list">{evo.viaTrade.map(e => evoRow(e, true))}</ul></>}
      {laterIds.map(m => (
        <div key={m} class="later">
          <span class="h4">Après « {milestoneLabel(m)} » <span class="note">· {later[m].reduce((k, c) => k + c.count, 0)} capture(s)</span></span>
          <div class="chips">{later[m].map(c => <button type="button" class="chip" onClick={() => openMon(c.key)}>{nameOf(c.key)}{c.count > 1 && <b> ×{c.count}</b>}</button>)}</div>
        </div>
      ))}
    </details>
  );
}

/** Les derniers événements de cette partie (journal), annulables. */
export function RecentPanel() {
  const { save, act, setUi, openMon } = useApp();
  const slot = lgId(save);
  const mine = (e: LogEntry) => (e.game === G.D.game || (G.D.game === 'lgpe' && e.game === 'go')) && (!e.slot || e.slot === slot) && e.kind !== 'have';
  const list = save.log.filter(mine).slice().sort((a, b) => b.at.localeCompare(a.at)).slice(0, 6);
  const today = localDay(new Date().toISOString());
  const when = (iso: string) => localDay(iso) === today
    ? new Date(iso).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })
    : dayTitle(localDay(iso)).replace(/ \d{4}$/, '');
  return (
    <section class="panel recent" aria-label="Dernièrement">
      <div class="panel-head">
        <span class="eyebrow">Dernièrement</span>
        <button type="button" class="link-btn" onClick={() => setUi({ tab: 'journal', journalGame: G.D.game as UiPrefs['journalGame'] })}>Tout le journal →</button>
      </div>
      {list.length ? (
        <ul class="plain-list recent-list">
          {list.map(e => (
            <li class={'recent-row kind-' + e.kind}>
              {e.form ? <button type="button" class="tl-icon" onClick={() => openMon(e.form!)} aria-label={`Fiche de ${nameOf(e.form)}`}><BoxIcon k={e.form} scale={1} /></button>
                : e.kind === 'item' ? <span class="tl-icon"><ItemIcon item={e.text!} size={20} /></span>
                : <span class="tl-icon"><Icon name={KIND_ICON[e.kind]} size={18} /></span>}
              <span class="recent-text">{entryText(e)}{e.kind === 'import' && <ImportDetail e={e} max={8} />}</span>
              <span class="tl-time">{when(e.at)}</span>
              {canUndo(save, e) && e.kind !== 'milestone'
                ? <button type="button" class="icon-btn tl-more" title="Annuler" aria-label={`Annuler : ${entryText(e)}`} onClick={() => act(d => undoEntry(d, e.id) || 'Impossible : le Pokémon a changé depuis')}><Icon name="undo" size={16} /></button>
                : <span class="tl-more" />}
            </li>
          ))}
        </ul>
      ) : <p class="note">Rien encore : chaque capture, évolution, objet ou étape s’inscrit ici.</p>}
    </section>
  );
}

/** Œufs à faire pondre à la Pension (Rouge Feu…), avec « +1 éclos ». */
export function EggsPanel() {
  const { plan, save, act, openMon } = useApp();
  const br = G.D.breeding;
  const list = Object.entries(plan.eggTodo).sort((a, b) => Number(a[0]) - Number(b[0]));
  if (!br || !list.length) return null;
  const open = plan.done.has(br.req);
  const box = inBoxMap(save);
  return (
    <details class="panel eggs" open={open && lg(save).zone === br.zone}>
      <summary><span class="eyebrow">Œufs · {br.where}</span><span class="note">{list.reduce((n, [, e]) => n + e.count, 0)} à faire éclore</span></summary>
      {!open && <p class="note"><Icon name="lock" size={13} /> Plus tard : {milestoneLabel(br.req)}</p>}
      <ul class="plain-list">
        {list.map(([k, e]) => {
          const parent = G.E.eggParentIn(k, box);
          const others = [...new Set(e.for.filter(f => f !== k))];
          return (
            <li key={k} class="evo-row">
              <button type="button" class="evo-mons link" onClick={() => openMon(k)}><Art k={k} size={40} /></button>
              <span class="evo-text"><b>{nameOf(k)}{e.count > 1 ? ` ×${e.count}` : ''}</b>
                <span class="note">{[e.for.includes(k) ? 'à garder' : '', ...others.map(f => `pour ${nameOf(f)}`)].filter(Boolean).join(' + ')}
                  {parent ? '' : ` · il te faut d’abord un parent de la famille`}</span></span>
              {open && parent && <button type="button" class="btn btn-yellow btn-sm" onClick={() => act(d => { catchOne(d, k, { kind: 'egg' }); }, `${nameOf(k)} éclos ✓`)}>+1 éclos</button>}
            </li>
          );
        })}
      </ul>
    </details>
  );
}
