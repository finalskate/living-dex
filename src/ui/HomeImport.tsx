/* ==========================================================================
 * HomeImport — Importer avec Gemini : HOME (boîtes, Pokédex), boîte d'un jeu, GO
 * --------------------------------------------------------------------------
 * 1) Copier les consignes, 2) les donner à Gemini avec la vidéo / les
 * captures, 3) coller sa réponse, 4) relire, 5) importer.
 * Rien n'est appliqué sans relecture ; « Annuler » dans la bulle défait tout.
 * ========================================================================== */

import { useMemo, useState } from 'preact/hooks';
import { FORMS, nameOf, numLabel, type FormKey } from '../home/forms';
import { applyGameDexImport, applyImport, GEMINI_PROMPT_BOXES, GEMINI_PROMPT_DEX, geminiPromptGameDex, parseGameDexImport, parseImport, planImport, type ImportRow } from '../core/importHome';
import { applyGameImport, gameImportSteps, geminiPromptGame, GEMINI_PROMPT_GO, planGameImport, type GamePlan } from '../core/importGames';
import { activeSlot, slotById } from '../core/save';
import { HOME_GAME_DEXES, HOME_GAME_DEX_BY_ID, MARK_NAME, homeGameProgress, sourceLabel, countsFor } from '../core/home';
import { CHANNEL_BY_ID } from '../core/games';
import { hasKit, kitFor } from '../games/current';
import { BALL_BY_ID } from '../core/balls';
import { useApp, type ImportKind } from './ctx';
import { BoxIcon, Icon } from './bits';

type Kind = ImportKind;

const KINDS: { id: Kind; label: string; title: string; prompt: string; steps: string[] }[] = [
  {
    id: 'boxes', label: 'HOME · mes Pokémon', title: 'Tes boîtes Pokémon HOME', prompt: GEMINI_PROMPT_BOXES, steps: [
      'Dans HOME sur ton téléphone, ouvre tes boîtes triées par n° du Pokédex.',
      'Lance l’enregistrement de l’écran, puis fais défiler le résumé de chaque Pokémon (bouton « Résumé », flèches pour passer au suivant). Pour les IV, affiche aussi le Juge : Gemini recopie ses appréciations. Tu peux t’arrêter où tu veux : on importe par morceaux.',
      'Dans l’appli Gemini, joins la vidéo et colle les consignes ci-dessous.',
      'Copie la réponse de Gemini (le tableau) et colle-la ici.'
    ]
  },
  {
    id: 'dex', label: 'HOME · Pokédex', title: 'Ton Pokédex HOME', prompt: GEMINI_PROMPT_DEX, steps: [
      'Dans HOME, ouvre le Pokédex national (grille avec les numéros).',
      'Fais des captures d’écran en descendant (ou une vidéo).',
      'Dans l’appli Gemini, joins-les et colle les consignes ci-dessous.',
      'Copie la réponse de Gemini et colle-la ici.'
    ]
  },
  {
    // Titre et consignes : selon le Pokédex choisi (voir HomeImport).
    id: 'gamedex', label: 'HOME · Pokédex d’un jeu', title: '', prompt: '', steps: [
      'Dans HOME, onglet « Jeux », ouvre le Pokédex à lire (Galar, Paldea…).',
      'Fais des captures d’écran en descendant jusqu’au bout de la liste.',
      'Dans l’appli Gemini, joins-les et colle les consignes ci-dessous.',
      'Copie la réponse de Gemini et colle-la ici : l’appli compare avec son classement, sans rien retirer.'
    ]
  },
  {
    // Titre, consignes et étapes : selon la sauvegarde choisie (voir HomeImport).
    id: 'game', label: 'Mes jeux · ma boîte', title: '', prompt: '', steps: []
  },
  {
    id: 'go', label: 'GO · mon stockage', title: 'Ton stockage Pokémon GO', prompt: GEMINI_PROMPT_GO, steps: [
      'Dans Pokémon GO, ouvre tes Pokémon et trie-les par numéro.',
      'Fais des captures d’écran en descendant (ou une vidéo).',
      'Dans l’appli Gemini, joins-les et colle les consignes ci-dessous.',
      'Copie la réponse de Gemini et colle-la ici. Sans IV : ils changent au transfert vers HOME.'
    ]
  }
];

