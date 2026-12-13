/* ==========================================================================
 * app.tsx — État global, navigation et coque (PC « Mix » / téléphone « B »)
 * ========================================================================== */

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import { Ctx, useApp, type AppApi, type Tab, type ToastAction, type UiPrefs } from './ui/ctx';
import { lg, catchOne, markShiny, ownedMap, spareMap, inBoxMap, activeSlot, slotById, setPlaying, settle, type SaveData } from './core/save';
import { BANK_END, GAME_BY_ID, versionName, type GameId } from './core/catalog';
import { nameOf } from './home/forms';
import { downloadJson, flush, loadPref, persist, savePref } from './core/store';
import { connect as syncConnect, disconnect as syncDisconnect, loadConf, syncOnce, type SyncConf, type SyncStatus } from './core/sync';
import { chooseFolder, daysSinceSafe, forgetFolder, loadBackup, resumeBackup, scheduleBackup, type BackupState } from './core/backup';
import { G, kitFor, useKit } from './games/current';
import { DEFAULT_TAB, GAME_VIEWS, NAV_BY_TAB, inView, tabsOf, type GameView, type View } from './core/nav';
import { CHANNEL_BY_ID, UPCOMING } from './core/games';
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
import { HomeBar, HomeBoxes, HomeDetail, HomeDex, HomeLegend, HomeSummaryView, TransfersView, useHome } from './ui/Home';
import { HomeForms } from './ui/Forms';
import { gameDexOf } from './core/home';
import { WhereView } from './ui/Where';
import { RescueView } from './ui/Rescue';
import { SearchPalette, useSearchShortcut } from './ui/Search';
import { QrSheet, type QrStart } from './ui/QrCodes';
import { HomeImport } from './ui/HomeImport';
import { Events } from './ui/Events';
import { Bilan } from './ui/Bilan';
import { AddSlot } from './ui/Saves';

const DEFAULT_UI: UiPrefs = {
  game: 'lgpe', lastGame: 'lgpe', tab: 'session', dexFilter: 'all', dexGroup: 'all', q: '', mon: null, mapZone: null, mapLocked: true, journalGame: 'all',
  homeFilter: 'all', homeGen: 'all', homeQuick: false, homeDex: 'national', eventsFilter: 'useful', importKind: 'boxes'
};
/** Un onglet propre à un jeu (ou à HOME) fait basculer sur ce jeu. */
function fixGame(u: UiPrefs): UiPrefs {
  if (!(GAME_VIEWS as string[]).includes(u.lastGame)) u = { ...u, lastGame: 'lgpe' };
  if (u.game !== 'home' && !(GAME_VIEWS as string[]).includes(u.game)) u = { ...u, game: u.lastGame };
  const n = NAV_BY_TAB[u.tab];
  if (!n) return { ...u, tab: DEFAULT_TAB[u.game] };
  if (inView(n, u.game)) return u;
  return n.view === 'home' ? { ...u, game: 'home' } : { ...u, game: u.lastGame };
}
/** Module de jeu « en cours » : le jeu affiché, ou le dernier joué quand on regarde HOME. */
const gameOf = (u: UiPrefs): GameView => (u.game === 'home' ? u.lastGame : u.game);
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

/**
 * Chaque onglet garde son propre niveau de défilement : on le note en continu
 * et on le remet en revenant sur l'onglet (sinon : en haut). Si la page n'est
 * pas encore assez longue (images, listes), on réessaie quelques images.
 */
function useTabScroll(key: string) {
  const pos = useRef<Record<string, number>>({});
  const cur = useRef(key);
  useEffect(() => {
    const on = () => { pos.current[cur.current] = scrollY; };
    addEventListener('scroll', on, { passive: true });
    return () => removeEventListener('scroll', on);
  }, []);
  useLayoutEffect(() => {
    if (cur.current === key) return;
    cur.current = key;
    const want = pos.current[key] || 0;
    let tries = 0, raf = 0;
    const go = () => {
      scrollTo(0, want);
      if (Math.abs(scrollY - want) > 2 && ++tries < 20) raf = requestAnimationFrame(go);
    };
    go();
    return () => cancelAnimationFrame(raf);
  }, [key]);
}

