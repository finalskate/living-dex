/* ==========================================================================
 * Session — « Ma partie » : la page centrale d'un jeu.
 * Validé (session 17) : à gauche le fil (ici et maintenant → prêtes sans
 * bouger → vers l'étape suivante, en chemin → pas pressé) ; à droite l'état
 * de la partie (progression + 2 étapes à cocher, extrait de carte, sac,
 * dernièrement). Sur téléphone, une seule colonne dans l'ordre de jeu.
 * ========================================================================== */

import { useMemo, useState } from 'preact/hooks';
import { nameOf, type FormKey } from '../home/forms';
import { IMPORTED_FROM_XLSX } from '../games/lgpe/data';
import { G } from '../games/current';
import { lg, lgId, lgpeCharm, catchOne, evolveSpareTo, setMilestone, shinyCount, shinyOdds, tradeIn, undoSpecimen, inBoxMap, pickItem, setBag, setLater, canUndo, undoEntry, type LogEntry, type SaveData } from '../core/save';
import { buildThread, storyCount, type Thread, type ThreadItem } from '../games/thread';
import { celebiCount, celebiWaiting, homeDexProgress } from '../core/home';
import { KELDEO_KEYS } from '../games/swsh/data';
import { MELOETTA_KEYS } from '../games/sv/data';
import { ENAMORUS_KEYS } from '../games/pla/data';
import { VOLCANION_KEYS } from '../games/za/data';
import { DEX_BY_ID } from '../core/dexes';
import { townTrades, type TownTrade } from '../games/trades';
import { zoneTips, type Tip } from '../games/tips';
import { BallSelect, ImportDetail, KIND_ICON, dayTitle, entryText, localDay } from './Journal';
import { bagItems, readyEvolutions, stillNeeded, usedItems, type BagItem } from '../games/bag';
import { StorySheet } from './Story';
import { hasQrScanner } from './QrCodes';
import { MapCanvas, mapOf } from './MapView';
import { useApp, type UiPrefs } from './ctx';
import { Art, Icon, RatePill, Bar, BoxIcon, typeVars, Empty } from './bits';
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
  const { save, plan, act, desktop, catchMon, ui, setUi } = useApp();
  const g = lg(save);
  const zone = G.E.ZONE_BY_ID[g.zone] || G.D.ZONES[0];
  const zn = plan.zoneNeeds[zone.id];
  const zoneOpen = plan.done.has(zone.req);
  const [picker, setPicker] = useState(false);
  /** Étape qui vient d'être validée : on propose les zones qu'elle débloque. */
  const [unlocked, setUnlocked] = useState<string | null>(null);
  const [caught, setCaught] = useState<{ key: FormKey; id: string }[]>([]);
  const ranked = useMemo(() => rankedZones(plan), [plan]);
  const bag = useMemo(() => bagItems(plan, save, zone.id), [plan, save, zone.id]);
  const evo = useMemo(() => readyEvolutions(plan, save), [plan, save]);

  /** Le fil : ici → sans bouger → en chemin vers l'étape suivante, numéroté. */
  const thread = useMemo(() => buildThread(plan, save, zone.id), [plan, save, zone.id]);
  const town = townTrades(zone.id, plan, save).filter(t => t.open);
  // Les objets à ramasser ici ont leur propre ligne (« Ramassée +1 ») : pas en double dans les astuces.
  const tips = zoneTips(zone.id, plan, save, town).filter(t => !t.item);
  /** Prévus autrement (évolution…) mais rencontrables ici : bonus, non comptés. */
  const bonus = zoneOpen ? zn.bonus.slice().sort((a, b) => (b.rate ?? 0.4) - (a.rate ?? 0.4)) : [];
  const usefulCount = thread.here.reduce((n, it) => n + (it.kind === 'capture' ? it.need!.count : ['fixed', 'gift', 'trade'].includes(it.kind) ? 1 : 0), 0);
  const itemsHere = thread.here.filter(it => it.kind === 'item' || it.kind === 'buy');

  function onCatch(key: FormKey) {
    const id = catchMon(key);
    setCaught(c => [...c, { key, id }]);
  }
  const filProps = { onCatch, onStory: setUnlocked };

  const here = (
    <section class="panel here" aria-label="Tu es ici">
      <div class="here-head">
        <div class="here-title">
          <span class="eyebrow">Tu es ici</span>
          <h1>{zone.name}</h1>
          <span class="sub">
            {usefulCount ? `${usefulCount} capture${usefulCount > 1 ? 's' : ''} utile${usefulCount > 1 ? 's' : ''}` : 'Aucune capture utile ici pour l’instant'}
            {itemsHere.length > 0 && ` · ${itemsHere.length} objet${itemsHere.length > 1 ? 's' : ''} à ramasser`}
            {caught.length > 0 && ` · ${caught.length} faite${caught.length > 1 ? 's' : ''}`}
            {!zoneOpen && ` · pas encore accessible (${milestoneLabel(zone.req)})`}
          </span>
        </div>
        <button type="button" class="btn btn-ghost" onClick={() => setPicker(true)}>Changer de zone</button>
      </div>

      {zone.info && <p class="note">{zone.info}</p>}
      {G.D.hunt ? <HuntBar /> : <BallBar />}

      <div class="targets">
        {thread.here.map(it => <FilItem key={it.id} it={it} {...filProps} />)}
        {bonus.length > 0 && <span class="eyebrow bonus-title">Si tu les croises (prévus autrement)</span>}
        {bonus.map(b => (
          <ActionRow key={'b' + b.key} k={b.key} icon="sparkle" title={`${b.name} · ${rateLabel(b.rate, b.mode)}${b.mode === 'ciel' ? ' dans le ciel' : ''}`}
            text={`Sinon prévu : ${b.saves.map(stepText).join(', puis ')}. En attraper un t’épargne tout ça.`}
            label="Capturé" onDo={() => onCatch(b.key)} />
        ))}
        {!thread.here.length && (
          <BestZones ranked={ranked} current={zone.id} reason={zoneOpen ? 'Tout ce qui est utile ici est déjà fait.' : `Cette zone n’est pas encore accessible (${milestoneLabel(zone.req)}).`} />
        )}
      </div>

      {caught.length > 0 && (
        <div class="caught-strip">
          <span class="eyebrow">Capturés à l’instant</span>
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
      {tips.length > 0 && <TipsPanel tips={tips} />}
    </section>
  );

  const ready = thread.ready.length > 0 && <ReadyPanel items={thread.ready} {...filProps} />;
  const progress = <ProgressPanel onDone={setUnlocked} />;
  const around = <AroundPanel ranked={ranked} />;
  const nextStep = <WayPanel thread={thread} {...filProps} />;
  const bagPanel = <BagPanel bag={bag} />;
  const later = <LaterPanel evo={evo} snoozed={thread.later} />;
  const recent = <RecentPanel />;

  return (
    <div class="partie">
      {g.importNotice && <ImportNotice />}
      {G.D.game === 'lgpe' && save.slots.find(x => x.id === lgId(save))?.version === 'pikachu' && <PikachuNotice />}
      {desktop ? (
        <div class="partie-grid">
          <div class="fil">{here}{ready}{nextStep}<EggsPanel />{later}</div>
          <aside class="rail" aria-label="Ta partie en un coup d’œil">{progress}{around}{recent}{bagPanel}</aside>
        </div>
      ) : (
        <div class="fil">{here}{ready}{progress}{around}{nextStep}{bagPanel}<EggsPanel />{later}{recent}</div>
      )}

      {picker && <ZonePicker onClose={() => setPicker(false)} ranked={ranked} />}
      {unlocked && <ZonePicker onClose={() => setUnlocked(null)} ranked={ranked} milestone={unlocked} />}
      {ui.story && <StorySheet onClose={() => setUi({ story: false })} />}
    </div>
  );
}

/* ----- Objets ------------------------------------------------------------------ */

/** Couleur d'un objet (pierres connues) ; les autres : teinte stable tirée du nom. */
const ITEM_COLOR: Record<string, string> = {
  'Pierre Feu': '#f08030', 'Pierre Eau': '#6890f0', 'Pierre Foudre': '#f8d030', 'Pierre Plante': '#78c850', 'Pierre Lune': '#a99bd0',
  'Pierre Glace': '#98d8e8', 'Pierre Soleil': '#f8b030', 'Pierre Éclat': '#eae4ff', 'Pierre Nuit': '#4a4a62', 'Pierre Aube': '#8fd6ff', 'Pierre Ovale': '#f3ead8'
};
function itemColor(item: string) {
  if (ITEM_COLOR[item]) return ITEM_COLOR[item];
  let h = 0;
  for (const c of item) h = (h * 31 + c.charCodeAt(0)) % 360;
  return `hsl(${h} 55% 62%)`;
}
export function ItemIcon({ item, size = 30 }: { item: string; size?: number }) {
  return (
    <svg class="item-ico" width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 2.5 20 9l-8 12.5L4 9z" fill={itemColor(item)} stroke="currentColor" stroke-width="1.3" stroke-linejoin="round" />
      <path d="M4 9h16M12 2.5 9 9l3 12.5L15 9z" fill="none" stroke="currentColor" stroke-width=".7" opacity=".45" />
    </svg>
  );
}

const usesText = (b: BagItem) => {
  const names = [...new Set(b.uses.map(u => nameOf(u.target)))];
  return names.length > 3 ? `${names.slice(0, 3).join(', ')}…` : names.join(', ');
};

/* ----- Le fil : une ligne par chose à faire, numérotée ------------------------- */

interface FilProps { onCatch: (k: FormKey) => void; onStory: (id: string) => void }

/** Ce dont la ligne dépend : « dès que tu as : Pierre Lune (n° 7) ». */
const waitText = (it: ThreadItem) => it.wait ? `${it.wait.text}${it.wait.on ? ` (n° ${it.wait.on.n})` : ''}` : '';
const itemLabel = (it: ThreadItem) => it.bag?.item ?? (it.key ? nameOf(it.key) : it.milestone?.label ?? '');

/** Numéro sur le fil + « Pas maintenant » (revient après la prochaine étape cochée). */
function FilNum({ n }: { n: number }) {
  return <span class="fil-num" aria-label={`n° ${n}`}>{n}</span>;
}
function LaterBtn({ it }: { it: ThreadItem }) {
  const { act, plan } = useApp();
  if (it.kind === 'story' || it.kind === 'after') return null;
  return (
    <button type="button" class="icon-btn later-btn" title="Pas maintenant (revient après ta prochaine étape d’histoire)" aria-label={`Pas maintenant : ${itemLabel(it)}`}
      onClick={() => act(d => { setLater(d, it.id, storyCount(plan)); }, `${itemLabel(it)} mis de côté jusqu’à ta prochaine étape`)}>
      <Icon name="snooze" size={18} />
    </button>
  );
}

/** Une ligne du fil, selon sa nature. `compact` : en chemin (pas encore sur place). */
function FilItem({ it, compact, onCatch, onStory }: { it: ThreadItem; compact?: boolean } & FilProps) {
  const { act, plan, openMon } = useApp();
  const wait = waitText(it);
  switch (it.kind) {
    case 'capture': {
      const t = it.need!;
      const c = plan.captureList.find(x => x.key === t.key);
      const rare = isRareMode(t.mode) || (t.rate ?? 0) < 5;
      let why = whyText(t.key, c?.for || [], plan);
      if (rare && G.D.hunt) why += ' · rare : monte ton combo';
      return <Target it={it} compact={compact} k={t.key} count={t.count} rate={t.rate} mode={t.mode} why={why} only={!!t.only}
        onCatch={() => onCatch(t.key)} onOpen={() => openMon(t.key)} />;
    }
    case 'fixed':
      return <ActionRow it={it} compact={compact} k={it.key!} icon="star" title={nameOf(it.key!)} text={`Rencontre fixe · ${it.src!.note}`}
        label="Capturé" onDo={() => onCatch(it.key!)} />;
    case 'gift': {
      // Choix à faire (starter) : les trois sont proposés, « Choisi » retient le choix.
      const x = it.src!;
      const ask = plan.askChoice.find(c => c.group === x.group);
      return (
        <ActionRow it={it} compact={compact} k={it.key!} icon="gift" title={ask ? `${nameOf(it.key!)} · au choix` : `${nameOf(it.key!)} en cadeau`}
          text={ask ? `${x.note} : ${ask.keys.map(nameOf).join(', ')}. Les autres viendront plus tard (autre source du jeu, ou un ami).` : x.note}
          label={ask ? 'Je le choisis' : 'Reçu'} onDo={() => act(d => {
            lg(d).gifts[x.giftId!] = true;
            if (x.group) lg(d).choices[x.group] = it.key!;
            catchOne(d, it.key!, { kind: 'gift' });
          }, `${nameOf(it.key!)} reçu ✓`)} />
      );
    }
    case 'after': {
      const x = it.src!;
      const gift = x.mode === 'cadeau';
      return <ActionRow it={it} compact={compact} k={it.key!} icon={gift ? 'gift' : 'star'} title={gift ? `${nameOf(it.key!)} en cadeau` : nameOf(it.key!)}
        text={`${wait} · ${x.note}`} label={gift ? 'Reçu' : 'Capturé'} onDo={() => act(d => {
          if (gift && x.giftId) lg(d).gifts[x.giftId] = true;
          catchOne(d, it.key!, { kind: gift ? 'gift' : 'catch' });
        }, `${nameOf(it.key!)} ${gift ? 'reçu' : 'capturé'} ✓`)} />;
    }
    case 'trade':
      return <TradeRow t={it.trade!} it={it} compact={compact} />;
    case 'item': case 'buy':
      return <ItemRow it={it} compact={compact} />;
    case 'evolve':
      return <EvoRow it={it} compact={compact} />;
    case 'story':
      return <StoryRow it={it} onStory={onStory} />;
  }
}

/** Objet à ramasser (ou à acheter) : « +1 » le met dans le sac. */
function ItemRow({ it, compact }: { it: ThreadItem; compact?: boolean }) {
  const { act } = useApp();
  const b = it.bag!;
  const buy = it.kind === 'buy';
  return (
    <div class={'target target-action item-row' + (compact ? ' compact' : '')}>
      <FilNum n={it.n} />
      <span class="target-sprite item-sprite"><ItemIcon item={b.item} size={compact ? 26 : 34} /></span>
      <div class="target-body">
        <div class="target-name"><span class="name">{b.item}</span><span class="note">· {buy ? `en boutique${b.info?.price ? `, ${b.info.price.toLocaleString('fr-FR')} ₽` : ''}` : it.spot!.note}</span></div>
        <span class="why wrap">Pour {usesText(b)} · tu en as {b.have}, il en faut {b.need}{it.spot?.daily ? ' · il en réapparaît une chaque jour' : ''}{buy ? ` · ${it.spot!.note}` : ''}</span>
      </div>
      <button type="button" class={'btn ' + (compact ? 'btn-ghost btn-sm' : 'btn-yellow')} onClick={() => act(d => { pickItem(d, b.item); }, `${b.item} dans ton sac (${b.have + 1})`)}>{buy ? 'Achetée +1' : 'Ramassée +1'}</button>
      <LaterBtn it={it} />
    </div>
  );
}

/** Évolution : prête (le double + l'objet), ou en attente d'un objet trouvé plus haut sur le fil. */
function EvoRow({ it, compact }: { it: ThreadItem; compact?: boolean }) {
  const { act, openMon } = useApp();
  const e = it.evo!;
  const sz = compact ? 34 : 44;
  return (
    <div class={'target target-action evo-item' + (it.wait ? ' wait' : '') + (compact ? ' compact' : '')}>
      <FilNum n={it.n} />
      <button type="button" class="evo-mons link" onClick={() => openMon(e.target)} aria-label={`Fiche de ${nameOf(e.target)}`}><Art k={e.from} size={sz} /><Icon name="arrow" size={14} /><Art k={e.target} size={sz} /></button>
      <div class="target-body">
        <div class="target-name"><Icon name="evolve" size={16} /><span class="name">{nameOf(e.from)} → {nameOf(e.target)}</span></div>
        <span class="why wrap">{it.wait ? `${waitText(it)} · ` : 'tu l’as en double ✓ · '}{e.steps.map(stepText).join(', puis ')}</span>
      </div>
      <button type="button" class={'btn btn-sm ' + (it.wait ? 'btn-ghost' : 'btn-yellow')} onClick={() => act(d => { evolveSpareTo(d, e.from, e.target, e.steps.map(st => st.to), e.items); }, `${nameOf(e.target)} ✓${e.items.length ? ` · sac : ${e.items.map(it => `−1 ${it}`).join(', ')}` : ''}`)}>Fait</button>
      <LaterBtn it={it} />
    </div>
  );
}

/** L'étape d'histoire, sur le fil : ce qu'elle débloque, « C'est fait ». */
function StoryRow({ it, onStory }: { it: ThreadItem; onStory: (id: string) => void }) {
  const { act, openMon } = useApp();
  const m = it.milestone!;
  const n = it.unlockCount || 0;
  return (
    <div class="target target-action story-row">
      <FilNum n={it.n} />
      <svg aria-hidden="true" width="40" height="40" viewBox="0 0 24 24" class="badge-ico"><path d="M8 2h8l6 6v8l-6 6H8l-6-6V8z" fill="#ffcb05" stroke="currentColor" stroke-width="1.4" /><circle cx="12" cy="12" r="3.5" fill="#fff" stroke="currentColor" stroke-width="1.4" /></svg>
      <div class="target-body">
        <span class="eyebrow">Étape d’histoire</span>
        <div class="target-name"><span class="name">{m.label}</span></div>
        <span class="why wrap">{[m.hint, n ? `débloque ${n} capture${n > 1 ? 's' : ''}` : ''].filter(Boolean).join(' · ')}</span>
        {it.unlocks!.length > 0 && <span class="story-mons">{it.unlocks!.slice(0, 8).map(k => <button type="button" class="link" onClick={() => openMon(k)} aria-label={`Fiche de ${nameOf(k)}`}><BoxIcon k={k} scale={1} /></button>)}{it.unlocks!.length > 8 && <span class="note">+{it.unlocks!.length - 8}</span>}</span>}
      </div>
      <button type="button" class="btn btn-yellow btn-sm" onClick={() => { act(d => { setMilestone(d, m.id, true, m.label); }, `Étape faite : ${m.label}`); onStory(m.id); }}>
        <Icon name="check" size={16} stroke={3} /> C’est fait
      </button>
    </div>
  );
}

/** Évolutions prêtes : le double est là et l'objet est dans le sac. */
function ReadyPanel({ items, ...p }: { items: ThreadItem[] } & FilProps) {
  return (
    <section class="panel ready" aria-label="Prêtes maintenant">
      <div class="panel-head"><span class="eyebrow">Sans bouger · prêtes maintenant</span><span class="note">tu as le double et l’objet</span></div>
      <div class="targets">{items.map(it => <FilItem key={it.id} it={it} {...p} />)}</div>
    </section>
  );
}

/** Le sac : chaque objet du plan, combien tu en as, à quoi il sert, où le trouver. */
function BagPanel({ bag }: { bag: BagItem[] }) {
  if (!bag.length) return null;
  const missing = bag.reduce((n, b) => n + stillNeeded(b), 0);
  return (
    <section class="panel bag" id="bag" aria-label="Sac">
      <div class="panel-head"><span class="eyebrow">Sac</span><span class="note">{missing ? `${missing} objet${missing > 1 ? 's' : ''} encore à trouver` : 'tout ce qu’il faut est dans ton sac'}</span></div>
      <ul class="plain-list bag-list">{bag.map((b, i) => <BagRow key={b.item} b={b} first={i === 0} />)}</ul>
    </section>
  );
}

function BagRow({ b, first }: { b: BagItem; first: boolean }) {
  const { act, openMon } = useApp();
  const readyN = b.uses.filter(u => u.ready).length;
  // Seul le premier (celui qui débloque le plus d'évolutions) est ouvert d'office.
  const [open, setOpen] = useState(first && readyN > 0 && b.have < b.need);
  const set = (n: number) => act(d => { setBag(d, b.item, n); }, `${b.item} : ${Math.max(0, n)} dans ton sac`);
  return (
    <li class="bag-item">
      <div class="bag-top">
        <ItemIcon item={b.item} />
        <button type="button" class="bag-name" aria-expanded={open} onClick={() => setOpen(o => !o)}>
          <b>{b.item}</b>
          <span class={'badge ' + (b.have >= b.need ? 'badge-own' : readyN ? 'badge-now' : 'badge-later')}>{b.have} / {b.need}</span>
          <Icon name="chevron" size={14} />
        </button>
        <span class="stepper stepper-sm" aria-label={`${b.item} dans ton sac`}>
          <button type="button" onClick={() => set(b.have - 1)} disabled={!b.have} aria-label={`Une ${b.item} de moins`}><Icon name="minus" size={14} /></button>
          <b>{b.have}</b>
          <button type="button" onClick={() => set(b.have + 1)} aria-label={`Une ${b.item} de plus`}><Icon name="plus" size={14} /></button>
        </span>
      </div>
      {open && <>
        <ul class="plain-list bag-uses">
          {b.uses.map(u => (
            <li>
              <button type="button" class="evo-mons link" onClick={() => openMon(u.target)} aria-label={`Fiche de ${nameOf(u.target)}`}><Art k={u.raw} size={32} /><Icon name="arrow" size={12} /><Art k={u.target} size={32} /></button>
              <span class="bag-use-text"><b>{nameOf(u.raw)} → {nameOf(u.target)}</b>
                {u.ready ? <span class="yes">tu l’as en double ✓{u.tradeAt ? ` · échange d’abord (${u.tradeAt})` : ''}</span> : <span class="no">il te faut d’abord un {nameOf(u.raw)}</span>}
                {u.friend && <span class="note">en le tenant, pendant un échange avec un ami</span>}</span>
            </li>
          ))}
        </ul>
        <p class="note">{b.info ? <>Où : {b.info.free}{b.info.price ? ` · ${b.info.price.toLocaleString('fr-FR')} ₽ (${G.D.shop.text})` : ''}</> : 'Lieu pas encore noté pour ce jeu.'}</p>
      </>}
    </li>
  );
}

/* ----- Ta partie en un coup d'œil ---------------------------------------------- */

/** Progression + les 2 prochaines étapes à cocher + « Toute l'histoire ». */
function ProgressPanel({ onDone }: { onDone: (id: string) => void }) {
  const { save, plan, act, setUi, openQr } = useApp();
  const g = lg(save);
  const pct = Math.round(100 * plan.stats.owned / plan.stats.total);
  const todo = G.D.MILESTONES.filter(m => m.id !== 'depart' && !plan.done.has(m.id));
  const doneN = G.D.MILESTONES.length - todo.length;
  const unlocks = (id: string) => plan.captureList.filter(c => c.nextMilestone === id).reduce((n, c) => n + c.count, 0);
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
        {G.D.game === 'frlg' && <CelebiBar />}
        {G.D.game === 'bdsp' && <ManaphyBar />}
        {G.D.game === 'swsh' && <KeldeoBar />}
        {G.D.game === 'pla' && <EnamorusBar />}
        {G.D.game === 'sv' && <MeloettaBar />}
        {G.D.game === 'za' && <VolcanionBar />}
        {hasQrScanner() && <button type="button" class="chip qr-open" onClick={() => openQr('scan')}><Icon name="qr" size={16} /> Codes QR · Scanner des Îles, Magearna</button>}
        {shinyCount(save) > 0 && <span class="note shiny-count">✨ {shinyCount(save)} chromatique{shinyCount(save) > 1 ? 's' : ''}</span>}
      </div>

      <span class="eyebrow pm-steps">Prochaines étapes</span>
      {todo.length ? todo.slice(0, 2).map(m => {
        const where = m.where ? G.E.ZONE_BY_ID[m.where] : null;
        const n = unlocks(m.id);
        return (
          <label class="step-check" data-ms={m.id}>
            <input type="checkbox" checked={false} onChange={() => { act(d => { setMilestone(d, m.id, true, m.label); }, `Étape faite : ${m.label}`); onDone(m.id); }} />
            <span class="step-body"><b>{m.label}</b>
              <span class="note">{[where?.name, n ? `débloque ${n} capture${n > 1 ? 's' : ''}` : m.hint].filter(Boolean).join(' · ')}</span></span>
          </label>
        );
      }) : <p class="note">Toute l’histoire est faite ✓</p>}
      <button type="button" id="open-story" class="btn btn-ghost btn-sm" onClick={() => setUi({ story: true })}>Toute l’histoire, choix et cadeaux ({doneN} / {G.D.MILESTONES.length})</button>
    </section>
  );
}

