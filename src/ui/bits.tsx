/* Petits composants partagés : icônes, sprites, pastilles de type, anneau. */

import type { ComponentChildren, JSX } from 'preact';
import { artUrl, iconUrl, nameOf, typesOf, TYPE_COLOR, TYPE_LABEL, type FormKey } from '../home/forms';
import type { EncMode } from '../games/lgpe/types';
import { rateLabel, rateLow } from './text';

/* ----- Icônes (traits SVG 24×24) ------------------------------------------ */
const ICONS: Record<string, JSX.Element> = {
  session: <><circle cx="12" cy="12" r="9" /><path d="M3 12h6M15 12h6" /><circle cx="12" cy="12" r="3" /></>,
  map: <><path d="M9 4 3 6v14l6-2 6 2 6-2V4l-6 2-6-2z" /><path d="M9 4v14M15 6v14" /></>,
  dex: <><rect x="3" y="3" width="7" height="7" rx="1.5" /><rect x="14" y="3" width="7" height="7" rx="1.5" /><rect x="3" y="14" width="7" height="7" rx="1.5" /><rect x="14" y="14" width="7" height="7" rx="1.5" /></>,
  boxes: <><path d="M3 7l9-4 9 4v10l-9 4-9-4z" /><path d="M3 7l9 4 9-4M12 11v10" /></>,
  more: <><circle cx="5" cy="12" r="1.5" /><circle cx="12" cy="12" r="1.5" /><circle cx="19" cy="12" r="1.5" /></>,
  chevron: <path d="m6 9 6 6 6-6" />,
  right: <path d="m9 6 6 6-6 6" />,
  check: <path d="m5 12 5 5 9-10" />,
  plus: <path d="M12 5v14M5 12h14" />,
  minus: <path d="M5 12h14" />,
  close: <path d="M6 6l12 12M18 6 6 18" />,
  search: <><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></>,
  arrow: <path d="M5 12h14M13 6l6 6-6 6" />,
  lock: <><rect x="5" y="11" width="14" height="9" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></>,
  gift: <><rect x="3" y="8" width="18" height="5" rx="1" /><path d="M5 13v8h14v-8M12 8v13M12 8c-2-4-6-4-6-1s6 1 6 1 6 2 6-1-4-3-6 1" /></>,
  trade: <><path d="M4 8h14M14 4l4 4-4 4" /><path d="M20 16H6M10 12l-4 4 4 4" /></>,
  star: <path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z" />,
  home: <><path d="M3 11 12 4l9 7v9H3z" /><path d="M10 20v-5h4v5" /></>,
  go: <><circle cx="12" cy="12" r="9" /><path d="M12 3v9l6 4" /></>,
  settings: <><circle cx="12" cy="12" r="3" /><path d="M12 2v3M12 19v3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M2 12h3M19 12h3M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1" /></>,
  evolve: <><path d="M12 20V8M7 12l5-5 5 5" /><path d="M5 4h14" /></>,
  warn: <><path d="M12 3 2 20h20z" /><path d="M12 10v4M12 17v.5" /></>,
  undo: <><path d="M9 14 4 9l5-5" /><path d="M4 9h11a5 5 0 0 1 0 10h-3" /></>,
  sparkle: <><path d="M12 3v4M12 17v4M3 12h4M17 12h4" /><path d="m12 8 1.2 2.8L16 12l-2.8 1.2L12 16l-1.2-2.8L8 12l2.8-1.2z" /></>,
  pin: <><path d="M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11z" /><circle cx="12" cy="10" r="2.5" /></>,
  zoomin: <><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5M8 11h6M11 8v6" /></>,
  mic: <><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5 11a7 7 0 0 0 14 0M12 18v3M8 21h8" /></>,
  zoomout: <><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5M8 11h6" /></>,
  upload: <><path d="M12 15V4M7 9l5-5 5 5" /><path d="M4 15v4a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-4" /></>,
  copy: <><rect x="8" y="8" width="12" height="12" rx="2" /><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3" /></>,
  snooze: <><path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z" /><path d="M15 4h4l-4 4h4" /></>,
  calendar: <><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M3 10h18M8 3v4M16 3v4" /></>,
  link: <><path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1" /><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" /></>,
  qr: <><rect x="3" y="3" width="7" height="7" rx="1" /><rect x="14" y="3" width="7" height="7" rx="1" /><rect x="3" y="14" width="7" height="7" rx="1" /><path d="M14 14h3v3M21 14v.5M14 21h.5M17.5 17.5H21V21h-3.5" /></>,
  battle: <><path d="M14.5 17.5 3 6V3h3l11.5 11.5" /><path d="m13 19 6-6M16 16l4 4M19 21l2-2" /><path d="M9.5 6.5 14 2h3v3l-4.5 4.5M5 14l4 4M7 17l-3 3M3 19l2 2" /></>
};

