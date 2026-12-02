/* ==========================================================================
 * Choisir sa zone : zones conseillées, zones voisines, après une étape cochée.
 * Extrait de Session.tsx (« Ma partie »).
 * ========================================================================== */

import { G } from '../games/current';
import { lg } from '../core/save';
import { useApp } from './ctx';
import { Art, Icon, BoxIcon, Empty } from './bits';
import { nextMilestone, rankedZones } from './rankZones';

/* Le jeu affiché (G) : données, moteur, itinéraire. */
const milestoneLabel = (id: string) => G.E.milestoneLabel(id);
const findRoute: typeof G.R.findRoute = (a, b, c) => G.R.findRoute(a, b, c);

/** Zone vide (ou fermée) : les 3 zones les plus rentables, prêtes à choisir. */
export function BestZones({ ranked, current, reason }: { ranked: ReturnType<typeof rankedZones>; current: string; reason: string }) {
  const { act, plan } = useApp();
  const best = ranked.filter(r => r.z.id !== current).slice(0, 3);
  const hops = (id: string) => findRoute(current, id, plan.done)?.steps.length ?? 0;
  if (!best.length) return <Empty>{reason} Rien d’autre d’accessible pour l’instant : avance dans l’histoire !</Empty>;
  return (
    <div class="best-zones">
      <p class="note">{reason} Les meilleures zones maintenant :</p>
      {best.map((r, i) => (
        <div class="best-zone">
          <span class="best-rank">{i + 1}</span>
          <div class="best-body">
            <span class="h3">{r.z.name}</span>
            <span class="note">{r.useful} capture{r.useful > 1 ? 's' : ''} utile{r.useful > 1 ? 's' : ''} · à {hops(r.z.id)} étape{hops(r.z.id) > 1 ? 's' : ''} · {r.n.open.slice(0, 4).map(x => x.name).join(', ')}</span>
          </div>
          <span class="best-mons">{r.n.open.slice(0, 3).map(x => <Art k={x.key} size={40} alt="" />)}</span>
          <button type="button" class="btn btn-yellow btn-sm" onClick={() => act(d => { lg(d).zone = r.z.id; }, `Tu es ici : ${r.z.name}`)}>J’y vais</button>
        </div>
      ))}
    </div>
  );
}

/**
 * Choix de la zone. Avec `milestone` : affiché juste après avoir validé un
 * jalon — d'abord les zones qu'il vient d'ouvrir, puis les plus rentables.
 */