/** Extrait de carte centré sur ta zone et ses voisines + « Si tu bouges ». */
function AroundPanel({ ranked }: { ranked: ReturnType<typeof rankedZones> }) {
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
function WayPanel({ thread, ...p }: { thread: Thread } & FilProps) {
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
            <div class="targets">{s.items.map(it => <FilItem key={it.id} it={it} compact={!isHere && it.kind !== 'story'} {...p} />)}</div>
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
function LaterPanel({ evo, snoozed }: { evo: ReturnType<typeof readyEvolutions>; snoozed: ThreadItem[] }) {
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
function RecentPanel() {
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
      <span class="hunt-combo">{G.D.game === 'vc1'
        ? <span class="odds" title="La 1re génération n’a pas de chromatiques ; Poké Transporter en fait un selon ses DV (comme Or / Argent / Cristal)">✨ au transfert, ≈ 1/8192</span>
        : <span class="odds" title="Chances qu’une rencontre soit chromatique, sans Charme Chroma">✨ 1/{G.D.game === 'frlg' || G.D.game === 'vc2' ? 8192 : 4096}</span>}</span>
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

/** Légendes Z-A : Volcanion chromatique quand les Pokédex d'Illumis et
 *  d'Extra Illumis (et celui des Méga-Évolutions, en jeu) sont complets dans
 *  HOME avec des Pokémon venus de Légendes Z-A. */
function VolcanionBar() {
  const { save } = useApp();
  const p = homeDexProgress(save, 'za', VOLCANION_KEYS, undefined, true);
  return (
    <div class="pbar" title="Seuls comptent les Pokémon attrapés dans Légendes Z-A et déposés dans HOME ; le Pokédex des Méga-Évolutions (en jeu) compte aussi ; ensuite, onglet Jeux de HOME → confirmer">
      <div><span>Volcanion chromatique (HOME) · Illumis, Extra Illumis déposés{p.waiting ? ` · ${p.waiting} prêts à déposer` : ''}</span><b>{p.done} / {p.total}</b></div>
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

function Target(p: { it?: ThreadItem; compact?: boolean; k: FormKey; count: number; rate: number | null; mode: any; why: string; only: boolean; onCatch: () => void; onOpen: () => void }) {
  return (
    <div class={'target' + (p.compact ? ' compact' : '')} style={typeVars(p.k)}>
      {p.it && <FilNum n={p.it.n} />}
      <button type="button" class="target-sprite" onClick={p.onOpen} aria-label={`Fiche de ${nameOf(p.k)}`}>
        <Art k={p.k} size={p.compact ? 40 : 56} />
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
      {p.it && <LaterBtn it={p.it} />}
    </div>
  );
}

/** Échange interne : ce que tu donnes, ce que tu reçois, combien il en faut et pour quoi. */
export function TradeRow({ t, compact, it }: { t: TownTrade; compact?: boolean; it?: ThreadItem }) {
  const { act, plan } = useApp();
  const forOthers = t.for.filter(k => k !== t.get);
  const why = [t.for.includes(t.get) ? 'à garder' : '', ...forOthers.map(k => `pour ${nameOf(k)}`)].filter(Boolean).join(' + ');
  const giveText = t.giveSpare > 0 ? `tu en as ${t.giveSpare} en double`
    : t.giveKept ? '⚠ pas de double : l’échange prendra ton seul exemplaire (il te manquera de nouveau)'
    : it?.wait?.on ? waitText(it)
    : `⚠ il te faut d’abord un ${nameOf(t.give)} : ${whereText(t.give, plan)}`;
  return (
    <div class={'target target-action trade-row' + (compact ? ' compact' : '') + (it?.wait ? ' wait' : '')} style={typeVars(t.get)}>
      {it && <FilNum n={it.n} />}
      <span class="target-sprite trade-sprites"><Art k={t.give} size={compact ? 36 : 44} alt="" /><Icon name="trade" size={16} /><Art k={t.get} size={compact ? 36 : 44} alt="" /></span>
      <div class="target-body">
        <div class="target-name"><span class="name">{nameOf(t.give)} → {nameOf(t.get)}</span>{t.need > 1 && <span class="count">×{t.need}</span>}</div>
        <span class="why wrap">{t.need ? `${why} · ` : 'Répétable : '}Centre Pokémon · donne un {nameOf(t.give)} ({giveText})</span>
      </div>
      <button type="button" class={'btn ' + (it && compact ? 'btn-ghost btn-sm' : 'btn-yellow')} onClick={() => act(d => tradeIn(d, t.give, t.get))}>Échangé</button>
      {it && <LaterBtn it={it} />}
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

function ActionRow(p: { it?: ThreadItem; compact?: boolean; k: FormKey; icon: string; title: string; text: string; label: string; onDo: () => void }) {
  const wait = !!p.it?.wait;
  return (
    <div class={'target target-action' + (p.compact ? ' compact' : '') + (wait ? ' wait' : '')} style={typeVars(p.k)}>
      {p.it && <FilNum n={p.it.n} />}
      <span class="target-sprite"><Art k={p.k} size={p.compact ? 40 : 56} /></span>
      <div class="target-body">
        <div class="target-name"><Icon name={p.icon} size={16} /><span class="name">{p.title}</span></div>
        <span class="why wrap">{p.text}</span>
      </div>
      <button type="button" class={'btn ' + (wait || p.compact ? 'btn-ghost btn-sm' : 'btn-yellow')} onClick={p.onDo}>{p.label}</button>
      {p.it && <LaterBtn it={p.it} />}
    </div>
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
      <span>J’ai pré-rempli tes Pokémon depuis ton tableur ({IMPORTED_FROM_XLSX.length} cases, sans ton Évoli partenaire qui ne compte pas pour HOME) et ta progression jusqu’à la Grotte Sombre. Vérifie dans ta boîte : un Pokémon que tu as fait évoluer depuis se corrige dans sa fiche (« Évolué, relâché… → A évolué en … »). Si tu utilisais la v1, importe plutôt son export JSON (Réglages).</span>
      <button type="button" class="btn btn-sm btn-yellow" onClick={() => act((d: SaveData) => { lg(d).importNotice = false; })}>C’est vérifié</button>
    </div>
  );
}