/** Étincelles décoratives (chromatiques). */
export function Sparkles({ class: cls }: { class?: string }) {
  return (
    <svg class={'sparkles ' + (cls || '')} aria-hidden="true" viewBox="0 0 100 100">
      <path d="M22 14l2.4 6.6L31 23l-6.6 2.4L22 32l-2.4-6.6L13 23l6.6-2.4z" />
      <path d="M78 58l1.8 4.9 4.9 1.8-4.9 1.8L78 71.4l-1.8-4.9-4.9-1.8 4.9-1.8z" />
      <path d="M70 12l1.2 3.3 3.3 1.2-3.3 1.2L70 21l-1.2-3.3-3.3-1.2 3.3-1.2z" />
      <path d="M16 70l1.2 3.3 3.3 1.2-3.3 1.2L16 79l-1.2-3.3-3.3-1.2 3.3-1.2z" />
    </svg>
  );
}

export function Icon({ name, size = 20, stroke = 2.2, class: cls }: { name: keyof typeof ICONS | string; size?: number; stroke?: number; class?: string }) {
  return (
    <svg class={cls} aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none"
      stroke="currentColor" stroke-width={stroke} stroke-linecap="round" stroke-linejoin="round">
      {ICONS[name]}
    </svg>
  );
}

/** Pokéball décorative (logo, filigrane des cartes). */
export function Pokeball({ size = 34 }: { size?: number }) {
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24">
      <circle cx="12" cy="12" r="10.5" fill="#fff" stroke="#0a0b0f" stroke-width="1.4" />
      <path d="M1.5 12a10.5 10.5 0 0 1 21 0z" fill="#e3350d" />
      <path d="M1.5 12h21" stroke="#0a0b0f" stroke-width="1.8" />
      <circle cx="12" cy="12" r="3.2" fill="#fff" stroke="#0a0b0f" stroke-width="1.8" />
    </svg>
  );
}

export const BallMark = ({ class: cls }: { class?: string }) => (
  <svg class={cls} aria-hidden="true" viewBox="0 0 100 100" fill="none" stroke="currentColor" stroke-width="8">
    <circle cx="50" cy="50" r="42" /><path d="M8 50h28M64 50h28" /><circle cx="50" cy="50" r="13" />
  </svg>
);

/* ----- Sprites --------------------------------------------------------------- */
export function Art({ k, size, class: cls, alt, shiny }: { k: FormKey; size: number; class?: string; alt?: string; shiny?: boolean }) {
  // Hors ligne, l'artwork d'un Pokémon non embarqué ne charge pas : repli sur l'icône (embarquée).
  const fallback = (e: Event) => {
    const img = e.currentTarget as HTMLImageElement;
    if (img.dataset.fb) return;
    img.dataset.fb = '1';
    img.src = iconUrl(k);
    img.classList.add('art-fallback');
  };
  return <img key={k + (shiny ? '-s' : '')} class={'art ' + (cls || '')} src={artUrl(k, shiny)} alt={alt ?? (nameOf(k) + (shiny ? ' chromatique' : ''))} width={size} height={size}
    loading="lazy" decoding="async" draggable={false} onError={fallback} />;
}
/** Icône de boîte, toujours à l'échelle entière (×1 ou ×2). */
export function BoxIcon({ k, scale = 2 }: { k: FormKey; scale?: 1 | 2 }) {
  return <img class="boxicon" src={iconUrl(k)} alt={nameOf(k)} width={40 * scale} height={30 * scale} loading="lazy" draggable={false} />;
}

/** Variables CSS de couleur d'un Pokémon (dégradé selon ses types). */
export function typeVars(k: FormKey): Record<string, string> {
  const [a, b] = typesOf(k);
  const c1 = TYPE_COLOR[a], c2 = TYPE_COLOR[b || a];
  return { '--t1': c1[0], '--t2': c2[0], '--t1d': c1[1], '--t2d': c2[1] };
}

export function TypeChips({ k, dark }: { k: FormKey; dark?: boolean }) {
  return <>{typesOf(k).map(t => (
    <span class={dark ? 'tchip tchip-dark' : 'tchip'} style={{ '--tc': TYPE_COLOR[t][0], '--tcd': TYPE_COLOR[t][1] }}>
      {!dark && <i />}{TYPE_LABEL[t]}
    </span>
  ))}</>;
}

export function RatePill({ rate, mode }: { rate: number | null; mode: EncMode }) {
  return <span class={'rate ' + (rateLow(rate, mode) ? 'rate-low' : 'rate-ok')}>{rateLabel(rate, mode)}</span>;
}

/** Anneau de progression (conic-gradient). */
export function Ring({ pct, size, children }: { pct: number; size: number; children?: ComponentChildren }) {
  return (
    <div class="ring" style={{ width: `${size}px`, height: `${size}px`, '--pct': `${pct}%` }} role="img" aria-label={`${pct} % complété`}>
      <div class="ring-in">{children}</div>
    </div>
  );
}

export function Bar({ value, total, color }: { value: number; total: number; color?: string }) {
  const pct = total ? Math.round(100 * value / total) : 0;
  return <span class="bar"><span style={{ width: `${pct}%`, background: color }} /></span>;
}

export function Empty({ children }: { children: ComponentChildren }) {
  return <p class="empty">{children}</p>;
}
