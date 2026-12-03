/* ==========================================================================
 * Rescue — HOME → Sauvetage 3DS : la marche à suivre avant la fermeture de
 * Pokémon Bank (26/02/2027), cochée étape par étape. Calcul : core/rescue.ts
 * (+ core/where.ts pour ce que seule la 3DS peut donner).
 * ========================================================================== */

import { useState } from 'preact/hooks';
import { nameOf, type FormKey } from '../home/forms';
import { BANK_END, GAME_BY_ID, type GameId } from '../core/catalog';
import { sendSlotToHome, setActiveSlot, slotSpecimens, type SaveSlot } from '../core/save';
import { DS5_STEP, RESCUE_TARGET, addCartridge, cartridges, daysLeft, finishStory, rescueGroups, rescueProgress, rescueSlots, toggleRescue, type RescueGroup } from '../core/rescue';
import type { GameView } from '../core/nav';
import { useApp } from './ctx';
import { BoxIcon, Bar, Icon } from './bits';
import { useWhere } from './Where';

const fmtDay = (t: number | string) => new Date(t).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
const fmtShort = (iso: string) => new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });

export function RescueView() {
  const { save } = useApp();
  const days = daysLeft(BANK_END), target = daysLeft(RESCUE_TARGET);
  const slots = rescueSlots(save);
  const p = rescueProgress(save);

  if (days <= 0) return (
    <section class="rescue panel">
      <h1 class="h1">Sauvetage 3DS</h1>
      <p class="note">Pokémon Bank a fermé le 26 février 2027 : plus rien ne passe de la 3DS vers HOME.</p>
    </section>
  );

  return (
    <section class="rescue" aria-label="Sauvetage 3DS">
      <div class="rescue-head panel">
        <h1 class="h1">Sauvetage 3DS</h1>
        <p class="note">Pokémon Bank ferme le <b>{fmtDay(BANK_END)} 2027 à 4 h</b> : ensuite, plus rien ne passe de la 3DS (ni des jeux DS) vers HOME.
          {' '}Encore <b>{days} jour{days > 1 ? 's' : ''}</b>. Vise le <b>{fmtDay(RESCUE_TARGET)}</b> pour le dernier transfert ({target} jour{target > 1 ? 's' : ''}) : une semaine de marge si quelque chose coince.</p>
        <div class="pbar"><div><span>Étapes faites</span><b>{p.done} / {p.total}</b></div><Bar value={p.done} total={p.total} color="var(--ok, #3aa55d)" /></div>
      </div>

      <Cartridges />

      <div class="panel rescue-step">
        <h2 class="h2"><span class="rescue-n">1</span> Préparer</h2>
        <Check id="prep-apps" title="Pokémon Bank et Poké Transporter s’ouvrent sur la 3DS"
          text="Lance-les une fois pour faire les mises à jour. S’ils ont disparu de la console, il faut les retélécharger depuis le Nintendo eShop (rubrique « Mes téléchargements ») tant que c’est possible." />
        <Check id="prep-premium" title="Plan Premium de HOME prêt pour le jour du transfert Bank → HOME"
          text="Le passage de Bank vers HOME demande le Plan Premium : un mois suffit, à prendre juste avant (à confirmer avec les réponses de Gemini)." />
        <Check id="prep-keep" title="J’ai repéré ce que je garde sur chaque cartouche"
          text="Ce qui part dans HOME ne revient jamais sur la 3DS. Garde dans le jeu ce qui sert encore pour l’étape 4 : ton équipe, un Métamorph pour la Pension, les Pokémon pour les CS." />
      </div>

      <div class="panel rescue-step">
        <h2 class="h2"><span class="rescue-n">2</span> Vider les cartouches dans Bank</h2>
        <p class="note">Tout le reste part dans Bank (3 000 places). Tant que les Pokémon sont dans Bank, ils peuvent encore revenir dans un jeu 3DS de 6e ou 7e génération ; un Pokémon passé dans un jeu de 7e génération (Soleil, Lune…) ne peut plus retourner dans un jeu de 6e génération (X, Y, ROSA).</p>
        {slots.map(x => <SlotCheck slot={x} />)}
        <Check id={DS5_STEP} title="Jeux DS de 5e génération (Noir, Blanc, Noir 2, Blanc 2)"
          text="Insère la cartouche DS dans la 3DS, puis Poké Transporter : il prend les Pokémon de la boîte 1 du jeu (30 au plus) et les met dans Bank. Recommence boîte par boîte. Objets tenus : à confirmer avec Gemini." />
        {!slots.length && <p class="note">Déclare d’abord tes cartouches (plus haut) : une ligne par cartouche apparaîtra ici.</p>}
      </div>

      <div class="panel rescue-step">
        <h2 class="h2"><span class="rescue-n">3</span> Bank → HOME, puis importer HOME</h2>
        <Check id="home-move" title="Pokémon de Bank déplacés dans HOME"
          text="Depuis HOME sur la Switch, avec Bank ouvert sur la 3DS. Aller simple : ils ne reviendront pas dans Bank ni sur la 3DS." />
        <ImportCheck />
      </div>

      <OnlyThreeDs />

      <div class="panel rescue-step">
        <h2 class="h2"><span class="rescue-n">5</span> Dernier passage, avant le {fmtShort(new Date(RESCUE_TARGET).toISOString())}</h2>
        <Check id="last" title="Dernières captures 3DS déposées dans Bank puis dans HOME"
          text={`Tout ce que tu attrapes à l’étape 4 doit refaire le trajet cartouche → Bank → HOME avant le ${fmtDay(BANK_END)} à 4 h.`} />
      </div>
    </section>
  );
}

