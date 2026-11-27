/* ==========================================================================
 * Home — Pokémon HOME traité comme un « jeu » du sélecteur
 * --------------------------------------------------------------------------
 * Résumé (maquette HOME-Mobile) : Pokédex national enregistré, les 3 écarts
 * à combler, le Pokédex de chaque jeu vu depuis HOME.
 * Transferts : ce qui est gardé dans un jeu mais pas encore dans HOME.
 * Pokédex national : toutes les formes, filtres, saisie rapide (un appui =
 * change l'état) pour noter une collection HOME déjà existante.
 * Boîtes : le national rangé en boîtes de 30.
 * ========================================================================== */

import { useMemo } from 'preact/hooks';
import { FORMS, TYPE_LABEL, nameOf, numLabel, typesOf, type FormKey } from '../home/forms';
import {
  HOME_STATE_LABEL, NATIONAL_KEYS, genOf, homeStates, homeSummary, nationalBoxes, type HomeState, type HomeSummary
} from '../core/home';
import { bringBack, homeAdd, homeCycle, homeRemove, homeSetSeen, keptOf, markShiny, sendToHome } from '../core/save';
import { UPCOMING } from '../core/games';
import { ALL_KEYS } from '../games/lgpe/engine';
import { useApp } from './ctx';
import { Art, BallMark, BoxIcon, Icon, Sparkles, TypeChips, typeVars } from './bits';
import { cardStatus } from './text';
import { Boxes } from './Boxes';

const LGPE = new Set(ALL_KEYS);
const LGPE_LABEL = { own: 'gardé', now: 'faisable maintenant', go: 'via Pokémon GO', later: 'plus tard' } as const;

export function useHome() {
  const { save } = useApp();
  return useMemo(() => {
    const st = homeStates(save);
    return { st, sum: homeSummary(save, st) };
  }, [save]);
}

/** Barre verte (en boîte) + jaune (enregistré, plus en boîte). */
export function HomeBar({ sum }: { sum: HomeSummary }) {
  const pc = (n: number) => `${(100 * n / sum.total).toFixed(2)}%`;
  return (
    <span class="home-bar" aria-hidden="true">
      <i class="hb-home" style={{ width: pc(sum.counts.home) }} />
      <i class="hb-seen" style={{ width: pc(sum.counts.seen) }} />
    </span>
  );
}
export function HomeLegend({ sum }: { sum: HomeSummary }) {
  return (
    <span class="home-legend">
      <span><i class="dot-home" />{sum.counts.home} enregistrés et présents dans tes boîtes HOME</span>
      <span><i class="dot-seen" />{sum.counts.seen} enregistrés mais absents des boîtes</span>
    </span>
  );
}

