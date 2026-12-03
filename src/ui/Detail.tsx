/* ==========================================================================
 * Detail — fiche d'un Pokémon : statut, plan, lignée, tes spécimens, sources.
 * Panneau latéral sur PC, feuille plein écran sur téléphone.
 * ========================================================================== */

import { nameOf, numLabel, type FormKey } from '../home/forms';
import { G } from '../games/current';
import { howText } from '../games/engine';
import { evoItems } from '../games/bag';
import { useState } from 'preact/hooks';
import { homeOthers, sourceLabel } from '../core/home';
import { lg, lgId, inBoxMap, toggleReg, bringBack, bringFromHome, catchOne, evolve, goneSpecimen, isKept, keptOf, markShiny, pinSpecimen, sendSpecimenToHome, setBall, slotById, specimensOf, tradeIn, undoSpecimen, type SaveData, type Specimen } from '../core/save';
import { BALL_BY_ID } from '../core/balls';
import { BallSelect } from './Journal';
import { useApp } from './ctx';
import { ReportButton } from './Report';
import { hasQrScanner } from './QrCodes';
import { Art, BallMark, Icon, RatePill, Sparkles, TypeChips, typeVars } from './bits';
import { boxPlace, cardStatus, MODE_LABEL, planSteps, type CardStatus } from './text';
import type { Method } from '../games/types';

const badge = (s: CardStatus) => s === 'go' ? G.D.away.badge : ({ own: G.D.goal === 'dex' ? 'Au Pokédex' : 'Je l’ai', now: 'À faire maintenant', later: 'Plus tard' } as Record<CardStatus, string>)[s];

const dateFr = (iso: string) => new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });

/** D'où vient ce spécimen, d'après le journal (« Capturé le 28 novembre »). */
function originText(save: SaveData, x: Specimen): string {
  const e = [...save.log].reverse().find(l => l.spec === x.id && l.kind !== 'shiny' && l.kind !== 'home');
  const when = x.at ? ` le ${dateFr(e?.at || x.at)}` : '';
  switch (e?.kind) {
    case 'catch': return `Capturé${when}`;
    case 'egg': return `Éclos${when}`;
    case 'gift': return `Reçu en cadeau${when}`;
    case 'friend': case 'go': return `Reçu${when}`;
    case 'trade': return `Reçu en échange${when}`;
    case 'evolve': return `Évolué de ${nameOf(e.from!)}${when}`;
    case 'have': return 'Noté sans date';
  }
  return x.at ? `Obtenu le ${dateFr(x.at)}` : 'Sans date';
}

