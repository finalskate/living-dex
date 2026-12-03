/* ==========================================================================
 * Search — recherche globale, façon Ctrl+K
 * --------------------------------------------------------------------------
 * Ouvre avec Ctrl+K (ou « / »), le champ de la barre du haut, la loupe du
 * téléphone, ou à la voix (« Living Dex, recherche… »). Résultat immédiat à
 * chaque lettre : Pokémon (tout le national), écrans, réglages, zones,
 * jalons, captures du journal (par nom, jour, mois, Ball…), et les commandes
 * tapées comme à la voix (« ajoute Rattata », « je suis à Azuria »).
 * Flèches + Entrée, ou clic. Échap ferme.
 * ========================================================================== */

import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { nameOf, numLabel, TYPE_LABEL, typesOf, FORMS } from '../home/forms';
import { G } from '../games/current';
import { GAME_VIEWS, NAV, viewOf } from '../core/nav';
import { CHANNEL_BY_ID } from '../core/games';
import { BALL_BY_ID } from '../core/balls';
import { HOME_STATE_LABEL, NATIONAL_KEYS, homeStates } from '../core/home';
import { GROUP_LABEL, prepare, search, type SearchItem } from '../core/search';
import { downloadJson } from '../core/store';
import { COMMANDS, interpret } from '../voice/commands';
import { norm, stripWake } from '../voice/parse';
import { useVoice } from '../voice/VoiceUI';
import { useApp, type AppApi } from './ctx';
import { BoxIcon, Icon } from './bits';
import { cardStatus } from './text';
import { QR_GAMES } from './QrCodes';
import { SETTINGS_INDEX } from './Settings';
import { dayTitle, entryText, localDay } from './Journal';

import { lg } from '../core/save';
const ORD = ['premier', 'deuxième', 'troisième', 'quatrième', 'cinquième', 'sixième', 'septième', 'huitième', 'neuvième'];
const GAME_LABEL = { own: 'je l’ai', now: 'faisable maintenant', go: 'ailleurs', later: 'plus tard' } as const;
const KIND_WORDS: Record<string, string[]> = {
  catch: ['capture', 'capturé', 'attrapé'], gift: ['cadeau', 'reçu'], go: ['go', 'parc go'], trade: ['échange'],
  evolve: ['évolution', 'évolué'], shiny: ['shiny', 'chromatique'], milestone: ['jalon'], home: ['transfert', 'home'],
  item: ['objet', 'ramassé', 'sac'], event: ['distribution', 'cadeau mystère', 'événement']
};

/**
 * Palette ouverte : la voix peut y choisir un résultat (« le deuxième »).
 * Une seule palette à la fois.
 */
export const openPalette: { pick: ((n: number) => string) | null } = { pick: null };

