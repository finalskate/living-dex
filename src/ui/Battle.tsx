/* ==========================================================================
 * Battle — Forces et faiblesses : fiche d'un Pokémon, et aide-mémoire avant
 * un grand combat (arène, Conseil 4, Maître).
 * --------------------------------------------------------------------------
 * Tout est calculé à partir des TYPES, avec la table de la génération du jeu
 * (Jaune et Cristal n'ont pas la même). Les équipes adverses viennent de
 * Poképédia (battles.gen.json).
 * ========================================================================== */

import { useState } from 'preact/hooks';
import { nameOf, TYPE_COLOR, TYPE_LABEL, type FormKey, type TypeId } from '../home/forms';
import { G } from '../games/current';
import { GAME_BY_ID, type GameId } from '../core/catalog';
import { chartGen, defense, typesIn, type ChartGen } from '../core/typechart';
import { battlesHere, battlesOf, bestAttackTypes, defTypes, hits, monKey, picksFor, BATTLE_SOURCE, type Battle, type BattleMon } from '../games/battles';
import { lg, lgId, slotById, type SaveData } from '../core/save';
import { mainDone } from '../games/missions';
import { useApp } from './ctx';
import { Art, Icon } from './bits';

/** Table des types du jeu en cours. */
export const gameGen = (): ChartGen => chartGen(GAME_BY_ID[G.D.game as GameId]?.gen ?? 9);

export function TypeChip({ t, small }: { t: TypeId; small?: boolean }) {
  return <span class={'tchip tchip-dark' + (small ? ' tchip-sm' : '')} style={{ '--tc': TYPE_COLOR[t][0], '--tcd': TYPE_COLOR[t][1] }}>{TYPE_LABEL[t]}</span>;
}

const ROWS: [keyof ReturnType<typeof defense>, string][] = [
  ['x4', 'Très faible ×4'], ['x2', 'Faible ×2'], ['half', 'Résiste ×½'], ['quarter', 'Résiste ×¼'], ['zero', 'Immunisé']
];

/** Fiche : faiblesses et résistances de ce Pokémon dans le jeu en cours. */
export function DefenseBlock({ k }: { k: FormKey }) {
  const gen = gameGen();
  const types = typesIn(k, gen);
  const d = defense(types, gen);
  return (
    <section class="detail-sec">
      <span class="eyebrow">En combat · ses faiblesses</span>
      {gen < 6 && <p class="note">Dans {G.D.title}, {nameOf(k)} est {types.map(t => TYPE_LABEL[t]).join(' / ')}, et la table des types n’est pas celle d’aujourd’hui{gen === 1 ? ' (1re génération)' : ' (pas de type Fée)'}.</p>}
      <dl class="def-grid">
        {ROWS.filter(([r]) => d[r].length).map(([r, label]) => <>
          <dt class={'def-' + r}>{label}</dt>
          <dd>{d[r].map(t => <TypeChip t={t} small />)}</dd>
        </>)}
      </dl>
    </section>
  );
}

/** Ses Pokémon de la partie en cours (pour proposer qui envoyer). */
const mineHere = (save: SaveData): FormKey[] => save.specimens.filter(x => x.loc === lgId(save)).map(x => x.form);
const versionHere = (save: SaveData) => slotById(save, lgId(save))?.version;
/** Combats du jeu en cours, pour la version et le starter de la partie. */
export const gameBattles = (save: SaveData) => battlesOf(G.D.game, versionHere(save), lg(save).choices?.starter);

/** Combat déjà gagné : son étape d'histoire cochée, ou sa mission (principale finie, secondaire cochée). */
export function useBattleDone(): (b: Battle) => boolean {
  const { save, plan } = useApp();
  const missions = lg(save).missions || {};
  return b => {
    if (b.milestone && plan.done.has(b.milestone)) return true;
    const m = b.mission?.match(/^([pe])(\d+)$/);
    if (m) return mainDone(G.D.game, plan.done, missions, m[1] === 'p' ? 'main' : 'extra') >= Number(m[2]);
    return b.milestone ? false : !!(b.mission && missions[b.mission]);
  };
}

/** Combats d'une zone : ceux des deux prochaines étapes (ou d'une mission secondaire), puis la revanche. */
export function useBattles(zone: string): Battle[] {
  const { save, plan } = useApp();
  const next = new Set(G.D.MILESTONES.filter(m => !plan.done.has(m.id)).slice(0, 2).map(m => m.id));
  return battlesHere(gameBattles(save), zone, useBattleDone(), b => !!b.open || !b.milestone || next.has(b.milestone));
}

/** Combats d'une mission. */
export function useMissionBattles(mission: string): Battle[] {
  const { save } = useApp();
  return gameBattles(save).filter(b => b.mission === mission);
}

export function BattleButton({ battles }: { battles: Battle[] }) {
  const [open, setOpen] = useState(false);
  if (!battles.length) return null;
  const names = [...new Set(battles.map(b => b.name))];
  return <>
    <button type="button" class="btn btn-ghost btn-sm battle-btn" onClick={() => setOpen(true)}>
      <Icon name="battle" size={16} /> {battles.every(b => b.rematch) ? 'Préparer la revanche' : 'Préparer le combat'} : {names.length > 2 ? `${names.slice(0, 2).join(', ')}…` : names.join(', ')}
    </button>
    {open && <BattleSheet battles={battles} onClose={() => setOpen(false)} />}
  </>;
}

