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
  HOME_STATE_LABEL, NATIONAL_KEYS, genOf, homeGameProgress, homeStates, homeSummary, nationalBoxes, sourceLabel, MARK_NAME,
  HOME_GAME_DEXES, HOME_GAME_DEX_BY_ID, gameDexDetail, gameDexSpecies, homeGameDexId, homeGameStates, homeReturn, notCountingWhy,
  type HomeGameDex, type HomeGameProgress, type HomeState, type HomeSummary
} from '../core/home';
import { bringFromHome, homeAdd, homeCycle, homeRemove, homeSetSeen, keptAny, markShiny, originGame, returnSlot, sendSpecimenToHome, type Specimen } from '../core/save';
import { DEX_BY_ID, REGION_DEXES, dexKeys, speciesState, type DexProgress } from '../core/dexes';
import { G } from '../games/current';
import { slotById } from '../core/save';
import { CHANNEL_BY_ID } from '../core/games';
import type { GameView } from '../core/nav';
import { useApp } from './ctx';
import { Art, BallMark, BoxIcon, Icon, Sparkles, TypeChips, typeVars } from './bits';
import { cardStatus } from './text';
import { Boxes } from './Boxes';
import { BALL_BY_ID } from '../core/balls';
import { useUsefulCount } from './Events';
import { goHave, goHaveText } from '../core/importGames';
import { WhereOffers, useWhere } from './Where';
import { OBTAINABLE } from '../core/where';
import { useFormsCount } from './Forms';

/** La forme fait partie du jeu suivi en ce moment (Let's Go, Rouge Feu…). */
const LGPE = { has: (k: FormKey) => G.E.ALL_KEYS.includes(k) };
const LGPE_LABEL = { own: 'je l’ai', now: 'faisable maintenant', go: 'via Pokémon GO', later: 'plus tard' } as const;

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
  const { setUi, desktop, save } = useApp();
  const { sum, st } = useHome();
  const transferText = sum.transferBy.filter(t => t.n).map(t => `${t.name} : ${t.n} Pokémon pas encore dans HOME`).join(' · ');
  const nothingNoted = sum.counts.home + sum.counts.seen === 0;
  const usefulEvents = useUsefulCount();
  const goMissing = useMemo(() => new Set(save.specimens.filter(x => x.loc === 'go' && st[x.form] !== 'home').map(x => x.form)).size, [save, st]);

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
          <WhereCard />
          {goMissing > 0 && <GapCard icon="go" tone="blue" title={`${goMissing} pas encore dans HOME, mais dans ton GO`}
            sub="Transférables de Pokémon GO vers HOME (Let’s Go d’abord s’il en a besoin)" onClick={() => setUi({ tab: 'hdex', homeDex: 'national', homeFilter: 'go' })} />}
          <GapCard icon="calendar" tone="blue" title={usefulEvents ? `${usefulEvents} cadeau${usefulEvents > 1 ? 'x' : ''} en cours pour toi` : 'Événements et codes'}
            sub={usefulEvents ? 'Distributions qui t’apportent un Pokémon manquant' : 'Distributions des jeux, de HOME et de Pokémon GO'} onClick={() => setUi({ tab: 'events', eventsFilter: 'useful' })} />
          {nothingNoted && (
            <div class="panel home-onboard">
              <span class="h4">Tu as déjà des Pokémon dans HOME ?</span>
              <p class="note">Le plus rapide : <b>filme tes boîtes</b> et laisse Gemini en faire un tableau à importer. Sinon, note-les en <b>saisie rapide</b> (un appui sur une case = dans HOME, un 2e = enregistré mais plus en boîte, un 3e = manquant).</p>
              <div class="chips">
                <button type="button" class="btn btn-yellow btn-sm" onClick={() => setUi({ tab: 'himport' })}><Icon name="upload" size={16} /> Importer avec Gemini</button>
                <button type="button" class="btn btn-ghost btn-sm" onClick={() => setUi({ tab: 'hboxes', homeQuick: true })}>Saisie rapide</button>
              </div>
            </div>
          )}
          {!nothingNoted && (
            <button type="button" class="gap-card" onClick={() => setUi({ tab: 'himport' })}>
              <span class="gap-ic gap-grey"><Icon name="upload" size={22} /></span>
              <span class="gap-text"><b>Importer avec Gemini</b><span class="note">Une vidéo de tes boîtes HOME → un tableau → ici</span></span>
              <Icon name="right" size={18} stroke={2.4} />
            </button>
          )}
          <div class="banner">
            <Icon name="warn" />
            <span>Les jeux Switch peuvent récupérer un Pokémon depuis HOME (Let’s Go : seulement ceux qui en viennent). <b>Rouge Feu / Vert Feuille et la 3DS (par Bank) → HOME, c’est à sens unique</b> : ne transfère pas un Pokémon dont tu as encore besoin dans le jeu (parent pour les œufs, évolution, échange).</span>
          </div>
        </section>

        <section class="home-col" aria-label="Pokédex de HOME">
          <h2 class="h2">Pokédex de HOME</h2>
          <HomeGameList sum={sum} />
          <details class="panel home-games home-regions">
            <summary><span class="h3">Par région</span><span class="note">{sum.dexes.filter(d => d.dex.kind === 'region' && d.registered === d.total).length} / {REGION_DEXES.length} complètes</span></summary>
            {sum.dexes.filter(d => d.dex.kind === 'region').map(d => <DexRow d={d} />)}
          </details>
          <p class="note">Une espèce compte dès qu’une de ses formes est enregistrée dans HOME. Vert = dans tes boîtes, jaune = enregistrée mais plus en boîte.</p>
        </section>
      </div>
    </div>
  );
}

