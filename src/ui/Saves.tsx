/* ==========================================================================
 * Saves — Réglages → Mes sauvegardes
 * --------------------------------------------------------------------------
 * Une ligne par partie : jeu, version, étiquette (compte Switch, « 2e
 * partie »…), DLC. Plusieurs parties par jeu, un seul HOME qui les reçoit
 * toutes. « Recommencer » archive la partie effacée et en ouvre une neuve.
 * Les jeux pas encore construits peuvent déjà être notés : leur Pokédex HOME
 * se suit dans HOME.
 * ========================================================================== */

import { useState } from 'preact/hooks';
import { GAMES, GAME_BY_ID, HOME_LINK_TEXT, versionName, type GameId, type GameModule } from '../core/catalog';
import {
  addSlot, deleteSlot, lgpeCharm, restartSlot, setActiveSlot, slotSpecimens, activeSlot,
  type SaveData, type SaveSlot
} from '../core/save';
import { ALL_KEYS } from '../games/lgpe/engine';
import { celebiCount } from '../core/home';
import { useApp } from './ctx';
import { Icon } from './bits';

const fmtDay = (iso?: string) => iso ? new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' }) : '';

export function Saves() {
  const { save } = useApp();
  const [adding, setAdding] = useState(false);
  const games = GAMES.filter(g => save.slots.some(x => x.game === g.id && !x.archived));
  const archived = save.slots.filter(x => x.archived);
  return (
    <div class="panel saves" id="set-parties">
      <h2 class="h2">Mes sauvegardes</h2>
      <p class="note">Une ligne par partie : jeu, version, compte. Un seul HOME les reçoit toutes. Le Charme Chroma se déduit du Pokédex de chaque partie.</p>
      {games.map(g => <GameBlock g={g} />)}
      {adding ? <AddSlot onDone={() => setAdding(false)} /> : (
        <button type="button" class="btn btn-ghost btn-sm" onClick={() => setAdding(true)}><Icon name="plus" size={16} /> Ajouter une sauvegarde</button>
      )}
      {archived.length > 0 && (
        <details class="saves-archived">
          <summary>Parties effacées ou recommencées ({archived.length})</summary>
          <ul class="plain-list">
            {archived.map(x => (
              <li>{GAME_BY_ID[x.game]?.short} {versionName(x.game, x.version)} · {x.label}
                <span class="note"> · effacée le {fmtDay(x.archived)} · {Object.keys(x.reg).length} au Pokédex</span></li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}

function GameBlock({ g }: { g: GameModule }) {
  const { save } = useApp();
  const slots = save.slots.filter(x => x.game === g.id && !x.archived);
  const versions = new Set(slots.map(x => x.version));
  const both = g.versions.length > 1 && g.versions.every(v => versions.has(v.id));
  return (
    <div class="saves-game">
      <div class="saves-game-head">
        <span class="game-dot" style={{ background: g.color }} />
        <b>{g.name}</b>
        {!g.ready && <span class="badge badge-later">module à venir</span>}
      </div>
      <ul class="saves-list">
        {slots.map(x => <SlotRow x={x} g={g} active={activeSlot(save, g.id) === x.id} several={slots.length > 1} />)}
      </ul>
      <p class="note saves-rules">
        {HOME_LINK_TEXT[g.home]}.
        {both && ' Tu as les deux versions : les exclusivités se font entre tes parties.'}
        {g.charm && <> Charme Chroma : {g.charm.text}{g.charm.check ? ' (à vérifier)' : ''}.</>}
        {g.homeReward && <> HOME : {g.homeReward.text}{g.homeReward.check ? ' (à vérifier)' : ''}.</>}
      </p>
    </div>
  );
}

function SlotRow({ x, g, active, several }: { x: SaveSlot; g: GameModule; active: boolean; several: boolean }) {
  const { save, act } = useApp();
  const [mode, setMode] = useState<'view' | 'edit' | 'restart'>('view');
  const inBox = slotSpecimens(save, x.id).length;
  const version = g.versions.find(v => v.id === x.version);
  const dexLine = g.id === 'lgpe' ? lgpeDex(save, x) : g.id === 'frlg' ? `Pokédex ${Object.keys(x.reg).filter(k => Number(k) <= 151).length}/151 · ${celebiCount(save, x.id)} de Kanto transférés vers HOME` : `${Object.keys(x.reg).length} au Pokédex`;
  return (
    <li class={'saves-slot' + (active && several ? ' on' : '')}>
      <div class="saves-slot-main">
        <span class="game-dot" style={{ background: version?.color || g.color }} />
        <span class="saves-slot-name"><b>{version?.name || x.version}</b> · {x.label}</span>
        {active && several && g.ready && <span class="badge badge-now">jouée</span>}
        {x.dlc.map(id => <span class="badge badge-own">{g.dlc.find(d => d.id === id)?.name || id}</span>)}
      </div>
      <span class="note">{inBox} Pokémon dans la boîte · {dexLine}{x.started ? ` · commencée le ${fmtDay(x.started)}` : ''}</span>
      {mode === 'view' && (
        <div class="chips">
          {!active && g.ready && <button type="button" class="btn btn-yellow btn-sm" onClick={() => act(d => { setActiveSlot(d, x.id); }, `Tu joues : ${g.short} ${version?.name || ''} · ${x.label}`)}>Jouer celle-ci</button>}
          <button type="button" class="btn btn-ghost btn-sm" onClick={() => setMode('edit')}>Modifier</button>
          <button type="button" class="btn btn-ghost btn-sm" onClick={() => setMode('restart')}>Recommencer…</button>
          {canDelete(save, x) && <button type="button" class="btn btn-ghost btn-sm" onClick={() => act(d => { deleteSlot(d, x.id); }, 'Sauvegarde retirée')}>Retirer</button>}
        </div>
      )}
      {mode === 'edit' && <EditSlot x={x} g={g} onDone={() => setMode('view')} />}
      {mode === 'restart' && (
        <div class="saves-confirm">
          <p class="note">La partie est effacée dans le jeu ? {inBox ? <b>Les {inBox} Pokémon encore dans sa boîte seront perdus</b> : 'Sa boîte est vide'} ; ce qui est dans HOME y reste. Son Pokédex reste dans l’historique, une partie neuve prend la suite.</p>
          <div class="chips">
            <button type="button" class="btn btn-yellow btn-sm" onClick={() => { act(d => { restartSlot(d, x.id); }, `${g.short} ${version?.name || ''} · ${x.label} : partie neuve`); setMode('view'); }}>Oui, recommencer</button>
            <button type="button" class="btn btn-ghost btn-sm" onClick={() => setMode('view')}>Annuler</button>
          </div>
        </div>
      )}
    </li>
  );
}

function lgpeDex(save: SaveData, x: SaveSlot) {
  const n = ALL_KEYS.filter(k => !k.includes('-') && x.reg[k]).length;
  const c = lgpeCharm(save, x.id);
  return `Pokédex ${n}/153${c.has ? ' · Charme Chroma ✓' : ''}`;
}

function canDelete(s: SaveData, x: SaveSlot) {
  if (slotSpecimens(s, x.id).length || s.log.some(e => e.slot === x.id)) return false;
  return !(x.game === 'lgpe' && (x.id === 'lgpe' || !s.slots.some(y => y.game === 'lgpe' && !y.archived && y.id !== x.id)));
}

function EditSlot({ x, g, onDone }: { x: SaveSlot; g: GameModule; onDone: () => void }) {
  const { act } = useApp();
  const [label, setLabel] = useState(x.label);
  const [version, setVersion] = useState(x.version);
  const [dlc, setDlc] = useState<string[]>(x.dlc);
  return (
    <div class="saves-form">
      <SlotFields g={g} label={label} setLabel={setLabel} version={version} setVersion={setVersion} dlc={dlc} setDlc={setDlc} />
      <div class="chips">
        <button type="button" class="btn btn-yellow btn-sm" onClick={() => {
          act(d => { const y = d.slots.find(s => s.id === x.id); if (y) { y.label = label.trim() || y.label; y.version = version; y.dlc = dlc; } }, 'Sauvegarde modifiée');
          onDone();
        }}>Enregistrer</button>
        <button type="button" class="btn btn-ghost btn-sm" onClick={onDone}>Annuler</button>
      </div>
    </div>
  );
}

export function AddSlot({ onDone, game: fixed }: { onDone: () => void; game?: GameId }) {
  const { save, act } = useApp();
  const [game, setGame] = useState<GameId>(fixed || 'sv');
  const g = GAME_BY_ID[game];
  const nth = save.slots.filter(x => x.game === game && !x.archived).length;
  const [version, setVersion] = useState(g.versions[0].id);
  const [label, setLabel] = useState('');
  const [dlc, setDlc] = useState<string[]>([]);
  const pick = (id: GameId) => { setGame(id); setVersion(GAME_BY_ID[id].versions[0].id); setDlc([]); };
  return (
    <div class="saves-form saves-add">
      <span class="h4">Nouvelle sauvegarde</span>
      {!fixed && <label class="field"><span>Jeu</span>
        <select class="input" value={game} onChange={e => pick((e.target as HTMLSelectElement).value as GameId)}>
          <optgroup label="Switch / Switch 2">{GAMES.filter(x => x.platform === 'switch').map(x => <option value={x.id}>{x.name}</option>)}</optgroup>
          <optgroup label="3DS">{GAMES.filter(x => x.platform === '3ds').map(x => <option value={x.id}>{x.name}</option>)}</optgroup>
        </select>
      </label>}
      <SlotFields g={g} label={label} setLabel={setLabel} version={version} setVersion={setVersion} dlc={dlc} setDlc={setDlc} placeholder={nth ? `Compte ${nth + 1}` : 'Compte 1'} />
      {!g.ready && <p class="note">Le module de ce jeu n’est pas encore construit : la partie est notée, et son Pokédex se suit déjà depuis HOME.</p>}
      <div class="chips">
        <button type="button" class="btn btn-yellow btn-sm" onClick={() => {
          act(d => { addSlot(d, { game, version, label: label || (nth ? `Compte ${nth + 1}` : 'Compte 1'), dlc }); }, `${g.short} ${versionName(game, version)} ajouté`);
          onDone();
        }}>Ajouter</button>
        {!fixed && <button type="button" class="btn btn-ghost btn-sm" onClick={onDone}>Annuler</button>}
      </div>
    </div>
  );
}

function SlotFields({ g, label, setLabel, version, setVersion, dlc, setDlc, placeholder }: {
  g: GameModule; label: string; setLabel: (v: string) => void; version: string; setVersion: (v: string) => void;
  dlc: string[]; setDlc: (v: string[]) => void; placeholder?: string;
}) {
  return <>
    {g.versions.length > 1 && (
      <div class="field"><span>Version</span>
        <div class="chips">
          {g.versions.map(v => (
            <button type="button" class={'chip' + (version === v.id ? ' chip-on' : '')} aria-pressed={version === v.id} onClick={() => setVersion(v.id)}>
              <span class="game-dot" style={{ background: v.color }} />{v.name}
            </button>
          ))}
        </div>
      </div>
    )}
    <label class="field"><span>Étiquette (compte, partie…)</span>
      <input class="input" value={label} placeholder={placeholder} maxLength={40} onInput={e => setLabel((e.target as HTMLInputElement).value)} />
    </label>
    {g.dlc.length > 0 && (
      <div class="field"><span>DLC</span>
        <div class="chips">
          {g.dlc.map(x => {
            const on = dlc.includes(x.id);
            return <button type="button" class={'chip' + (on ? ' chip-on' : '')} aria-pressed={on} onClick={() => setDlc(on ? dlc.filter(y => y !== x.id) : [...dlc, x.id])}>{x.name}</button>;
          })}
        </div>
      </div>
    )}
  </>;
}