function buildItems(api: AppApi, extra: { undoLast: () => boolean; openHelp?: () => void }): SearchItem[] {
  const { save, plan, ui, desktop } = api;
  const items: SearchItem[] = [];
  const g = lg(save);

  // Écrans (et jeux)
  NAV.forEach(n => items.push({
    id: 'nav:' + n.tab, group: 'screen', title: n.title, icon: n.icon, keys: [n.label, ...n.words],
    sub: n.view === 'home' ? 'Pokémon HOME' : n.view === 'game' ? G.D.title : 'Tous les jeux',
    boost: (n.view === 'home') === (ui.game === 'home') || n.view === 'all' ? 0.5 : 0,
    run: () => api.setGame(viewOf(n.tab, ui.game, ui.lastGame), n.tab)
  }));
  // Codes QR (Soleil / Lune, Ultra-Soleil / Ultra-Lune)
  if (QR_GAMES.includes(G.D.game)) ([
    ['scan', 'Codes QR · Scanner des Îles (10 codes)', ['scanner d iles', 'scanner des iles', 'island scan', '100 points', 'points qr']],
    ['magearna', 'Code QR de Magearna', ['magearna', 'magearna qr', 'code magearna']],
    ['all', 'Codes QR · tout le Pokédex', ['codes qr du pokedex', 'tous les codes']]
  ] as const).forEach(([m, title, keys]) => items.push({
    id: 'qr:' + m, group: 'screen', title, icon: 'qr', sub: `${G.D.title} · Scanner QR`, keys: ['qr', 'code qr', 'codes qr', 'scanner qr', 'qr code', ...keys], boost: 0.4,
    run: () => api.openQr(m)
  }));
  GAME_VIEWS.forEach(v => items.push({ id: 'game:' + v, group: 'screen', title: CHANNEL_BY_ID[v].name, sub: 'Changer de jeu', icon: 'session', keys: [...CHANNEL_BY_ID[v].aliases, 'jeu', 'changer de jeu'], run: () => api.setGame(v) }));

  // Réglages
  SETTINGS_INDEX.filter(s => desktop || s.id !== 'voix').forEach(s => items.push({
    id: 'set:' + s.id, group: 'setting', title: s.title, keys: [s.story ? 'ma partie' : 'reglage', ...s.keys], icon: s.story ? 'star' : 'settings', sub: s.story ? `Ma partie · ${G.D.title}` : 'Réglages',
    run: () => { if (s.story) api.setUi({ story: true }); api.reveal(s.story ? 'session' : 'settings', s.sel); }
  }));

  // Pokémon : tout le national ; le statut dans Let's Go et dans HOME.
  const st = homeStates(save);
  const rows = new Map(plan.rows.map(r => [r.key, r]));
  NATIONAL_KEYS.forEach(k => {
    const row = rows.get(k);
    const n = FORMS[k].n;
    const parts = [numLabel(k)];
    if (row) parts.push(`${G.D.title} : ` + (cardStatus(row, plan) === 'go' ? G.D.away.badge.toLowerCase() : GAME_LABEL[cardStatus(row, plan)]));
    parts.push('HOME : ' + HOME_STATE_LABEL[st[k]].toLowerCase());
    items.push({
      id: 'mon:' + k, group: 'mon', title: nameOf(k), sub: parts.join(' · '), mon: k,
      keys: [String(n), String(n).padStart(3, '0'), ...(k.includes('alola') ? ['alola'] : []), ...typesOf(k).map(t => 'type ' + TYPE_LABEL[t])],
      boost: ui.game !== 'home' && row ? 0.3 : 0,
      run: () => api.openMon(k)
    });
  });

  // Zones du jeu en cours
  G.D.ZONES.forEach(z => {
    const need = plan.zoneNeeds[z.id]?.open.length || 0;
    items.push({
      id: 'zone:' + z.id, group: 'zone', title: z.name, icon: 'pin',
      sub: `${G.D.title}${z.id === g.zone ? ' · tu es ici' : ''}${need ? ` · ${need} capture${need > 1 ? 's' : ''} utile${need > 1 ? 's' : ''}` : ''}`,
      keys: ['zone', 'carte'], run: () => api.openZone(z.id)
    });
  });

  // Jalons
  G.D.MILESTONES.forEach(m => items.push({
    id: 'ms:' + m.id, group: 'milestone', title: m.label, icon: 'star', keys: ['jalon', 'etape', ...(m.hint ? [m.hint] : [])],
    sub: `Étape · ${m.id === 'depart' || plan.done.has(m.id) ? 'faite ✓' : 'à faire'}`,
    run: () => { api.setUi({ story: true }); api.reveal('session', `[data-ms="${m.id}"]`); }
  }));

  // Journal : les 1500 lignes les plus récentes
  const now = localDay(new Date().toISOString());
  save.log.slice(-1500).forEach(e => {
    if (!e.form && e.kind !== 'milestone' && e.kind !== 'item' && e.kind !== 'event') return;
    const d = new Date(e.at);
    const day = localDay(e.at);
    const sp = e.spec ? save.specimens.find(x => x.id === e.spec) : undefined;
    const when = dayTitle(day);
    items.push({
      id: 'log:' + e.id, group: 'log', title: entryText(e), mon: e.form,
      sub: `${when === 'Aujourd’hui' || when === 'Hier' ? when + ', ' : ''}${d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })} · ${d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })} · ${CHANNEL_BY_ID[e.game]?.short ?? e.game}`,
      keys: [
        ...(KIND_WORDS[e.kind] || []), d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }),
        ...(day === now ? ['aujourd hui'] : []), CHANNEL_BY_ID[e.game]?.short ?? '',
        ...(sp?.ball ? [BALL_BY_ID[sp.ball]?.name ?? ''] : []), ...(sp?.shiny ? ['shiny', 'chromatique'] : [])
      ],
      run: () => { api.setUi({ journalGame: 'all' }); api.reveal('journal', `[data-log~="${e.id}"]`); }
    });
  });

  // Actions
  items.push(
    { id: 'act:export', group: 'action', title: 'Exporter la sauvegarde maintenant', icon: 'arrow', keys: ['export', 'exporter', 'telecharger', 'json', 'sauvegarder'], run: () => { downloadJson(save); api.act(d => { d.meta.lastExportAt = new Date().toISOString(); }, 'Export téléchargé'); } },
    { id: 'act:undo', group: 'action', title: 'Annuler la dernière action', icon: 'undo', keys: ['annuler', 'annule', 'defaire', 'oups'], run: () => { if (!extra.undoLast()) api.toast('Rien à annuler'); } },
    { id: 'act:forgot', group: 'action', title: 'Ajouter une capture oubliée', icon: 'plus', keys: ['oubliee', 'capture', 'ajouter', 'date'], run: () => api.reveal('journal', 'click:#journal-add') }
  );
  if (api.backup.status === 'ok') items.push({ id: 'act:backup', group: 'action', title: 'Sauvegarder maintenant dans le dossier', icon: 'check', keys: ['sauvegarder', 'onedrive', 'dossier'], run: () => api.backupDo('now') });
  if (extra.openHelp) items.push({ id: 'act:voice', group: 'action', title: 'Commandes vocales (aide-mémoire)', icon: 'mic', keys: ['voix', 'vocal', 'aide', 'que dire', 'commandes'], run: extra.openHelp });
  return items;
}

