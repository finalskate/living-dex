/* ==========================================================================
 * Guide — « Guide pas à pas » d'un objet rare ou d'un Pokémon difficile.
 * Boutons (sac, fiche, fil de Ma partie) → feuille : lieux, étapes
 * numérotées, captures Poképédia (chargées depuis leur site, avec crédit),
 * schéma dessiné quand il est sûr, méthode de chasse, sources.
 * ========================================================================== */

import { useEffect, useState } from 'preact/hooks';
import { createPortal } from 'preact/compat';
import type { FormKey } from '../home/forms';
import { guidesFor, type Guide, type GuideImage } from '../games/guides';
import { G } from '../games/current';
import { useApp } from './ctx';
import { Icon } from './bits';
import { GuideSchema } from './GuideSchemas';
import { WispsButton } from './Wisps';

/** Boutons des guides qui parlent de ces objets / Pokémon (rien s'il n'y en a pas). */
export function GuideButtons({ items, forms, missions, small }: { items?: string[]; forms?: FormKey[]; missions?: string[]; small?: boolean }) {
  const [open, setOpen] = useState<Guide | null>(null);
  const list = guidesFor({ items, forms, missions });
  if (!list.length) return null;
  return (
    <>
      <span class="guide-btns">
        {list.map(g => (
          <button type="button" class={'btn btn-ghost ' + (small ? 'btn-xs' : 'btn-sm')} onClick={e => { e.stopPropagation(); setOpen(g); }}>
            <Icon name="pin" size={small ? 13 : 15} /> {small ? 'Guide' : `Guide pas à pas : ${g.title}`}
          </button>
        ))}
      </span>
      {/* Hors de la fiche / du fil : au-dessus de tout le reste de la page. */}
      {open && createPortal(<GuideSheet g={open} onClose={() => setOpen(null)} />, document.body)}
    </>
  );
}

function Shot({ img }: { img: GuideImage }) {
  const [broken, setBroken] = useState(false);
  return (
    <figure class="guide-shot">
      {broken
        ? <a class="guide-shot-off" href={img.page} target="_blank" rel="noopener noreferrer">Image indisponible (hors ligne ?) : l’ouvrir sur Poképédia</a>
        : <a href={img.page} target="_blank" rel="noopener noreferrer" title="Ouvrir en grand sur Poképédia">
            <img src={img.src} alt={img.caption} loading="lazy" referrerpolicy="no-referrer" onError={() => setBroken(true)} />
          </a>}
      <figcaption>{img.caption} <span class="guide-credit">Capture : Poképédia</span></figcaption>
    </figure>
  );
}

export function GuideSheet({ g, onClose }: { g: Guide; onClose: () => void }) {
  const { openZone } = useApp();
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  const zoneName = (id: string) => G.D.ZONES.find(z => z.id === id)?.name;
  return (
    <div class="sheet-backdrop" onClick={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div class="sheet sheet-wide guide" role="dialog" aria-label={`Guide : ${g.title}`}>
        <div class="sheet-head">
          <span class="h2">{g.title}</span>
          <button type="button" class="icon-btn" onClick={onClose} aria-label="Fermer"><Icon name="close" /></button>
        </div>
        <p class="guide-intro">{g.intro}</p>
        {g.schema && <GuideSchema id={g.schema} />}
        {g.tool === 'wisps' && <div class="guide-tool"><WispsButton /></div>}
        {g.spots.map((s, i) => (
          <section class="guide-spot">
            <div class="guide-spot-head">
              <span class="guide-spot-n">{String.fromCharCode(65 + i)}</span>
              <span class="guide-spot-title">{s.title}</span>
              {s.zone && zoneName(s.zone) && (
                <button type="button" class="btn btn-ghost btn-xs" onClick={() => { onClose(); openZone(s.zone!); }}>
                  <Icon name="map" size={13} /> Carte
                </button>
              )}
            </div>
            {s.when && <p class="note">Accessible : {s.when}</p>}
            <ol class="steps">{s.steps.map((t, j) => <li key={j}><span class="step-n">{j + 1}</span><span>{t}</span></li>)}</ol>
            {s.images?.map(img => <Shot img={img} />)}
            {s.check && <p class="guide-check"><Icon name="warn" size={14} /> À vérifier : {s.check}</p>}
          </section>
        ))}
        {g.hunt && g.hunt.length > 0 && (
          <section class="guide-spot">
            <span class="eyebrow">Bon à savoir</span>
            <ul class="guide-hunt">{g.hunt.map(t => <li>{t}</li>)}</ul>
          </section>
        )}
        <p class="note guide-sources">Sources : {g.sources.map((s, i) => <>{i > 0 && ' · '}<a href={s.url} target="_blank" rel="noopener noreferrer">{s.label}</a></>)}</p>
      </div>
    </div>
  );
}