/** Résumé → « Où trouver ce qui me manque » : combien tout de suite, et le meilleur jeu. */
function WhereCard() {
  const { setUi } = useApp();
  const w = useWhere();
  const now = w.entries.filter(e => e.offers.find(o => OBTAINABLE.has(o.status))?.status === 'now').length;
  const top = w.bySlot[0];
  return <GapCard icon="map" tone="blue" title="Où trouver ce qui me manque"
    sub={`${now} faisable${now > 1 ? 's' : ''} maintenant dans tes parties${top?.now.length ? ` · le plus utile : ${top.name} (${top.now.length})` : ''}`}
    onClick={() => setUi({ tab: 'hwhere', mon: null })} />;
}

/** Une ligne « Pokédex de jeu » : barre verte (dans HOME) + jaune (enregistré seulement). */
function DexRow({ d }: { d: DexProgress }) {
  const { setUi } = useApp();
  const pc = (n: number) => `${(100 * n / d.total).toFixed(2)}%`;
  const parts = d.dex.parts.length > 1 ? d.dex.parts.map(p => p.name).join(' + ') : '';
  return (
    <button type="button" class="hg-row" onClick={() => setUi({ tab: 'hdex', homeDex: d.dex.id, homeFilter: 'all' })}
      aria-label={`${d.dex.name} : ${d.registered} sur ${d.total} enregistrés`}>
      <span class="hg-line"><span>{d.dex.name}{d.registered === d.total && ' ✓'}</span><span>{d.registered} / {d.total}</span></span>
      <span class="home-bar" aria-hidden="true">
        <i class="hb-home" style={{ width: pc(d.inHome) }} />
        <i class="hb-seen" style={{ width: pc(d.registered - d.inHome) }} />
      </span>
      {(parts || d.transfer > 0) && <span class="note">{parts}{parts && d.transfer > 0 ? ' · ' : ''}{d.transfer > 0 ? `${d.transfer} à transférer` : ''}</span>}
    </button>
  );
}

