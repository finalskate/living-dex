/* ==========================================================================
 * Session — « Tu es ici » : les captures utiles de la zone, en gros.
 * Hiérarchie validée : 1) zone + captures, 2) progression / prochain jalon /
 * aussi rentable, 3) (sur PC) le Pokédex en dessous.
 * ========================================================================== */

import { useMemo, useState } from 'preact/hooks';
import { nameOf, type FormKey } from '../home/forms';
import { IMPORTED_FROM_XLSX } from '../games/lgpe/data';
import { G } from '../games/current';
import { lg, lgId, lgpeCharm, catchOne, evolveSpareTo, setMilestone, shinyCount, shinyOdds, tradeIn, undoSpecimen, inBoxMap, type SaveData } from '../core/save';
import { celebiCount, celebiWaiting, homeDexProgress } from '../core/home';
import { KELDEO_KEYS } from '../games/swsh/data';
import { MELOETTA_KEYS } from '../games/sv/data';
import { ENAMORUS_KEYS } from '../games/pla/data';
import { DEX_BY_ID } from '../core/dexes';
import { townTrades, type TownTrade } from '../games/trades';
import { zoneTips, type Tip } from '../games/tips';
import { BallSelect } from './Journal';
import { useApp } from './ctx';
import { Art, Icon, RatePill, Ring, Bar, BoxIcon, typeVars, Empty } from './bits';
import { isRareMode, whyText, stepText, whereText, rateLabel } from './text';
import type { Plan } from '../games/types';

/* Le jeu affiché (G) : données, moteur, itinéraire. */
const isOpen: typeof G.E.isOpen = (a, b) => G.E.isOpen(a, b);
const milestoneLabel = (id: string) => G.E.milestoneLabel(id);
const findRoute: typeof G.R.findRoute = (a, b, c) => G.R.findRoute(a, b, c);

/** Zones accessibles classées par intérêt. */
export function rankedZones(plan: Plan) {
  return G.D.ZONES.filter(z => plan.done.has(z.req))
    .map(z => {
      const n = plan.zoneNeeds[z.id];
      const extra = n.gifts.filter(g => g.src && isOpen(g.src, plan.done)).length
        + n.trades.filter(t => isOpen(t.src, plan.done)).length + n.fixed.filter(f => isOpen(f.src, plan.done)).length;
      return { z, n, useful: n.open.length + extra, score: n.score + extra * 3 };
    })
    .filter(x => x.useful > 0)
    .sort((a, b) => b.score - a.score);
}

/** Prochain jalon non coché et ce qu'il débloque. */
export function nextMilestone(plan: Plan) {
  const m = G.D.MILESTONES.find(x => !plan.done.has(x.id));
  if (!m) return null;
  const unlocks = plan.captureList.filter(c => c.nextMilestone === m.id).reduce((n, c) => n + c.count, 0);
  return { m, unlocks };
}