export function HomeImport() {
  const { save, act, openMon, toast, ui, setUi } = useApp();
  const kind: Kind = ui.importKind === 'lgpe' ? 'game' : ui.importKind || 'boxes';
  // Sauvegardes de jeu importables (jeux qui ont un module), la jouée d'abord.
  const slots = save.slots.filter(x => !x.archived && hasKit(x.game));
  const preferred = hasKit(ui.lastGame) ? activeSlot(save, ui.lastGame) : '';
  const [slotPick, setSlotPick] = useState('');
  const slotSel = slots.find(x => x.id === slotPick) || slots.find(x => x.id === preferred) || slots[0];
  const kitSel = slotSel && kitFor(slotSel.game, slotSel.version, slotSel.dlc);
  const gameTitle = kitSel ? `Pokémon ${kitSel.D.title}` : '';
  const K0 = KINDS.find(x => x.id === kind)!;
  const [gdexId, setGdexId] = useState('swsh-galar');
  const gdex = HOME_GAME_DEX_BY_ID[gdexId];
  const K = kind === 'game' && slotSel
    ? { ...K0, title: `Ta boîte de ${kitSel!.D.title}`, prompt: geminiPromptGame(slotSel.game, gameTitle), steps: gameImportSteps(slotSel.game) }
    : kind === 'gamedex' ? { ...K0, title: `Le ${gdex.name} de HOME`, prompt: geminiPromptGameDex(gdex.name) }
    : K0;
  const game = kind === 'go' ? 'go' : kind === 'game' ? slotSel?.id ?? null : null;
  const [text, setText] = useState('');
  const [replace, setReplace] = useState(true);
  const [fromStart, setFromStart] = useState(false);
  const [skip, setSkip] = useState<Set<number>>(new Set());
  /** Lignes à vérifier tranchées à la main : n° de ligne → Pokémon choisi. */
  const [fix, setFix] = useState<Map<number, FormKey>>(new Map());
  const reset = () => { setSkip(new Set()); setFix(new Map()); };
  const setKind = (k: Kind) => { setUi({ importKind: k }); setSkip(new Set()); };
  const prompt = K.prompt;

  const parsed = useMemo(() => text.trim() ? parseImport(text) : null, [text]);
  const kept = useMemo(() => parsed && {
    ...parsed,
    rows: parsed.rows.filter(r => !skip.has(r.line)).map(r => fix.has(r.line) ? { ...r, match: { key: fix.get(r.line)!, status: 'ok' as const } } : r)
  }, [parsed, skip, fix]);
  const pick = (line: number, k: FormKey | null) => setFix(m => { const n = new Map(m); k ? n.set(line, k) : n.delete(line); return n; });
  const fixRows = parsed ? parsed.rows.filter(r => fix.has(r.line)) : [];
  // Le tableau colle-t-il avec l'onglet ? Les consignes GO ont Obscur/Costume/PC,
  // celles d'un jeu Niv./Ball. Dans GO, chaque Pokémon affiche ses PC.
  const cols = parsed && !parsed.error ? new Set(Object.keys(parsed.rows[0]?.raw || {})) : null;
  const goCols = !!cols && (cols.has('shadow') || cols.has('costume'));
  const noCp = !!cols && !!parsed && parsed.rows.every(r => !r.info.cp);
  const looksGame = kind === 'go' && !!cols && (!goCols || noCp);
  const looksGo = kind === 'game' && goCols;
  const plan = useMemo(() => kept && !kept.error && !game && kind !== 'gamedex' ? planImport(save, kept, replace) : null, [kept, save, replace, game, kind]);
  const gread = useMemo(() => kind === 'gamedex' && text.trim() ? parseGameDexImport(text, gdex.species) : null, [kind, text, gdex]);
  const gplan = useMemo(() => kept && !kept.error && game ? planGameImport(save, kept, game, replace, fromStart) : null, [kept, save, replace, game, fromStart]);

  const copy = () => navigator.clipboard?.writeText(prompt).then(() => toast('Consignes copiées : colle-les dans Gemini'), () => toast('Copie impossible : sélectionne le texte à la main'));
  const openFile = (f: File | undefined) => { if (f) f.text().then(t => { setText(t); reset(); }); };
  const doImport = () => {
    if (!kept) return;
    if (kind === 'gamedex' && gread && !gread.error) act(d => applyGameDexImport(d, gdexId, gdex.name, gread));
    else if (game) act(d => applyGameImport(d, planGameImport(d, kept, game, replace, fromStart)));
    else if (plan) act(d => applyImport(d, planImport(d, kept, replace)));
    else return;
    setText(''); reset();
  };
  const toggleSkip = (line: number) => setSkip(s => { const n = new Set(s); n.has(line) ? n.delete(line) : n.add(line); return n; });

  return (
    <div class="import-view">
      <div class="panel">
        <h1 class="h1">Importer avec Gemini</h1>
        <p class="note">Gemini regarde tes écrans à ta place et rend un tableau ; l’appli le vérifie (nom ↔ numéro), te montre les changements, puis importe. Tout reste sur ton appareil.</p>
        <div class="chips import-kinds" role="tablist" aria-label="Que veux-tu importer ?">
          {KINDS.map(x => <button type="button" role="tab" aria-selected={kind === x.id} class={'chip' + (kind === x.id ? ' chip-on' : '')} onClick={() => setKind(x.id)}>{x.label}</button>)}
        </div>
        {kind === 'game' && slots.length > 1 && (
          <label class="select-wrap">
            <span class="sr">Sauvegarde</span>
            <select value={slotSel?.id} onChange={e => { setSlotPick((e.target as HTMLSelectElement).value); setSkip(new Set()); }}>
              {slots.map(x => <option value={x.id}>{CHANNEL_BY_ID[x.game]?.name ?? x.game} · {x.label}</option>)}
            </select>
          </label>
        )}
        {kind === 'game' && !slotSel && <p class="note">Aucune sauvegarde de jeu : ajoute-la dans Réglages → Mes sauvegardes.</p>}
        {kind === 'gamedex' && (
          <label class="select-wrap">
            <span class="sr">Pokédex</span>
            <select value={gdexId} onChange={e => { setGdexId((e.target as HTMLSelectElement).value); setText(''); reset(); }}>
              {HOME_GAME_DEXES.filter(d => d.id !== 'za-mega').map(d => <option value={d.id}>{d.name}{save.homeGames?.[d.id] ? ' · déjà lu' : ''}</option>)}
            </select>
          </label>
        )}
        <h2 class="h3">{K.title}</h2>
        <ol class="import-steps">{K.steps.map(s => <li>{s}</li>)}</ol>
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
          onInput={e => { setText((e.target as HTMLTextAreaElement).value); reset(); }} />
        <div class="chips">
          <label class="btn btn-ghost btn-sm"><Icon name="upload" size={16} /> Ouvrir un fichier .csv
            <input type="file" accept=".csv,.tsv,.txt,text/csv,text/plain" class="sr" onChange={e => openFile((e.target as HTMLInputElement).files?.[0])} />
          </label>
          {text && <button type="button" class="btn btn-ghost btn-sm" onClick={() => { setText(''); reset(); }}>Effacer</button>}
        </div>
        {parsed?.error && <p class="banner"><Icon name="warn" /><span>{parsed.error}</span></p>}
        {looksGame && (
          <div class="banner"><Icon name="warn" />
            <span>Ce tableau ressemble à la <b>boîte d’un jeu</b>, pas à ton stockage GO{noCp && goCols ? ' : aucun PC lu, alors que dans GO chaque Pokémon affiche ses PC' : ''}. Tel quel, les {parsed!.rows.length} Pokémon seraient rangés dans GO.
              {' '}<button type="button" class="btn btn-yellow btn-sm" onClick={() => setKind('game')}>C’est ma boîte de jeu</button></span>
          </div>
        )}
        {looksGo && (
          <div class="banner"><Icon name="warn" />
            <span>Ce tableau a les colonnes de <b>Pokémon GO</b> (Obscur, Costume) : Gemini a suivi les consignes de GO.
              {' '}<button type="button" class="btn btn-ghost btn-sm" onClick={() => setKind('go')}>C’est mon stockage GO</button>
              <br />Si c’est bien ta boîte : ces consignes ne demandent ni ton équipe{slotSel?.game === 'lgpe' ? ', ni d’écarter ton partenaire' : ''}. Vérifie « En moins » ci-dessous (ton équipe ?){slotSel?.game === 'lgpe' ? ` et ignore la ligne de ton ${slotSel.version === 'pikachu' ? 'Pikachu' : 'Évoli'} partenaire s’il y est` : ''} — ou décoche « retirer ce qui n’y est plus ». Le plus sûr : recopie les consignes ci-dessus dans Gemini.</span>
          </div>
        )}
      </div>

      {gread && <GameDexReview read={gread} dexId={gdexId} onImport={doImport} />}

      {parsed && !parsed.error && gplan && <GameReview plan={gplan} replace={replace} setReplace={setReplace} fromStart={fromStart} setFromStart={setFromStart} rows={kept!.rows.length}
        onToggle={toggleSkip} skipRows={parsed.rows.filter(r => skip.has(r.line))} onImport={doImport} openMon={openMon}
        onPick={pick} fixRows={fixRows} fix={fix} />}

      {parsed && !parsed.error && plan && (
        <div class="panel import-review">
          <h2 class="h2">Relecture</h2>
          <div class="import-stats">
            <span><b>{parsed.rows.length}</b> lignes lues</span>
            <span><b>{plan.added.length}</b> {plan.kind === 'dex' ? 'enregistrés' : 'Pokémon à importer'}</span>
            <span><b>{plan.newForms.length}</b> nouvelles formes</span>
            {plan.links.size > 0 && <span title="Déjà suivis par l’appli : ils sont mis à jour et gardent leur partie d’origine, leur date et leur journal"><b>{plan.links.size}</b> reconnus</span>}
            {plan.doubts.length > 0 && <span class="warn-txt"><b>{plan.doubts.length}</b> à vérifier</span>}
            {plan.skipped.length > 0 && <span class="warn-txt"><b>{plan.skipped.length}</b> introuvables</span>}
          </div>
          {plan.kind === 'boxes' && (() => {
            const noGame = kept!.rows.filter(r => !r.came).length, noMark = kept!.rows.filter(r => !r.mark).length;
            return (noGame > 0 || noMark > 0) && <p class="banner"><Icon name="warn" /><span>
              {noGame > 0 && <><b>{noGame}</b> ligne{noGame > 1 ? 's' : ''} sans <b>jeu (logo)</b> : ces Pokémon ne compteront dans aucun Pokédex de l’onglet « Jeux ». </>}
              {noMark > 0 && <><b>{noMark}</b> sans <b>marque d’origine</b> : pour les récompenses, l’appli se rabattra sur le logo. </>}
              Si c’est presque toutes les lignes, Gemini n’a pas suivi les consignes : recopie-les.</span></p>;
          })()}
          {parsed.kind !== kind && <p class="note">Ce tableau ressemble à un import « {parsed.kind === 'dex' ? 'Pokédex' : 'boîtes'} » : il sera traité comme tel.</p>}
          {plan.kind === 'boxes' && plan.range && (
            <label class="check-row">
              <input type="checkbox" checked={replace} onChange={e => setReplace((e.target as HTMLInputElement).checked)} />
              <span>Remplacer ce que l’appli sait de tes boîtes HOME pour les <b>n° {plan.range[0]} à {plan.range[1]}</b>
                {replace && plan.removed.length > 0 && <> ({plan.removed.length} Pokémon notés avant, absents du tableau, retirés)</>}.
                <span class="note"> Les Pokémon que l’appli suit déjà sont reconnus et mis à jour, pas recréés. Décoché : on ne retire rien.</span></span>
            </label>
          )}
          {replace && plan.goneForms.length > 0 && (
            <p class="banner"><Icon name="warn" /><span>Plus dans tes boîtes d’après le tableau (ils restent enregistrés au Pokédex) : {plan.goneForms.map(nameOf).join(', ')}.</span></p>
          )}
          {plan.moved > 0 && <p class="note"><b>{plan.moved}</b> reconnu{plan.moved > 1 ? 's' : ''} parmi ce que l’appli croyait encore sur une cartouche cochée « vidée » (Sauvetage 3DS) : {plan.moved > 1 ? 'ils passent' : 'il passe'} dans HOME avec {plan.moved > 1 ? 'leur' : 'sa'} partie d’origine.</p>}
          {plan.newForms.length > 0 && <>
            <span class="eyebrow">Nouveau dans HOME</span>
            <div class="icon-row">{plan.newForms.map(k => <button type="button" class="slot slot-home" title={nameOf(k)} onClick={() => openMon(k)}><BoxIcon k={k} scale={1} /></button>)}</div>
          </>}
          {(plan.doubts.length > 0 || plan.skipped.length > 0 || fixRows.length > 0) && <>
            <span class="eyebrow">À vérifier</span>
            <ul class="import-doubts">
              {[...plan.skipped, ...plan.doubts].map(r => <DoubtRow r={r} skipped={false} onToggle={() => toggleSkip(r.line)} onPick={k => pick(r.line, k)} />)}
              {fixRows.map(r => <FixedRow r={r} k={fix.get(r.line)!} onUndo={() => pick(r.line, null)} />)}
              {parsed.rows.filter(r => skip.has(r.line)).map(r => <DoubtRow r={r} skipped onToggle={() => toggleSkip(r.line)} />)}
            </ul>
          </>}
          <details>
            <summary class="note">Voir les {kept!.rows.length} lignes</summary>
            <div class="import-table-wrap">
              <table class="import-table">
                <thead><tr><th>Ligne</th><th>Pokémon</th><th>Lu</th>{plan.kind === 'boxes' ? <><th>Niv.</th><th>Jeu</th><th>Marque</th><th>D.O.</th><th>Ball</th><th>Détails</th></> : <th>Statut</th>}</tr></thead>
                <tbody>
                  {kept!.rows.map(r => (
                    <tr class={r.match.status !== 'ok' ? 'doubt' : ''}>
                      <td>{r.line}</td>
                      <td>{r.match.key ? <>{numLabel(r.match.key)} {nameOf(r.match.key)}{r.shiny && ' ✨'}</> : '—'}</td>
                      <td class="note">{r.raw.num} {r.raw.name} {r.raw.form}</td>
                      {plan.kind === 'boxes' ? <>
                        <td>{r.info.lvl ?? ''}</td><td>{r.came ? sourceLabel(r.came.came, r.came.ver) : ''}</td><td>{r.mark ? MARK_NAME[r.mark] : ''}</td><td>{r.info.ot ?? ''}</td><td>{r.ball ? BALL_BY_ID[r.ball]?.name : ''}</td>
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

/** Relecture d'un Pokédex de jeu lu dans HOME : ce que HOME dit, comparé au classement de l'appli. */
function GameDexReview({ read, dexId, onImport }: { read: ReturnType<typeof parseGameDexImport>; dexId: string; onImport: () => void }) {
  const { save, openMon } = useApp();
  if (read.error) return <div class="panel"><p class="banner"><Icon name="warn" /><span>{read.error}</span></p></div>;
  const dex = HOME_GAME_DEX_BY_ID[dexId];
  const app = homeGameProgress(save).find(p => p.dex.id === dexId)!;
  const reg = Object.entries(read.entries).filter(([, on]) => on).map(([n]) => n);
  const counted = new Set<string>();
  for (const x of save.specimens) if (x.loc === 'home' && countsFor(save, x, dex.source) && FORMS[x.form]) counted.add(String(FORMS[x.form].n));
  const onlyApp = [...counted].filter(n => n in read.entries && !read.entries[n]);
  const onlyHome = reg.filter(n => !counted.has(n));
  return (
    <div class="panel import-review">
      <h2 class="h2">Relecture · {dex.name}</h2>
      <div class="import-stats">
        <span><b>{read.rows.length}</b> lignes lues</span>
        <span><b>{reg.length}</b> enregistrés d’après HOME</span>
        <span><b>{app.inHome}</b> comptés par l’appli (logo)</span>
        {read.doubts.length > 0 && <span class="warn-txt"><b>{read.doubts.length}</b> à vérifier</span>}
        {read.skipped.length > 0 && <span class="warn-txt"><b>{read.skipped.length}</b> introuvables</span>}
      </div>
      <p class="note">Rien n’est retiré : la lecture sert à vérifier le classement de tes Pokémon de HOME par jeu.</p>
      {onlyApp.length > 0 && <>
        <span class="eyebrow">Comptés par l’appli, pas enregistrés dans ce Pokédex de HOME · {onlyApp.length}</span>
        <p class="note">Leur logo a sans doute été mal lu : ouvre leur fiche pour vérifier.</p>
        <div class="icon-row">{onlyApp.map(n => <button type="button" class="slot" title={nameOf(n)} onClick={() => openMon(n)}><BoxIcon k={n} scale={1} /></button>)}</div>
      </>}
      {onlyHome.length > 0 && <>
        <span class="eyebrow">Enregistrés dans HOME, sans Pokémon de ce jeu dans tes boîtes · {onlyHome.length}</span>
        <p class="note">Partis de HOME depuis (évolués, renvoyés dans un jeu), ou rangés sous un autre logo.</p>
        <div class="icon-row">{onlyHome.map(n => <button type="button" class="slot" title={nameOf(n)} onClick={() => openMon(n)}><BoxIcon k={n} scale={1} /></button>)}</div>
      </>}
      {(read.doubts.length > 0 || read.skipped.length > 0) && <>
        <span class="eyebrow">À vérifier</span>
        <ul class="import-doubts">{[...read.skipped, ...read.doubts].map(r => (
          <li class="import-doubt"><Icon name="warn" /><span><b>Ligne {r.line}</b> · {r.match.why}<span class="note"> (lu : {[r.raw.num, r.raw.name].filter(Boolean).join(' ')})</span></span></li>
        ))}</ul>
      </>}
      <div class="sheet-foot">
        <button type="button" class="btn btn-yellow" disabled={!read.rows.length} onClick={onImport}>
          <Icon name="upload" size={18} /> Garder cette lecture ({reg.length} enregistrés)
        </button>
      </div>
    </div>
  );
}

function DoubtRow({ r, skipped, onToggle, onPick }: { r: ImportRow; skipped: boolean; onToggle: () => void; onPick?: (k: FormKey) => void }) {
  const k = r.match.key;
  // Le numéro lu désigne-t-il une autre espèce ? On la propose aussi.
  const num = String(Number.parseInt((r.raw.num || '').replace(/[^0-9]/g, ''), 10));
  const alt = FORMS[num] && (!k || FORMS[k].n !== Number(num)) ? num : null;
  return (
    <li class={'import-doubt' + (skipped ? ' off' : '')}>
      {k && FORMS[k] ? <BoxIcon k={k} scale={1} /> : <Icon name="warn" />}
      <span><b>Ligne {r.line}</b> · {skipped ? 'ignorée' : r.match.why}{!skipped && <span class="note"> (lu : {[r.raw.num, r.raw.name, r.raw.form].filter(Boolean).join(' ')})</span>}</span>
      <span class="chips">
        {!skipped && onPick && k && <button type="button" class="btn btn-ghost btn-sm" onClick={() => onPick(k)}>C’est bien {nameOf(k)}</button>}
        {!skipped && onPick && alt && <button type="button" class="btn btn-ghost btn-sm" onClick={() => onPick(alt)}>Plutôt {nameOf(alt)} (n° {alt})</button>}
        {(k || skipped) && <button type="button" class="btn btn-ghost btn-sm" onClick={onToggle}>{skipped ? 'Reprendre' : 'Ignorer'}</button>}
      </span>
    </li>
  );
}

/** Ligne à vérifier tranchée à la main (« Annuler » la remet en doute). */
function FixedRow({ r, k, onUndo }: { r: ImportRow; k: FormKey; onUndo: () => void }) {
  return (
    <li class="import-doubt">
      <BoxIcon k={k} scale={1} />
      <span><b>Ligne {r.line}</b> · vérifiée : <b>{nameOf(k)}</b></span>
      <button type="button" class="btn btn-ghost btn-sm" onClick={onUndo}>Annuler</button>
    </li>
  );
}

/** Relecture d'un import Let's Go / GO : ce qui change, espèce par espèce. */
function GameReview({ plan, replace, setReplace, fromStart, setFromStart, rows, onToggle, skipRows, onImport, openMon, onPick, fixRows, fix }: {
  plan: GamePlan; replace: boolean; setReplace: (v: boolean) => void; fromStart: boolean; setFromStart: (v: boolean) => void; rows: number;
  onToggle: (line: number) => void; skipRows: ImportRow[]; onImport: () => void; openMon: (k: FormKey) => void;
  onPick: (line: number, k: FormKey | null) => void; fixRows: ImportRow[]; fix: Map<number, FormKey>;
}) {
  const isGame = plan.target !== 'go';
  const { save } = useApp();
  const slot = isGame ? slotById(save, plan.target) : undefined;
  const gameName = slot ? CHANNEL_BY_ID[slot.game]?.name ?? slot.game : '';
  const where = isGame ? `ta boîte (${gameName})` : 'ton stockage GO';
  const evo = plan.evolutions.reduce((t, e) => t + e.n, 0);
  const ups = plan.diffs.filter(d => d.after >= d.before);
  const downs = plan.diffs.filter(d => d.after < d.before);
  const doubts = plan.doubts.length + plan.skipped.length + plan.outside.length + skipRows.length + fixRows.length;
  const Diff = ({ d }: { d: GamePlan['diffs'][number] }) => (
    <button type="button" class="import-diff" title={nameOf(d.key)} onClick={() => openMon(d.key)}>
      <BoxIcon k={d.key} scale={1} />
      <span>{d.before} → <b>{d.after}</b>{d.shinyAdd ? ' ✨' : ''}</span>
    </button>
  );
  return (
    <div class="panel import-review">
      <h2 class="h2">Relecture</h2>
      <div class="import-stats">
        <span><b>{rows}</b> lignes lues</span>
        <span><b>+{plan.added}</b> ajoutés</span>
        <span><b>−{plan.removed}</b> retirés</span>
        {evo > 0 && <span><b>{evo}</b> évolution{evo > 1 ? 's' : ''}</span>}
        {isGame && <span><b>{plan.newKept.length}</b> nouveau{plan.newKept.length > 1 ? 'x' : ''} (je l’ai)</span>}
        {plan.doubts.length > 0 && <span class="warn-txt"><b>{plan.doubts.length}</b> à vérifier</span>}
        {plan.skipped.length + plan.outside.length > 0 && <span class="warn-txt"><b>{plan.skipped.length + plan.outside.length}</b> ignorés</span>}
      </div>
      <p class="note">On compare espèce par espèce : ceux déjà notés gardent leur date, leur Ball et leur ligne du journal. Une ligne « Import » s’ajoute au journal : elle permet de tout défaire d’un coup.
        {plan.target === 'go' && ' Les Pokémon de GO ne remplissent jamais une case : l’appli s’en sert pour te dire ce que tu as déjà sous la main (Parc GO, transfert vers HOME).'}</p>
      {plan.range && (
        <label class="check-row">
          <input type="checkbox" checked={replace} onChange={e => setReplace((e.target as HTMLInputElement).checked)} />
          <span>Le tableau montre <b>tout ce qu’il y a</b> dans {where} pour les <b>n° {plan.range[0]} à {plan.range[1]}</b> : retirer ce qui n’y est plus.
            <span class="note"> Décoché : on ajoute seulement ce qui manque.</span></span>
        </label>
      )}
      {plan.range && replace && plan.target !== 'go' && (plan.range[0] > 1 || fromStart) && (
        <label class="check-row">
          <input type="checkbox" checked={fromStart} onChange={e => setFromStart((e.target as HTMLInputElement).checked)} />
          <span>Ta lecture commence <b>au tout début</b> de la boîte : ce qui est noté avant ce numéro n’y est plus (relâché, ou évolué : un Bulbizarre devenu Florizarre).
            <span class="note"> Laisse décoché pour un 2e morceau de vidéo.</span></span>
        </label>
      )}
      {plan.lostKept.length > 0 && (
        <p class="banner"><Icon name="warn" /><span>Plus dans {where} d’après le tableau, alors qu’ils comptaient pour ton Pokédex : <b>{plan.lostKept.map(nameOf).join(', ')}</b>. Vérifie avant d’importer (relâchés, échangés, ou mal lus ?).</span></p>
      )}
      {plan.evolutions.length > 0 && <>
        <span class="eyebrow">Évolutions reconnues</span>
        <ul class="import-evos">{plan.evolutions.map(e => (
          <li><BoxIcon k={e.from} scale={1} /><Icon name="arrow" size={14} /><BoxIcon k={e.to} scale={1} />
            <span>{nameOf(e.from)} → <b>{nameOf(e.to)}</b>{e.n > 1 ? ` ×${e.n}` : ''}</span></li>
        ))}</ul>
      </>}
      {ups.length > 0 && <><span class="eyebrow">En plus ou changés</span><div class="icon-row">{ups.map(d => <Diff d={d} />)}</div></>}
      {downs.length > 0 && <><span class="eyebrow">En moins</span><div class="icon-row">{downs.map(d => <Diff d={d} />)}</div></>}
      {!plan.diffs.length && <p class="empty">Rien ne change : l’appli savait déjà tout ça.</p>}
      {doubts > 0 && <>
        <span class="eyebrow">À vérifier</span>
        <ul class="import-doubts">
          {plan.outside.map(r => <li class="import-doubt off"><BoxIcon k={r.match.key!} scale={1} /><span><b>Ligne {r.line}</b> · {nameOf(r.match.key!)} n’existe pas dans {gameName} : ignoré</span></li>)}
          {[...plan.skipped, ...plan.doubts].map(r => <DoubtRow r={r} skipped={false} onToggle={() => onToggle(r.line)} onPick={k => onPick(r.line, k)} />)}
          {fixRows.map(r => <FixedRow r={r} k={fix.get(r.line)!} onUndo={() => onPick(r.line, null)} />)}
          {skipRows.map(r => <DoubtRow r={r} skipped onToggle={() => onToggle(r.line)} />)}
        </ul>
      </>}
      <div class="sheet-foot">
        <button type="button" class="btn btn-yellow" disabled={!plan.diffs.length} onClick={onImport}>
          <Icon name="upload" size={18} /> Importer (+{plan.added} / −{plan.removed})
        </button>
      </div>
    </div>
  );
}
