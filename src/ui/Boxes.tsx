/* ==========================================================================
 * Boxes — le Pokédex du jeu rangé en boîtes HOME de 30, dans l'ordre.
 * Sert à préparer les transferts : ce qui est gardé dans Let's Go mais pas
 * encore dans HOME est encadré en jaune.
 * ========================================================================== */

import { nameOf, numLabel, dexNum } from '../home/forms';
import { lgId, lg, keptOf, sendToHome } from '../core/save';
import { useApp } from './ctx';
import { BoxIcon, Icon } from './bits';
import { G } from '../games/current';
import { GAME_BY_ID, type GameId } from '../core/catalog';
import { boxLayout } from './text';

export function Boxes({ title = 'Boîtes HOME' }: { title?: string }) {
  const { save, act, openMon, desktop, plan, setUi } = useApp();
  const boxes = boxLayout(lg(save).showAlola);
  // Sans retour (Rouge Feu, 3DS par Bank…) : une famille qui doit encore pondre garde son parent dans le jeu.
  const link = GAME_BY_ID[G.D.game as GameId]?.home;
  const oneWay = link !== 'aller-retour' && link !== 'retour-du-jeu';
  const keepInGame = new Set(oneWay ? Object.keys(plan.eggTodo).flatMap(k => G.E.familyOf(k).map(x => x.k)) : []);
  const where = (k: string) => {
    const sp = keptOf(save, k);
    return sp ? (sp.loc === 'home' ? 'home' : sp.loc === lgId(save) ? 'lgpe' : 'other') : null;
  };
  const all = boxes.flat();
  const inHome = all.filter(k => where(k) === 'home').length;
  const inGame = all.filter(k => where(k) === 'lgpe');
  const toMove = inGame.filter(k => !keepInGame.has(k));
  const held = inGame.filter(k => keepInGame.has(k));
  // Gardé dans une AUTRE partie de ce jeu : la case est remplie, mais pas d'ici.
  const elsewhere = all.filter(k => where(k) === 'other').length;
  const missing = all.length - inHome - inGame.length - elsewhere;

  return (
    <div class="boxes-view">
      <div class="panel boxes-summary">
        <div>
          <h1 class="h1">{title}</h1>
          <p class="note">Une case par Pokémon, dans l’ordre du Pokédex (30 par boîte, comme dans HOME). Range-les pareil dans HOME pour repérer les trous d’un coup d’œil.</p>
        </div>
        <div class="legend">
          <span><i class="slot-home" /> dans HOME <b>{inHome}</b></span>
          <span><i class="slot-lgpe" /> à transférer <b>{toMove.length}</b></span>
          {elsewhere > 0 && <span><i class="slot-lgpe" /> dans ton autre partie <b>{elsewhere}</b></span>}
          <span><i class="slot-missing" /> il me manque <b>{missing}</b></span>
        </div>
        <button type="button" class="btn btn-ghost btn-sm" onClick={() => setUi({ tab: 'himport', importKind: 'game' })}>
          <Icon name="upload" size={16} /> Remettre d’aplomb avec Gemini (lire ma boîte)
        </button>
        {oneWay && <p class="note"><b>Sans retour :</b> un Pokémon transféré de {G.D.title} vers HOME ne revient jamais dans le jeu.{held.length > 0 && ` ${held.length} Pokémon à laisser dans le jeu pour l’instant : parents pour les œufs (${held.slice(0, 5).map(nameOf).join(', ')}${held.length > 5 ? '…' : ''}).`}</p>}
        {toMove.length > 0 && (
          <button type="button" class="btn btn-yellow" onClick={() => act(d => { sendToHome(d, toMove); }, `${toMove.length} Pokémon notés comme transférés dans HOME`)}>
            <Icon name="home" /> Tout est transféré ({toMove.length})
          </button>
        )}
      </div>

      <div class="boxes">
        {boxes.map((box, bi) => {
          const moveHere = box.filter(k => where(k) === 'lgpe');
          const alola = G.E.isExtra(box[0]);
          return (
            <section class="panel box" aria-label={`Boîte ${bi + 1}`}>
              <div class="box-head">
                <span class="h3">Boîte {bi + 1}</span>
                <span class="note">{alola && G.D.game === 'lgpe' ? 'Formes d’Alola' : `n° ${String(dexNum(box[0])).padStart(3, '0')} à ${String(dexNum(box[box.length - 1])).padStart(3, '0')}`}</span>
                {moveHere.length > 0 && (
                  <button type="button" class="btn btn-ghost btn-sm" onClick={() => act(d => { sendToHome(d, moveHere); }, `Boîte ${bi + 1} : ${moveHere.length} transférés`)}>
                    Transférée ({moveHere.length})
                  </button>
                )}
              </div>
              <div class="box-grid">
                {Array.from({ length: 30 }, (_, i) => box[i]).map(k => k
                  ? <button type="button" class={'slot slot-' + (where(k) === 'home' ? 'home' : where(k) === 'lgpe' ? 'lgpe' : 'missing')}
                      onClick={() => openMon(k)} title={`${numLabel(k)} ${nameOf(k)}`} aria-label={`${nameOf(k)} : ${where(k) === 'home' ? 'dans HOME' : where(k) === 'lgpe' ? 'à transférer' : where(k) ? 'dans une autre sauvegarde' : 'manquant'}`}>
                      <BoxIcon k={k} scale={desktop ? 2 : 1} />
                      {!!keptOf(save, k)?.shiny && <span class="slot-shiny" aria-label="chromatique">✨</span>}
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
