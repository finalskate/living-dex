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
import { lg, lgId, undoSpecimen, type SaveData } from '../core/save';
import { buildThread } from '../games/thread';
import { townTrades } from '../games/trades';
import { zoneTips } from '../games/tips';
import { bagItems, readyEvolutions } from '../games/bag';
import { StorySheet } from './Story';
import { useApp } from './ctx';
import { Icon } from './bits';
import { stepText, rateLabel } from './text';
import { rankedZones } from './rankZones';
import { useBattles, BattleButton } from './Battle';
import { ActionRow, BagPanel, FilItem, ReadyPanel, TipsPanel, itemKey } from './SessionFil';
import { AroundPanel, EggsPanel, LaterPanel, ProgressPanel, RecentPanel, WayPanel } from './SessionPanels';
import { BallBar, HuntBar } from './SessionHunt';
import { BestZones, ZonePicker } from './ZonePicker';

/* Le jeu affiché (G) : données, moteur, itinéraire. */
const milestoneLabel = (id: string) => G.E.milestoneLabel(id);

export function Session() {
  const { save, plan, act, desktop, catchMon, ui, setUi } = useApp();
  const g = lg(save);
  const zone = G.E.ZONE_BY_ID[g.zone] || G.D.ZONES[0];
  const zn = plan.zoneNeeds[zone.id];
  const zoneOpen = plan.done.has(zone.req);
  const [picker, setPicker] = useState(false);
  /** Étape qui vient d'être validée : on propose les zones qu'elle débloque. */
  const [unlocked, setUnlocked] = useState<string | null>(null);
  const [caughtRaw, setCaught] = useState<{ key: FormKey; id: string }[]>([]);
  // Une capture annulée ailleurs (journal, Dernièrement, fiche) quitte aussi la bande.
  const caught = caughtRaw.filter(c => save.specimens.some(x => x.id === c.id));
  const ranked = useMemo(() => rankedZones(plan), [plan]);
  const bag = useMemo(() => bagItems(plan, save, zone.id), [plan, save, zone.id]);
  const evo = useMemo(() => readyEvolutions(plan, save), [plan, save]);

  /** Le fil : ici → sans bouger → en chemin vers l'étape suivante, numéroté. */
  const thread = useMemo(() => buildThread(plan, save, zone.id), [plan, save, zone.id]);
  const town = townTrades(zone.id, plan, save).filter(t => t.open);
  // Les objets à ramasser ici ont leur propre ligne (« Ramassée +1 ») : pas en double dans les astuces.
  /** Grands combats de la zone (arène, Ligue ; la revanche une fois gagnés). */
  const fights = useBattles(zone.id);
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
      {fights.length > 0 && <div class="here-battle"><BattleButton battles={fights} /></div>}
      {G.D.hunt ? <HuntBar /> : <BallBar />}

      <div class="targets">
        {thread.here.map(it => <FilItem key={itemKey(it)} it={it} {...filProps} />)}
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
