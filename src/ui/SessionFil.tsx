/* ==========================================================================
 * Le fil de « Ma partie » : une ligne par chose à faire (capture, objet, évolution, étape, échange, astuces).
 * Extrait de Session.tsx (« Ma partie »).
 * ========================================================================== */

import { useState } from 'preact/hooks';
import { nameOf, type FormKey } from '../home/forms';
import { G } from '../games/current';
import { catchOne, evolveSpareTo, setMilestone, tradeIn, pickItem, setBag, setLater } from '../core/save';
import { storyCount, type ThreadItem } from '../games/thread';
import { type TownTrade } from '../games/trades';
import { type Tip } from '../games/tips';
import { stillNeeded, type BagItem } from '../games/bag';
import { useApp } from './ctx';
import { Art, Icon, RatePill, BoxIcon, typeVars } from './bits';
import { isRareMode, whyText, stepText, whereText } from './text';
import { GuideButtons } from './Guide';

/* ----- Objets ------------------------------------------------------------------ */

/** Couleur d'un objet (pierres connues) ; les autres : teinte stable tirée du nom. */
export const ITEM_COLOR: Record<string, string> = {
  'Pierre Feu': '#f08030', 'Pierre Eau': '#6890f0', 'Pierre Foudre': '#f8d030', 'Pierre Plante': '#78c850', 'Pierre Lune': '#a99bd0',
  'Pierre Glace': '#98d8e8', 'Pierre Soleil': '#f8b030', 'Pierre Éclat': '#eae4ff', 'Pierre Nuit': '#4a4a62', 'Pierre Aube': '#8fd6ff', 'Pierre Ovale': '#f3ead8'
};
export function itemColor(item: string) {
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

export const usesText = (b: BagItem) => {
  const names = [...new Set(b.uses.map(u => nameOf(u.target)))];
  return names.length > 3 ? `${names.slice(0, 3).join(', ')}…` : names.join(', ');
};

/* ----- Le fil : une ligne par chose à faire, numérotée ------------------------- */

export interface FilProps { onCatch: (k: FormKey) => void; onStory: (id: string) => void }

/** Ce dont la ligne dépend : « dès que tu as : Pierre Lune (n° 7) ». */
export const waitText = (it: ThreadItem) => it.wait ? `${it.wait.text}${it.wait.on ? ` (n° ${it.wait.on.n})` : ''}` : '';
/** Clé d'affichage : l'id peut être partagé (les starters au choix ont le même cadeau, et « Pas maintenant »
 *  les met de côté ensemble), d'où le Pokémon en plus. */
export const itemKey = (it: ThreadItem) => it.key ? `${it.id}|${it.key}` : it.id;
export const itemLabel = (it: ThreadItem) => it.bag?.item ?? (it.key ? nameOf(it.key) : it.milestone?.label ?? '');

/** Numéro sur le fil + « Pas maintenant » (revient après la prochaine étape cochée). */
export function FilNum({ n }: { n: number }) {
  return <span class="fil-num" aria-label={`n° ${n}`}>{n}</span>;
}
export function LaterBtn({ it }: { it: ThreadItem }) {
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
export function FilItem({ it, compact, onCatch, onStory }: { it: ThreadItem; compact?: boolean } & FilProps) {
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
            catchOne(d, it.key!, { kind: 'gift', gift: x.giftId ?? undefined, choice: x.group ?? undefined });
          }, `${nameOf(it.key!)} reçu ✓`)} />
      );
    }
    case 'after': {
      const x = it.src!;
      const gift = x.mode === 'cadeau';
      return <ActionRow it={it} compact={compact} k={it.key!} icon={gift ? 'gift' : 'star'} title={gift ? `${nameOf(it.key!)} en cadeau` : nameOf(it.key!)}
        text={`${wait} · ${x.note}`} label={gift ? 'Reçu' : 'Capturé'} onDo={() => act(d => {
          catchOne(d, it.key!, { kind: gift ? 'gift' : 'catch', ...(gift && x.giftId ? { gift: x.giftId } : {}) });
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
export function ItemRow({ it, compact }: { it: ThreadItem; compact?: boolean }) {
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
export function EvoRow({ it, compact }: { it: ThreadItem; compact?: boolean }) {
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
export function StoryRow({ it, onStory }: { it: ThreadItem; onStory: (id: string) => void }) {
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
export function ReadyPanel({ items, ...p }: { items: ThreadItem[] } & FilProps) {
  return (
    <section class="panel ready" aria-label="Prêtes maintenant">
      <div class="panel-head"><span class="eyebrow">Sans bouger · prêtes maintenant</span><span class="note">tu as le double et l’objet</span></div>
      <div class="targets">{items.map(it => <FilItem key={itemKey(it)} it={it} {...p} />)}</div>
    </section>
  );
}

/** Le sac : chaque objet du plan, combien tu en as, à quoi il sert, où le trouver. */
export function BagPanel({ bag }: { bag: BagItem[] }) {
  if (!bag.length) return null;
  const missing = bag.reduce((n, b) => n + stillNeeded(b), 0);
  return (
    <section class="panel bag" id="bag" aria-label="Sac">
      <div class="panel-head"><span class="eyebrow">Sac</span><span class="note">{missing ? `${missing} objet${missing > 1 ? 's' : ''} encore à trouver` : 'tout ce qu’il faut est dans ton sac'}</span></div>
      <ul class="plain-list bag-list">{bag.map((b, i) => <BagRow key={b.item} b={b} first={i === 0} />)}</ul>
    </section>
  );
}

export function BagRow({ b, first }: { b: BagItem; first: boolean }) {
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
        <GuideButtons items={[b.item]} />
      </>}
    </li>
  );
}

export function Target(p: { it?: ThreadItem; compact?: boolean; k: FormKey; count: number; rate: number | null; mode: any; why: string; only: boolean; onCatch: () => void; onOpen: () => void }) {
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
        {!p.compact && <GuideButtons forms={[p.k]} small />}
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
export function TipsPanel({ tips }: { tips: Tip[] }) {
  /** Les astuces ne doivent jamais noyer « Tu es ici » : 3 visibles, le reste sur demande. */
  const SHOWN = 3;
  const [all, setAll] = useState(false);
  const shown = all || tips.length <= SHOWN + 1 ? tips : tips.slice(0, SHOWN);
  return (
    <details class="panel tips" open>
      <summary><span class="eyebrow">Astuces ici</span><span class="note">{tips.length}</span></summary>
      <ul class="plain-list tips-list">
        {shown.map(t => (
          <li class="tip">
            <Icon name={t.icon} size={16} />
            <span>{t.text}{t.bag && <> <button type="button" class="link" onClick={() => document.getElementById('bag')?.scrollIntoView({ block: 'start', behavior: 'smooth' })}>Voir le Sac</button></>}</span>
            {t.trade && <TradeRow t={t.trade} compact />}
          </li>
        ))}
      </ul>
      {shown.length < tips.length && (
        <button type="button" class="btn btn-ghost btn-sm tips-more" onClick={() => setAll(true)}>Voir les {tips.length - shown.length} autres astuces</button>
      )}
    </details>
  );
}

export function ActionRow(p: { it?: ThreadItem; compact?: boolean; k: FormKey; icon: string; title: string; text: string; label: string; onDo: () => void }) {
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
