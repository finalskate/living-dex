/* ==========================================================================
 * HomeImport — Importer sa collection HOME avec Gemini
 * --------------------------------------------------------------------------
 * 1) Copier les consignes, 2) les donner à Gemini avec la vidéo / les
 * captures de HOME, 3) coller sa réponse, 4) relire, 5) importer.
 * Rien n'est appliqué sans relecture ; « Annuler » dans la bulle défait tout.
 * ========================================================================== */

import { useMemo, useState } from 'preact/hooks';
import { FORMS, nameOf, numLabel } from '../home/forms';
import { applyImport, GEMINI_PROMPT_BOXES, GEMINI_PROMPT_DEX, parseImport, planImport, type ImportRow } from '../core/importHome';
import { BALL_BY_ID } from '../core/balls';
import { useApp } from './ctx';
import { BoxIcon, Icon } from './bits';

type Kind = 'boxes' | 'dex';

const STEPS: Record<Kind, string[]> = {
  boxes: [
    'Dans HOME sur ton téléphone, ouvre tes boîtes triées par n° du Pokédex.',
    'Lance l’enregistrement de l’écran, puis fais défiler le résumé de chaque Pokémon (bouton « Résumé », flèches pour passer au suivant). Tu peux t’arrêter où tu veux : on importe par morceaux.',
    'Dans l’appli Gemini, joins la vidéo et colle les consignes ci-dessous.',
    'Copie la réponse de Gemini (le tableau) et colle-la ici.'
  ],
  dex: [
    'Dans HOME, ouvre le Pokédex national (grille avec les numéros).',
    'Fais des captures d’écran en descendant (ou une vidéo).',
    'Dans l’appli Gemini, joins-les et colle les consignes ci-dessous.',
    'Copie la réponse de Gemini et colle-la ici.'
  ]
};