/** Une étape à cocher (date à laquelle elle a été faite). */
function Check({ id, title, text, extra }: { id: string; title: string; text: string; extra?: preact.ComponentChildren }) {
  const { save, act } = useApp();
  const done = save.rescue?.[id];
  return (
    <label class={'rescue-check' + (done ? ' done' : '')}>
      <input type="checkbox" checked={!!done} onChange={() => act(d => { toggleRescue(d, id, !done, title); }, done ? `« ${title} » décoché` : `Fait : ${title}`)} />
      <span class="where-text">
        <b>{title}{done && <span class="badge badge-now">le {fmtShort(done)}</span>}</b>
        <span class="note">{text}</span>
        {extra}
      </span>
    </label>
  );
}

/** Une cartouche à vider : Bank directement, ou Poké Transporter. */
function SlotCheck({ slot }: { slot: SaveSlot }) {
  const { save, act } = useApp();
  const g = GAME_BY_ID[slot.game];
  const v = g.versions.find(x => x.id === slot.version);
  // Tout ce que l'appli croit encore sur la cartouche (gardés ET doubles) : tout part.
  const n = slotSpecimens(save, slot.id).length;
  const vc = g.home === 'transporter';
  const text = vc
    ? 'Console virtuelle → Poké Transporter → Bank : il prend les Pokémon des boîtes du PC, pas ceux de l’équipe. Objets tenus perdus (à confirmer avec Gemini).'
    : 'Ouvre Pokémon Bank, choisis ce jeu, puis glisse les Pokémon de ses boîtes vers celles de Bank.';
  return <Check id={`bank:${slot.id}`} title={`${v?.name || g.short}${slot.label && !/^Cartouche$|^Compte 1$/.test(slot.label) ? ` · ${slot.label}` : ''}`}
    text={text + (n ? ` L’appli en connaît ${n} encore dans cette partie.` : '')}
    extra={n > 0 && save.rescue?.[`bank:${slot.id}`] ? <span class="note">
      Ceux que tu as laissés dans le jeu (équipe, parents) y restent ; les autres seront reconnus à l’import de HOME (étape 3), ou maintenant :{' '}
      <button type="button" class="btn btn-ghost btn-sm" onClick={e => { e.preventDefault(); act(d => `${sendSlotToHome(d, slot.id)} Pokémon passés dans HOME`); }}>
        <Icon name="home" size={14} /> Les {n} sont partis</button></span> : undefined} />;
}

/** Import de HOME après le transfert (Gemini). */
function ImportCheck() {
  const { setUi } = useApp();
  return <Check id="home-import" title="HOME réimporté dans l’appli"
    text="Avec Gemini (Import → HOME) : l’appli saura ce qui est arrivé, et l’étape 4 ne gardera que ce qui manque vraiment."
    extra={<span><button type="button" class="btn btn-ghost btn-sm" onClick={e => { e.preventDefault(); setUi({ tab: 'himport' }); }}><Icon name="upload" size={16} /> Importer HOME</button></span>} />;
}