/** Une commande tapée comme à la voix (« ajoute Rattata », « je suis à Azuria »). */
function commandItem(q: string, api: AppApi, extra: { undoLast: () => boolean; openHelp?: () => void }): SearchItem | null {
  const t = stripWake(norm(q));
  if (t.length < 3) return null;
  for (const c of COMMANDS) {
    if (c.id === 'tab' || c.id === 'search' || c.id === 'pick' || c.id === 'help') continue;
    const m = c.match(t);
    if (!m) continue;
    // « rattata » tout seul = chercher, pas ajouter : il faut le verbe.
    if (c.id === 'add' && !/^(ajoute|ajouter|ajout|capture|captur|j ai|attrape|plus un|plus 1|note)/.test(t)) return null;
    return {
      id: 'cmd:' + t, group: 'action', title: `« ${q.trim()} »`, sub: c.title, icon: 'mic',
      run: () => {
        const r = interpret(q, { api, undoLast: extra.undoLast, openHelp: extra.openHelp || (() => {}), openSearch: api.openSearch });
        if (r.id !== 'add' && r.id !== 'zone' && r.reply) api.toast(r.reply);
      }
    };
  }
  return null;
}

export function SearchPalette({ initial, onClose, undoLast }: { initial: string; onClose: () => void; undoLast: () => boolean }) {
  const api = useApp();
  const desktop = api.desktop;
  const voice = useVoice();
  const [q, setQ] = useState(initial);
  const [sel, setSel] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const extra = { undoLast, openHelp: voice ? () => voice.setHelpOpen(true) : undefined };

  useEffect(() => { setQ(initial); setSel(0); }, [initial]);
  useEffect(() => { input.current?.focus(); input.current?.select(); }, []);

  // Index reconstruit quand les données changent (pas à chaque lettre).
  const prepared = useMemo(() => prepare(buildItems(api, extra)), [api.save, api.plan, api.ui.game, api.backup.status, api.desktop]);
  const res = useMemo(() => {
    const r = search(prepared, q);
    const cmd = commandItem(q, api, extra);
    if (cmd) { r.groups.unshift({ group: 'action', items: [cmd] }); r.flat.unshift(cmd); }
    return r;
  }, [prepared, q]);
  const empty = !q.trim();
  const shown = empty ? NAV.filter(n => n.view === api.ui.game || n.view === 'all').map(n => prepared.find(p => p.item.id === 'nav:' + n.tab)!.item) : res.flat;

  const choose = (it: SearchItem | undefined) => { if (!it) return; onClose(); it.run(); };
  openPalette.pick = n => {
    const it = shown[n - 1];
    if (!it) return `Il n’y a pas de résultat ${n}.`;
    choose(it);
    return `${it.title}.`;
  };
  useEffect(() => () => { openPalette.pick = null; }, []);

  useEffect(() => { setSel(0); }, [q]);
  useEffect(() => { list.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' }); }, [sel]);

  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setSel(s => Math.min(shown.length - 1, s + 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setSel(s => Math.max(0, s - 1)); }
    else if (e.key === 'Enter') { e.preventDefault(); choose(shown[sel]); }
    else if (e.key === 'Escape') { e.preventDefault(); onClose(); }
  };

  let idx = -1;
  const row = (it: SearchItem) => {
    idx++;
    const i = idx;
    return (
      <button type="button" role="option" id={'sr-' + i} aria-selected={i === sel} class={'sr-item' + (i === sel ? ' on' : '')}
        onMouseMove={() => { if (sel !== i) setSel(i); }} onClick={() => choose(it)}>
        <span class="sr-ic">{it.mon ? <BoxIcon k={it.mon} scale={1} /> : <Icon name={it.icon || 'right'} size={18} />}</span>
        <span class="sr-text"><b>{it.title}</b>{it.sub && <span class="note">{it.sub}</span>}</span>
        {i < 9 && voice?.conn === 'on' && <kbd class="sr-n" title={`Dis « le ${ORD[i]} »`}>{i + 1}</kbd>}
      </button>
    );
  };

  return (
    <div class="sheet-backdrop palette-backdrop" onClick={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div class="palette" role="dialog" aria-label="Recherche globale">
        <label class="palette-input">
          <Icon name="search" size={20} />
          <span class="sr">Rechercher partout</span>
          <input ref={input} type="search" value={q} placeholder={desktop ? 'Pokémon, zone, réglage, capture, date… ou « ajoute Rattata »' : 'Pokémon, zone, réglage…'}
            aria-controls="sr-list" aria-activedescendant={shown.length ? 'sr-' + sel : undefined}
            onInput={e => setQ((e.target as HTMLInputElement).value)} onKeyDown={onKey} />
          {desktop ? <kbd>Échap</kbd> : <button type="button" class="icon-btn" onClick={onClose} aria-label="Fermer la recherche"><Icon name="close" /></button>}
        </label>
        <div class="palette-list" id="sr-list" role="listbox" ref={list}>
          {empty ? <>
            <span class="eyebrow sr-group">Aller à</span>
            {shown.map(row)}
            <p class="note sr-hint">Tape un nom de Pokémon, une zone, un réglage (« export », « voix »), un jour (« hier », « 12 novembre ») ou une commande comme à la voix.</p>
          </> : res.groups.length ? res.groups.map(g => <>
            <span class="eyebrow sr-group">{GROUP_LABEL[g.group]}</span>
            {g.items.map(row)}
          </>) : <p class="empty">Rien trouvé pour « {q} ».</p>}
        </div>
      </div>
    </div>
  );
}

/** Raccourcis clavier : Ctrl+K partout, « / » hors d'un champ. */
export function useSearchShortcut(open: () => void) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = document.activeElement?.tagName || '';
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); open(); }
      else if (e.key === '/' && !['INPUT', 'SELECT', 'TEXTAREA'].includes(tag)) { e.preventDefault(); open(); }
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, []);
}

/** La forme fait partie du jeu affiché (Pokédex du jeu, sinon HOME). */
export const isLgpeForm = (k: string) => G.E.ALL_KEYS.includes(k);