export function Detail({ k, onClose }: { k: FormKey; onClose?: () => void }) {
  const { plan, save, act, openMon, openZone, openQr } = useApp();
  const [how, setHow] = useState(false);
  const [menu, setMenu] = useState<string | null>(null);
  const { SOURCES, METHOD_LABELS, blockingMilestone, evolvesTo, familyOf, isOpen, milestoneLabel } = G.E;
  const row = plan.rows.find(r => r.key === k);
  if (!row) return null;
  const status = cardStatus(row, plan, inBoxMap(save));
  const kept = keptOf(save, k);
  const mine = specimensOf(save, k);
  const doubles = mine.filter(x => !x.kept).length;
  const fam = familyOf(k);
  const famMissing = fam.filter(x => !isKept(save, x.k)).length;
  const steps = row.owned
    ? G.D.goal === 'dex' ? [`Enregistré au Pokédex de ta partie (HOME ne le lit pas : seuls les transferts comptent)`] : [`Je l’ai : il remplit sa case du living dex de ${G.D.title} dans HOME`, `${boxPlace(k)}${kept?.loc === 'home' ? ' · déjà dans HOME' : ` · encore dans ${G.D.title}`}`]
    : planSteps(row, plan);
  const g = lg(save);
  const evos = evolvesTo(k);
  const prevo = G.D.EVOLUTIONS[k]?.from;
  const hasPrevo = !!prevo && G.E.ALL_KEYS.includes(prevo);
  const here = save.specimens.filter(x => x.form === k && x.loc === lgId(save)).length;
  /** Pokédex du jeu (Rouge Feu) : « fait » = enregistré dans la partie. */
  const dex = G.D.goal === 'dex';
  /** Dans HOME, mais d'une autre partie ou d'un autre jeu : ne remplit pas la case. */
  const fromHome = !dex && !row.owned ? homeOthers(save, k, G.D.game) : [];
  /** Échanges du jeu qui donnent ce Pokémon (« donne un Ossatueur ») : le donné part. */
  const gives = [...new Set((SOURCES[k] || []).filter(x => x.mode === 'echange' && x.give).map(x => x.give!))];
  const got = (kind: 'catch' | 'egg' | 'friend' | 'have') => {
    setHow(false);
    act(d => {
      const sp = catchOne(d, k, { kind });
      const verb = { catch: 'capturé', egg: 'éclos', friend: 'reçu', have: 'noté (sans date)' }[kind];
      return `${nameOf(k)} ${verb} — ${sp.kept ? 'nouveau ✓' : 'en double'}`;
    });
  };

  return (
    <aside class={'detail' + (kept?.shiny ? ' is-shiny' : '')} style={typeVars(k)} aria-label={`Fiche de ${nameOf(k)}`}>
      <div class="detail-band">
        <BallMark class="detail-ball" />
        {kept?.shiny && <Sparkles class="detail-sparkles" />}
        <Art k={k} size={190} shiny={kept?.shiny} />
        {onClose && <button type="button" class="icon-btn detail-close" onClick={onClose} aria-label="Fermer"><Icon name="close" /></button>}
      </div>
      <div class="detail-body">
        <div class="detail-title">
          <span class="num">{numLabel(k)}</span>
          <h3 class="h1">{nameOf(k)}</h3>
          <div class="chips">
            <TypeChips k={k} dark />
            <span class={`badge badge-${status}`}>{badge(status)}</span>
            {!dex && doubles > 0 && <span class="badge">{doubles} en double</span>}
            {kept?.shiny && <span class="badge badge-shiny">✨ Chromatique</span>}
          </div>
        </div>

        <div class="detail-actions">
          {dex ? (
            <button type="button" class={row.owned ? 'btn btn-ok' : 'btn btn-yellow'} title="Au Pokédex de ta partie (capturé au moins une fois)" onClick={() => act(d => toggleReg(d, k)
              ? `${nameOf(k)} au Pokédex ✓` : `${nameOf(k)} retiré du Pokédex`)}>
              {row.owned ? <><Icon name="check" stroke={3} /> Au Pokédex</> : 'Marquer au Pokédex'}
            </button>
          ) : (
            <button type="button" class={row.owned ? 'btn btn-ghost' : 'btn btn-yellow'} aria-expanded={how} onClick={() => setHow(h => !h)}>
              <Icon name="plus" stroke={3} /> {row.owned ? 'J’en ai un de plus' : 'J’en ai un'}
            </button>
          )}
          {!row.owned && row.options.length > 1 && (
            <label class="select-wrap">
              <span class="sr">Méthode</span>
              <select value={g.method[k] || ''} onChange={e => {
                const v = (e.target as HTMLSelectElement).value as Method | '';
                act(d => { if (v) lg(d).method[k] = v; else delete lg(d).method[k]; });
              }}>
                <option value="">Méthode auto ({METHOD_LABELS[(row.forced ? row.auto : row.method)!]})</option>
                {row.options.map(m => <option value={m}>{METHOD_LABELS[m]}</option>)}
              </select>
            </label>
          )}
          {hasQrScanner() && (
            <button type="button" class="btn btn-ghost btn-sm" onClick={() => openQr(k)} title="Le montrer au Scanner QR de la 3DS : noté « vu », 10 points pour le Scanner des Îles">
              <Icon name="qr" size={16} /> {k === '801' ? 'Code QR de Magearna' : 'Code QR'}
            </button>
          )}
        </div>
        {how && !dex && (
          <div class="how-panel" role="group" aria-label="Comment l’as-tu eu ?">
            <span class="eyebrow">Comment ?</span>
            <div class="chips">
              <button type="button" class="btn btn-ghost btn-sm" onClick={() => got('catch')}>Capturé</button>
              {hasPrevo && <button type="button" class="btn btn-ghost btn-sm" onClick={() => { setHow(false); act(d => evolve(d, prevo!, k, undefined, evoItems(prevo!, k))); }}>Évolué depuis {nameOf(prevo!)}</button>}
              {gives.map(gv => <button type="button" class="btn btn-ghost btn-sm" title={`Ton ${nameOf(gv)} part, ${nameOf(k)} arrive`} onClick={() => { setHow(false); act(d => tradeIn(d, gv, k)); }}><Icon name="trade" size={14} /> Échangé contre ton {nameOf(gv)}</button>)}
              <button type="button" class="btn btn-ghost btn-sm" onClick={() => got('friend')}>{gives.length ? 'Reçu d’un ami (cadeau, échange)' : 'Reçu (échange, cadeau)'}</button>
              <button type="button" class="btn btn-ghost btn-sm" onClick={() => got('egg')}>Éclos d’un œuf</button>
              <button type="button" class="btn btn-ghost btn-sm" onClick={() => got('have')}>Déjà là (oublié de le noter)</button>
            </div>
            <p class="note">Reçu contre un de tes Pokémon d’un ami ? Note-le ici, puis dans la fiche de celui que tu as donné : « Évolué, relâché… » → « Parti ». Tout s’inscrit au journal, d’où tu peux l’annuler. Pour une capture d’un autre jour : Journal → « Capture oubliée ».</p>
          </div>
        )}

        {fromHome.length > 0 && (
          <section class="detail-sec">
            <span class="eyebrow">Dans HOME, pas de ta partie ({fromHome.length})</span>
            <ul class="spec-list">
              {fromHome.map(({ x, ok, why }) => (
                <li class="spec-item">
                  <span class="spec-head">
                    {x.shiny && <span class="badge badge-shiny">✨</span>}
                    <span>{x.came ? `Logo ${sourceLabel(x.came, x.cameVer)}` : 'Noté dans HOME'}</span>
                    <span class="note">{why}</span>
                  </span>
                  {ok && <span class="spec-tools">
                    <button type="button" class="btn btn-yellow btn-sm" title={`Tu l’as renvoyé de HOME dans ${G.D.title} : il remplit la case`}
                      onClick={() => act(d => bringFromHome(d, x.id, lgId(d)))}><Icon name="home" size={14} /> Ramené dans {G.D.title}</button>
                  </span>}
                </li>
              ))}
            </ul>
            <p class="note">{fromHome.some(o => o.ok) ? `Renvoie-le de HOME dans ${G.D.title}, ou capture-le : la case se remplit dans les deux cas.` : `Il compte dans HOME, mais pas pour ta partie de ${G.D.title} : capture-le.`}</p>
          </section>
        )}

        <section class="detail-sec">
          <span class="eyebrow">Plan · {dex ? (row.owned ? 'au Pokédex de ta partie' : 'à enregistrer au Pokédex') : famMissing ? `${famMissing} Pokémon de la lignée qu’il te manque` : 'lignée complète'}</span>
          <ol class="steps">{steps.map((t, i) => <li key={i}><span class="step-n">{i + 1}</span><span>{t}</span></li>)}</ol>
        </section>

        {!dex && mine.length > 0 && (
          <section class="detail-sec">
            <span class="eyebrow">Tes {nameOf(k)} ({mine.length})</span>
            <ul class="spec-list">
              {mine.map(x => {
                const inHome = x.loc === 'home';
                const slot = !inHome ? slotById(save, x.loc) : undefined;
                const open = menu === x.id;
                return (
                  <li class={'spec-item' + (x.kept ? ' kept' : '')}>
                    <span class="spec-head">
                      {x.kept
                        ? <span class="badge badge-own" title="C’est lui qui remplit la case du Pokédex">Je l’ai ✓</span>
                        : <span class="badge">En double</span>}
                      <span>{originText(save, x)}</span>
                      {x.shiny && <span class="badge badge-shiny">✨</span>}
                      <span class="note">{inHome ? 'dans HOME' : `dans ${G.D.title}${slot && save.slots.filter(y => y.game === slot.game).length > 1 ? ` (${slot.label})` : ''}`}</span>
                    </span>
                    <span class="spec-tools">
                      <BallSelect value={x.ball ?? null} onChange={b => act(d => { setBall(d, x.id, b); }, b ? `${nameOf(k)} : ${BALL_BY_ID[b].name}` : 'Ball retirée')} />
                      <button type="button" class={'btn btn-sm ' + (x.shiny ? 'btn-shiny' : 'btn-ghost')} aria-pressed={!!x.shiny}
                        onClick={() => act(d => `${nameOf(k)} — ${markShiny(d, x.id, !x.shiny)}`)}><Icon name="sparkle" size={14} /> {x.shiny ? 'Shiny' : 'Pas shiny'}</button>
                      {!x.kept && <button type="button" class="btn btn-ghost btn-sm" onClick={() => act(d => { pinSpecimen(d, x.id); }, `Ce ${nameOf(k)} remplit la case, l’autre passe en double`)}>C’est lui qui compte</button>}
                      <button type="button" class="btn btn-ghost btn-sm" aria-expanded={open} onClick={() => setMenu(open ? null : x.id)}>Évolué, relâché…</button>
                    </span>
                    {open && (
                      <span class="spec-tools">
                        {!inHome && evos.map(e => (
                          <button type="button" class="btn btn-ghost btn-sm" onClick={() => { setMenu(null); act(d => evolve(d, k, e.to, x.id, evoItems(k, e.to))); }}>A évolué en {nameOf(e.to)}</button>
                        ))}
                        {!inHome && <button type="button" class="btn btn-ghost btn-sm" onClick={() => act(d => { sendSpecimenToHome(d, x.id); }, `${nameOf(k)} transféré dans HOME`)}><Icon name="home" size={14} /> Transféré dans HOME</button>}
                        {x.kept && inHome && <button type="button" class="btn btn-ghost btn-sm" onClick={() => act(d => { bringBack(d, k); }, `${nameOf(k)} revenu dans ${G.D.title}`)}>Ramené dans {G.D.title}</button>}
                        <button type="button" class="btn btn-ghost btn-sm" onClick={() => { setMenu(null); act(d => goneSpecimen(d, x.id)); }}>Parti : relâché, envoyé au Prof., échangé</button>
                        <button type="button" class="btn btn-ghost btn-sm" onClick={() => { setMenu(null); act(d => { undoSpecimen(d, x.id); }, `${nameOf(k)} effacé (erreur de saisie)`); }}><Icon name="undo" size={14} /> Effacer : erreur de saisie</button>
                      </span>
                    )}
                  </li>
                );
              })}
            </ul>
            {mine.length > 1 && <p class="note">La case est remplie par celui que tu choisis, sinon celui de HOME, un chromatique, ou le plus ancien.</p>}
          </section>
        )}

        {!dex && here > 0 && evos.length > 0 && (
          <section class="detail-sec">
            <span class="eyebrow">Un de tes {nameOf(k)} a évolué ?</span>
            <div class="chips">
              {evos.map(e => (
                <button type="button" class="btn btn-ghost btn-sm" onClick={() => act(d => evolve(d, k, e.to, undefined, evoItems(k, e.to)))}>→ {nameOf(e.to)} ({howText(e.how)})</button>
              ))}
            </div>
            <p class="note">{here > 1 ? 'Un double évolue d’abord : ta case reste remplie.' : `C’était ton seul ${nameOf(k)} : il te manquera de nouveau.`}</p>
          </section>
        )}

        {fam.length > 1 && (
          <section class="detail-sec">
            <span class="eyebrow">Lignée</span>
            <div class="lineage">
              {fam.map((x, i) => {
                const e = G.D.EVOLUTIONS[x.k];
                const own = isKept(save, x.k);
                return <>
                  {i > 0 && e && <span class="lin-arrow"><Icon name="arrow" size={16} />{howText(e.how)}</span>}
                  <button type="button" class={'lin-mon' + (own ? ' own' : '') + (x.k === k ? ' cur' : '')} onClick={() => openMon(x.k, true)}>
                    <Art k={x.k} size={54} alt="" /><span>{nameOf(x.k)}</span>
                  </button>
                </>;
              })}
            </div>
          </section>
        )}

        {G.D.AWAY_REASON[k] && <p class="note">{G.D.AWAY_REASON[k]} : aucune source dans {G.D.title}.</p>}

        {SOURCES[k].length > 0 && (
          <section class="detail-sec">
            <span class="eyebrow">Où le trouver</span>
            <table class="srcs">
              <tbody>
                {SOURCES[k].map(s => {
                  const open = isOpen(s, plan.done);
                  return (
                    <tr class={open ? '' : 'closed'}>
                      <td><button type="button" class="link" onClick={() => openZone(s.zone)}>{s.zoneName}</button>
                        <div class="note">{MODE_LABEL[s.mode]}{s.note ? ' — ' + s.note : ''}</div></td>
                      <td><RatePill rate={s.rate} mode={s.mode} /></td>
                      <td>{!open && <span class="lock"><Icon name="lock" size={13} /> {milestoneLabel(blockingMilestone(s, plan.done)!)}</span>}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            <ReportButton zone={SOURCES[k][0].zone} form={k} label="Une source est fausse ?" />
          </section>
        )}
      </div>
    </aside>
  );
}
