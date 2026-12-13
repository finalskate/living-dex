/* ==========================================================================
 * Hunts — Légendes Arceus : les 107 Flammes Étranges et les 28 Zarbi, à cocher
 * --------------------------------------------------------------------------
 * Boutons (Ma partie, Bilan, Toute l'histoire, guides de Spiritomb et de
 * Zarbi) → feuille : compteur, ce que ça rapporte, un onglet par lieu ; la
 * carte de la grande zone avec ses points (touche un point = trouvé) et la
 * même liste en cases à cocher. Rusti-Cité : cases sans carte.
 * Données : games/pla/hunts.ts ; cochés dans la partie (setHunt).
 * ========================================================================== */

import { useState } from 'preact/hooks';
import { createPortal } from 'preact/compat';
import { G } from '../games/current';
import { plaToMap } from '../games/pla/data';
import { HUNTS, HUNT_REGIONS, PITRIS, huntFound, nextPitris, type HuntId, type HuntPoint, type HuntRegion } from '../games/pla/hunts';
import { lg, setHunt } from '../core/save';
import { useApp } from './ctx';
import { Icon } from './bits';
import { MapDefs } from './MapView';
import { HisuiTerrain } from './MapHisui';

/** Les deux boutons (Légendes Arceus seulement). */
export function HuntButtons() {
  if (G.D.game !== 'pla') return null;
  return <><HuntButton hunt="wisps" /><HuntButton hunt="unown" /></>;
}

/** Bouton « Flammes Étranges (x / 107) » ou « Zarbi (x / 28) ». */
export function HuntButton({ hunt }: { hunt: HuntId }) {
  const { save } = useApp();
  const [open, setOpen] = useState(false);
  if (G.D.game !== 'pla') return null;
  const h = HUNTS[hunt];
  return <>
    <button type="button" class="btn btn-ghost btn-sm" onClick={e => { e.stopPropagation(); setOpen(true); }}>
      <Icon name={hunt === 'wisps' ? 'star' : 'search'} size={16} /> {h.title} ({huntFound(hunt, lg(save)[hunt])} / {h.points.length})
    </button>
    {open && createPortal(<HuntSheet hunt={hunt} onClose={() => setOpen(false)} />, document.body)}
  </>;
}

/** Ce que rapporte la chasse, selon l'avancement. */
function Reward({ hunt, found, total }: { hunt: HuntId; found: number; total: number }) {
  if (hunt === 'unown') return found < total
    ? <>Un seul Zarbi suffit pour ton living dex. Les {total} remplissent l’Alphabet Zarbi (Pokédex) et font apparaître des Zarbi sauvages aux Ruines de Bonville (Marais Carmin) : encore {total - found}.</>
    : <>Alphabet complet : des Zarbi sauvages t’attendent aux Ruines de Bonville (Marais Carmin), pour les Barons et les chromatiques.</>;
  const next = nextPitris(found);
  return next
    ? <>Prochaine récompense de Pitris : <b>{next[1]}</b> à {next[0]} flammes (encore {next[0] - found}). Le compteur du jeu est dans la Clé de Voûte.</>
    : found < total ? <>Toutes les récompenses de Pitris sont à toi ; encore {total - found} flamme{total - found > 1 ? 's' : ''} pour Spiritomb.</>
    : <>Toutes trouvées : la 108e est aux Ruines Brumeuses (Marais Carmin), la nuit. Spiritomb t’y attend.</>;
}