/** Les Pokédex de l'onglet « Jeux » de HOME, dans son ordre, + le national. */
function HomeGameList({ sum }: { sum: HomeSummary }) {
  const { registered, total } = sum;
  const { save, setUi } = useApp();
  const list = useMemo(() => homeGameProgress(save), [save]);
  const unknown = list[0]?.unknown || 0;
  const forms = useFormsCount();
  return (
    <div class="panel home-games">
      <button type="button" class="hg-row" onClick={() => setUi({ tab: 'hdex', homeDex: 'national', homeFilter: 'all' })}
        aria-label={`Pokédex national : ${registered} sur ${total} enregistrés`}>
        <span class="hg-line"><span>Pokédex national</span><span>{registered} / {total}</span></span>
        <HomeBar sum={sum} />
      </button>
      <button type="button" class="hg-row" onClick={() => setUi({ tab: 'hforms' })}
        aria-label={`Formes à collectionner : ${forms.have} sur ${forms.total}`}>
        <span class="hg-line"><span>Formes (Zarbi, Prismillon, Couafarel…)</span><span>{forms.have} / {forms.total}</span></span>
        <span class="home-bar" aria-hidden="true"><i class="hb-home" style={{ width: `${(100 * forms.have / forms.total).toFixed(2)}%` }} /></span>
      </button>
      <span class="eyebrow">Jeux</span>
      {list.map(p => <HomeGameRow p={p} />)}
      <p class="note">Comme l’onglet « Jeux » de HOME : un Pokédex de jeu se remplit avec les Pokémon <b>venus de ce jeu</b> (logo du jeu sur leur fiche HOME), pas avec n’importe quel Pokémon de l’espèce. Vert = dans HOME, jaune = encore dans ta partie, à transférer.
        {unknown > 0 && <> <b>{unknown}</b> Pokémon de HOME sans logo connu : réimporte-les (Import → HOME, colonne « Jeu (logo) »).</>}</p>
    </div>
  );
}

function HomeGameRow({ p }: { p: HomeGameProgress }) {
  const { setUi } = useApp();
  const total = p.total ?? 0;
  const pc = (n: number) => `${(100 * n / Math.max(1, total)).toFixed(2)}%`;
  const open = () => setUi({ tab: 'hdex', homeDex: p.dex.id, homeFilter: 'all', mon: null });
  return (
    <button type="button" class="hg-row" onClick={open} aria-label={`${p.dex.name} dans HOME : ${p.inHome}${p.total ? ` sur ${p.total}` : ''}`}>
      <span class="hg-line"><span>{p.dex.name}{p.total && p.inHome === p.total ? ' ✓' : ''}</span><span>{p.total ? `${p.inHome} / ${p.total}` : p.inHome}</span></span>
      {p.total
        ? <span class="home-bar" aria-hidden="true"><i class="hb-home" style={{ width: pc(p.inHome) }} /><i class="hb-seen" style={{ width: pc(p.waiting) }} /></span>
        : <span class="note">{p.dex.source === 'go' ? 'Espèces venues de Pokémon GO (HOME ne donne pas de total)' : 'Liste pas encore dans l’appli'}</span>}
      {p.waiting > 0 && <span class="note">{p.waiting} encore dans ta partie, à transférer</span>}
      {p.read && <span class={'note' + (p.read.onlyApp.length ? ' warn-txt' : '')}>HOME : <b>{p.read.registered}</b> enregistrés (lu le {new Date(p.read.at).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })}){p.read.onlyApp.length > 0 && ` · ${p.read.onlyApp.length} comptés à tort ?`}</span>}
    </button>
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
      <Boxes title={`Transferts depuis ${G.D.title}`} />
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
const FILTERS: [HomeState | 'all' | 'go', string][] = [['all', 'Tout'], ['home', 'Dans HOME'], ['transfer', 'À transférer'], ['seen', 'Plus en boîte'], ['missing', 'Il me manque'], ['go', 'Dans ton GO']];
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
    : openMon(k, ui.tab === 'hdex');
}

/** Choix du Pokédex : national (toutes les formes), par jeu, par région. */
function DexSelect() {
  const { ui, setUi } = useApp();
  return (
    <select class="pill pill-select" value={homeGameDexId(ui.homeDex) || ui.homeDex} aria-label="Pokédex"
      onChange={e => setUi({ homeDex: (e.target as HTMLSelectElement).value, homeFilter: 'all' })}>
      <option value="national">National (toutes les formes)</option>
      <optgroup label="Jeux (comme dans HOME)">{HOME_GAME_DEXES.filter(d => d.id !== 'za-mega').map(d => <option value={d.id}>{d.name}</option>)}</optgroup>
      <optgroup label="Par région">{REGION_DEXES.map(d => <option value={d.id}>{d.name}</option>)}</optgroup>
    </select>
  );
}