export function Session() {
  const { save, plan, act, openMon, desktop, catchMon } = useApp();
  const g = lg(save);
  const zone = G.E.ZONE_BY_ID[g.zone] || G.D.ZONES[0];
  const zn = plan.zoneNeeds[zone.id];
  const zoneOpen = plan.done.has(zone.req);
  const [picker, setPicker] = useState(false);
  /** Jalon qui vient d'être validé : on propose les zones qu'il débloque. */
  const [unlocked, setUnlocked] = useState<string | null>(null);
  const [caught, setCaught] = useState<{ key: FormKey; id: string }[]>([]);
  const ranked = useMemo(() => rankedZones(plan), [plan]);

  const targets = zn.open.slice().sort((a, b) => (b.rate ?? 0.4) - (a.rate ?? 0.4)).map(t => {
    const c = plan.captureList.find(x => x.key === t.key);
    const rare = isRareMode(t.mode) || (t.rate ?? 0) < 5;
    let why = whyText(t.key, c?.for || [], plan);
    if (rare && G.D.hunt) why += ' · rare : monte ton combo';
    return { ...t, why };
  });
  const gifts = zn.gifts.filter(x => x.src && isOpen(x.src, plan.done));
  const town = townTrades(zone.id, plan, save).filter(t => t.open);
  const trades = town.filter(t => t.need > 0);
  const tips = zoneTips(zone.id, plan, save, town);
  const fixed = zn.fixed.filter(x => isOpen(x.src, plan.done));
  /** Prévus autrement (évolution…) mais rencontrables ici : bonus, non comptés. */
  const bonus = zoneOpen ? zn.bonus.slice().sort((a, b) => (b.rate ?? 0.4) - (a.rate ?? 0.4)) : [];
  const evolveNow = plan.evolveNow;
  const usefulCount = targets.reduce((n, t) => n + t.count, 0) + gifts.length + trades.length + fixed.length;

  const pct = Math.round(100 * plan.stats.owned / plan.stats.total);
  const next = nextMilestone(plan);
  const alt = ranked.find(r => r.z.id !== zone.id);

  function onCatch(key: FormKey) {
    const id = catchMon(key);
    setCaught(c => [...c, { key, id }]);
  }

  return (
    <div class="session">
      {g.importNotice && <ImportNotice />}
      {G.D.game === 'lgpe' && save.slots.find(x => x.id === lgId(save))?.version === 'pikachu' && <PikachuNotice />}
      <section class="session-grid" aria-label="Session de jeu">
        <div class="panel here">
          <div class="here-head">
            <div class="here-title">
              <span class="eyebrow">Tu es ici</span>
              <h1>{zone.name}</h1>
              <span class="sub">
                {usefulCount ? `${usefulCount} capture${usefulCount > 1 ? 's' : ''} utile${usefulCount > 1 ? 's' : ''}` : 'Rien d’utile ici pour l’instant'}
                {caught.length > 0 && ` · ${caught.length} faite${caught.length > 1 ? 's' : ''}`}
                {!zoneOpen && ` · pas encore accessible (${milestoneLabel(zone.req)})`}
              </span>
            </div>
            <button type="button" class="btn btn-ghost" onClick={() => setPicker(true)}>Changer de zone</button>
          </div>

          {zone.info && <p class="note">{zone.info}</p>}
          {G.D.hunt ? <HuntBar /> : <BallBar />}

          <div class="targets">
            {targets.map(t => <Target key={t.key} k={t.key} count={t.count} rate={t.rate} mode={t.mode} why={t.why} only={!!t.only}
              onCatch={() => onCatch(t.key)} onOpen={() => openMon(t.key)} />)}
            {fixed.map(f => (
              <ActionRow key={'f' + f.key} k={f.key} icon="star" title={nameOf(f.key)} text={`Rencontre fixe · ${f.src.note}`}
                label="Capturé" onDo={() => onCatch(f.key)} />
            ))}
            {gifts.map(x => {
              // Choix à faire (starter) : les trois sont proposés, « Choisi » retient le choix.
              const ask = plan.askChoice.find(c => c.group === x.src!.group);
              return (
                <ActionRow key={'g' + x.key} k={x.key} icon="gift" title={ask ? `${nameOf(x.key)} · au choix` : `${nameOf(x.key)} en cadeau`}
                  text={ask ? `${x.src!.note} : ${ask.keys.map(nameOf).join(', ')}. Les autres viendront plus tard (autre source du jeu, ou un ami).` : x.src!.note}
                  label={ask ? 'Je le choisis' : 'Reçu'} onDo={() => act(d => {
                    lg(d).gifts[x.src!.giftId!] = true;
                    if (x.src!.group) lg(d).choices[x.src!.group] = x.key;
                    catchOne(d, x.key, { kind: 'gift' });
                  }, `${nameOf(x.key)} reçu ✓`)} />
              );
            })}
            {trades.map(t => <TradeRow t={t} />)}
            {bonus.length > 0 && <span class="eyebrow bonus-title">Si tu les croises (prévus autrement)</span>}
            {bonus.map(b => (
              <ActionRow key={'b' + b.key} k={b.key} icon="sparkle" title={`${b.name} · ${rateLabel(b.rate, b.mode)}${b.mode === 'ciel' ? ' dans le ciel' : ''}`}
                text={`Sinon prévu : ${b.saves.map(stepText).join(', puis ')}. En attraper un t’épargne tout ça.`}
                label="Capturé" onDo={() => onCatch(b.key)} />
            ))}
            {!targets.length && !fixed.length && !gifts.length && !trades.length && (
              <BestZones ranked={ranked} current={zone.id} reason={zoneOpen ? 'Tout ce qui est utile ici est déjà fait.' : `Cette zone n’est pas encore accessible (${milestoneLabel(zone.req)}).`} />
            )}
          </div>

          {caught.length > 0 && (
            <div class="caught-strip">
              <span class="eyebrow">Capturés cette session</span>
              <div class="chips">
                {caught.map(c => (
                  <button type="button" class="chip chip-done" title="Annuler cette capture"
                    onClick={() => { act(d => { undoSpecimen(d, c.id); }, `Capture de ${nameOf(c.key)} annulée`); setCaught(cs => cs.filter(x => x.id !== c.id)); }}>
                    <Icon name="check" size={14} stroke={3} /> {nameOf(c.key)} <Icon name="undo" size={14} />
                  </button>
                ))}
              </div>
            </div>
          )}

          {next && !desktop && <NextMilestone next={next} onDone={setUnlocked} />}
        </div>

        <div class="side">
          <div class="panel progress-card">
            <Ring pct={pct} size={desktop ? 132 : 96}>
              <b>{pct} %</b><small>{plan.stats.owned} / {plan.stats.total}</small>
            </Ring>
            <div class="progress-bars">
              <span class="h3">{G.D.game === 'lgpe' ? 'HOME · Pokédex Let’s Go' : `Pokédex · ${G.D.title}`}</span>
              <div class="pbar"><div><span>{G.D.mainLabel}</span><b>{plan.stats.speciesOwned} / {plan.stats.speciesTotal}</b></div>
                <Bar value={plan.stats.speciesOwned} total={plan.stats.speciesTotal} /></div>
              {g.showAlola && <div class="pbar"><div><span>{G.D.extra.label}</span><b>{plan.stats.alolaOwned} / {plan.stats.alolaTotal}</b></div>
                <Bar value={plan.stats.alolaOwned} total={plan.stats.alolaTotal} color="var(--alola)" /></div>}
              {G.D.game === 'frlg' && <CelebiBar />}
              {G.D.game === 'bdsp' && <ManaphyBar />}
              {G.D.game === 'swsh' && <KeldeoBar />}
              {G.D.game === 'pla' && <EnamorusBar />}
              {G.D.game === 'sv' && <MeloettaBar />}
              {shinyCount(save) > 0 && <span class="note shiny-count">✨ {shinyCount(save)} chromatique{shinyCount(save) > 1 ? 's' : ''}</span>}
            </div>
          </div>
          {next && desktop && <NextMilestone next={next} onDone={setUnlocked} />}
          {alt && (
            <button type="button" class="panel alt-card" onClick={() => act(d => { lg(d).zone = alt.z.id; }, `Tu es ici : ${alt.z.name}`)}>
              <span class="eyebrow">Aussi rentable</span>
              <span class="h3">{alt.z.name} · {alt.useful} cible{alt.useful > 1 ? 's' : ''}</span>
              <span class="alt-mons">
                {alt.n.open.slice(0, 4).map(x => <Art k={x.key} size={44} />)}
                <span class="note">{alt.n.open.slice(0, 4).map(x => x.name).join(', ')}</span>
              </span>
            </button>
          )}
          {evolveNow.length > 0 && (
            <div class="panel">
              <span class="eyebrow">À faire évoluer (tu l’as en double)</span>
              <ul class="plain-list">
                {evolveNow.map(e => (
                  <li key={e.target} class="evo-row">
                    <span class="evo-mons"><Art k={e.from} size={40} /><Icon name="arrow" size={16} /><Art k={e.target} size={40} /></span>
                    <span class="evo-text">{e.steps.map(stepText).join(', puis ')}</span>
                    <button type="button" class="btn btn-yellow btn-sm" onClick={() => act(d => { evolveSpareTo(d, e.from, e.target, e.steps.map(st => st.to)); }, `${nameOf(e.target)} ✓`)}>Fait</button>
                  </li>
                ))}
              </ul>
            </div>
          )}
          <EggsPanel />
          {tips.length > 0 && <TipsPanel tips={tips} />}
          <Prepare />
        </div>
      </section>

      {picker && <ZonePicker onClose={() => setPicker(false)} ranked={ranked} />}
      {unlocked && <ZonePicker onClose={() => setUnlocked(null)} ranked={ranked} milestone={unlocked} />}
    </div>
  );
}