/** Bouton « remonter » : visible dès qu'on a bien défilé. */
function ToTop() {
  const [show, setShow] = useState(false);
  useEffect(() => {
    const on = () => setShow(scrollY > 700);
    on();
    addEventListener('scroll', on, { passive: true });
    return () => removeEventListener('scroll', on);
  }, []);
  if (!show) return null;
  return <button type="button" class="to-top" aria-label="Remonter en haut" title="Remonter en haut"
    onClick={() => scrollTo({ top: 0, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })}>
    <Icon name="chevron" size={24} stroke={2.6} /></button>;
}

interface ToastState { msg: string; undo?: SaveData; action?: ToastAction; id: number; ms: number }
/** Durée pendant laquelle « Annuler » reste proposé. */
const UNDO_MS = 7000;

export function App({ initial }: { initial: SaveData }) {
  const [save, setSave] = useState(initial);
  const [ui, setUiState] = useState<UiPrefs>(() => fixGame({ ...DEFAULT_UI, ...loadPref('ui', DEFAULT_UI), q: '', homeQuick: false, story: false }));
  /** Recherche globale : null = fermée, sinon le texte de départ. */
  const [searchQ, setSearchQ] = useState<string | null>(null);
  const openSearch = useCallback((q = '') => setSearchQ(q), []);
  /** Codes QR : null = fermés. */
  const [qr, setQr] = useState<QrStart | null>(null);
  const closeQr = useCallback(() => setQr(null), []);
  useSearchShortcut(() => setSearchQ(q => q ?? ''));
  /** Élément à montrer après un changement d'écran (recherche → réglage, ligne du journal). */
  const pendingReveal = useRef<string | null>(null);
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

  /* ----- Synchronisation entre appareils (Gist) ----- */
  const [sync, setSync] = useState<SyncStatus>({ state: 'off' });
  const syncConf = useRef<SyncConf | null>(null);
  const syncTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const syncBusy = useRef(false);
  const lastSyncAt = useRef<string | undefined>(undefined);
  const runSync = useCallback(async () => {
    const conf = syncConf.current;
    if (!conf || syncBusy.current) return;
    if (!navigator.onLine) { setSync({ state: 'offline', login: conf.login, lastAt: lastSyncAt.current }); return; }
    syncBusy.current = true;
    setSync({ state: 'syncing', login: conf.login, lastAt: lastSyncAt.current });
    const sent = saveRef.current;
    try {
      const { merged, changed } = await syncOnce(conf, sent);
      lastSyncAt.current = new Date().toISOString();
      if (changed) {
        if (saveRef.current === sent) {
          // Changements venus de l'autre appareil : appliqués sans toast ;
          // l'historique « annuler » repart de zéro (il ne les connaît pas).
          history.current = [];
          setToast(null);
          saveRef.current = merged;
          setSave(merged);
          persist(merged, setSavedOk);
          scheduleBackup(merged, setBackup);
        } else {
          // Une action a eu lieu pendant la synchro : on refait un tour.
          clearTimeout(syncTimer.current);
          syncTimer.current = setTimeout(() => runSync(), 1500);
        }
      }
      setSync({ state: 'ok', login: conf.login, gistId: conf.gistId, lastAt: lastSyncAt.current });
    } catch (e) {
      const offline = !navigator.onLine || (e as Error)?.name === 'TypeError';
      setSync(offline ? { state: 'offline', login: conf.login, lastAt: lastSyncAt.current }
        : { state: 'error', login: conf.login, error: String((e as Error)?.message || e), lastAt: lastSyncAt.current });
    } finally { syncBusy.current = false; }
  }, []);
  const scheduleSync = useCallback((ms = 8000) => {
    if (!syncConf.current) return;
    clearTimeout(syncTimer.current);
    syncTimer.current = setTimeout(() => runSync(), ms);
  }, [runSync]);
  useEffect(() => {
    loadConf().then(c => { if (c) { syncConf.current = c; runSync(); } });
    const again = () => { if (document.visibilityState === 'visible') scheduleSync(500); };
    addEventListener('online', again);
    document.addEventListener('visibilitychange', again);
    // Téléphone et PC ouverts en même temps : on relit le Gist de temps en temps.
    const t = setInterval(() => { if (document.visibilityState === 'visible') runSync(); }, 120e3);
    return () => { removeEventListener('online', again); document.removeEventListener('visibilitychange', again); clearInterval(t); };
  }, []);
  // Toujours la sauvegarde la plus récente (les boutons d'un toast peuvent
  // être cliqués après d'autres actions : pas de copie périmée).
  const saveRef = useRef(save);
  saveRef.current = save;
  /** Versions précédentes (pour « annule » à la voix, plusieurs fois de suite). */
  const history = useRef<SaveData[]>([]);
  const remember = (prev: SaveData) => { history.current = [...history.current, prev].slice(-30); };

  // Le jeu en cours, AVANT tout le reste : les opérations de sauvegarde (lg,
  // catchOne…) et les écrans communs (G) le lisent.
  const gameMod = gameOf(ui);
  setPlaying(gameMod);
  const slotId = activeSlot(save, gameMod);
  const kit = kitFor(gameMod, slotById(save, slotId)?.version, slotById(save, slotId)?.dlc);
  useKit(kit);
  const plan = useMemo(() => {
    const g = lg(save);
    // Pokédex du jeu (Rouge Feu) : fait = enregistré dans la partie ; tout ce qui est en boîte peut évoluer.
    const dex = kit.D.goal === 'dex';
    const box: Record<string, number> = {};
    if (dex) save.specimens.forEach(x => { if (x.loc === slotId) box[x.form] = (box[x.form] || 0) + 1; });
    return kit.E.computePlan({
      owned: dex ? Object.fromEntries(Object.keys(slotById(save, slotId)?.reg || {}).map(k => [k, true])) : ownedMap(save),
      spare: dex ? box : spareMap(save), method: g.method, milestones: g.milestones,
      gifts: g.gifts, choices: g.choices, showAlola: g.showAlola, inBox: inBoxMap(save)
    });
  }, [save, kit, slotId]);

  useEffect(() => { savePref('ui', { ...ui, q: '' }); }, [ui]);
  useTabScroll(ui.tab);
  // Montre l'élément demandé dès qu'il est affiché (quelques images au plus).
  useEffect(() => {
    const sel = pendingReveal.current;
    if (!sel) return;
    let tries = 0;
    let raf = 0;
    const find = () => {
      const click = sel.startsWith('click:');
      const el = document.querySelector<HTMLElement>(click ? sel.slice(6) : sel);
      if (!el) { if (++tries < 30) raf = requestAnimationFrame(find); else pendingReveal.current = null; return; }
      pendingReveal.current = null;
      el.closest('details')?.setAttribute('open', '');
      if (click) { el.click(); return; }
      el.scrollIntoView({ block: 'center', behavior: 'smooth' });
      el.classList.remove('flash');
      void el.offsetWidth;
      el.classList.add('flash');
      setTimeout(() => el.classList.remove('flash'), 2200);
    };
    raf = requestAnimationFrame(find);
    return () => cancelAnimationFrame(raf);
  });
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
    scheduleSync();
  }, []);

  const act: AppApi['act'] = (fn, message, action) => {
    const prev = saveRef.current;
    remember(prev);
    const next = structuredClone(prev);
    const ret = fn(next);
    settle(next); // filet : « je l'ai / en double » toujours d'aplomb
    commit(next);
    const msg = (typeof ret === 'string' && ret) || message;
    if (msg) showToast(msg, prev, action);
  };

  const setGame = (g: View, tab?: Tab) => setUiState(u => {
    const t = tab ?? (NAV_BY_TAB[u.tab].view === 'all' ? u.tab : DEFAULT_TAB[g]);
    const lastGame = g === 'home' ? u.lastGame : g;
    return { ...u, game: g, lastGame, tab: t, mon: g === u.game ? u.mon : null, q: g === u.game ? u.q : '', mapZone: lastGame === u.lastGame ? u.mapZone : null };
  });
  const api: AppApi = {
    save, plan, ui, desktop, savedOk,
    setUi: patch => setUiState(u => fixGame({ ...u, ...patch })),
    setGame,
    reveal: (tab, selector) => { pendingReveal.current = selector; setUiState(u => fixGame({ ...u, tab, mon: desktop ? u.mon : null })); },
    openSearch,
    act,
    catchMon: k => {
      let id = '';
      const shiny: ToastAction = { label: '✨ Shiny', run: () => act(d => `${nameOf(k)} — ${markShiny(d, id)}`) };
      act(d => {
        const wasReg = !!slotById(d, activeSlot(d))?.reg[k];
        const sp = catchOne(d, k);
        id = sp.id;
        // Pokédex du jeu (Rouge Feu) : ce qui compte, c'est l'enregistrement.
        if (G.D.goal === 'dex') return `${nameOf(k)} capturé — ${wasReg ? 'déjà au Pokédex' : 'nouveau au Pokédex ✓'}`;
        return `${nameOf(k)} capturé — ${sp.kept ? 'nouveau ✓' : 'en double'}`;
      }, undefined, shiny);
      return id;
    },
    replaceSave: (d, message) => { const prev = saveRef.current; remember(prev); commit(structuredClone(d)); showToast(message, prev); },
    // Fiche : dans HOME si on y est (ou si le Pokémon n'est pas dans Let's Go), sinon dans Let's Go.
    // Sur PC, « voir la fiche » mène toujours au Pokédex (et y montre la carte),
    // sauf un clic fait dans le Pokédex lui-même (`here`) : on reste où l'on est.
    openMon: (k: FormKey, here?: boolean) => setUiState(u => {
      const game: View = u.game === 'home' || !(sl => kitFor(gameOf(u), sl?.version, sl?.dlc))(slotById(saveRef.current, activeSlot(saveRef.current, gameOf(u)))).E.ALL_KEYS.includes(k) ? 'home' : gameOf(u);
      const shared = NAV_BY_TAB[u.tab].view === 'all';
      let tab = u.tab;
      if (game !== 'home') tab = desktop ? (here ? u.tab : 'dex') : (game !== u.game && !shared ? 'dex' : u.tab);
      else tab = desktop ? 'hdex' : (game !== u.game && !shared ? 'hdex' : u.tab);
      const jump = desktop && !here;
      if (jump && tab === 'dex') pendingReveal.current = `.card[data-mon="${k}"]`;
      return {
        ...u, mon: k, game, tab,
        q: jump || (tab === 'hdex' && u.tab !== 'hdex') ? '' : u.q,
        dexFilter: jump && tab === 'dex' ? 'all' : u.dexFilter, dexGroup: jump && tab === 'dex' ? 'all' : u.dexGroup
      };
    }),
    openZone: (id: string) => setUiState(u => ({ ...u, game: gameOf(u), mapZone: id, tab: 'map', mon: desktop ? u.mon : null })),
    toast: msg => showToast(msg),
    openQr: (start = 'scan') => setQr(start),
    backup,
    sync,
    syncDo: async (what, token) => {
      if (what === 'connect' && token) {
        const conf = await syncConnect(token, saveRef.current);
        syncConf.current = conf;
        await runSync();
        showToast(`Synchronisation active (compte ${conf.login})`);
      } else if (what === 'now') await runSync();
      else if (what === 'disconnect') { await syncDisconnect(); syncConf.current = null; setSync({ state: 'off' }); showToast('Synchronisation arrêtée sur cet appareil'); }
    },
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
      <VoiceProvider undoLast={undoLast} openSearch={openSearch}>
      <div class={'app ' + (desktop ? 'is-desktop' : 'is-mobile')}>
        {desktop && <div class="blobs" aria-hidden="true"><i /><i /><i /></div>}
        {desktop ? <TopBar /> : <MobileShell />}
        <SafetyBanner />
        <BankBanner />
        {G.E.LOAD_ERRORS.length > 0 && <div class="banner banner-error"><b>Données incohérentes :</b> {G.E.LOAD_ERRORS.join(' · ')}</div>}
        <main class="main" id="main">
          {ui.game !== 'home' && !slotId && NAV_BY_TAB[ui.tab].view === 'game' ? <NoSave game={ui.game} /> : <Screen tab={ui.tab} />}
        </main>
        {!desktop && <BottomNav />}
        {!desktop && ui.mon && (
          <div class="sheet-backdrop sheet-full" onClick={e => { if (e.target === e.currentTarget) api.setUi({ mon: null }); }}>
            <div class="sheet sheet-detail" role="dialog" aria-label="Fiche Pokémon">
              {ui.game === 'home' || !G.E.ALL_KEYS.includes(ui.mon) || !slotId
                ? <HomeDetail k={ui.mon} gdex={ui.tab === 'hdex' ? gameDexOf(ui.homeDex) : undefined} onClose={() => api.setUi({ mon: null })} />
                : <Detail k={ui.mon} onClose={() => api.setUi({ mon: null })} />}
            </div>
          </div>
        )}
        {!toastState && !(ui.mon && !desktop) && <ToTop />}
        {qr !== null && <QrSheet start={qr} onClose={closeQr} />}
        {searchQ !== null && <SearchPalette initial={searchQ} onClose={() => setSearchQ(null)} undoLast={undoLast} />}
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

/**
 * Fin de Pokémon Bank (26 février 2027) : plus aucun transfert 3DS → HOME
 * ensuite. Affiché sur un jeu 3DS, et sur HOME si une sauvegarde 3DS existe.
 */
function BankBanner() {
  const { ui, save } = useApp();
  const [later, setLater] = useState(false);
  const via3ds = (g: string) => ['bank', 'transporter'].includes(GAME_BY_ID[g as GameId]?.home);
  const here = ui.game === 'home' ? save.slots.some(s => !s.archived && via3ds(s.game)) : via3ds(ui.game);
  if (later || !here) return null;
  const days = Math.ceil((BANK_END - Date.now()) / 864e5);
  return (
    <div class="banner">
      <Icon name="warn" />
      <span>{days > 0
        ? <>Pokémon Bank ferme le <b>26 février 2027</b> (4 h du matin) : transfère tes Pokémon 3DS vers HOME d’ici le 25 au soir. Il reste <b>{days} jour{days > 1 ? 's' : ''}</b>.</>
        : <>Pokémon Bank est fermé depuis le 26 février 2027 : les Pokémon restés sur 3DS ne peuvent plus aller dans HOME.</>}</span>
      <button type="button" class="btn btn-sm btn-ghost" onClick={() => setLater(true)}>Plus tard</button>
    </div>
  );
}

/** Un jeu sans sauvegarde déclarée : on la crée (version, compte) avant tout. */
function NoSave({ game }: { game: GameView }) {
  const g = CHANNEL_BY_ID[game];
  return (
    <div class="panel no-save">
      <h1 class="h1">{g.name}</h1>
      <p class="note">Déclare ta partie pour commencer : la version (les exclusivités en dépendent) et le compte. Tu pourras en ajouter d’autres dans Réglages → Mes sauvegardes.</p>
      <AddSlot game={game} onDone={() => {}} />
    </div>
  );
}

function Screen({ tab }: { tab: Tab }) {
  switch (tab) {
    case 'session': return <Session />;
    case 'map': return <MapView />;
    case 'dex': return <Dex />;
    case 'boxes': return <Boxes />;
    case 'bilan': return <><PlusTabs /><Bilan /></>;
    case 'journal': return <><PlusTabs /><Journal /></>;
    case 'go': return <><PlusTabs /><GoView /></>;
    case 'settings': return <><PlusTabs /><Settings /></>;
    case 'home': return <HomeSummaryView />;
    case 'hwhere': return <><PlusTabs /><WhereView /></>;
    case 'hrescue': return <><PlusTabs /><RescueView /></>;
    case 'transfers': return <TransfersView />;
    case 'hdex': return <HomeDex />;
    case 'hboxes': return <HomeBoxes />;
    case 'hforms': return <><PlusTabs /><HomeForms /></>;
    case 'himport': return <><PlusTabs /><HomeImport /></>;
    case 'events': return <><PlusTabs /><Events /></>;
  }
}

/** Sur téléphone, « Plus » regroupe le Journal, Pokémon GO et les Réglages. */
const PLUS_TABS: [Tab, string][] = [['hwhere', 'Où trouver'], ['hforms', 'Formes'], ['hrescue', 'Sauvetage 3DS'], ['bilan', 'Bilan'], ['journal', 'Journal'], ['events', 'Événements'], ['go', 'GO & échanges'], ['himport', 'Import'], ['settings', 'Réglages']];
const isPlus = (t: Tab) => PLUS_TABS.some(([x]) => x === t);
function PlusTabs() {
  const { ui, setUi, desktop } = useApp();
  if (desktop) return null;
  return (
    <div class="segmented" role="tablist">
      {PLUS_TABS.filter(([t]) => inView(NAV_BY_TAB[t], ui.game)).map(([t, label]) => (
        <button type="button" role="tab" aria-selected={ui.tab === t} class={ui.tab === t ? 'on' : ''} onClick={() => setUi({ tab: t })}>{label}</button>
      ))}
    </div>
  );
}

/* ----- Sélecteur de jeu ------------------------------------------------------ */
const VIEWS: View[] = [...GAME_VIEWS, 'home'];
/** Nom affiché d'un jeu : le jeu + la version jouée (+ l'étiquette s'il y a plusieurs parties). */
function viewName(save: SaveData, v: View): string {
  if (v === 'home') return CHANNEL_BY_ID[v].name;
  const live = save.slots.filter(x => x.game === v && !x.archived);
  const slot = live.find(x => x.id === activeSlot(save, v));
  if (!slot) return CHANNEL_BY_ID[v].name;
  const ver = versionName(v, slot.version);
  return `${v === 'lgpe' ? `Let’s Go ${ver}` : ver}${live.length > 1 ? ` · ${slot.label}` : ''}`;
}
function GameSwitcher() {
  const { ui, setGame, save } = useApp();
  const [open, setOpen] = useState(false);
  const cur = { ...CHANNEL_BY_ID[ui.game], name: viewName(save, ui.game) };
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => { if (!(e.target as HTMLElement).closest('.switcher')) setOpen(false); };
    addEventListener('click', close);
    return () => removeEventListener('click', close);
  }, [open]);
  return (
    <div class="switcher">
      <button type="button" class="switcher-btn" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen(o => !o)} title={cur.name}>
        <span class="game-dot" style={{ background: cur.color }} /><span class="switcher-name">{cur.name}</span><Icon name="chevron" size={16} stroke={2.4} />
      </button>
      {open && (
        <div class="switcher-menu" role="menu" onClick={() => setOpen(false)}>
          {VIEWS.map(v => (
            <button type="button" role="menuitem" class={ui.game === v ? 'on' : ''} aria-current={ui.game === v} onClick={() => setGame(v)}>
              <span class="game-dot" style={{ background: CHANNEL_BY_ID[v].color }} />{viewName(save, v)}
            </button>
          ))}
          {UPCOMING.map(u => (
            <button type="button" role="menuitem" disabled><span class="game-dot" style={{ background: u.color }} />{u.name} <small>bientôt</small></button>
          ))}
        </div>
      )}
    </div>
  );
}