export function ZonePicker({ onClose, ranked, milestone }: { onClose: () => void; ranked: ReturnType<typeof rankedZones>; milestone?: string }) {
  const { act, save, setUi, plan } = useApp();
  const pick = (id: string) => { act(d => { lg(d).zone = id; }, `Tu es ici : ${G.E.ZONE_BY_ID[id].name}`); onClose(); };
  const fresh = milestone ? ranked.filter(r => r.z.req === milestone) : [];
  const freshEmpty = milestone ? G.D.ZONES.filter(z => z.req === milestone && !fresh.some(r => r.z.id === z.id)) : [];
  const others = ranked.filter(r => !fresh.some(f => f.z.id === r.z.id));
  const rest = G.D.ZONES.filter(z => !ranked.some(r => r.z.id === z.id));
  const cur = lg(save).zone;
  const curName = G.E.ZONE_BY_ID[cur]?.name ?? '';
  const byId = new Map(ranked.map(r => [r.z.id, r]));
  const hops = (id: string) => findRoute(cur, id, plan.done)?.steps.length ?? 0;
  const item = (r: ReturnType<typeof rankedZones>[number], isNew = false) => (
    <li key={r.z.id}><button type="button" class={'zone-item' + (cur === r.z.id ? ' sel' : '')} onClick={() => pick(r.z.id)}>
      <span class="zone-name">{r.z.name}{isNew && <span class="badge badge-now zone-new">nouveau</span>}
        {cur !== r.z.id && <small class="zone-dist">à {hops(r.z.id)} étape{hops(r.z.id) > 1 ? 's' : ''}</small>}</span>
      <span class="zone-mons">{r.n.open.slice(0, 5).map(x => <BoxIcon k={x.key} scale={1} />)}</span>
      <span class="zone-count">{r.useful}</span>
    </button></li>
  );
  return (
    <div class="sheet-backdrop" onClick={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div class="sheet" role="dialog" aria-label={milestone ? 'Jalon validé' : 'Changer de zone'}>
        <div class="sheet-head"><span class="h2">{milestone ? 'Bravo ! Où vas-tu maintenant ?' : 'Où vas-tu ?'}</span>
          <button type="button" class="icon-btn" onClick={onClose} aria-label="Fermer"><Icon name="close" /></button></div>
        {milestone && <p class="note"><b>{milestoneLabel(milestone)}</b> : {fresh.length || freshEmpty.length ? 'voici ce que ça ouvre.' : 'pas de nouvelle zone, mais des captures ont pu se débloquer ailleurs.'}</p>}
        {(fresh.length > 0 || freshEmpty.length > 0) && <>
          <span class="eyebrow">Nouvelles zones</span>
          <ul class="zone-list">
            {fresh.map(r => item(r, true))}
            {freshEmpty.map(z => <li key={z.id}><button type="button" class="zone-item muted" onClick={() => pick(z.id)}><span class="zone-name">{z.name}</span><span class="note">rien d’utile</span></button></li>)}
          </ul>
        </>}
        <NextMoves cur={cur} ranked={ranked} onPick={pick} />
        {!milestone && <Around cur={cur} curName={curName} byId={byId} onPick={pick} />}
        {milestone ? <span class="eyebrow">Les plus rentables</span> : <span class="eyebrow">Toutes les zones accessibles, de la plus rentable à la moins rentable</span>}
        <ul class="zone-list">{(milestone ? others.slice(0, 4) : others).map(r => item(r))}</ul>
        {!milestone && (
          <details>
            <summary class="note">Autres zones ({rest.length})</summary>
            <ul class="zone-list">
              {rest.map(z => <li key={z.id}><button type="button" class="zone-item muted" onClick={() => pick(z.id)}><span class="zone-name">{z.name}</span></button></li>)}
            </ul>
          </details>
        )}
        <div class="sheet-foot">
          {milestone && <button type="button" class="btn btn-ghost" onClick={onClose}>Je reste ici</button>}
          <button type="button" class="btn btn-ghost" onClick={() => { onClose(); setUi({ tab: 'map' }); }}><Icon name="map" /> Voir la carte</button>
        </div>
      </div>
    </div>
  );
}

/**
 * Suite conseillée : la zone la plus judicieuse (intérêt ÷ distance depuis
 * là où tu es) + l'étape d'histoire suivante, avec le trajet.
 */
export function NextMoves({ cur, ranked, onPick }: { cur: string; ranked: ReturnType<typeof rankedZones>; onPick: (id: string) => void }) {
  const { plan } = useApp();
  const next = nextMilestone(plan);
  const story = next?.m.where && next.m.where !== cur ? next.m.where : null;
  // La zone de l'histoire a sa propre carte : pas en double dans « Sinon ».
  const sugg = G.R.suggestNext(cur, ranked.map(r => ({ id: r.z.id, score: r.score })), plan.done, 3)
    .filter((s, i) => i === 0 || s.id !== story).slice(0, 2);
  const storyRoute = story ? findRoute(cur, story, plan.done) : null;
  if (!sugg.length && !story) return null;
  const byId = new Map(ranked.map(r => [r.z.id, r]));
  return (
    <div class="next-moves">
      <span class="eyebrow">Suite conseillée depuis {G.E.ZONE_BY_ID[cur]?.name}</span>
      {sugg.map((s, i) => {
        const r = byId.get(s.id)!;
        return (
          <button type="button" class={'next-move' + (i === 0 ? ' first' : '')} onClick={() => onPick(s.id)}>
            <Icon name={i === 0 ? 'star' : 'pin'} size={18} />
            <span class="next-move-body">
              <span class="h3">{i === 0 ? 'Le plus judicieux : ' : 'Sinon : '}{r.z.name}{s.then.length > 0 && <small class="then"> puis {s.then.map(t => G.E.ZONE_BY_ID[t].name).join(', ')}</small>}</span>
              <span class="note">{r.useful} utile{r.useful > 1 ? 's' : ''} ({r.n.open.slice(0, 3).map(x => x.name).join(', ') || 'cadeaux, échanges'}) · {G.R.routeSummary(s.route)}{s.onWay.length > 0 ? ` · en chemin : ${s.onWay.map(o => `${G.E.ZONE_BY_ID[o].name} (${byId.get(o)?.useful ?? 0})`).join(', ')}` : ''}</span>
            </span>
            <span class="zone-mons">{r.n.open.slice(0, 3).map(x => <BoxIcon k={x.key} scale={1} />)}</span>
          </button>
        );
      })}
      {story && next && (
        <button type="button" class="next-move story" onClick={() => onPick(story)}>
          <Icon name="evolve" size={18} />
          <span class="next-move-body">
            <span class="h3">Pour avancer : {G.E.ZONE_BY_ID[story].name}</span>
            <span class="note">{next.m.label}{next.unlocks ? ` · débloque ${next.unlocks} capture${next.unlocks > 1 ? 's' : ''}` : ''}{storyRoute ? ` · ${G.R.routeSummary(storyRoute)}` : ''}
              {storyRoute && !storyRoute.ok ? ` · il manque : ${storyRoute.missing.map(m => m.text).join(', ')}` : ''}</span>
          </span>
        </button>
      )}
    </div>
  );
}

/** Zones reliées directement à la zone actuelle (routes, grottes, surf…). */
export function Around({ cur, curName, byId, onPick }: { cur: string; curName: string; byId: Map<string, ReturnType<typeof rankedZones>[number]>; onPick: (id: string) => void }) {
  const { plan } = useApp();
  const list = G.R.neighbors(cur, plan.done).sort((a, b) => Number(b.open) - Number(a.open) || (byId.get(b.id)?.useful ?? 0) - (byId.get(a.id)?.useful ?? 0));
  if (!list.length) return null;
  const VIA: Record<string, string> = { surf: 'en surfant', tunnel: 'par le souterrain', bridge: 'par le pont', descente: 'par les Grands Souterrains', train: 'en train', walk: '' };
  return (
    <>
      <span class="eyebrow">Autour de {curName}</span>
      <ul class="zone-list around">
        {list.map(n => {
          const r = byId.get(n.id);
          const z = G.E.ZONE_BY_ID[n.id];
          const how = [VIA[n.via], n.note].filter(Boolean).join(' · ');
          return (
            <li key={n.id}><button type="button" class={'zone-item' + (n.open ? '' : ' muted')} onClick={() => onPick(n.id)}>
              <span class="zone-name">{z.name}
                {n.open ? (how && <small class="zone-dist">{how}</small>)
                  : <small class="zone-dist"><Icon name="lock" size={12} /> {n.missing.map(m => m.text).join(', ')}</small>}</span>
              {r && n.open && <span class="zone-mons">{r.n.open.slice(0, 4).map(x => <BoxIcon k={x.key} scale={1} />)}</span>}
              {n.open ? <span class={'zone-count' + (r ? '' : ' zero')}>{r?.useful ?? 0}</span> : null}
            </button></li>
          );
        })}
      </ul>
    </>
  );
}
