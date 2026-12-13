/* ==========================================================================
 * Bilan — le jeu en cours d'un coup d'œil (Let's Go, Rouge Feu…)
 * --------------------------------------------------------------------------
 * Où tu en es (Pokédex, histoire, chromatiques, HOME), ce qu'il reste et
 * pourquoi (faisable maintenant / après un jalon / GO ou un ami), ce que dit
 * le journal (jours de jeu, captures, meilleure journée), et la liste
 * « avant de passer à un autre jeu ».
 * Tout est dérivé du plan et de la sauvegarde : rien à tenir à jour.
 * ========================================================================== */

import { useMemo } from 'preact/hooks';
import { nameOf, type FormKey } from '../home/forms';
import { G } from '../games/current';
import { BALL_BY_ID } from '../core/balls';
import { goHave, goSendable } from '../core/importGames';
import { useApp } from './ctx';
import { Bar, BoxIcon, Icon, Ring } from './bits';
import { StorySheet } from './Story';
import { cardStatus, gameKeys, rowBlocker } from './text';
import { GOT, isEvo, localDay } from './Journal';
import { rankedZones } from './rankZones';
import { canBringBack, celebiCount } from '../core/home';

import { lgId, lg, inBoxMap, originGame, setMilestone } from '../core/save';
import { homeSummary } from '../core/home';
import { MissionsButton } from './Missions';
import { HuntButtons } from './Hunts';
const milestoneLabel = (id: string) => G.E.milestoneLabel(id);
const plural = (n: number, one: string, many = one + 's') => `${n} ${n > 1 ? many : one}`;