function SaveStatus() {
  const { savedOk, sync } = useApp();
  if (savedOk === false) return <span class="save-status bad"><Icon name="warn" size={16} />Non enregistré</span>;
  const when = 'lastAt' in sync && sync.lastAt ? new Date(sync.lastAt).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }) : '';
  if (sync.state === 'ok') return <span class="save-status" title={`Synchronisé avec ton autre appareil à ${when}`}><Icon name="check" size={16} stroke={2.6} />Synchronisé</span>;
  if (sync.state === 'offline') return <span class="save-status" title="Hors ligne : enregistré ici, synchronisé au retour du réseau"><Icon name="check" size={16} stroke={2.6} />Enregistré · hors ligne</span>;
  if (sync.state === 'error') return <span class="save-status bad" title={sync.error}><Icon name="warn" size={16} />Synchro en échec</span>;
  return <span class="save-status"><Icon name="check" size={16} stroke={2.6} />Enregistré</span>;
}

/* ----- PC ------------------------------------------------------------------- */
function TopBar() {
  const { ui, setUi, openSearch } = useApp();
  return (
    <header class="topbar">
      <div class="brand"><Pokeball size={38} /><span class="brand-name">Living Dex</span><GameSwitcher /></div>
      <nav class="pillnav" aria-label="Navigation principale">
        {tabsOf(ui.game).filter(n => !PC_MORE.includes(n.tab)).map(n => (
          <button type="button" class={ui.tab === n.tab ? 'on' : ''} aria-current={ui.tab === n.tab ? 'page' : undefined} onClick={() => setUi({ tab: n.tab })}>{n.label}</button>
        ))}
        <MoreMenu />
      </nav>
      <div class="topbar-right">
        <MicButton />
        <SaveStatus />
        <button type="button" class="search search-btn" onClick={() => openSearch('')} aria-label="Rechercher partout (Ctrl+K)">
          <Icon name="search" size={18} />
          <span>Rechercher partout</span>
          <kbd>Ctrl K</kbd>
        </button>
      </div>
    </header>
  );
}