function BattleSheet({ battles, onClose }: { battles: Battle[]; onClose: () => void }) {
  const { save, openMon } = useApp();
  const [i, setI] = useState(0);
  const b = battles[Math.min(i, battles.length - 1)];
  const gen = gameGen();
  const best = bestAttackTypes(b.team, gen).slice(0, 4);
  const picks = picksFor(b.team, mineHere(save), gen, k => G.D.EVOLUTIONS[k]?.from).slice(0, 6);
  const zone = b.zone ? G.E.ZONE_BY_ID[b.zone]?.name : '';
  return (
    <div class="sheet-backdrop" onClick={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div class="sheet sheet-wide battle-sheet" role="dialog" aria-label={`Préparer le combat contre ${b.name}`}>
        <div class="sheet-head"><span class="h2">Préparer le combat</span>
          <button type="button" class="icon-btn" onClick={onClose} aria-label="Fermer"><Icon name="close" /></button></div>
        {battles.length > 1 && (
          <div class="chips" role="tablist">
            {battles.map((x, n) => <button type="button" role="tab" aria-selected={n === i} class={'chip' + (n === i ? ' chip-on' : '')} onClick={() => setI(n)}>{x.name}</button>)}
          </div>
        )}
        <div class="battle-who"><b class="h3">{b.name}</b><span class="note">{b.role}{b.rematch ? ' · revanche (après la Ligue)' : ''}{zone ? ` · ${zone}` : ''}</span></div>
        {b.note && <p class="note battle-note">{b.note}</p>}

        <span class="eyebrow">Types d’attaque qui marchent le mieux</span>
        <ul class="plain-list battle-best">
          {best.map(x => (
            <li><TypeChip t={x.type} /><span class="note">super efficace sur {x.strong} / {b.team.length}{x.weak ? ` · peu efficace sur ${x.weak}` : ''}</span></li>
          ))}
        </ul>

        <span class="eyebrow">Tes Pokémon de la partie les plus utiles</span>
        {picks.length ? (
          <ul class="plain-list battle-picks">
            {picks.map(p => (
              <li>
                <button type="button" class="link battle-pick-art" onClick={() => openMon(p.key)} aria-label={`Fiche de ${nameOf(p.key)}`}><Art k={p.key} size={40} /></button>
                <span><b>{nameOf(p.key)}</b> <span class="types-inline">{p.types.map(t => <TypeChip t={t} small />)}</span>
                  <span class="note">fort contre {names(p.beats)}{p.fears.length ? ` · attention : ${names(p.fears)} ${p.fears.length > 1 ? 'ont' : 'a'} une attaque super efficace sur lui` : ''}</span></span>
              </li>
            ))}
          </ul>
        ) : <p class="note">Aucun Pokémon noté dans cette partie n’a un type super efficace ici : vise les types ci-dessus.</p>}
        <p class="note">D’après les types seulement : l’appli ne connaît pas les attaques de tes Pokémon. Un Pokémon frappe plus fort avec une attaque de son propre type.</p>

        <span class="eyebrow">Son équipe</span>
        <ul class="plain-list battle-team">
          {b.team.map(m => <FoeRow m={m} gen={gen} />)}
        </ul>
        <p class="note">{b.team.some(m => m.moves.length) ? <>Équipe : {BATTLE_SOURCE}.</> : 'Types : ceux du Pokédex de l’appli (ses attaques ne sont pas notées).'}</p>
      </div>
    </div>
  );
}

const names = (ms: BattleMon[]) => [...new Set(ms.map(m => m.name))].join(', ');

function FoeRow({ m, gen }: { m: BattleMon; gen: ChartGen }) {
  const k = monKey(m);
  const d = defense(defTypes(m), gen);
  const weak = [...d.x4.map(t => ({ t, x4: true })), ...d.x2.map(t => ({ t, x4: false }))];
  const status = m.moves.filter(x => x.status);
  return (
    <li class="foe">
      <span class="foe-art">{k ? <Art k={k} size={48} /> : <Icon name="battle" size={24} />}</span>
      <div class="foe-body">
        <div class="foe-name"><b>{m.name}{m.form ? ` (${m.form})` : ''}</b>{m.level ? <span class="note">Nv. {m.level}</span> : null}
          <span class="types-inline">{m.types.map(t => <TypeChip t={t} small />)}{m.tera && <><span class="note">Téracristal</span><TypeChip t={m.tera} small /></>}</span></div>
        <div class="foe-line"><span class="note">Faible à</span>{weak.map(w => <span class="foe-weak">{w.x4 && <b>×4</b>}<TypeChip t={w.t} small /></span>)}
          {d.zero.length > 0 && <span class="note">· immunisé : {d.zero.map(t => TYPE_LABEL[t]).join(', ')}</span>}</div>
        {m.moves.length > 0 && <div class="foe-line"><span class="note">Ses attaques</span>
          {hits(m).map(x => <span class="foe-move">{x.name} <TypeChip t={x.type} small /></span>)}
          {status.length > 0 && <span class="note">+ {status.map(x => x.name).join(', ')}</span>}</div>}
      </div>
    </li>
  );
}

