/* ==========================================================================
 * Wisps — Légendes Arceus : les 107 Flammes Étranges, à cocher
 * --------------------------------------------------------------------------
 * Bouton (Ma partie, Bilan, Toute l'histoire, guide de Spiritomb) → feuille :
 * compteur, prochaine récompense de Pitris, un onglet par lieu ; la carte
 * de la grande zone avec ses 20 flammes (touche une flamme = trouvée) et la
 * même liste en cases à cocher. Rusti-Cité : 7 cases, sans carte.
 * Données : games/pla/wisps.ts ; cochées dans la partie (setWisp).
 * ========================================================================== */

import { useState } from 'preact/hooks';
import { createPortal } from 'preact/compat';
import { G } from '../games/current';
import { plaToMap } from '../games/pla/data';
import { PITRIS, WISPS, WISP_REGIONS, WISP_TOTAL, nextPitris, wispsFound, type Wisp } from '../games/pla/wisps';
import { lg, setWisp } from '../core/save';
import { useApp } from './ctx';
import { Icon } from './bits';
import { MapDefs } from './MapView';
import { HisuiTerrain } from './MapHisui';

type RegionId = (typeof WISP_REGIONS)[number]['id'];

/** Bouton « Flammes Étranges » (Légendes Arceus seulement). */
export function WispsButton({ small }: { small?: boolean }) {
  const { save } = useApp();
  const [open, setOpen] = useState(false);
  if (G.D.game !== 'pla') return null;
  const found = wispsFound(lg(save).wisps);
  return <>
    <button type="button" class={'btn btn-ghost ' + (small ? 'btn-xs' : 'btn-sm')} onClick={e => { e.stopPropagation(); setOpen(true); }}>
      <Icon name="star" size={small ? 13 : 16} /> Flammes Étranges ({found} / {WISP_TOTAL})
    </button>
    {open && createPortal(<WispsSheet onClose={() => setOpen(false)} />, document.body)}
  </>;
}

function WispsSheet({ onClose }: { onClose: () => void }) {
  const { save, act } = useApp();
  const done = lg(save).wisps || {};
  const found = wispsFound(done);
  const next = nextPitris(found);
  const count = (r: RegionId) => WISPS.filter(w => w.region === r && done[w.id]).length;
  const total = (r: RegionId) => WISPS.filter(w => w.region === r).length;
  // Premier lieu pas fini, pour ouvrir là où il reste à chercher.
  const [tab, setTab] = useState<RegionId>(() => WISP_REGIONS.find(r => count(r.id) < total(r.id))?.id || 'jubilife');
  const [picked, setPicked] = useState<string | null>(null);
  const list = WISPS.filter(w => w.region === tab);
  const region = WISP_REGIONS.find(r => r.id === tab)!;

  const toggle = (w: Wisp) => {
    const on = !done[w.id];
    setPicked(w.id);
    act(d => {
      setWisp(d, w.id, on);
      // Palier de Pitris atteint : on le dit (elle attend près de l'Aire de Pâturage).
      const n = wispsFound(lg(d).wisps);
      const reward = on ? PITRIS.find(([k]) => k === n) : undefined;
      if (reward) return `${n} flammes : va voir Pitris (Rusti-Cité), elle te donne ${reward[1]}`;
      if (on && n === WISP_TOTAL) return 'Les 107 flammes ! Pitris t’attend : la 108e est aux Ruines Brumeuses, la nuit';
    });
  };
  const label = (w: Wisp) => w.near ? `n° ${w.n} · près de ${w.near}` : `n° ${w.n}`;

  return (
    <div class="sheet-backdrop" onClick={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div class="sheet sheet-wide wisps-sheet" role="dialog" aria-label="Flammes Étranges">
        <div class="sheet-head">
          <span class="h2">Flammes Étranges · {found} / {WISP_TOTAL}</span>
          <button type="button" class="icon-btn" onClick={onClose} aria-label="Fermer"><Icon name="close" /></button>
        </div>
        <div class="wisp-bar" role="progressbar" aria-valuemin={0} aria-valuemax={WISP_TOTAL} aria-valuenow={found}>
          <span style={{ width: `${(found / WISP_TOTAL) * 100}%` }} />
        </div>
        <p class="note">
          {next
            ? <>Prochaine récompense de Pitris : <b>{next[1]}</b> à {next[0]} flammes (encore {next[0] - found}).</>
            : found < WISP_TOTAL ? <>Toutes les récompenses de Pitris sont à toi ; encore {WISP_TOTAL - found} flamme{WISP_TOTAL - found > 1 ? 's' : ''} pour Spiritomb.</>
            : <>Toutes trouvées : la 108e est aux Ruines Brumeuses (Marais Carmin), la nuit. Spiritomb t’y attend.</>}
          {' '}Coche aussi dans le jeu : le compteur est dans la Clé de Voûte.
        </p>

        <div class="chips" role="tablist">
          {WISP_REGIONS.map(r => (
            <button type="button" role="tab" aria-selected={tab === r.id} class={'chip' + (tab === r.id ? ' chip-on' : '')}
              onClick={() => { setTab(r.id); setPicked(null); }}>
              {r.name} · {count(r.id)} / {total(r.id)}
            </button>
          ))}
        </div>

        {tab === 'jubilife'
          ? <p class="note">Rusti-Cité n’a pas de carte dans l’appli : coche les flammes du village au fur et à mesure (7 en tout).</p>
          : (
            <div class="wisp-map-wrap">
              <svg class="wisp-map" viewBox="0 20 1000 830" role="group" aria-label={`Carte des flammes : ${region.name}`}>
                <MapDefs />
                <HisuiTerrain region={tab as Exclude<RegionId, 'jubilife'>} />
                {list.map(w => {
                  const [x, y] = plaToMap(w.x!, w.z!);
                  const on = !!done[w.id];
                  return (
                    <g class={'wisp-dot' + (on ? ' is-found' : '') + (picked === w.id ? ' is-picked' : '')} transform={`translate(${x} ${y})`}
                      role="checkbox" aria-checked={on} aria-label={`Flamme ${label(w)}`} tabIndex={0}
                      onClick={() => toggle(w)} onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(w); } }}>
                      <circle class="wisp-hit" r="38" />
                      <circle class="wisp-halo" r="30" />
                      <circle class="wisp-core" r="21" />
                      {on
                        ? <path class="wisp-check" d="M-10 0l7 7 13-14" />
                        : <text class="wisp-n" dy="8">{w.n}</text>}
                    </g>
                  );
                })}
              </svg>
            </div>
          )}
        {tab !== 'jubilife' && <p class="note">Touche une flamme sur la carte quand tu l’as trouvée (touche-la encore pour l’enlever). Positions : Serebii.</p>}

        <ul class="wisp-list">
          {list.map(w => (
            <li class={done[w.id] ? 'is-done' : ''}>
              <label>
                <input type="checkbox" checked={!!done[w.id]} onChange={() => toggle(w)} />
                <span>{label(w)}</span>
              </label>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