/**
 * Barre de chasse, discrète : combo en cours (même espèce à la suite) et
 * chances de shiny, Parfum / Charme Chroma, Ball « en main » pour les +1.
 * Rien ne dépend de l'heure : tu peux noter tes captures après coup.
 */
function HuntBar() {
  const { save, act } = useApp();
  const g = lg(save);
  const c = g.combo;
  const n = c?.n || 0;
  // Charme Chroma : déduit du Pokédex de la partie (150 de Kanto). Le bouton ne
  // sert plus qu'à corriger si l'appli n'a pas tout vu (Pokédex rempli avant elle).
  const dex = lgpeCharm(save);
  const charm = dex.has || g.charm;
  const odds = shinyOdds(n, g.lure, charm);
  const setN = (v: number) => act(d => { const x = lg(d); x.combo = v > 0 && x.combo ? { ...x.combo, n: v } : null; });
  return (
    <div class="huntbar" aria-label="Combo et Ball">
      <span class="hunt-combo" title="Combo de captures : même espèce à la suite. Ajuste-le si tu as raté ou fui une capture.">
        <span class="eyebrow">Combo</span>
        {c ? <b>{nameOf(c.form)} ×{n}</b> : <span class="note">aucun</span>}
        {c && <span class="stepper stepper-sm">
          <button type="button" onClick={() => setN(n - 1)} aria-label="Combo −1"><Icon name="minus" size={14} /></button>
          <button type="button" onClick={() => setN(n + 1)} aria-label="Combo +1"><Icon name="plus" size={14} /></button>
          <button type="button" onClick={() => setN(0)} aria-label="Combo cassé (remise à zéro)" title="Combo cassé"><Icon name="undo" size={14} /></button>
        </span>}
        <span class={'odds' + (n >= 31 ? ' odds-max' : '')} title="Chances qu’une apparition soit chromatique">✨ 1/{odds}</span>
      </span>
      <span class="hunt-opts">
        <button type="button" class={'chip' + (g.lure ? ' chip-on' : '')} aria-pressed={g.lure} onClick={() => act(d => { lg(d).lure = !g.lure; })}>Parfum</button>
        {dex.has
          ? <span class="chip chip-on chip-static" title="Déduit : les 150 de Kanto sont dans le Pokédex de cette partie">Charme Chroma ✓</span>
          : <button type="button" class={'chip' + (g.charm ? ' chip-on' : '')} aria-pressed={g.charm}
              title={`Déduit du Pokédex : ${dex.done}/150 de Kanto enregistrés. Appuie seulement si tu l’as déjà (Pokédex rempli avant l’appli).`}
              onClick={() => act(d => { lg(d).charm = !g.charm; })}>Charme Chroma{g.charm ? '' : ` · ${dex.done}/150`}</button>}
        <BallSelect value={g.ball} label="Ball utilisée pour les prochains +1" onChange={b => act(d => { lg(d).ball = b; })} />
      </span>
    </div>
  );
}