export function Bilan() {
  const { save, plan, setUi, openMon, act, ui } = useApp();
  const g = lg(save);
  const keys = useMemo(() => new Set(gameKeys(g.showAlola)), [g.showAlola]);
  const rows = plan.rows.filter(r => keys.has(r.key));

  const left = useMemo(() => {
    const now: FormKey[] = [], go: FormKey[] = [], friend: FormKey[] = [];
    const later = new Map<string, FormKey[]>();
    const box = inBoxMap(save);
    const lgpe = G.D.game === 'lgpe';
    for (const r of rows) {
      const st = cardStatus(r, plan, box);
      if (st === 'own') continue;
      if (st === 'now') now.push(r.key);
      else if (st === 'go') (!lgpe || G.D.EVOLUTIONS[r.key]?.how.trade || /Pikachu/.test(G.D.AWAY_REASON[r.key] || '') ? friend : go).push(r.key);
      else {
        const m = rowBlocker(r, plan) || '?';
        (later.get(m) || later.set(m, []).get(m)!).push(r.key);
      }
    }
    // jalons dans l'ordre de l'histoire
    const order = new Map(G.D.MILESTONES.map((m, i) => [m.id, i]));
    const laterList = [...later.entries()].sort((a, b) => (order.get(a[0]) ?? 99) - (order.get(b[0]) ?? 99));
    return { now, go, friend, later: laterList };
  }, [rows, plan]);

  // Même compte que « Ma partie » et l'histoire : le départ est toujours fait.
  const msDone = (id: string) => id === 'depart' || plan.done.has(id);
  const story = { done: G.D.MILESTONES.filter(m => msDone(m.id)).length, total: G.D.MILESTONES.length };
  const nextMs = G.D.MILESTONES.find(m => !msDone(m.id));
  const nextSteps = G.D.MILESTONES.filter(m => !msDone(m.id)).slice(0, 3);
  const unlocks = (id: string) => plan.captureList.filter(c => c.nextMilestone === id).reduce((n, c) => n + c.count, 0);
  const frlg = G.D.game === 'frlg';
  const celebi = frlg ? celebiCount(save) : 0;
  const mine = save.specimens.filter(x => keys.has(x.form));
  const kept = mine.filter(x => x.kept && originGame(save, x) === G.D.game);
  const inHome = kept.filter(x => x.loc === 'home').length;
  const here = lgId(save);
  const toHome = kept.filter(x => x.loc === here).length;
  const spares = mine.filter(x => !x.kept && x.loc === here).length;
  const shinies = kept.filter(x => x.shiny).length;
  const goReady = left.go.filter(k => goSendable(goHave(save, k))).length;
  const zones = useMemo(() => {
    const ranked = rankedZones(plan);
    const open = G.D.ZONES.filter(z => plan.done.has(z.req));
    const busy = new Set(ranked.filter(r => r.useful > 0).map(r => r.z.id));
    return { open: open.length, total: G.D.ZONES.length, done: open.filter(z => !busy.has(z.id) && !plan.zoneNeeds[z.id]?.locked.length).length, best: ranked[0] };
  }, [plan]);

  const log = useMemo(() => {
    const list = save.log.filter(e => (e.game === G.D.game && (!e.slot || e.slot === here)) || (G.D.game === 'lgpe' && e.game === 'go'));
    const catches = list.filter(e => GOT.includes(e.kind));
    const evos = list.filter(isEvo);
    const perDay = new Map<string, number>();
    catches.forEach(e => perDay.set(localDay(e.at), (perDay.get(localDay(e.at)) || 0) + 1));
    const days = new Set(list.map(e => localDay(e.at)));
    const best = [...perDay.entries()].sort((a, b) => b[1] - a[1])[0];
    const perForm = new Map<FormKey, number>();
    catches.filter(e => e.kind === 'catch' && e.form).forEach(e => perForm.set(e.form!, (perForm.get(e.form!) || 0) + 1));
    const top = [...perForm.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3);
    const balls = new Map<string, number>();
    save.specimens.filter(x => x.loc === here && x.ball).forEach(x => balls.set(x.ball!, (balls.get(x.ball!) || 0) + 1));
    const ball = [...balls.entries()].sort((a, b) => b[1] - a[1])[0];
    const first = [...days].sort()[0];
    return { catches: catches.length, evos: evos.length, days: days.size, best, top, ball, first, news: list.filter(e => e.kept && e.kind !== 'have').length };
  }, [save.log, save.specimens]);

  // Living dex de ce jeu DANS HOME (transférés depuis ce jeu).
  const living = useMemo(() => homeSummary(save).perGame.find(p => p.game === G.D.game), [save]);
  const back = useMemo(() => G.D.goal === 'dex' ? 0 : rows.filter(r => !r.owned && canBringBack(save, r.key, G.D.game)).length, [rows, save]);
  const pct = Math.round(100 * plan.stats.owned / plan.stats.total);
  const complete = plan.stats.owned === plan.stats.total;
  const checks: [boolean, string, (() => void) | undefined][] = [
    ...(frlg ? [[celebi >= 150, celebi >= 150 ? 'Celebi débloqué : les 150 de Kanto sont transférés dans HOME (réclame-le dans HOME, appli mobile)' : `Celebi : encore ${150 - celebi} de Kanto à transférer de Rouge Feu / Vert Feuille vers HOME`, () => setUi({ tab: 'boxes' })] as [boolean, string, () => void]] : []),
    [complete, complete ? `${G.D.goal === 'dex' ? 'Pokédex' : 'Living dex'} ${G.D.title} complet` : `${G.D.goal === 'dex' ? 'Pokédex du jeu' : 'Living dex'} : encore ${plan.stats.total - plan.stats.owned}`, () => setUi({ tab: 'dex', dexFilter: 'todo' })],
    ...(living ? [[living.inHome === living.total, living.inHome === living.total ? `Living dex ${G.D.title} complet dans HOME` : `Living dex ${G.D.title} dans HOME : ${living.inHome} / ${living.total} transférés depuis ce jeu`, () => setUi({ tab: 'boxes' })] as [boolean, string, () => void]] : []),
    ...(back ? [[false, `${plural(back, 'Pokémon')} dans HOME à ramener dans ta partie (ou à capturer)`, () => setUi({ tab: 'dex', dexFilter: 'todo' })] as [boolean, string, () => void]] : []),
    [toHome === 0, toHome ? `${plural(toHome, 'Pokémon')} à transférer dans HOME` : 'Tous tes Pokémon du living dex sont dans HOME', () => setUi({ tab: 'boxes' })],
    [!left.friend.length, left.friend.length ? `${plural(left.friend.length, 'échange')} à faire avec un ami` : 'Rien à faire avec un ami', () => setUi({ tab: 'go' })],
    ...(G.D.game === 'lgpe' ? [[!left.go.length, left.go.length ? `${left.go.length} à amener par le Parc GO${goReady ? ` (${goReady} déjà dans ton GO)` : ''}` : 'Rien à amener depuis GO', () => setUi({ tab: 'go' })] as [boolean, string, () => void]] : [])
  ];

  const Icons = ({ list }: { list: FormKey[] }) => (
    <div class="icon-row">{list.map(k => <button type="button" class="slot" title={nameOf(k)} aria-label={nameOf(k)} onClick={() => openMon(k)}><BoxIcon k={k} scale={1} /></button>)}</div>
  );

  return (
    <div class="bilan">
      <div class="panel bilan-hero">
        <Ring pct={pct} size={92}><b>{pct} %</b></Ring>
        <div class="bilan-hero-text">
          <span class="eyebrow">Bilan {G.D.title}</span>
          <span class="home-big">{plan.stats.owned} <small>/ {plan.stats.total}</small></span>
          <span class="note">{G.D.mainLabel} {plan.stats.speciesOwned} / {plan.stats.speciesTotal}{g.showAlola && ` · ${G.D.extra.short} ${plan.stats.alolaOwned} / ${plan.stats.alolaTotal}`}{frlg && ` · Celebi ${celebi} / 150`}</span>
        </div>
        <div class="bilan-tiles">
          <Tile n={`${story.done} / ${story.total}`} label="étapes d’histoire" onClick={() => setUi({ story: true })} />
          <Tile n={String(shinies)} label={shinies > 1 ? 'chromatiques au living dex' : 'chromatique au living dex'} />
          <Tile n={`${inHome}`} label="déjà dans HOME" />
          <Tile n={`${zones.done} / ${zones.open}`} label="zones ouvertes vidées" />
        </div>
      </div>

      <div class="home-cols">
        <section class="home-col" aria-label="Ce qu’il reste">
          <h2 class="h2">Ce qu’il reste</h2>
          {complete && <p class="banner banner-info"><Icon name="check" /><span>Tu les as tous : bravo ! Il ne reste qu’à tout ranger dans HOME.</span></p>}
          {left.now.length > 0 && <div class="panel">
            <div class="bilan-row"><b>Faisables maintenant <span class="pill-n">{left.now.length}</span></b>
              <button type="button" class="btn btn-ghost btn-sm" onClick={() => setUi({ tab: 'session' })}>Session</button></div>
            {zones.best && zones.best.useful > 0 && <p class="note">Le plus rentable : <b>{zones.best.z.name}</b> ({plural(zones.best.useful, 'capture utile', 'captures utiles')}).</p>}
            <Icons list={left.now} />
          </div>}
          {left.later.map(([m, list]) => (
            <div class="panel">
              <div class="bilan-row"><b>Après : {milestoneLabel(m)}</b><span class="pill-n">{list.length}</span></div>
              {m === nextMs?.id && <p class="note">C’est ta prochaine étape{nextMs.hint ? ` · ${nextMs.hint}` : ''}.</p>}
              <Icons list={list} />
            </div>
          ))}
          {left.friend.length > 0 && <div class="panel">
            <div class="bilan-row"><b>Avec un ami ({left.friend.length})</b>
              <button type="button" class="btn btn-ghost btn-sm" onClick={() => setUi({ tab: 'go' })}>Détails</button></div>
            <p class="note">{G.D.game === 'lgpe' ? 'Évolutions par échange et exclusifs de Let’s Go Pikachu : une seule séance d’échange règle tout.' : 'Évolutions par échange, exclusifs de l’autre version, starters non choisis : une séance d’échange local règle tout.'}</p>
            <Icons list={left.friend} />
          </div>}
          {left.go.length > 0 && <div class="panel">
            <div class="bilan-row"><b>Par le Parc GO ({left.go.length})</b>
              <button type="button" class="btn btn-ghost btn-sm" onClick={() => setUi({ tab: 'go' })}>Détails</button></div>
            <p class="note">{goReady ? `${goReady} déjà dans ton stockage GO.` : save.specimens.some(x => x.loc === 'go') ? 'Aucun dans ton stockage GO pour l’instant.' : 'Importe ton stockage GO pour savoir lesquels tu as déjà.'}</p>
            <Icons list={left.go} />
          </div>}
        </section>

        <section class="home-col" aria-label="Ton parcours">
          <h2 class="h2">L’histoire</h2>
          <div class="panel progress-mini" id="bilan-story">
            <div class="pm-big"><span class="h2">{story.done} <small>/ {story.total}</small></span><span class="note">étapes faites</span></div>
            <Bar value={story.done} total={story.total} />
            {nextSteps.length ? nextSteps.map(m => {
              const n = unlocks(m.id);
              return (
                <label class="step-check" data-ms={m.id}>
                  <input type="checkbox" checked={false} onChange={() => act(d => { setMilestone(d, m.id, true, m.label); }, `Étape faite : ${m.label}`)} />
                  <span class="step-body"><b>{m.label}</b>
                    <span class="note">{[m.where ? G.E.ZONE_BY_ID[m.where]?.name : '', n ? `débloque ${plural(n, 'capture')}` : m.hint].filter(Boolean).join(' · ')}</span></span>
                </label>
              );
            }) : <p class="note">Toute l’histoire est faite ✓</p>}
            <button type="button" class="btn btn-ghost btn-sm story-open" onClick={() => setUi({ story: true })}>Toutes les étapes, choix et cadeaux</button>
            <MissionsButton />
            <HuntButtons />
          </div>

          <h2 class="h2">Avant de passer à un autre jeu</h2>
          <ul class="panel bilan-checks">
            {checks.map(([ok, text, go]) => (
              <li class={ok ? 'ok' : ''}>
                <span class="bilan-check" aria-hidden="true">{ok ? <Icon name="check" size={16} stroke={3} /> : null}</span>
                <span>{text}</span>
                {!ok && go && <button type="button" class="btn btn-ghost btn-sm" onClick={go}>Voir</button>}
              </li>
            ))}
            {spares > 0 && <li><span class="bilan-check" aria-hidden="true" /><span>{plural(spares, 'Pokémon en double')} dans la boîte : garde ceux qui servent à évoluer ou à échanger, le reste peut être relâché (ou transféré pour ta collection HOME).</span></li>}
          </ul>

          <h2 class="h2">Ton parcours</h2>
          <div class="panel bilan-log">
            {log.catches || log.evos ? <>
              <div class="bilan-tiles">
                <Tile n={String(log.days)} label={log.days > 1 ? 'jours de jeu notés' : 'jour de jeu noté'} />
                <Tile n={String(log.catches)} label="captures et cadeaux" />
                {log.evos > 0 && <Tile n={String(log.evos)} label={log.evos > 1 ? 'évolutions' : 'évolution'} />}
                <Tile n={String(log.news)} label="nouveaux au Pokédex" />
                {log.best && <Tile n={String(log.best[1])} label={`meilleure journée (${new Date(log.best[0] + 'T12:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })})`} />}
              </div>
              {log.top.length > 0 && <p class="note">Les plus capturés : {log.top.map(([k, n]) => `${nameOf(k)} ×${n}`).join(' · ')}.</p>}
              {log.ball && <p class="note">Ball préférée : {BALL_BY_ID[log.ball[0] as keyof typeof BALL_BY_ID]?.name} (×{log.ball[1]}).</p>}
              {log.first && <p class="note">Premier jour noté : {new Date(log.first + 'T12:00').toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}.</p>}
              <button type="button" class="btn btn-ghost btn-sm" onClick={() => setUi({ tab: 'journal', journalGame: G.game })}>Ouvrir le journal</button>
            </> : <p class="note">Le journal se remplit à chaque « +1 » : reviens après une session.</p>}
          </div>
        </section>
      </div>
      {ui.story && <StorySheet onClose={() => setUi({ story: false })} />}
    </div>
  );
}

function Tile({ n, label, onClick }: { n: string; label: string; onClick?: () => void }) {
  return onClick
    ? <button type="button" class="bilan-tile" onClick={onClick}><b>{n}</b><span>{label} →</span></button>
    : <span class="bilan-tile"><b>{n}</b><span>{label}</span></span>;
}