function HuntSheet({ hunt, onClose }: { hunt: HuntId; onClose: () => void }) {
  const { save, act } = useApp();
  const h = HUNTS[hunt];
  const done = lg(save)[hunt] || {};
  const found = huntFound(hunt, done);
  const total = h.points.length;
  const of = (r: HuntRegion) => h.points.filter(p => p.region === r);
  const count = (r: HuntRegion) => of(r).filter(p => done[p.id]).length;
  // Premier lieu pas fini, pour ouvrir là où il reste à chercher.
  const [tab, setTab] = useState<HuntRegion>(() => HUNT_REGIONS.find(r => count(r.id) < of(r.id).length)?.id || 'jubilife');
  const [picked, setPicked] = useState<string | null>(null);
  const list = of(tab);
  const region = HUNT_REGIONS.find(r => r.id === tab)!;

  const toggle = (p: HuntPoint) => {
    const on = !done[p.id];
    setPicked(p.id);
    act(d => {
      setHunt(d, hunt, p.id, on);
      const n = huntFound(hunt, lg(d)[hunt]);
      if (!on) return;
      if (hunt === 'wisps') {
        // Palier de Pitris atteint : on le dit (elle attend près de l'Aire de Pâturage).
        const reward = PITRIS.find(([k]) => k === n);
        if (reward) return `${n} flammes : va voir Pitris (Rusti-Cité), elle te donne ${reward[1]}`;
        if (n === total) return 'Les 107 flammes ! Pitris t’attend : la 108e est aux Ruines Brumeuses, la nuit';
      } else if (n === total) return 'Les 28 Zarbi ! Des Zarbi sauvages apparaissent aux Ruines de Bonville';
    });
  };
  const label = (p: HuntPoint) => p.near ? `${h.name(p)} · près de ${p.near}` : h.name(p);

  return (
    <div class="sheet-backdrop" onClick={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div class={'sheet sheet-wide hunt-sheet hunt-' + hunt} role="dialog" aria-label={h.title}>
        <div class="sheet-head">
          <span class="h2">{h.title} · {found} / {total}</span>
          <button type="button" class="icon-btn" onClick={onClose} aria-label="Fermer"><Icon name="close" /></button>
        </div>
        <div class="hunt-bar" role="progressbar" aria-valuemin={0} aria-valuemax={total} aria-valuenow={found}>
          <span style={{ width: `${(found / total) * 100}%` }} />
        </div>
        <p class="note"><Reward hunt={hunt} found={found} total={total} /></p>

        <div class="chips" role="tablist">
          {HUNT_REGIONS.map(r => (
            <button type="button" role="tab" aria-selected={tab === r.id} class={'chip' + (tab === r.id ? ' chip-on' : '')}
              onClick={() => { setTab(r.id); setPicked(null); }}>
              {r.name} · {count(r.id)} / {of(r.id).length}
            </button>
          ))}
        </div>

        {tab === 'jubilife'
          ? <p class="note">Rusti-Cité n’a pas de carte dans l’appli : coche au fur et à mesure ({list.length} dans le village).</p>
          : <>
            <div class="hunt-map-wrap">
              <svg class="hunt-map" viewBox="0 20 1000 830" role="group" aria-label={`Carte : ${h.title}, ${region.name}`}>
                <MapDefs />
                <HisuiTerrain region={tab as Exclude<HuntRegion, 'jubilife'>} />
                {list.map(p => {
                  const [x, y] = plaToMap(p.x!, p.z!);
                  const on = !!done[p.id];
                  return (
                    <g class={'hunt-dot hunt-' + hunt + (on ? ' is-found' : '') + (picked === p.id ? ' is-picked' : '')} transform={`translate(${x} ${y})`}
                      role="checkbox" aria-checked={on} aria-label={label(p)} tabIndex={0}
                      onClick={() => toggle(p)} onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(p); } }}>
                      <circle class="hunt-hit" r="38" />
                      <circle class="hunt-halo" r="30" />
                      <circle class="hunt-core" r="21" />
                      {on
                        ? <path class="hunt-check" d="M-10 0l7 7 13-14" />
                        : <text class="hunt-n" dy="8">{p.mark}</text>}
                    </g>
                  );
                })}
              </svg>
            </div>
            <p class="note">Touche un point de la carte quand tu l’as trouvé (touche-le encore pour l’enlever). Positions : Serebii.</p>
          </>}

        <ul class="hunt-list">
          {list.map(p => (
            <li class={done[p.id] ? 'is-done' : ''}>
              <label>
                <input type="checkbox" checked={!!done[p.id]} onChange={() => toggle(p)} />
                <span>{label(p)}</span>
              </label>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
