/* ==========================================================================
 * Barre de chasse de « Ma partie » : combo, chances de chromatique, Parfum / Charme Chroma, Ball en main.
 * Extrait de Session.tsx (« Ma partie »).
 * ========================================================================== */

import { nameOf } from '../home/forms';
import { G } from '../games/current';
import { lg, lgpeCharm, shinyOdds } from '../core/save';
import { BallSelect } from './Journal';
import { useApp } from './ctx';
import { Icon } from './bits';

/**
 * Barre de chasse, discrète : combo en cours (même espèce à la suite) et
 * chances de shiny, Parfum / Charme Chroma, Ball « en main » pour les +1.
 * Rien ne dépend de l'heure : tu peux noter tes captures après coup.
 */
export function HuntBar() {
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
export function BallBar() {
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