/** Sur PC, les écrans moins fréquents passent sous « Plus ». */
const PC_MORE: Tab[] = ['himport', 'events', 'go', 'settings'];
function MoreMenu() {
  const { ui, setUi } = useApp();
  const [open, setOpen] = useState(false);
  const items = tabsOf(ui.game).filter(n => PC_MORE.includes(n.tab));
  const cur = items.find(n => n.tab === ui.tab);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => { if (!(e.target as HTMLElement).closest('.more-menu')) setOpen(false); };
    addEventListener('click', close);
    return () => removeEventListener('click', close);
  }, [open]);
  return (
    <div class="more-menu">
      <button type="button" class={cur ? 'on' : ''} aria-haspopup="menu" aria-expanded={open} aria-current={cur ? 'page' : undefined} onClick={() => setOpen(o => !o)}>
        {cur ? cur.label : 'Plus'} <Icon name="chevron" size={14} stroke={2.6} />
      </button>
      {open && (
        <div class="switcher-menu" role="menu" onClick={() => setOpen(false)}>
          {items.map(n => (
            <button type="button" role="menuitem" class={ui.tab === n.tab ? 'on' : ''} aria-current={ui.tab === n.tab} onClick={() => setUi({ tab: n.tab })}>
              <Icon name={n.icon} size={18} />{n.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/* ----- Téléphone : coque Pokédex rouge + écran bleu nuit -------------------- */
function MobileShell() {
  const { ui, plan, save, openSearch } = useApp();
  const pct = Math.round(100 * plan.stats.owned / plan.stats.total);
  const zone = G.E.ZONE_BY_ID[lg(save).zone];
  const lgpe = G.D.game === 'lgpe';
  const titles: Record<Tab, [string, string]> = {
    session: ['Ma partie · tu es ici', zone?.name || ''], map: [lgpe ? 'Kanto' : 'Kanto · Îles Sevii', 'Carte'], dex: [`Pokédex ${G.D.title}`, `${plan.stats.owned} / ${plan.stats.total}`],
    boxes: ['Pokémon HOME', 'Boîtes'], journal: ['Tous tes jeux', 'Journal'], go: lgpe ? ['Parc GO', 'Pokémon GO'] : ['Avec un ami', 'Échanges'], settings: ['Sauvegardes et appli', 'Réglages'],
    events: ['Jeux, HOME et GO', 'Événements'], himport: ['Avec Gemini', 'Import'], bilan: [G.D.title, 'Bilan'],
    home: ['', ''], hwhere: ['', ''], hrescue: ['', ''], transfers: ['', ''], hdex: ['', ''], hboxes: ['', ''], hforms: ['', '']
  };
  const [eyebrow, title] = titles[ui.tab];
  return (
    <header class="shell">
      <div class="shell-top">
        <span class="lens" aria-hidden="true" />
        <span class="led led-r" aria-hidden="true" /><span class="led led-y" aria-hidden="true" /><span class="led led-g" aria-hidden="true" />
        <button type="button" class="shell-search" onClick={() => openSearch('')} aria-label="Rechercher partout"><Icon name="search" size={20} stroke={2.6} /></button>
        <GameSwitcher />
      </div>
      {ui.game === 'home' ? <HomeScreen /> : <div class={'screen' + (ui.tab === 'session' ? '' : ' screen-compact')}>
        <div class="screen-text">
          <span class="eyebrow">{eyebrow}</span>
          <span class="screen-title">{title}</span>
          <span class="screen-sub">{plan.stats.toCatchNow} captures faisables · {plan.stats.goCount} {lgpe ? 'via GO' : 'avec un ami'}</span>
        </div>
        <Ring pct={pct} size={ui.tab === 'session' ? 64 : 44}><b>{pct} %</b></Ring>
      </div>}
    </header>
  );
}

/** Écran bleu de la coque, version HOME (maquette HOME-Mobile). */
function HomeScreen() {
  const { sum } = useHome();
  return (
    <div class="screen screen-home">
      <div class="screen-text">
        <span class="eyebrow">Pokédex national</span>
        <span class="screen-title">{sum.registered} <small>/ {sum.total}</small></span>
      </div>
      <HomeBar sum={sum} />
      <HomeLegend sum={sum} />
    </div>
  );
}

const GAME_TABS: [Tab, string, string][] = [['session', 'Ma partie', 'session'], ['map', 'Carte', 'map'], ['dex', 'Pokédex', 'dex'], ['boxes', 'Boîtes', 'boxes'], ['go', 'Plus', 'more']];
const MOBILE_TABS: Record<View, [Tab, string, string][]> = {
  lgpe: GAME_TABS, frlg: GAME_TABS, bdsp: GAME_TABS, swsh: GAME_TABS, pla: GAME_TABS, sv: GAME_TABS, za: GAME_TABS, usum: GAME_TABS, sm: GAME_TABS, xy: GAME_TABS, oras: GAME_TABS, vc1: GAME_TABS, vc2: GAME_TABS,
  home: [['home', 'Résumé', 'home'], ['transfers', 'Transferts', 'trade'], ['hdex', 'Pokédex', 'dex'], ['hboxes', 'Boîtes', 'boxes'], ['go', 'Plus', 'more']]
};

function BottomNav() {
  const { ui, setUi } = useApp();
  return (
    <nav class="bottomnav" aria-label="Navigation">
      {MOBILE_TABS[ui.game].map(([t, label, icon]) => {
        const on = ui.tab === t || (t === 'go' && isPlus(ui.tab));
        return (
          <button type="button" class={on ? 'on' : ''} aria-current={on ? 'page' : undefined}
            onClick={() => { if (on) scrollTo({ top: 0, behavior: 'smooth' }); setUi({ tab: t === 'go' && isPlus(ui.tab) ? ui.tab : t, mon: null }); }}>
            <Icon name={icon} size={24} stroke={on ? 2.4 : 2} />{label}
          </button>
        );
      })}
    </nav>
  );
}

