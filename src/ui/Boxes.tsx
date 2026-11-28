/* ==========================================================================
 * Boxes — le Pokédex Let's Go rangé en boîtes HOME de 30, dans l'ordre.
 * Sert à préparer les transferts : ce qui est gardé dans Let's Go mais pas
 * encore dans HOME est encadré en jaune.
 * ========================================================================== */

import { nameOf, numLabel, dexNum } from '../home/forms';
import { lgId, lg, sendToHome } from '../core/save';
import { useApp } from './ctx';
import { BoxIcon, Icon } from './bits';
import { boxLayout } from './text';

export function Boxes({ title = 'Boîtes HOME' }: { title?: string }) {
  const { save, act, openMon, desktop } = useApp();
  const boxes = boxLayout(lg(save).showAlola);
  const where = (k: string) => {
    const sp = save.specimens.find(x => x.form === k && x.kept);
    return sp ? (sp.loc === 'home' ? 'home' : sp.loc === lgId(save) ? 'lgpe' : 'other') : null;
  };
  const all = boxes.flat();
  const inHome = all.filter(k => where(k) === 'home').length;
  const toMove = all.filter(k => where(k) === 'lgpe');
  const missing = all.length - inHome - toMove.length;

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
          <span><i class="slot-missing" /> manquant <b>{missing}</b></span>
        </div>
        {toMove.length > 0 && (
          <button type="button" class="btn btn-yellow" onClick={() => act(d => { sendToHome(d, toMove); }, `${toMove.length} Pokémon notés comme transférés dans HOME`)}>
            <Icon name="home" /> Tout est transféré ({toMove.length})
          </button>
        )}
      </div>

      <div class="boxes">
        {boxes.map((box, bi) => {
          const moveHere = box.filter(k => where(k) === 'lgpe');
          const alola = box[0].includes('-');
          return (
            <section class="panel box" aria-label={`Boîte ${bi + 1}`}>
              <div class="box-head">
                <span class="h3">Boîte {bi + 1}</span>
                <span class="note">{alola ? 'Formes d’Alola' : `n° ${String(dexNum(box[0])).padStart(3, '0')} à ${String(dexNum(box[box.length - 1])).padStart(3, '0')}`}</span>
                {moveHere.length > 0 && (
                  <button type="button" class="btn btn-ghost btn-sm" onClick={() => act(d => { sendToHome(d, moveHere); }, `Boîte ${bi + 1} : ${moveHere.length} transférés`)}>
                    Transférée ({moveHere.length})
                  </button>
                )}
              </div>
              <div class="box-grid">
                {Array.from({ length: 30 }, (_, i) => box[i]).map(k => k
                  ? <button type="button" class={'slot slot-' + (where(k) === 'home' ? 'home' : where(k) === 'lgpe' ? 'lgpe' : 'missing')}
                      onClick={() => openMon(k)} title={`${numLabel(k)} ${nameOf(k)}`} aria-label={`${nameOf(k)} : ${where(k) === 'home' ? 'dans HOME' : where(k) ? 'à transférer' : 'manquant'}`}>
                      <BoxIcon k={k} scale={desktop ? 2 : 1} />
                      {save.specimens.some(x => x.form === k && x.kept && x.shiny) && <span class="slot-shiny" aria-label="chromatique">✨</span>}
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