/** Rouge Feu : Ball en main pour les prochains +1 (pas de combo dans ce jeu). */
function BallBar() {
  const { save, act } = useApp();
  const g = lg(save);
  return (
    <div class="huntbar" aria-label="Ball">
      <span class="hunt-combo"><span class="odds" title="Chances qu’une rencontre soit chromatique (3e génération)">✨ 1/8192</span></span>
      <span class="hunt-opts"><BallSelect value={g.ball} label="Ball utilisée pour les prochains +1" onChange={b => act(d => { lg(d).ball = b; })} /></span>
    </div>
  );
}

export { celebiCount };
function CelebiBar() {
  const { save } = useApp();
  const n = celebiCount(save);
  const w = celebiWaiting(save);
  return (
    <div class="pbar" title="HOME ne lit pas le Pokédex de la partie : seuls les Pokémon transférés depuis Rouge Feu / Vert Feuille comptent">
      <div><span>Celebi (HOME) · 150 de Kanto transférés{w ? ` · ${w} prêts à transférer` : ''}</span><b>{n} / 150</b></div>
      <Bar value={n} total={150} color="var(--ok, #3aa55d)" />
    </div>
  );
}

/** Diamant / Perle : Manaphy chromatique quand les 150 de Sinnoh (sans Manaphy),
 *  attrapés ou éclos dans le jeu, sont passés par HOME. */