export function HomeImport() {
  const { save, act, openMon, toast } = useApp();
  const [kind, setKind] = useState<Kind>('boxes');
  const [text, setText] = useState('');
  const [replace, setReplace] = useState(true);
  const [skip, setSkip] = useState<Set<number>>(new Set());
  const prompt = kind === 'boxes' ? GEMINI_PROMPT_BOXES : GEMINI_PROMPT_DEX;

  const parsed = useMemo(() => text.trim() ? parseImport(text) : null, [text]);
  const kept = useMemo(() => parsed && { ...parsed, rows: parsed.rows.filter(r => !skip.has(r.line)) }, [parsed, skip]);
  const plan = useMemo(() => kept && !kept.error ? planImport(save, kept, replace) : null, [kept, save, replace]);

  const copy = () => navigator.clipboard?.writeText(prompt).then(() => toast('Consignes copiées : colle-les dans Gemini'), () => toast('Copie impossible : sélectionne le texte à la main'));
  const openFile = (f: File | undefined) => { if (f) f.text().then(t => { setText(t); setSkip(new Set()); }); };
  const doImport = () => {
    if (!kept || !plan) return;
    act(d => applyImport(d, planImport(d, kept, replace)));
    setText(''); setSkip(new Set());
  };
  const toggleSkip = (line: number) => setSkip(s => { const n = new Set(s); n.has(line) ? n.delete(line) : n.add(line); return n; });

  return (
    <div class="import-view">
      <div class="panel">
        <h1 class="h1">Importer ta collection HOME</h1>
        <p class="note">Gemini regarde HOME à ta place et rend un tableau ; l’appli le vérifie (nom ↔ numéro), te montre les changements, puis importe. Tout reste sur ton appareil.</p>
        <div class="segmented" role="tablist" aria-label="Que veux-tu importer ?">
          <button type="button" role="tab" aria-selected={kind === 'boxes'} class={kind === 'boxes' ? 'on' : ''} onClick={() => setKind('boxes')}>Mes Pokémon (boîtes)</button>
          <button type="button" role="tab" aria-selected={kind === 'dex'} class={kind === 'dex' ? 'on' : ''} onClick={() => setKind('dex')}>Mon Pokédex HOME</button>
        </div>
        <ol class="import-steps">{STEPS[kind].map(s => <li>{s}</li>)}</ol>
        <details class="import-prompt">
          <summary><span class="h4">Consignes pour Gemini</span></summary>
          <pre>{prompt}</pre>
        </details>
        <div class="chips">
          <button type="button" class="btn btn-yellow btn-sm" onClick={copy}><Icon name="copy" size={16} /> Copier les consignes</button>
          <a class="btn btn-ghost btn-sm" href="https://gemini.google.com/app" target="_blank" rel="noopener noreferrer"><Icon name="link" size={16} /> Ouvrir Gemini</a>
        </div>
      </div>

      <div class="panel">
        <label class="h3" for="import-text">Réponse de Gemini</label>
        <textarea id="import-text" class="import-text" rows={7} placeholder={'N° Dex,Pokémon,Forme,Sexe,Niv.,…\n0001,Bulbizarre,,♂,6,…'} value={text}
          onInput={e => { setText((e.target as HTMLTextAreaElement).value); setSkip(new Set()); }} />
        <div class="chips">
          <label class="btn btn-ghost btn-sm"><Icon name="upload" size={16} /> Ouvrir un fichier .csv
            <input type="file" accept=".csv,.tsv,.txt,text/csv,text/plain" class="sr" onChange={e => openFile((e.target as HTMLInputElement).files?.[0])} />
          </label>
          {text && <button type="button" class="btn btn-ghost btn-sm" onClick={() => { setText(''); setSkip(new Set()); }}>Effacer</button>}
        </div>
        {parsed?.error && <p class="banner"><Icon name="warn" /><span>{parsed.error}</span></p>}
      </div>

      {parsed && !parsed.error && plan && (
        <div class="panel import-review">
          <h2 class="h2">Relecture</h2>
          <div class="import-stats">
            <span><b>{parsed.rows.length}</b> lignes lues</span>
            <span><b>{plan.added.length}</b> {plan.kind === 'dex' ? 'enregistrés' : 'Pokémon à importer'}</span>
            <span><b>{plan.newForms.length}</b> nouvelles formes</span>
            {plan.doubts.length > 0 && <span class="warn-txt"><b>{plan.doubts.length}</b> à vérifier</span>}
            {plan.skipped.length > 0 && <span class="warn-txt"><b>{plan.skipped.length}</b> introuvables</span>}
          </div>
          {parsed.kind !== kind && <p class="note">Ce tableau ressemble à un import « {parsed.kind === 'dex' ? 'Pokédex' : 'boîtes'} » : il sera traité comme tel.</p>}
          {plan.kind === 'boxes' && plan.range && (
            <label class="check-row">
              <input type="checkbox" checked={replace} onChange={e => setReplace((e.target as HTMLInputElement).checked)} />
              <span>Remplacer ce que l’appli sait de tes boîtes HOME pour les <b>n° {plan.range[0]} à {plan.range[1]}</b>
                {replace && plan.removed.length > 0 && <> ({plan.removed.length} Pokémon notés avant, remplacés par le tableau)</>}.
                <span class="note"> Décoché : on ajoute sans rien retirer (attention aux doublons si tu réimportes).</span></span>
            </label>
          )}
          {replace && plan.goneForms.length > 0 && (
            <p class="banner"><Icon name="warn" /><span>Plus dans tes boîtes d’après le tableau (ils restent enregistrés au Pokédex) : {plan.goneForms.map(nameOf).join(', ')}.</span></p>
          )}
          {plan.newForms.length > 0 && <>
            <span class="eyebrow">Nouveau dans HOME</span>
            <div class="icon-row">{plan.newForms.map(k => <button type="button" class="slot slot-home" title={nameOf(k)} onClick={() => openMon(k)}><BoxIcon k={k} scale={1} /></button>)}</div>
          </>}
          {(plan.doubts.length > 0 || plan.skipped.length > 0) && <>
            <span class="eyebrow">À vérifier</span>
            <ul class="import-doubts">
              {[...plan.skipped, ...plan.doubts].map(r => <DoubtRow r={r} skipped={false} onToggle={() => toggleSkip(r.line)} />)}
              {parsed.rows.filter(r => skip.has(r.line)).map(r => <DoubtRow r={r} skipped onToggle={() => toggleSkip(r.line)} />)}
            </ul>
          </>}
          <details>
            <summary class="note">Voir les {kept!.rows.length} lignes</summary>
            <div class="import-table-wrap">
              <table class="import-table">
                <thead><tr><th>Ligne</th><th>Pokémon</th><th>Lu</th>{plan.kind === 'boxes' ? <><th>Niv.</th><th>D.O.</th><th>Ball</th><th>Détails</th></> : <th>Statut</th>}</tr></thead>
                <tbody>
                  {kept!.rows.map(r => (
                    <tr class={r.match.status !== 'ok' ? 'doubt' : ''}>
                      <td>{r.line}</td>
                      <td>{r.match.key ? <>{numLabel(r.match.key)} {nameOf(r.match.key)}{r.shiny && ' ✨'}</> : '—'}</td>
                      <td class="note">{r.raw.num} {r.raw.name} {r.raw.form}</td>
                      {plan.kind === 'boxes' ? <>
                        <td>{r.info.lvl ?? ''}</td><td>{r.info.ot ?? ''}</td><td>{r.ball ? BALL_BY_ID[r.ball]?.name : ''}</td>
                        <td class="note">{[r.info.gmax && 'Gigamax', r.info.fav && 'favori', r.info.origin].filter(Boolean).join(' · ')}</td>
                      </> : <td>{r.registered ? 'enregistré' : 'non'}</td>}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
          <div class="sheet-foot">
            <button type="button" class="btn btn-yellow" disabled={!plan.added.length} onClick={doImport}>
              <Icon name="upload" size={18} /> Importer {plan.added.length} {plan.kind === 'dex' ? 'enregistrements' : 'Pokémon'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function DoubtRow({ r, skipped, onToggle }: { r: ImportRow; skipped: boolean; onToggle: () => void }) {
  const k = r.match.key;
  return (
    <li class={'import-doubt' + (skipped ? ' off' : '')}>
      {k && FORMS[k] ? <BoxIcon k={k} scale={1} /> : <Icon name="warn" />}
      <span><b>Ligne {r.line}</b> · {skipped ? 'ignorée' : r.match.why}</span>
      {(k || skipped) && <button type="button" class="btn btn-ghost btn-sm" onClick={onToggle}>{skipped ? 'Reprendre' : 'Ignorer'}</button>}
    </li>
  );
}