export function HomeDex() {
  const { ui, setUi, desktop, save } = useApp();
  const { st } = useHome();
  const tap = useTap();
  /** Pokédex de l'onglet « Jeux » de HOME : compté avec les Pokémon VENUS de ce jeu. */
  const gdex = ui.homeDex !== 'national' ? HOME_GAME_DEX_BY_ID[homeGameDexId(ui.homeDex) || ''] : undefined;
  /** Région : une espèce compte dès qu'une de ses formes est enregistrée. */
  const dex = !gdex && ui.homeDex !== 'national' ? DEX_BY_ID[ui.homeDex] : undefined;
  const gst = useMemo(() => gdex ? homeGameStates(save, gdex) : null, [save, gdex]);
  const gkeys = useMemo(() => gdex ? gameDexSpecies(save, gdex).map(String).filter(k => FORMS[k]) : [], [save, gdex]);
  /** Dans un Pokédex de jeu ou de région, une case = une espèce. */
  const stateOf = (k: FormKey): HomeState => gst ? gst[FORMS[k].n] || 'missing' : dex ? speciesState(FORMS[k].n, st) : st[k];
  const base = (gdex ? gkeys : dex ? dexKeys(dex) : NATIONAL_KEYS.filter(k => ui.homeGen === 'all' || genOf(k) === ui.homeGen)).filter(k => matchQ(k, ui.q));
  const inGo = useMemo(() => new Set(save.specimens.filter(x => x.loc === 'go').map(x => x.form)), [save]);
  const keep = (k: FormKey, f: (typeof FILTERS)[number][0]) => f === 'all' || (f === 'go' ? stateOf(k) !== 'home' && inGo.has(k) : stateOf(k) === f);
  const counts = Object.fromEntries(FILTERS.map(([f]) => [f, base.filter(k => keep(k, f)).length]));
  const list = base.filter(k => keep(k, ui.homeFilter));
  const selected = ui.mon || list[0];
  /** Numéro dans le Pokédex du jeu (1er sous-Pokédex où l'espèce apparaît). */
  const localNum = useMemo(() => {
    const m: Record<string, string> = {};
    gdex?.species?.forEach((n, i) => { if (!m[n]) m[n] = '#' + String(i + 1).padStart(3, '0'); });
    dex?.parts.forEach(p => p.species.forEach((n, i) => {
      if (!m[n]) m[n] = (dex.parts.length > 1 ? p.name.slice(0, 3) + ' ' : '') + '#' + String(i + 1).padStart(3, '0');
    }));
    return m;
  }, [dex, gdex]);
  const title = gdex ? gdex.name : dex ? dex.name : 'Pokédex national';
  const numOf = (k: FormKey) => localNum[FORMS[k].n] || numLabel(k);

  return (
    <section class="dex hdex" aria-label={title}>
      <div class="dex-head">
        <div>
          <h1 class="h1">{title}</h1>
          <span class="note">{list.length} {gdex || dex ? 'espèce' : 'forme'}{list.length > 1 ? 's' : ''} affichée{list.length > 1 ? 's' : ''}{ui.q && ` · « ${ui.q} »`}{dex && dex.parts.length > 1 && ` · ${dex.parts.map(p => `${p.name} ${p.species.length}`).join(' + ')}`}</span>
          {gdex && <p class="note dex-rule">Comme dans HOME : une espèce compte avec un Pokémon <b>venu de ce jeu</b> (logo de sa fiche). « Plus en boîte » = enregistrée d’après la lecture du Pokédex dans HOME.{!save.homeGames?.[gdex.id] && ' Pas encore lu : Import → HOME · Pokédex d’un jeu.'}</p>}
        </div>
        <label class="search search-inline">
          <Icon name="search" size={18} />
          <span class="sr">Filtrer par nom ou numéro</span>
          <input type="search" placeholder="Nom ou n°" value={ui.q} onInput={e => setUi({ q: (e.target as HTMLInputElement).value })} />
        </label>
        <div class="filters" role="group" aria-label="Filtrer">
          <DexSelect />
          {FILTERS.filter(([f]) => f !== 'go' || inGo.size).map(([f, label]) => (
            <button type="button" class={'pill' + (ui.homeFilter === f ? ' on' : '')} aria-pressed={ui.homeFilter === f}
              onClick={() => setUi({ homeFilter: f })}>{label} <span class="pill-n">{counts[f]}</span></button>
          ))}
          {!dex && <select class="pill pill-select" value={String(ui.homeGen)} aria-label="Génération"
            onChange={e => { const v = (e.target as HTMLSelectElement).value; setUi({ homeGen: v === 'all' || v === 'forms' ? v : Number(v) }); }}>
            {GENS.map(([v, l]) => <option value={v}>{l}</option>)}
          </select>}
          <QuickToggle />
        </div>
      </div>
      <div class="dex-body">
        <div class="htiles">
          {list.map(k => {
            const s = stateOf(k);
            return (
              <button type="button" key={k} class={`htile htile-${s}${desktop && k === selected && !ui.homeQuick ? ' sel' : ''}`} onClick={() => tap(k)}
                aria-label={`${nameOf(k)} : ${HOME_STATE_LABEL[s]}`}>
                <BoxIcon k={k} scale={2} />
                <span class="htile-num">{gdex || dex ? numOf(k) : numLabel(k)}</span>
                <span class="htile-name">{nameOf(k)}</span>
                {s === 'home' && <span class="htile-mark"><Icon name="check" size={12} stroke={3.4} /></span>}
              </button>
            );
          })}
          {!list.length && <p class="empty">Aucun Pokémon pour ces filtres.</p>}
        </div>
        {desktop && selected && <HomeDetail k={selected} gdex={gdex} />}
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

/** Les spécimens de cette forme dans HOME, avec ce que Gemini a lu (niveau, D.O., Ball…). */
function HomeSpecimens({ k, gdex }: { k: FormKey; gdex?: HomeGameDex }) {
  const { save } = useApp();
  const list = save.specimens.filter(x => x.loc === 'home' && (gdex ? FORMS[x.form]?.n === FORMS[k].n : x.form === k));
  if (!list.length || (!gdex && !list.some(x => x.info))) return null;
  return (
    <section class="detail-sec">
      <span class="eyebrow">Dans tes boîtes HOME ({list.length})</span>
      <ul class="spec-list">
        {list.map(x => {
          const i = x.info || {};
          return (
            <li class={'spec-item' + (x.kept ? ' kept' : '')}>
              <span class="spec-head">
                <b>{i.gender ? i.gender + ' ' : ''}{i.lvl ? `N.${i.lvl}` : ''}</b>
                {x.shiny && <span class="badge badge-shiny">✨</span>}
                {i.gmax && <span class="badge">Gigamax</span>}
                {i.fav && <span class="badge">Favori</span>}
                {gdex
                  ? (why => why ? <span class="badge" title={`Ne compte pas dans ${gdex.name}`}>ne compte pas ici</span> : <span class="badge hbadge-home">compte ici</span>)(notCountingWhy(save, x, gdex.source))
                  : x.kept && <span class="badge hbadge-home">remplit la case</span>}
                {x.ball && <span class="note">{BALL_BY_ID[x.ball]?.name}</span>}
              </span>
              <span class="note">{[i.ot && `D.O. ${i.ot}${i.tid ? ` (${i.tid})` : ''}`, i.lang, i.nature, i.ability].filter(Boolean).join(' · ')}</span>
              {(x.came || x.mark) && <span class="note">{x.came && <><b>Venu de</b> {sourceLabel(x.came, x.cameVer)}</>}{x.came && x.mark && ' · '}{x.mark && <><b>Marque</b> {MARK_NAME[x.mark]}</>}</span>}
              {i.origin && <span class="note">{i.origin}</span>}
              {i.moves && <span class="note">{i.moves}</span>}
              {i.judge && <span class="note"><b>Juge</b> {i.judge}</span>}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/* ----- Fiche HOME ------------------------------------------------------------------ */

const plural = (n: number, w: string) => `${n} ${w}${n > 1 ? 's' : ''}`;

/** Fiche ouverte depuis un Pokédex de jeu (onglet « Jeux » de HOME) : l'état
 *  DANS ce Pokédex, pourquoi tes Pokémon de HOME n'y comptent pas, et un
 *  transfert qui déplace un Pokémon de la partie qui comptera. */
function GameDexSec({ k, gdex, s }: { k: FormKey; gdex: HomeGameDex; s: HomeState }) {
  const { save, act } = useApp();
  const name = nameOf(k);
  const game = sourceLabel(gdex.source);
  const d = gameDexDetail(save, gdex, FORMS[k].n);
  const counting = d.home.filter(x => !notCountingWhy(save, x, gdex.source));
  const why = [...new Set(d.home.map(x => notCountingWhy(save, x, gdex.source)).filter(Boolean))];
  const slotsOf = (xs: Specimen[]) => [...new Set(xs.map(x => {
    const sl = slotById(save, x.loc);
    return sl ? (save.slots.filter(y => y.game === sl.game).length > 1 ? `${CHANNEL_BY_ID[sl.game]?.name} (${sl.label})` : CHANNEL_BY_ID[sl.game]?.name) : '';
  }).filter(Boolean))].join(', ');
  const best = d.ready[0];
  return (
    <section class="detail-sec">
      <span class="eyebrow">{gdex.name}</span>
      <p class="note">{{
        home: `${plural(counting.length, 'Pokémon')} venu${counting.length > 1 ? 's' : ''} de ${game} dans tes boîtes HOME : l’espèce compte.`,
        transfer: `Tu en as ${d.ready.length} dans ${slotsOf(d.ready)}, pas encore transféré${d.ready.length > 1 ? 's' : ''} : il comptera une fois dans HOME.`,
        seen: `Enregistré d’après la lecture du Pokédex dans HOME, mais aucun Pokémon venu de ${game} dans tes boîtes.`,
        missing: `Aucun Pokémon venu de ${game} dans HOME, ni dans tes parties.`
      }[s]}</p>
      {s !== 'home' && why.length > 0 && <p class="note">Tes {plural(d.home.length - counting.length, 'Pokémon')} de HOME ne comptent pas ici : {why.join(' ; ')}.</p>}
      {d.blocked.length > 0 && <p class="note">{plural(d.blocked.length, 'Pokémon')} dans {slotsOf(d.blocked)} ne comptera pas une fois transféré : marque GO (reçu au Parc GO).</p>}
      {best && s === 'transfer' && (
        <div class="chips">
          <button type="button" class="btn btn-yellow btn-sm" onClick={() => act(dd => { sendSpecimenToHome(dd, best.id); }, `${name} transféré dans HOME`)}><Icon name="home" size={16} /> Transféré dans HOME</button>
        </div>
      )}
    </section>
  );
}
export function HomeDetail({ k, onClose, gdex }: { k: FormKey; onClose?: () => void; gdex?: HomeGameDex }) {
  const { save, plan, act, setGame, openMon } = useApp();
  const { st } = useHome();
  /** Dans un Pokédex de jeu : l'état de l'espèce DANS ce Pokédex. */
  const gst = useMemo(() => gdex ? homeGameStates(save, gdex) : null, [save, gdex]);
  const s = gst ? gst[FORMS[k].n] || 'missing' : st[k];
  const kept = keptAny(save, k);
  const row = LGPE.has(k) ? plan.rows.find(r => r.key === k) : undefined;
  const name = nameOf(k);
  const gen = genOf(k);
  const go = goHave(save, k);
  // « Ramené dans le jeu en cours » : seulement s'il peut y retourner (Let's Go :
  // ses propres Pokémon) et s'il y a une partie pour l'accueillir.
  const backSlot = kept?.loc === 'home' && LGPE.has(k) && [null, G.D.game].includes(originGame(save, kept)) && homeReturn(kept, G.D.game, save).ok ? returnSlot(save, kept) : '';
  const back = s === 'home' && backSlot && slotById(save, backSlot)?.game === G.D.game ? backSlot : '';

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

        {gdex ? <GameDexSec k={k} gdex={gdex} s={s} /> : <section class="detail-sec">
          <span class="eyebrow">Dans HOME</span>
          <p class="note">{{
            home: kept?.loc === 'home' ? 'Dans tes boîtes HOME : il compte pour le living dex.' : '',
            transfer: `Tu l’as dans ${(kept && slotById(save, kept.loc) && CHANNEL_BY_ID[slotById(save, kept.loc)!.game]?.name) || 'un de tes jeux'}, pas encore transféré.`,
            seen: 'Déjà enregistré au Pokédex de HOME, mais plus dans tes boîtes.',
            missing: 'Jamais enregistré dans HOME.'
          }[s]}</p>
          <div class="chips">
            {s === 'transfer' && <button type="button" class="btn btn-yellow btn-sm" onClick={() => act(d => { homeAdd(d, k); }, `${name} transféré dans HOME`)}><Icon name="home" size={16} /> Transféré dans HOME</button>}
            {(s === 'missing' || s === 'seen') && <button type="button" class="btn btn-yellow btn-sm" onClick={() => act(d => { homeAdd(d, k); }, `${name} noté dans tes boîtes HOME`)}><Icon name="check" size={16} stroke={2.6} /> Il est dans mes boîtes HOME</button>}
            {s === 'missing' && <button type="button" class="btn btn-ghost btn-sm" onClick={() => act(d => { homeSetSeen(d, k, true); }, `${name} : enregistré, plus en boîte`)}>Enregistré, mais plus en boîte</button>}
            {s === 'seen' && <button type="button" class="btn btn-ghost btn-sm" onClick={() => act(d => { homeSetSeen(d, k, false); }, `${name} : pas enregistré`)}>Pas enregistré en fait</button>}
            {back && <button type="button" class="btn btn-ghost btn-sm" title={homeReturn(kept!, G.D.game, save).why} onClick={() => act(d => bringFromHome(d, kept!.id, back))}>Ramené dans {G.D.title}</button>}
            {s === 'home' && <button type="button" class="btn btn-ghost btn-sm" onClick={() => act(d => { homeRemove(d, k); }, `${name} : plus dans tes boîtes HOME`)}>Plus dans mes boîtes</button>}
          </div>
        </section>}

        <HomeSpecimens k={k} gdex={gdex} />

        {kept && (
          <div class="spare-row">
            <span><b>Chromatique</b> <span class="note">{kept.shiny ? 'celui qui remplit la case brille ✨' : 'celui qui remplit la case est-il shiny ?'}</span></span>
            <button type="button" class={'btn btn-sm ' + (kept.shiny ? 'btn-shiny' : 'btn-ghost')} aria-pressed={!!kept.shiny}
              onClick={() => act(d => `${name} — ${markShiny(d, kept.id, !kept.shiny)}`)}>
              <Icon name="sparkle" size={16} /> {kept.shiny ? 'Shiny' : 'Pas shiny'}
            </button>
          </div>
        )}

        {(s === 'missing' || s === 'seen') && (
          <section class="detail-sec">
            <span class="eyebrow">Où le trouver</span>
            <WhereOffers k={k} />
          </section>
        )}

        <section class="detail-sec">
          <span class="eyebrow">Dans tes jeux</span>
          {row ? <>
            <p class="note">{G.D.title} : {cardStatus(row, plan) === 'go' ? G.D.away.badge.toLowerCase() : LGPE_LABEL[cardStatus(row, plan)]}.</p>
            <button type="button" class="btn btn-ghost btn-sm" onClick={() => { setGame(G.game as GameView, 'dex'); openMon(k); }}>Voir la fiche {G.D.title}</button>
          </> : <p class="note">Pas dans les jeux suivis pour l’instant ({typesOf(k).map(t => TYPE_LABEL[t]).join(' / ')}).</p>}
          {go && <p class="note"><b>Pokémon GO :</b> {goHaveText(go)}.{s !== 'home' && (row && G.D.game === 'lgpe' && cardStatus(row, plan) !== 'own'
            ? ' Let’s Go en a encore besoin : passe par le Parc GO d’abord (arrivé dans HOME depuis GO, il ne pourra plus aller dans Let’s Go).'
            : ' Tu peux le transférer de GO vers HOME' + (go.shadow === go.n ? ' une fois purifié.' : '.'))}</p>}
        </section>
      </div>
    </aside>
  );
}