const SINNOH_150 = new Set(DEX_BY_ID.bdsp.parts[0].species.filter(n => n !== 490).map(String));
function ManaphyBar() {
  const { save } = useApp();
  const p = homeDexProgress(save, 'bdsp', SINNOH_150);
  return (
    <div class="pbar" title="Seuls comptent les Pokémon attrapés ou éclos dans Diamant Étincelant / Perle Scintillante et déposés dans HOME">
      <div><span>Manaphy chromatique (HOME) · 150 de Sinnoh déposés{p.waiting ? ` · ${p.waiting} prêts à déposer` : ''}</span><b>{p.done} / {p.total}</b></div>
      <Bar value={p.done} total={p.total} color="var(--ok, #3aa55d)" />
    </div>
  );
}

/** Épée / Bouclier : Keldeo chromatique quand Galar + Isolarmure + Couronneige
 *  (Zarude exclu), marqués Galar, sont dans HOME. Une forme compte pour son espèce. */
function KeldeoBar() {
  const { save } = useApp();
  const p = homeDexProgress(save, 'swsh', KELDEO_KEYS, undefined, true);
  return (
    <div class="pbar" title="Seuls comptent les Pokémon attrapés ou éclos dans Épée / Bouclier (et leurs DLC) et déposés dans HOME ; Zarude ne compte pas">
      <div><span>Keldeo chromatique (HOME) · Galar, Isolarmure, Couronneige déposés{p.waiting ? ` · ${p.waiting} prêts à déposer` : ''}</span><b>{p.done} / {p.total}</b></div>
      <Bar value={p.done} total={p.total} color="var(--ok, #3aa55d)" />
    </div>
  );
}

/** Écarlate / Violet : Meloetta chromatique quand Paldea + Septentria + les 240
 *  premiers de Myrtille, marqués Paldea, sont dans HOME. Une forme compte pour son espèce. */
function MeloettaBar() {
  const { save } = useApp();
  const p = homeDexProgress(save, 'sv', MELOETTA_KEYS, undefined, true);
  return (
    <div class="pbar" title="Seuls comptent les Pokémon attrapés ou éclos dans Écarlate / Violet (et leurs DLC) et déposés dans HOME ; Serpente-Eau, Vert-de-Fer et Pêchaminus ne comptent pas">
      <div><span>Meloetta chromatique (HOME) · Paldea, Septentria, Myrtille déposés{p.waiting ? ` · ${p.waiting} prêts à déposer` : ''}</span><b>{p.done} / {p.total}</b></div>
      <Bar value={p.done} total={p.total} color="var(--ok, #3aa55d)" />
    </div>
  );
}

/** Légendes Arceus : Amovénus chromatique quand le Pokédex de Hisui (242)
 *  est complet dans HOME avec des Pokémon venus de Légendes Arceus. */
function EnamorusBar() {
  const { save } = useApp();
  const p = homeDexProgress(save, 'pla', ENAMORUS_KEYS, undefined, true);
  return (
    <div class="pbar" title="Seuls comptent les Pokémon attrapés dans Légendes Arceus et déposés dans HOME ; ensuite, onglet Jeux de HOME → confirmer (Cadeau Mystère, une fois par compte Nintendo)">
      <div><span>Amovénus chromatique (HOME) · Hisui déposés{p.waiting ? ` · ${p.waiting} prêts à déposer` : ''}</span><b>{p.done} / {p.total}</b></div>
      <Bar value={p.done} total={p.total} color="var(--ok, #3aa55d)" />
    </div>
  );
}

