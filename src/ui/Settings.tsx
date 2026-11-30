/* ==========================================================================
 * Settings — jalons, choix uniques, cadeaux, sauvegarde (export / import /
 * copies automatiques), bon à savoir.
 * ========================================================================== */

import { useEffect, useState } from 'preact/hooks';
import { nameOf } from '../home/forms';
import { G } from '../games/current';
import { lg, defaultSave, parseImport, setMilestone } from '../core/save';
import { downloadJson, listSnapshots, type Snapshot } from '../core/store';
import { useApp } from './ctx';
import { ReportList } from './Report';
import { Saves } from './Saves';
import { Icon } from './bits';
import { VoiceSettings } from '../voice/VoiceUI';
import { gistUrl } from '../core/sync';

/**
 * Index des réglages pour la recherche globale : titre, mots-clés et élément
 * à montrer (sélecteur CSS). Garder en phase avec les `id` ci-dessous.
 */
export const SETTINGS_INDEX: { id: string; title: string; keys: string[]; sel: string }[] = [
  { id: 'parties', title: 'Mes sauvegardes (jeux, versions, comptes, DLC)', keys: ['sauvegardes', 'parties', 'partie', 'compte', 'comptes', 'version', 'versions', 'dlc', 'recommencer', 'nouvelle partie', 'mes jeux', 'ajouter un jeu'], sel: '#set-parties' },
  { id: 'jalons', title: 'Jalons de l’histoire', keys: ['badges', 'arene', 'progression', 'histoire', 'debloquer'], sel: '#set-jalons' },
  { id: 'choix', title: 'Choix uniques (fossile, Dojo)', keys: ['fossile', 'amonita', 'kabuto', 'dojo', 'kicklee', 'tygnon', 'choix'], sel: '#set-choix' },
  { id: 'cadeaux', title: 'Cadeaux reçus', keys: ['cadeau', 'cadeaux', 'offert', 'starter', 'starters'], sel: '#set-cadeaux' },
  { id: 'alola', title: 'Inclure les formes d’Alola', keys: ['affichage', 'alola', 'formes', 'regionales'], sel: '#set-affichage' },
  { id: 'export', title: 'Exporter la sauvegarde (JSON)', keys: ['export', 'exporter', 'telecharger', 'json', 'sauvegarde', 'backup'], sel: '#set-export' },
  { id: 'import', title: 'Importer une sauvegarde (JSON)', keys: ['import', 'importer', 'restaurer', 'json', 'v1', 'ancienne appli'], sel: '#set-import' },
  { id: 'synchro', title: 'Synchroniser PC et téléphone (Gist GitHub)', keys: ['synchro', 'synchroniser', 'telephone', 'android', 'gist', 'github', 'appareils', 'jeton', 'token'], sel: '#set-sync' },
  { id: 'dossier', title: 'Sauvegarde automatique dans un dossier (OneDrive)', keys: ['onedrive', 'dossier', 'automatique', 'sauvegarde', 'backup', 'synchroniser'], sel: '#set-backup' },
  { id: 'copies', title: 'Copies automatiques (restaurer un jour précédent)', keys: ['copies', 'historique', 'restaurer', 'snapshot', 'version precedente'], sel: '#set-copies' },
  { id: 'reset', title: 'Réinitialiser (remise à zéro)', keys: ['reinitialiser', 'remise a zero', 'effacer', 'reset', 'tout effacer'], sel: '#set-reset' },
  { id: 'voix', title: 'Voix : entraîner « Living Dex », sensibilité, pause', keys: ['voix', 'micro', 'mot code', 'entrainer', 'entrainement', 'whisper', 'sensibilite', 'vocal'], sel: '#set-voix' },
  { id: 'erreurs', title: 'Erreurs signalées (données des zones)', keys: ['erreur', 'erreurs', 'signaler', 'signalement', 'bug', 'faux', 'taux faux', 'correction', 'github'], sel: '#set-erreurs' },
  { id: 'astuces', title: 'Bon à savoir pour HOME', keys: ['astuces', 'conseils', 'evoli partenaire', 'parc go', 'home'], sel: '#set-astuces' }
];

