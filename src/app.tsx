/* ==========================================================================
 * app.tsx — État global, navigation et coque (PC « Mix » / téléphone « B »)
 * ========================================================================== */

import { useCallback, useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { Ctx, useApp, type AppApi, type Tab, type ToastAction, type UiPrefs } from './ui/ctx';
import { catchOne, markShiny, ownedMap, spareMap, type SaveData } from './core/save';
import { nameOf } from './home/forms';
import { downloadJson, flush, loadPref, persist, savePref } from './core/store';
import { chooseFolder, daysSinceSafe, forgetFolder, loadBackup, resumeBackup, scheduleBackup, type BackupState } from './core/backup';
import { computePlan, LOAD_ERRORS, ZONE_BY_ID } from './games/lgpe/engine';
import type { FormKey } from './home/forms';
import { Icon, Pokeball, Ring } from './ui/bits';
import { Session } from './ui/Session';
import { Dex } from './ui/Dex';
import { Detail } from './ui/Detail';
import { MapView } from './ui/MapView';
import { Boxes } from './ui/Boxes';
import { GoView } from './ui/GoView';
import { Settings } from './ui/Settings';
import { Journal } from './ui/Journal';
import { MicButton, VoiceProvider } from './voice/VoiceUI';

const DEFAULT_UI: UiPrefs = { tab: 'session', dexFilter: 'all', dexGroup: 'all', q: '', mon: null, mapZone: null, mapLocked: true, journalGame: 'all' };
const DESKTOP_MQ = '(min-width: 960px)';

function useDesktop() {
  const [d, setD] = useState(() => matchMedia(DESKTOP_MQ).matches);
  useEffect(() => {
    const mq = matchMedia(DESKTOP_MQ);
    const on = () => setD(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);
  return d;
}

interface ToastState { msg: string; undo?: SaveData; action?: ToastAction; id: number; ms: number }
/** Durée pendant laquelle « Annuler » reste proposé. */
const UNDO_MS = 7000;

export function App({ initial }: { initial: SaveData }) {
  const [save, setSave] = useState(initial);
  const [ui, setUiState] = useState<UiPrefs>(() => ({ ...loadPref('ui', DEFAULT_UI), q: '' }));
  const [savedOk, setSavedOk] = useState<boolean | null>(null);
  const [toastState, setToast] = useState<ToastState | null>(null);
  const desktop = useDesktop();
  const [backup, setBackup] = useState<BackupState>({ status: 'off' });
  // Au démarrage : relit l'état de la sauvegarde dossier ; si des changements
  // n'y sont pas encore, on les écrit tout de suite.
  useEffect(() => {
    loadBackup().then(st => {
      setBackup(st);
      if (st.status === 'ok' && (!st.lastAt || st.lastAt < saveRef.current.meta.updatedAt)) scheduleBackup(saveRef.current, setBackup, true);
    });
  }, []);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  // Toujours la sauvegarde la plus récente (les boutons d'un toast peuvent
  // être cliqués après d'autres actions : pas de copie périmée).
  const saveRef = useRef(save);
  saveRef.current = save;
  /** Versions précédentes (pour « annule » à la voix, plusieurs fois de suite). */
  const history = useRef<SaveData[]>([]);
  const remember = (prev: SaveData) => { history.current = [...history.current, prev].slice(-30); };

  const plan = useMemo(() => {
    const g = save.games.lgpe;
    return computePlan({
      owned: ownedMap(save), spare: spareMap(save), method: g.method, milestones: g.milestones,
      gifts: g.gifts, choices: g.choices, showAlola: g.showAlola
    });
  }, [save]);

  useEffect(() => { savePref('ui', { ...ui, q: '' }); }, [ui]);
  useEffect(() => {
    const onHide = () => flush();
    addEventListener('pagehide', onHide);
    return () => removeEventListener('pagehide', onHide);
  }, []);

  const showToast = useCallback((msg: string, undo?: SaveData, action?: ToastAction) => {
    clearTimeout(toastTimer.current);
    const ms = undo ? UNDO_MS : 2600;
    setToast({ msg, undo, action, id: Date.now(), ms });
    toastTimer.current = setTimeout(() => setToast(null), ms);
  }, []);

  const commit = useCallback((next: SaveData) => {
    next.meta.updatedAt = new Date().toISOString();
    saveRef.current = next;
    setSave(next);
    persist(next, setSavedOk);
    scheduleBackup(next, setBackup);
  }, []);

  const act: AppApi['act'] = (fn, message, action) => {
    const prev = saveRef.current;
    remember(prev);
    const next = structuredClone(prev);
    const ret = fn(next);
    commit(next);
    const msg = (typeof ret === 'string' && ret) || message;
    if (msg) showToast(msg, prev, action);
  };

  const api: AppApi = {
    save, plan, ui, desktop, savedOk,
    setUi: patch => setUiState(u => ({ ...u, ...patch })),
    act,
    catchMon: k => {
      let id = '';
      const shiny: ToastAction = { label: '✨ Shiny', run: () => act(d => `${nameOf(k)} — ${markShiny(d, id)}`) };
      act(d => {
        const sp = catchOne(d, k);
        id = sp.id;
        return `${nameOf(k)} capturé — ${sp.kept ? 'gardé ✓' : 'en réserve'}`;
      }, undefined, shiny);
      return id;
    },
    replaceSave: (d, message) => { const prev = saveRef.current; remember(prev); commit(structuredClone(d)); showToast(message, prev); },
    openMon: (k: FormKey) => setUiState(u => ({ ...u, mon: k, tab: desktop && u.tab !== 'dex' && u.tab !== 'session' ? 'dex' : u.tab })),
    openZone: (id: string) => setUiState(u => ({ ...u, mapZone: id, tab: 'map', mon: desktop ? u.mon : null })),
    toast: msg => showToast(msg),
    backup,
    backupDo: what => {
      const run = what === 'choose' ? chooseFolder() : what === 'resume' ? resumeBackup() : what === 'forget' ? forgetFolder() : Promise.resolve(backup);
      run.then(st => {
        setBackup(st);
        if (st.status === 'ok' && what !== 'forget') scheduleBackup(saveRef.current, s2 => {
          setBackup(s2);
          if (s2.status === 'ok') showToast(`Sauvegardé dans « ${s2.folder} »`);
        }, true);
      }).catch(e => { if (e?.name !== 'AbortError') showToast('Dossier inaccessible : ' + (e?.message || e)); });
    }
  };

  const undo = () => {
    if (!toastState?.undo) return;
    if (history.current.at(-1) === toastState.undo) history.current = history.current.slice(0, -1);
    commit(toastState.undo);
    setToast(null);
  };
  const undoLast = () => {
    const prev = history.current.pop();
    if (!prev) return false;
    commit(prev);
    setToast(null);
    return true;
  };

  return (
    <Ctx.Provider value={api}>
      <VoiceProvider undoLast={undoLast}>
      <div class={'app ' + (desktop ? 'is-desktop' : 'is-mobile')}>
        {desktop && <div class="blobs" aria-hidden="true"><i /><i /><i /></div>}
        {desktop ? <TopBar /> : <MobileShell />}
        <SafetyBanner />
        {LOAD_ERRORS.length > 0 && <div class="banner banner-error"><b>Données incohérentes :</b> {LOAD_ERRORS.join(' · ')}</div>}
        <main class="main" id="main">
          <Screen tab={ui.tab} />
        </main>
        {!desktop && <BottomNav />}
        {!desktop && ui.mon && (
          <div class="sheet-backdrop sheet-full" onClick={e => { if (e.target === e.currentTarget) api.setUi({ mon: null }); }}>
            <div class="sheet sheet-detail" role="dialog" aria-label="Fiche Pokémon">
              <Detail k={ui.mon} onClose={() => api.setUi({ mon: null })} />
            </div>
          </div>
        )}
        {toastState && (
          <div class="toast" role="status" key={toastState.id} style={{ '--toast-ms': `${toastState.ms}ms` }}>
            <span>{toastState.msg}</span>
            {toastState.action && <button type="button" class="toast-alt" onClick={() => { const a = toastState.action!; setToast(null); a.run(); }}>{toastState.action.label}</button>}
            {toastState.undo && <button type="button" onClick={undo}><Icon name="undo" size={16} /> Annuler</button>}
            {toastState.undo && <i class="toast-timer" aria-hidden="true" />}
          </div>
        )}
      </div>
      </VoiceProvider>
    </Ctx.Provider>
  );
}

/**
 * Rappel de sauvegarde : si des changements ne sont à l'abri nulle part
 * (ni export, ni dossier) depuis 3 jours — ou si la sauvegarde dossier est en
 * pause (Chrome redemande l'autorisation).
 */
const REMIND_DAYS = 3;
function SafetyBanner() {
  const { save, backup, backupDo, act } = useApp();
  const [later, setLater] = useState(false);
  if (later) return null;
  if (backup.status === 'needs-permission') return (
    <div class="banner">
      <Icon name="warn" />
      <span>La sauvegarde automatique dans <b>« {backup.folder} »</b> est en pause : Chrome redemande l’autorisation d’y écrire.</span>
      <button type="button" class="btn btn-sm btn-yellow" onClick={() => backupDo('resume')}>Reprendre</button>
    </div>
  );
  const days = daysSinceSafe(save, backup);
  const lastSafe = Math.max(...[save.meta.lastExportAt, backup.lastAt].filter(Boolean).map(t => Date.parse(t!)), 0);
  const unsaved = Date.parse(save.meta.updatedAt) > lastSafe;
  if (!unsaved || (days !== null && days < REMIND_DAYS) || backup.status === 'ok') return null;
  return (
    <div class="banner">
      <Icon name="warn" />
      <span>{days === null ? 'Tes données ne sont sauvegardées que dans ce navigateur.' : `Pas de sauvegarde depuis ${days} jours : tes données ne sont que dans ce navigateur.`}
        {backup.status !== 'unsupported' && ' Choisis un dossier OneDrive : l’appli y sauvegardera toute seule, même hors ligne.'}</span>
      {backup.status !== 'unsupported' && <button type="button" class="btn btn-sm btn-yellow" onClick={() => backupDo('choose')}>Choisir un dossier</button>}
      <button type="button" class="btn btn-sm btn-ghost" onClick={() => { downloadJson(save); act(d => { d.meta.lastExportAt = new Date().toISOString(); }, 'Export téléchargé'); }}>Exporter</button>
      <button type="button" class="btn btn-sm btn-ghost" onClick={() => setLater(true)}>Plus tard</button>
    </div>
  );
}

function Screen({ tab }: { tab: Tab }) {
  const { desktop } = useApp();
  switch (tab) {
    case 'session': return <><Session />{desktop && <Dex embedded />}</>;
    case 'map': return <MapView />;
    case 'dex': return <Dex />;
    case 'boxes': return <Boxes />;
    case 'journal': return <><PlusTabs /><Journal /></>;
    case 'go': return <><PlusTabs /><GoView /></>;
    case 'settings': return <><PlusTabs /><Settings /></>;
  }
}

/** Sur téléphone, « Plus » regroupe le Journal, Pokémon GO et les Réglages. */
const PLUS_TABS: [Tab, string][] = [['journal', 'Journal'], ['go', 'GO & échanges'], ['settings', 'Réglages']];
const isPlus = (t: Tab) => PLUS_TABS.some(([x]) => x === t);
function PlusTabs() {
  const { ui, setUi, desktop } = useApp();
  if (desktop) return null;
  return (
    <div class="segmented" role="tablist">
      {PLUS_TABS.map(([t, label]) => (
        <button type="button" role="tab" aria-selected={ui.tab === t} class={ui.tab === t ? 'on' : ''} onClick={() => setUi({ tab: t })}>{label}</button>
      ))}
    </div>
  );
}

/* ----- Sélecteur de jeu ------------------------------------------------------ */
function GameSwitcher() {
  const [open, setOpen] = useState(false);
  return (
    <div class="switcher">
      <button type="button" class="switcher-btn" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen(o => !o)}>
        <span class="game-dot" style={{ background: '#c98a4b' }} />Let’s Go Évoli<Icon name="chevron" size={16} stroke={2.4} />
      </button>
      {open && (
        <div class="switcher-menu" role="menu" onClick={() => setOpen(false)}>
          <button type="button" role="menuitem" class="on"><span class="game-dot" style={{ background: '#c98a4b' }} />Let’s Go Évoli</button>
          <button type="button" role="menuitem" disabled><span class="game-dot" style={{ background: '#2fb9a0' }} />Pokémon HOME <small>bientôt</small></button>
          <button type="button" role="menuitem" disabled><span class="game-dot" style={{ background: '#e3350d' }} />Rouge Feu <small>bientôt</small></button>
        </div>
      )}
    </div>
  );
}

function SaveStatus() {
  const { savedOk } = useApp();
  if (savedOk === false) return <span class="save-status bad"><Icon name="warn" size={16} />Non enregistré</span>;
  return <span class="save-status"><Icon name="check" size={16} stroke={2.6} />Enregistré</span>;
}

/* ----- PC ------------------------------------------------------------------- */
const PC_TABS: [Tab, string][] = [['session', 'Aujourd’hui'], ['map', 'Carte'], ['dex', 'Pokédex'], ['boxes', 'Boîtes'], ['journal', 'Journal'], ['go', 'GO & échanges'], ['settings', 'Réglages']];

function TopBar() {
  const { ui, setUi } = useApp();
  const search = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (document.activeElement?.tagName || '');
      if (e.key === '/' && !['INPUT', 'SELECT', 'TEXTAREA'].includes(tag)) { e.preventDefault(); search.current?.focus(); }
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, []);
  return (
    <header class="topbar">
      <div class="brand"><Pokeball size={38} /><span class="brand-name">Living Dex</span><GameSwitcher /></div>
      <nav class="pillnav" aria-label="Navigation principale">
        {PC_TABS.map(([t, label]) => (
          <button type="button" class={ui.tab === t ? 'on' : ''} aria-current={ui.tab === t ? 'page' : undefined} onClick={() => setUi({ tab: t })}>{label}</button>
        ))}
      </nav>
      <div class="topbar-right">
        <MicButton />
        <SaveStatus />
        <label class="search">
          <Icon name="search" size={18} />
          <span class="sr">Rechercher un Pokémon</span>
          <input ref={search} type="search" placeholder="Nom ou n°  ( / )" value={ui.q}
            onInput={e => setUi({ q: (e.target as HTMLInputElement).value, tab: ui.tab === 'session' || ui.tab === 'dex' ? ui.tab : 'dex' })} />
        </label>
      </div>
    </header>
  );
}

/* ----- Téléphone : coque Pokédex rouge + écran bleu nuit -------------------- */
function MobileShell() {
  const { ui, plan, save } = useApp();
  const pct = Math.round(100 * plan.stats.owned / plan.stats.total);
  const zone = ZONE_BY_ID[save.games.lgpe.zone];
  const titles: Record<Tab, [string, string]> = {
    session: ['Tu es ici', zone?.name || ''], map: ['Kanto', 'Carte'], dex: ['Pokédex Let’s Go', `${plan.stats.owned} / ${plan.stats.total}`],
    boxes: ['Pokémon HOME', 'Boîtes'], journal: ['Tous tes jeux', 'Journal'], go: ['Parc GO', 'Pokémon GO'], settings: ['Progression', 'Réglages']
  };
  const [eyebrow, title] = titles[ui.tab];
  return (
    <header class="shell">
      <div class="shell-top">
        <span class="lens" aria-hidden="true" />
        <span class="led led-r" aria-hidden="true" /><span class="led led-y" aria-hidden="true" /><span class="led led-g" aria-hidden="true" />
        <GameSwitcher />
      </div>
      <div class="screen">
        <div class="screen-text">
          <span class="eyebrow">{eyebrow}</span>
          <span class="screen-title">{title}</span>
          <span class="screen-sub">{plan.stats.toCatchNow} captures faisables · {plan.stats.goCount} via GO</span>
        </div>
        <Ring pct={pct} size={64}><b>{pct} %</b></Ring>
      </div>
    </header>
  );
}

const MOBILE_TABS: [Tab, string, string][] = [['session', 'Session', 'session'], ['map', 'Carte', 'map'], ['dex', 'Pokédex', 'dex'], ['boxes', 'Boîtes', 'boxes'], ['go', 'Plus', 'more']];

function BottomNav() {
  const { ui, setUi } = useApp();
  return (
    <nav class="bottomnav" aria-label="Navigation">
      {MOBILE_TABS.map(([t, label, icon]) => {
        const on = ui.tab === t || (t === 'go' && isPlus(ui.tab));
        return (
          <button type="button" class={on ? 'on' : ''} aria-current={on ? 'page' : undefined}
            onClick={() => setUi({ tab: t === 'go' && isPlus(ui.tab) ? ui.tab : t, mon: null })}>
            <Icon name={icon} size={24} stroke={on ? 2.4 : 2} />{label}
          </button>
        );
      })}
    </nav>
  );
}