/** Œufs à faire pondre à la Pension (Rouge Feu…), avec « +1 éclos ». */
function EggsPanel() {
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

/** Zone vide (ou fermée) : les 3 zones les plus rentables, prêtes à choisir. */
function BestZones({ ranked, current, reason }: { ranked: ReturnType<typeof rankedZones>; current: string; reason: string }) {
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

function Target(p: { k: FormKey; count: number; rate: number | null; mode: any; why: string; only: boolean; onCatch: () => void; onOpen: () => void }) {
  return (
    <div class="target" style={typeVars(p.k)}>
      <button type="button" class="target-sprite" onClick={p.onOpen} aria-label={`Fiche de ${nameOf(p.k)}`}>
        <Art k={p.k} size={56} />
      </button>
      <div class="target-body">
        <div class="target-name">
          <span class="name">{nameOf(p.k)}</span>
          {p.count > 1 && <span class="count">×{p.count}</span>}
          {p.only && <span class="only" title="Seul endroit accessible pour l’instant"><Icon name="star" size={13} stroke={2.6} /></span>}
          <RatePill rate={p.rate} mode={p.mode} />
        </div>
        <span class="why">{p.why}</span>
      </div>
      <button type="button" class="btn-catch" onClick={p.onCatch} aria-label={`+1 ${nameOf(p.k)} capturé`}>
        <Icon name="plus" size={22} stroke={3} /><span class="btn-catch-label">+1 capturé</span>
      </button>
    </div>
  );
}

/** Échange interne : ce que tu donnes, ce que tu reçois, combien il en faut et pour quoi. */
export function TradeRow({ t, compact }: { t: TownTrade; compact?: boolean }) {
  const { act, plan } = useApp();
  const forOthers = t.for.filter(k => k !== t.get);
  const why = [t.for.includes(t.get) ? 'à garder' : '', ...forOthers.map(k => `pour ${nameOf(k)}`)].filter(Boolean).join(' + ');
  const giveText = t.giveSpare > 0 ? `tu en as ${t.giveSpare} en double`
    : t.giveKept ? '⚠ pas de double : l’échange prendra ton seul exemplaire (il te manquera de nouveau)'
    : `⚠ il te faut d’abord un ${nameOf(t.give)} : ${whereText(t.give, plan)}`;
  return (
    <div class={'target target-action trade-row' + (compact ? ' compact' : '')} style={typeVars(t.get)}>
      <span class="target-sprite trade-sprites"><Art k={t.give} size={compact ? 36 : 44} alt="" /><Icon name="trade" size={16} /><Art k={t.get} size={compact ? 36 : 44} alt="" /></span>
      <div class="target-body">
        <div class="target-name"><span class="name">{nameOf(t.give)} → {nameOf(t.get)}</span>{t.need > 1 && <span class="count">×{t.need}</span>}</div>
        <span class="why wrap">{t.need ? `${why} · ` : 'Répétable : '}Centre Pokémon · donne un {nameOf(t.give)} ({giveText})</span>
      </div>
      <button type="button" class="btn btn-yellow" onClick={() => act(d => tradeIn(d, t.give, t.get))}>Échangé</button>
    </div>
  );
}

/** Astuces de la zone : échanges répétables, cadeaux déjà pris, conseils de chasse. */
function TipsPanel({ tips }: { tips: Tip[] }) {
  return (
    <details class="panel tips" open>
      <summary><span class="eyebrow">Astuces ici</span><span class="note">{tips.length}</span></summary>
      <ul class="plain-list tips-list">
        {tips.map(t => (
          <li class="tip">
            <Icon name={t.icon} size={16} />
            <span>{t.text}</span>
            {t.trade && <TradeRow t={t.trade} compact />}
          </li>
        ))}
      </ul>
    </details>
  );
}

function ActionRow(p: { k: FormKey; icon: string; title: string; text: string; label: string; onDo: () => void }) {
  return (
    <div class="target target-action" style={typeVars(p.k)}>
      <span class="target-sprite"><Art k={p.k} size={56} /></span>
      <div class="target-body">
        <div class="target-name"><Icon name={p.icon} size={16} /><span class="name">{p.title}</span></div>
        <span class="why wrap">{p.text}</span>
      </div>
      <button type="button" class="btn btn-yellow" onClick={p.onDo}>{p.label}</button>
    </div>
  );
}

function NextMilestone({ next, onDone }: { next: NonNullable<ReturnType<typeof nextMilestone>>; onDone: (id: string) => void }) {
  const { act, save } = useApp();
  const where = next.m.where ? G.E.ZONE_BY_ID[next.m.where] : null;
  const here = where && lg(save).zone === where.id;
  return (
    <div class="panel milestone-card">
      <svg aria-hidden="true" width="38" height="38" viewBox="0 0 24 24" class="badge-ico"><path d="M8 2h8l6 6v8l-6 6H8l-6-6V8z" fill="#ffcb05" stroke="currentColor" stroke-width="1.4" /><circle cx="12" cy="12" r="3.5" fill="#fff" stroke="currentColor" stroke-width="1.4" /></svg>
      <div class="milestone-body">
        <span class="eyebrow">Prochain jalon</span>
        <span class="h3">{next.m.label}</span>
        <span class="note">{next.m.hint}{next.unlocks ? ` · débloque ${next.unlocks} capture${next.unlocks > 1 ? 's' : ''}` : ''}</span>
        {where && <span class="note milestone-where"><Icon name="pin" size={14} /> À faire : {where.name}</span>}
        <div class="milestone-actions">
          {where && !here && (
            <button type="button" class="btn btn-ghost btn-sm" onClick={() => act(d => { lg(d).zone = where.id; }, `Tu es ici : ${where.name}`)}>
              J’y vais
            </button>
          )}
          <button type="button" class="btn btn-yellow btn-sm" onClick={() => { act(d => { setMilestone(d, next.m.id, true, next.m.label); }, `Jalon validé : ${next.m.label}`); onDone(next.m.id); }}>
            <Icon name="check" size={16} stroke={3} /> C’est fait
          </button>
        </div>
      </div>
    </div>
  );
}

/** Pierres à prévoir et captures débloquées plus tard. */
function Prepare() {
  const { plan, openMon } = useApp();
  const stones = Object.entries(plan.itemsNeeded).sort();
  const later: Record<string, { key: FormKey; count: number }[]> = {};
  plan.captureList.filter(c => !c.open.length && c.nextMilestone).forEach(c => {
    (later[c.nextMilestone!] = later[c.nextMilestone!] || []).push({ key: c.key, count: c.count });
  });
  const laterIds = Object.keys(later).sort((a, b) => G.E.MILESTONE_INDEX[a] - G.E.MILESTONE_INDEX[b]);
  if (!stones.length && !laterIds.length) return null;
  return (
    <details class="panel prepare">
      <summary><span class="eyebrow">À prévoir</span><span class="note">{stones.length} pierre(s) · {laterIds.length} jalon(s) à venir</span></summary>
      {stones.length > 0 && <>
        <span class="h4">Pierres évolutives</span>
        <ul class="plain-list">
          {stones.map(([it, n]) => {
            const st = G.D.STONES[it];
            return <li key={it}><b>{it} ×{n}</b> <span class="note">— {st?.price ? `${st.price.toLocaleString('fr-FR')} ₽ à Céladopole` : 'pas en vente'} · gratuites : {st?.free}</span></li>;
          })}
        </ul>
      </>}
      {laterIds.map(m => (
        <div key={m} class="later">
          <span class="h4">{milestoneLabel(m)} <span class="note">débloque {later[m].reduce((n, c) => n + c.count, 0)} capture(s)</span></span>
          <div class="chips">{later[m].map(c => <button type="button" class="chip" onClick={() => openMon(c.key)}>{nameOf(c.key)}{c.count > 1 && <b> ×{c.count}</b>}</button>)}</div>
        </div>
      ))}
    </details>
  );
}

/**
 * Choix de la zone. Avec `milestone` : affiché juste après avoir validé un
 * jalon — d'abord les zones qu'il vient d'ouvrir, puis les plus rentables.
 */
function ZonePicker({ onClose, ranked, milestone }: { onClose: () => void; ranked: ReturnType<typeof rankedZones>; milestone?: string }) {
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
function NextMoves({ cur, ranked, onPick }: { cur: string; ranked: ReturnType<typeof rankedZones>; onPick: (id: string) => void }) {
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
function Around({ cur, curName, byId, onPick }: { cur: string; curName: string; byId: Map<string, ReturnType<typeof rankedZones>[number]>; onPick: (id: string) => void }) {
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

/** Partie Pikachu : les tables de rencontre saisies sont celles d'Évoli. */
function PikachuNotice() {
  return (
    <div class="banner">
      <Icon name="warn" />
      <span>Partie <b>Pikachu</b> : les rencontres affichées sont encore celles d’Évoli. Les exclusivités de chaque version (Sabelette, Mystherbe, Caninos… côté Pikachu) seront saisies avec les données des versions ; d’ici là, note tes captures normalement.</span>
    </div>
  );
}

function ImportNotice() {
  const { act } = useApp();
  return (
    <div class="banner">
      <Icon name="warn" />
      <span>J’ai pré-rempli tes Pokémon depuis ton tableur ({IMPORTED_FROM_XLSX.length} cases, sans ton Évoli partenaire qui ne compte pas pour HOME) et ta progression jusqu’à la Grotte Sombre. Vérifie dans ta boîte : un Pokémon que tu as fait évoluer depuis se corrige dans sa fiche (« Autre… → A évolué en … »). Si tu utilisais la v1, importe plutôt son export JSON (Réglages).</span>
      <button type="button" class="btn btn-sm btn-yellow" onClick={() => act((d: SaveData) => { lg(d).importNotice = false; })}>C’est vérifié</button>
    </div>
  );
}