/** Étape 0 : les cartouches, déclarées d'un clic (histoire finie). */
function Cartridges() {
  const { save, act } = useApp();
  const [finished, setFinished] = useState(true);
  const list = cartridges(save);
  const declared = list.filter(c => c.slot).length;
  return (
    <div class="panel rescue-step">
      <h2 class="h2"><span class="rescue-n">0</span> Tes cartouches <span class="note">{declared} déclarée{declared > 1 ? 's' : ''}</span></h2>
      <p class="note">Touche chaque jeu que tu as sur ta 3DS (cartouche ou Console virtuelle). L’appli saura alors ce que chacun peut encore te donner.</p>
      <label class="check-row"><input type="checkbox" checked={finished} onChange={e => setFinished((e.target as HTMLInputElement).checked)} />
        <span>Histoire finie (Ligue battue) : toutes les étapes de l’histoire cochées. Tu pourras décocher dans « Ma partie » du jeu.</span></label>
      <div class="chips">
        {list.map(c => c.slot
          ? <span class="chip chip-on chip-static" title="Déjà déclarée (Réglages → Mes sauvegardes)"><span class="game-dot" style={{ background: c.color }} /><Icon name="check" size={14} stroke={3} /> {c.name}</span>
          : <button type="button" class="chip" onClick={() => act(d => { addCartridge(d, c.game, c.version, finished); }, `${c.name} déclaré${finished ? ' (histoire finie)' : ''}`)}>
              <span class="game-dot" style={{ background: c.color }} /><Icon name="plus" size={14} /> {c.name}
            </button>)}
      </div>
      <UnfinishedSlots />
    </div>
  );
}

/** Parties 3DS déjà déclarées sans histoire finie : un bouton pour tout cocher. */
function UnfinishedSlots() {
  const { save, act } = useApp();
  const open = rescueSlots(save).filter(x => !Object.keys(save.games[x.id]?.milestones || {}).length);
  if (!open.length) return null;
  return <p class="note">Sans aucune étape cochée : {open.map(x => (
    <button type="button" class="btn btn-ghost btn-sm" onClick={() => act(d => { const s = d.slots.find(y => y.id === x.id); if (s) finishStory(d, s); }, `Histoire finie : ${GAME_BY_ID[x.game].short}`)}>
      {GAME_BY_ID[x.game].versions.find(v => v.id === x.version)?.name} : histoire finie
    </button>
  ))}</p>;
}

/** Étape 4 : ce que seule la 3DS peut encore donner, cartouche par cartouche. */
function OnlyThreeDs() {
  const w = useWhere();
  const groups = rescueGroups(w);
  const total = groups.reduce((n, g) => n + g.now.length + g.later.length + g.fresh.length, 0);
  return (
    <div class="panel rescue-step">
      <h2 class="h2"><span class="rescue-n">4</span> Ce que seule la 3DS peut encore te donner <span class="badge badge-later">{total}</span></h2>
      <p class="note">{total
        ? <>Formes absentes de tes boîtes HOME qu’aucun jeu Switch de l’appli ne donne (hors Pokémon GO et événements), rangées sous la cartouche qui les donne le plus facilement.</>
        : <>Rien : tout ce qui te manque se trouve aussi sur Switch (ou HOME n’est pas encore importé).</>}</p>
      {groups.map(g => <RescueGame g={g} />)}
    </div>
  );
}

function RescueGame({ g }: { g: RescueGroup }) {
  const { act, setGame, setUi } = useApp();
  const mod = GAME_BY_ID[g.game];
  const show = (title: string, list: { key: FormKey; offer: { text: string } }[]) => list.length > 0 && (
    <div class="rescue-list">
      <span class="eyebrow">{title} · {list.length}</span>
      <span class="where-icons">{list.map(x => (
        <button type="button" class="slot" title={`${nameOf(x.key)} : ${x.offer.text}`} onClick={() => setUi({ tab: 'hwhere', mon: x.key })}><BoxIcon k={x.key} scale={1} /></button>
      ))}</span>
    </div>
  );
  return (
    <div class="where-game rescue-game">
      <span class="game-dot" style={{ background: mod.color }} />
      <span class="where-text">
        <b>{g.slot ? g.name : `${mod.short} · sans partie`}</b>
        {show('Maintenant', g.now)}
        {show('Plus tard dans la partie', g.later)}
        {show(g.slot ? 'Autre' : 'Dans une partie (neuve ou à déclarer)', g.fresh)}
      </span>
      {g.slot && <button type="button" class="btn btn-yellow btn-sm" onClick={() => { act(d => { setActiveSlot(d, g.slot!); }, `Tu joues : ${mod.short} · ${g.name}`); setGame(g.game as GameId as GameView, 'session'); }}>Jouer</button>}
    </div>
  );
}