/* ----- Résumé ------------------------------------------------------------------ */
export function HomeSummaryView() {
  const { setUi, desktop } = useApp();
  const { sum } = useHome();
  const transferText = sum.transferBy.filter(t => t.n).map(t => `${t.name} : ${t.n} gardé${t.n > 1 ? 's' : ''}, pas encore dans HOME`).join(' · ');
  const nothingNoted = sum.counts.home + sum.counts.seen === 0;

  return (
    <div class="home-view">
      {desktop && (
        <div class="panel home-hero">
          <span class="eyebrow">Pokédex national</span>
          <span class="home-big">{sum.registered} <small>/ {sum.total}</small></span>
          <HomeBar sum={sum} />
          <HomeLegend sum={sum} />
        </div>
      )}

      <div class="home-cols">
        <section class="home-col" aria-label="Écarts à combler">
          <h2 class="h2">Écarts à combler</h2>
          <GapCard icon="trade" tone="blue" title={`${sum.counts.transfer} à transférer depuis tes jeux`}
            sub={transferText || 'Rien en attente : tout ce que tu gardes est déjà dans HOME.'} onClick={() => setUi({ tab: 'transfers' })} />
          <GapCard icon="boxes" tone="yellow" title={`${sum.counts.seen} vus dans HOME, plus en boîte`}
            sub="Évolués, échangés ou renvoyés dans un jeu" onClick={() => setUi({ tab: 'hdex', homeFilter: 'seen' })} />
          <GapCard icon="search" tone="grey" title={`${sum.counts.missing} jamais enregistrés`}
            sub="À obtenir dans un jeu (ou par échange)" onClick={() => setUi({ tab: 'hdex', homeFilter: 'missing' })} />
          {nothingNoted && (
            <div class="panel home-onboard">
              <span class="h4">Tu as déjà des Pokémon dans HOME ?</span>
              <p class="note">Note-les une fois en <b>saisie rapide</b> : un appui sur une case = dans HOME, un 2e = enregistré mais plus en boîte, un 3e = manquant.</p>
              <button type="button" class="btn btn-yellow btn-sm" onClick={() => setUi({ tab: 'hboxes', homeQuick: true })}>Commencer la saisie</button>
            </div>
          )}
          <div class="banner">
            <Icon name="warn" />
            <span>Let’s Go ↔ HOME marche dans les deux sens. <b>Rouge Feu → HOME sera à sens unique</b> : ne transfère pas un Pokémon dont tu as encore besoin dans le jeu (évolution, Pokédex du jeu).</span>
          </div>
        </section>

        <section class="home-col" aria-label="Pokédex de HOME par jeu">
          <h2 class="h2">Pokédex de HOME par jeu</h2>
          <div class="panel home-games">
            {sum.perGame.map(g => (
              <button type="button" class="hg-row" onClick={() => setUi({ tab: 'transfers' })}>
                <span class="hg-line"><span>{g.name}</span><span>{g.inHome} / {g.total}</span></span>
                <span class="bar"><span style={{ width: `${Math.round(100 * g.inHome / g.total)}%` }} /></span>
              </button>
            ))}
            {UPCOMING.map(u => (
              <div class="hg-row">
                <span class="hg-line"><span>{u.name}</span><span class="note">à venir</span></span>
                <span class="bar" />
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}

function GapCard({ icon, tone, title, sub, onClick }: { icon: string; tone: string; title: string; sub: string; onClick: () => void }) {
  return (
    <button type="button" class="gap-card" onClick={onClick}>
      <span class={'gap-ic gap-' + tone}><Icon name={icon} size={22} /></span>
      <span class="gap-text"><b>{title}</b><span class="note">{sub}</span></span>
      <Icon name="right" size={18} stroke={2.4} />
    </button>
  );
}

/* ----- Transferts ------------------------------------------------------------------ */
export function TransfersView() {
  const { openMon } = useApp();
  const { st } = useHome();
  const seen = NATIONAL_KEYS.filter(k => st[k] === 'seen');
  return (
    <div class="transfers">
      <Boxes title="Transferts depuis Let’s Go" />
      {seen.length > 0 && (
        <div class="panel">
          <h2 class="h2">Enregistrés dans HOME, plus en boîte ({seen.length})</h2>
          <p class="note">Tu les as eus, mais ils ne sont plus dans tes boîtes HOME. Pour le living dex, il en faut un de nouveau.</p>
          <div class="icon-row">
            {seen.map(k => <button type="button" class="slot slot-seen" onClick={() => openMon(k)} title={nameOf(k)}><BoxIcon k={k} scale={1} /></button>)}
          </div>
        </div>
      )}
    </div>
  );
}

/* ----- Pokédex national ----------------------------------------------------------- */
const FILTERS: [HomeState | 'all', string][] = [['all', 'Tout'], ['home', 'Dans HOME'], ['transfer', 'À transférer'], ['seen', 'Plus en boîte'], ['missing', 'Manquants']];
const GENS: [string, string][] = [['all', 'Toutes les générations'], ...Array.from({ length: 9 }, (_, i) => [String(i + 1), `Génération ${i + 1}`] as [string, string]), ['forms', 'Formes régionales']];

const matchQ = (k: FormKey, q: string) => {
  if (!q) return true;
  const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/œ/g, 'oe');
  const nq = norm(q.trim());
  return norm(nameOf(k)).includes(nq) || String(FORMS[k]?.n) === nq.replace(/^#?0*/, '');
};

function QuickToggle() {
  const { ui, setUi } = useApp();
  return <>
    <button type="button" class={'pill' + (ui.homeQuick ? ' on' : '')} aria-pressed={ui.homeQuick} onClick={() => setUi({ homeQuick: !ui.homeQuick })}>
      <Icon name="check" size={16} stroke={2.6} /> Saisie rapide
    </button>
    {ui.homeQuick && <p class="note quick-note">Saisie rapide : un appui = <b>dans HOME</b>, encore = <b>plus en boîte</b>, encore = <b>manquant</b>. « Annuler » dans la bulle en bas défait le dernier appui.</p>}
  </>;
}

/** Un appui sur une case : fiche, ou changement d'état en saisie rapide. */
function useTap() {
  const { ui, act, openMon } = useApp();
  return (k: FormKey) => ui.homeQuick
    ? act(d => `${nameOf(k)} : ${HOME_STATE_LABEL[homeCycle(d, k)].toLowerCase()}`)
    : openMon(k);
}

export function HomeDex() {
  const { ui, setUi, desktop } = useApp();
  const { st } = useHome();
  const tap = useTap();
  const base = NATIONAL_KEYS.filter(k => (ui.homeGen === 'all' || genOf(k) === ui.homeGen) && matchQ(k, ui.q));
  const counts = Object.fromEntries(FILTERS.map(([f]) => [f, f === 'all' ? base.length : base.filter(k => st[k] === f).length]));
  const list = ui.homeFilter === 'all' ? base : base.filter(k => st[k] === ui.homeFilter);
  const selected = ui.mon || list[0];

  return (
    <section class="dex hdex" aria-label="Pokédex national">
      <div class="dex-head">
        <div>
          <h1 class="h1">Pokédex national</h1>
          <span class="note">{list.length} forme{list.length > 1 ? 's' : ''} affichée{list.length > 1 ? 's' : ''}{ui.q && ` · « ${ui.q} »`}</span>
        </div>
        <label class="search search-inline">
          <Icon name="search" size={18} />
          <span class="sr">Filtrer par nom ou numéro</span>
          <input type="search" placeholder="Nom ou n°" value={ui.q} onInput={e => setUi({ q: (e.target as HTMLInputElement).value })} />
        </label>
        <div class="filters" role="group" aria-label="Filtrer">
          {FILTERS.map(([f, label]) => (
            <button type="button" class={'pill' + (ui.homeFilter === f ? ' on' : '')} aria-pressed={ui.homeFilter === f}
              onClick={() => setUi({ homeFilter: f })}>{label} <span class="pill-n">{counts[f]}</span></button>
          ))}
          <select class="pill pill-select" value={String(ui.homeGen)} aria-label="Génération"
            onChange={e => { const v = (e.target as HTMLSelectElement).value; setUi({ homeGen: v === 'all' || v === 'forms' ? v : Number(v) }); }}>
            {GENS.map(([v, l]) => <option value={v}>{l}</option>)}
          </select>
          <QuickToggle />
        </div>
      </div>
      <div class="dex-body">
        <div class="htiles">
          {list.map(k => (
            <button type="button" key={k} class={`htile htile-${st[k]}${desktop && k === selected && !ui.homeQuick ? ' sel' : ''}`} onClick={() => tap(k)}
              aria-label={`${nameOf(k)} : ${HOME_STATE_LABEL[st[k]]}`}>
              <BoxIcon k={k} scale={2} />
              <span class="htile-num">{numLabel(k)}</span>
              <span class="htile-name">{nameOf(k)}</span>
              {st[k] === 'home' && <span class="htile-mark"><Icon name="check" size={12} stroke={3.4} /></span>}
            </button>
          ))}
          {!list.length && <p class="empty">Aucun Pokémon pour ces filtres.</p>}
        </div>
        {desktop && selected && <HomeDetail k={selected} />}
      </div>
    </section>
  );
}

/* ----- Boîtes nationales ---------------------------------------------------------- */
export function HomeBoxes() {
  const { desktop } = useApp();
  const { st, sum } = useHome();
  const tap = useTap();
  const boxes = useMemo(() => nationalBoxes(), []);
  return (
    <div class="boxes-view">
      <div class="panel boxes-summary">
        <div>
          <h1 class="h1">Boîtes HOME</h1>
          <p class="note">Tout le Pokédex national, 30 par boîte dans l’ordre (les formes régionales à la fin). Range HOME pareil pour voir les trous d’un coup d’œil.</p>
        </div>
        <div class="legend">
          <span><i class="slot-home" /> dans HOME <b>{sum.counts.home}</b></span>
          <span><i class="slot-lgpe" /> à transférer <b>{sum.counts.transfer}</b></span>
          <span><i class="slot-seen" /> plus en boîte <b>{sum.counts.seen}</b></span>
          <span><i class="slot-missing" /> manquant <b>{sum.counts.missing}</b></span>
        </div>
        <div class="filters"><QuickToggle /></div>
      </div>
      <div class="boxes">
        {boxes.map((box, bi) => {
          const done = box.filter(k => st[k] === 'home').length;
          const forms = box[0].includes('-');
          return (
            <section class="panel box" aria-label={`Boîte ${bi + 1}`}>
              <div class="box-head">
                <span class="h3">Boîte {bi + 1}</span>
                <span class="note">{forms ? 'Formes régionales' : `n° ${String(FORMS[box[0]].n).padStart(3, '0')} à ${String(FORMS[box[box.length - 1]].n).padStart(3, '0')}`} · {done} / {box.length}</span>
              </div>
              <div class="box-grid">
                {Array.from({ length: 30 }, (_, i) => box[i]).map(k => k
                  ? <button type="button" class={'slot slot-' + (st[k] === 'transfer' ? 'lgpe' : st[k])} onClick={() => tap(k)}
                      title={`${numLabel(k)} ${nameOf(k)} · ${HOME_STATE_LABEL[st[k]]}`} aria-label={`${nameOf(k)} : ${HOME_STATE_LABEL[st[k]]}`}>
                      <BoxIcon k={k} scale={desktop ? 2 : 1} />
                    </button>
                  : <span class="slot slot-empty" />)}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}

/* ----- Fiche HOME ------------------------------------------------------------------ */
export function HomeDetail({ k, onClose }: { k: FormKey; onClose?: () => void }) {
  const { save, plan, act, setGame, openMon } = useApp();
  const { st } = useHome();
  const s = st[k];
  const kept = keptOf(save, k);
  const row = LGPE.has(k) ? plan.rows.find(r => r.key === k) : undefined;
  const name = nameOf(k);
  const gen = genOf(k);

  return (
    <aside class={'detail' + (kept?.shiny ? ' is-shiny' : '')} style={typeVars(k)} aria-label={`Fiche de ${name}`}>
      <div class="detail-band">
        <BallMark class="detail-ball" />
        {kept?.shiny && <Sparkles class="detail-sparkles" />}
        <Art k={k} size={190} shiny={kept?.shiny} />
        {onClose && <button type="button" class="icon-btn detail-close" onClick={onClose} aria-label="Fermer"><Icon name="close" /></button>}
      </div>
      <div class="detail-body">
        <div class="detail-title">
          <span class="num">{numLabel(k)} · {gen === 'forms' ? 'forme régionale' : `génération ${gen}`}</span>
          <h3 class="h1">{name}</h3>
          <div class="chips">
            <TypeChips k={k} dark />
            <span class={'badge hbadge-' + s}>{HOME_STATE_LABEL[s]}</span>
            {kept?.shiny && <span class="badge badge-shiny">✨ Chromatique</span>}
          </div>
        </div>

        <section class="detail-sec">
          <span class="eyebrow">Dans HOME</span>
          <p class="note">{{
            home: kept?.loc === 'home' ? 'Dans tes boîtes HOME : il compte pour le living dex.' : '',
            transfer: 'Gardé dans Let’s Go Évoli, pas encore transféré.',
            seen: 'Déjà enregistré au Pokédex de HOME, mais plus dans tes boîtes.',
            missing: 'Jamais enregistré dans HOME.'
          }[s]}</p>
          <div class="chips">
            {s === 'transfer' && <button type="button" class="btn btn-yellow btn-sm" onClick={() => act(d => { sendToHome(d, [k]); }, `${name} transféré dans HOME`)}><Icon name="home" size={16} /> Transféré dans HOME</button>}
            {(s === 'missing' || s === 'seen') && <button type="button" class="btn btn-yellow btn-sm" onClick={() => act(d => { homeAdd(d, k); }, `${name} noté dans tes boîtes HOME`)}><Icon name="check" size={16} stroke={2.6} /> Il est dans mes boîtes HOME</button>}
            {s === 'missing' && <button type="button" class="btn btn-ghost btn-sm" onClick={() => act(d => { homeSetSeen(d, k, true); }, `${name} : enregistré, plus en boîte`)}>Enregistré, mais plus en boîte</button>}
            {s === 'seen' && <button type="button" class="btn btn-ghost btn-sm" onClick={() => act(d => { homeSetSeen(d, k, false); }, `${name} : pas enregistré`)}>Pas enregistré en fait</button>}
            {s === 'home' && LGPE.has(k) && <button type="button" class="btn btn-ghost btn-sm" onClick={() => act(d => { bringBack(d, k); }, `${name} revenu dans Let’s Go`)}>Ramené dans Let’s Go</button>}
            {s === 'home' && <button type="button" class="btn btn-ghost btn-sm" onClick={() => act(d => { homeRemove(d, k); }, `${name} : plus dans tes boîtes HOME`)}>Plus dans mes boîtes</button>}
          </div>
        </section>

        {kept && (
          <div class="spare-row">
            <span><b>Chromatique</b> <span class="note">{kept.shiny ? 'ton spécimen gardé brille ✨' : 'ton spécimen gardé est-il shiny ?'}</span></span>
            <button type="button" class={'btn btn-sm ' + (kept.shiny ? 'btn-shiny' : 'btn-ghost')} aria-pressed={!!kept.shiny}
              onClick={() => act(d => `${name} — ${markShiny(d, kept.id, !kept.shiny)}`)}>
              <Icon name="sparkle" size={16} /> {kept.shiny ? 'Shiny' : 'Pas shiny'}
            </button>
          </div>
        )}

        <section class="detail-sec">
          <span class="eyebrow">Dans tes jeux</span>
          {row ? <>
            <p class="note">Let’s Go Évoli : {LGPE_LABEL[cardStatus(row, plan)]}.</p>
            <button type="button" class="btn btn-ghost btn-sm" onClick={() => { setGame('lgpe', 'dex'); openMon(k); }}>Voir la fiche Let’s Go</button>
          </> : <p class="note">Pas dans les jeux suivis pour l’instant ({typesOf(k).map(t => TYPE_LABEL[t]).join(' / ')}).</p>}
        </section>
      </div>
    </aside>
  );
}