export function Settings() {
  const { save, act, plan, desktop } = useApp();
  const g = lg(save);

  const gifts: { key: string; giftId: string; zone: string; note: string }[] = [];
  const lgpe = G.D.game === 'lgpe';
  G.E.ALL_KEYS.forEach(k => G.E.SOURCES[k].filter(s => s.mode === 'cadeau').forEach(s => {
    if (!gifts.some(x => x.giftId === s.giftId && x.key === k)) gifts.push({ key: k, giftId: s.giftId!, zone: s.zoneName, note: s.note });
  }));

  const choice = (grp: string, opts: [string, string][]) => (
    <select value={g.choices[grp] || ''} onChange={e => {
      const v = (e.target as HTMLSelectElement).value;
      act(d => { if (v) lg(d).choices[grp] = v; else delete lg(d).choices[grp]; });
    }}>
      <option value="">Pas encore choisi</option>
      {opts.map(([v, l]) => <option value={v}>{l}</option>)}
    </select>
  );

  return (
    <div class="settings">
      <div class="panel" id="set-jalons">
        <h2 class="h2">Jalons de l’histoire · {G.D.title}</h2>
        <p class="note">Coche au fur et à mesure : les zones, cadeaux et captures se débloquent dans le plan.</p>
        <div class="checklist">
          {G.D.MILESTONES.map(m => (
            <label class="check-row" data-ms={m.id}>
              <input type="checkbox" checked={m.id === 'depart' || plan.done.has(m.id)} disabled={m.id === 'depart'}
                onChange={e => { const on = (e.target as HTMLInputElement).checked; act(d => { setMilestone(d, m.id, on, m.label); }); }} />
              <span><b>{m.label}</b>{m.hint && <span class="note"> — {m.hint}</span>}</span>
            </label>
          ))}
        </div>
      </div>

      <div class="stack">
        <Saves />

        <div class="panel" id="set-choix">
          <h2 class="h2">Choix uniques · {G.D.title}</h2>
          {!lgpe && <>
            <div class="field"><span>Starter</span>{choice('starter', [['1', 'Bulbizarre'], ['4', 'Salamèche'], ['7', 'Carapuce']])}</div>
            <p class="note">Les deux autres : avec un ami (ou ta sauvegarde de l’autre version), puis des œufs à la Pension de l’Île 4 pour leurs évolutions. Ton starter décide aussi du chien légendaire errant.</p>
          </>}
          <div class="field"><span>Fossile pris au Mont Sélénite</span>{choice('fossile-ms', [['138', 'Nautile (Amonita)'], ['140', 'Fossile Dôme (Kabuto)']])}</div>
          <p class="note">{lgpe ? 'L’autre fossile, et le 2e de chaque pour Amonistar / Kabutops, viennent de la Caverne Azurée (point scintillant renouvelé chaque jour, après la Ligue).'
            : 'Le 2e de chaque pour Amonistar / Kabutops : un œuf à la Pension de l’Île 4. L’autre fossile : avec un ami.'}</p>
          <div class="field"><span>Dojo de Safrania</span>{choice('dojo', [['106', 'Kicklee'], ['107', 'Tygnon']])}</div>
          <p class="note">{lgpe ? 'Celui que tu ne prends pas : apparition rare sur la Route Victoire (Kicklee au 1er étage, Tygnon au 2e).'
            : 'Celui que tu ne prends pas : un œuf (Debugant) à la Pension de l’Île 4, qui évolue au niv. 20 selon son Attaque et sa Défense.'}</p>
        </div>

        <div class="panel" id="set-cadeaux">
          <h2 class="h2">Cadeaux reçus · {G.D.title}</h2>
          {lgpe && <p class="note">Les starters offerts comptent les captures totales, doublons compris.</p>}
          <div class="checklist">
            {gifts.map(x => (
              <label class="check-row" data-gift={x.giftId}>
                <input type="checkbox" checked={!!g.gifts[x.giftId]} onChange={e => {
                  const on = (e.target as HTMLInputElement).checked;
                  act(d => { if (on) lg(d).gifts[x.giftId] = true; else delete lg(d).gifts[x.giftId]; });
                }} />
                <span><b>{nameOf(x.key)}</b> — {x.zone}<span class="note"> · {x.note}</span></span>
              </label>
            ))}
          </div>
        </div>

        <div class="panel" id="set-affichage">
          <h2 class="h2">Affichage</h2>
          <label class="check-row"><input type="checkbox" checked={g.showAlola} onChange={e => {
            const on = (e.target as HTMLInputElement).checked; act(d => { lg(d).showAlola = on; });
          }} /> <span>Inclure : {G.D.extra.label} ({G.E.ALOLA_KEYS.length})</span></label>
        </div>

        <SaveSection />

        {desktop && <VoiceSettings />}

        <div class="panel" id="set-erreurs">
          <h2 class="h2">Erreurs signalées</h2>
          <p class="note">Les zones et les taux viennent de sources publiques (Let’s Go : saisis à la main ; Rouge Feu / Vert Feuille : PokéAPI). Si le jeu dit autre chose, signale-le depuis la fiche de la zone (carte) ou du Pokémon : la correction profitera à tous les appareils.</p>
          <ReportList />
        </div>

        <div class="panel" id="set-astuces">
          <h2 class="h2">Bon à savoir pour HOME</h2>
          {!lgpe ? <ul class="plain-list">
            <li><b>Sans retour</b> : un Pokémon envoyé de {G.D.title} dans HOME ne revient jamais dans le jeu. Garde dans la partie ce qui sert encore (parents pour les œufs, échanges, évolutions).</li>
            <li><b>Celebi</b> : offert dans HOME (appli mobile) quand les 150 de Kanto, sans Mew, sont au Pokédex du jeu. HOME lit le Pokédex du jeu quand tu relies le jeu à HOME (un transfert, même d'un seul Pokémon) : pas besoin de tout transférer, et les deux versions comptent.</li>
            <li>Échanges : en local sans fil seulement (deux consoles côte à côte), au 1er étage d’un Centre Pokémon. Pas d’échange en ligne.</li>
            <li>Ticketmystik et Ticketaurora arrivent après le Panthéon : Lugia, Ho-Oh (Roc Nombri) et Deoxys (Île Aurore).</li>
          </ul> : <ul class="plain-list">
            <li>Ton <b>Évoli partenaire</b> ne peut pas aller dans HOME : capture 4 Évoli sur la Route 17 (Évoli, Aquali, Voltali, Pyroli).</li>
            <li>Pour Pokémon GO, passe <b>toujours par le Parc GO</b>. Un Pokémon envoyé de GO directement dans HOME ne pourra plus entrer dans Let’s Go.</li>
            <li><b>À tester tôt :</b> dépose un Pokémon passé par le Parc GO dans HOME et vérifie qu’il compte bien pour le Pokédex Let’s Go de HOME.</li>
            <li>Les échanges internes (formes d’Alola) sont répétables : il suffit d’avoir l’espèce de Kanto demandée.</li>
          </ul>}
        </div>
      </div>
    </div>
  );
}

/** Synchronisation entre appareils par un Gist GitHub (jeton propre à l'appareil). */
function SyncSettings() {
  const { sync, syncDo, toast } = useApp();
  const [token, setToken] = useState('');
  const [busy, setBusy] = useState(false);
  const run = (what: 'connect' | 'now' | 'disconnect') => {
    setBusy(true);
    syncDo(what, token).then(() => setToken(''), e => toast('Synchro impossible : ' + (e?.message || e))).finally(() => setBusy(false));
  };
  const when = 'lastAt' in sync && sync.lastAt ? new Date(sync.lastAt).toLocaleString('fr-FR', { dateStyle: 'medium', timeStyle: 'short' }) : null;
  return (
    <div class="autobackup" id="set-sync">
      <span class="h4">Synchroniser PC et téléphone</span>
      {sync.state === 'off' ? <>
        <p class="note">Tes données passent d’un appareil à l’autre par un <b>Gist GitHub secret</b> (un petit fichier dans ton compte, avec l’historique des versions). Hors ligne, chaque appareil continue seul ; au retour du réseau, les captures des deux côtés sont <b>additionnées</b>, rien n’est écrasé.</p>
        <ol class="note sync-steps">
          <li><a href="https://github.com/settings/tokens/new?scopes=gist&description=Living%20Dex" target="_blank" rel="noopener">Crée un jeton GitHub</a> : laisse coché <b>gist</b> seulement, durée « No expiration » (ou 1 an), puis « Generate token ».</li>
          <li>Colle-le ici, sur chaque appareil (il reste sur l’appareil, jamais dans le Gist).</li>
        </ol>
        <div class="sync-form">
          <input type="password" class="input" autocomplete="off" spellcheck={false} placeholder="ghp_…" value={token} onInput={e => setToken((e.target as HTMLInputElement).value)} aria-label="Jeton GitHub (droit gist)" />
          <button type="button" class="btn btn-yellow btn-sm" disabled={busy || token.trim().length < 20} onClick={() => run('connect')}>{busy ? 'Connexion…' : 'Connecter'}</button>
        </div>
      </> : <>
        <p class="note">
          Compte <b>{sync.login}</b> · {sync.state === 'ok' ? `synchronisé le ${when}` : sync.state === 'syncing' ? 'synchronisation…' : sync.state === 'offline' ? `hors ligne${when ? ` (dernière synchro : ${when})` : ''} — ça repartira tout seul` : `erreur : ${sync.error}`}
          {sync.state === 'ok' && <> · <a href={gistUrl(sync)} target="_blank" rel="noopener">voir le Gist</a></>}
        </p>
        <div class="chips">
          <button type="button" class="btn btn-ghost btn-sm" disabled={busy} onClick={() => run('now')}>Synchroniser maintenant</button>
          <button type="button" class="btn btn-ghost btn-sm" disabled={busy} onClick={() => run('disconnect')}>Arrêter sur cet appareil</button>
        </div>
      </>}
    </div>
  );
}

/** Sauvegarde automatique dans un dossier (OneDrive) : état et boutons. */
function AutoBackup() {
  const { backup, backupDo } = useApp();
  const when = backup.lastAt ? new Date(backup.lastAt).toLocaleString('fr-FR', { dateStyle: 'medium', timeStyle: 'short' }) : null;
  return (
    <div class="autobackup" id="set-backup">
      <span class="h4">Sauvegarde automatique (dossier)</span>
      {backup.status === 'unsupported' && <p class="note">Pas disponible sur cet appareil : pense à exporter (un rappel s’affiche après 3 jours).</p>}
      {backup.status === 'off' && <>
        <p class="note">Choisis un dossier dans <b>OneDrive</b> : l’appli y écrit <code>living-dex.json</code> à chaque changement, plus une copie par jour dans <code>historique</code> (60 jours). Marche hors ligne ; OneDrive synchronise ensuite.</p>
        <button type="button" class="btn btn-yellow btn-sm" onClick={() => backupDo('choose')}>Choisir un dossier…</button>
      </>}
      {backup.status !== 'unsupported' && backup.status !== 'off' && <>
        <p class="note">
          Dossier <b>« {backup.folder} »</b> · {backup.status === 'ok' ? (when ? `dernière écriture : ${when}` : 'actif') : backup.status === 'needs-permission' ? 'en pause (autorisation à redonner)' : `erreur : ${backup.error}`}
        </p>
        <div class="chips">
          {backup.status === 'needs-permission' && <button type="button" class="btn btn-yellow btn-sm" onClick={() => backupDo('resume')}>Reprendre</button>}
          {backup.status === 'ok' && <button type="button" class="btn btn-ghost btn-sm" onClick={() => backupDo('now')}>Sauvegarder maintenant</button>}
          <button type="button" class="btn btn-ghost btn-sm" onClick={() => backupDo('choose')}>Changer de dossier</button>
          <button type="button" class="btn btn-ghost btn-sm" onClick={() => backupDo('forget')}>Arrêter</button>
        </div>
      </>}
    </div>
  );
}

function SaveSection() {
  const { save, act, replaceSave, toast, savedOk } = useApp();
  const [snaps, setSnaps] = useState<Snapshot[]>([]);
  const [confirmReset, setConfirmReset] = useState(false);
  useEffect(() => { listSnapshots().then(setSnaps); }, [save.meta.updatedAt]);

  const last = save.meta.lastExportAt;
  const days = last ? Math.floor((Date.now() - Date.parse(last)) / 86400000) : null;

  function onImport(e: Event) {
    const input = e.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    file.text().then(txt => {
      try { replaceSave(parseImport(JSON.parse(txt)), 'Import réussi'); }
      catch { toast('Fichier JSON invalide'); }
      input.value = '';
    });
  }

  return (
    <div class="panel" id="set-sauvegarde">
      <h2 class="h2">Sauvegarde</h2>
      <p class="note">
        {savedOk === false ? 'Attention : la dernière sauvegarde a échoué. Exporte un JSON par sécurité. ' : 'Enregistrée automatiquement sur cet appareil (même hors ligne). '}
        {days === null ? 'Aucun export JSON pour l’instant.' : days === 0 ? 'Dernier export : aujourd’hui.' : `Dernier export : il y a ${days} jour${days > 1 ? 's' : ''}.`}
      </p>
      <div class="chips">
        <button type="button" id="set-export" class="btn btn-yellow" onClick={() => { downloadJson(save); act(d => { d.meta.lastExportAt = new Date().toISOString(); }, 'Export téléchargé'); }}>Exporter (JSON)</button>
        <label class="btn btn-ghost" id="set-import">Importer (JSON)<input type="file" accept="application/json,.json" hidden onChange={onImport} /></label>
        {!confirmReset
          ? <button type="button" id="set-reset" class="btn btn-ghost" onClick={() => setConfirmReset(true)}>Réinitialiser…</button>
          : <button type="button" class="btn btn-danger" onClick={() => { setConfirmReset(false); replaceSave(defaultSave(), 'Retour à l’état initial (tableur)'); }}>Confirmer la remise à zéro</button>}
      </div>
      <p class="note">L’import accepte aussi l’export JSON de l’ancienne appli (v1).</p>
      <SyncSettings />
      <AutoBackup />
      {snaps.length > 0 && (
        <details id="set-copies">
          <summary class="note">Copies automatiques ({snaps.length} derniers jours)</summary>
          <ul class="plain-list">
            {snaps.map(s => (
              <li class="snap-row">
                <span>{new Date(s.at).toLocaleString('fr-FR', { dateStyle: 'medium', timeStyle: 'short' })} · {s.data.specimens.filter(x => x.kept).length} cases remplies</span>
                <button type="button" class="btn btn-ghost btn-sm" onClick={() => replaceSave(s.data, 'Copie restaurée')}><Icon name="undo" size={16} /> Restaurer</button>
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}
