/* ==========================================================================
 * Detail — fiche d'un Pokémon : statut, plan, lignée, réserve, sources.
 * Panneau latéral sur PC, feuille plein écran sur téléphone.
 * ========================================================================== */

import { nameOf, numLabel, type FormKey } from '../home/forms';
import { G } from '../games/current';
import { howText } from '../games/engine';
import { lg, inBoxMap, toggleReg, bringBack, changeSpare, evolve, isKept, keptOf, markShiny, sendToHome, setBall, spareCount, toggleKept } from '../core/save';
import { BALL_BY_ID } from '../core/balls';
import { BallSelect } from './Journal';
import { useApp } from './ctx';
import { ReportButton } from './Report';
import { Art, BallMark, Icon, RatePill, Sparkles, TypeChips, typeVars } from './bits';
import { boxPlace, cardStatus, MODE_LABEL, planSteps, type CardStatus } from './text';
import type { Method } from '../games/types';

const badge = (s: CardStatus) => s === 'go' ? G.D.away.badge : ({ own: G.D.goal === 'dex' ? 'Au Pokédex' : 'Gardé', now: 'À faire maintenant', later: 'Plus tard' } as Record<CardStatus, string>)[s];

export function Detail({ k, onClose }: { k: FormKey; onClose?: () => void }) {
  const { plan, save, act, openMon, openZone } = useApp();
  const { SOURCES, METHOD_LABELS, blockingMilestone, evolvesTo, familyOf, isOpen, milestoneLabel } = G.E;
  const row = plan.rows.find(r => r.key === k);
  if (!row) return null;
  const status = cardStatus(row, plan, inBoxMap(save));
  const kept = keptOf(save, k);
  const spare = spareCount(save, k);
  const fam = familyOf(k);
  const famMissing = fam.filter(x => !isKept(save, x.k)).length;
  const steps = row.owned
    ? G.D.goal === 'dex' ? [`Enregistré au Pokédex de ta partie (HOME ne le lit pas : seuls les transferts comptent)`] : [`Gardé : il compte pour le Pokédex de HOME`, `${boxPlace(k)}${kept?.loc === 'home' ? ' · déjà dans HOME' : ` · encore dans ${G.D.title}`}`]
    : planSteps(row, plan);
  const g = lg(save);
  const evos = evolvesTo(k);
  /** Pokédex du jeu (Rouge Feu) : « fait » = enregistré dans la partie. */
  const dex = G.D.goal === 'dex';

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
            <button type="button" class={row.owned ? 'btn btn-ok' : 'btn btn-yellow'} onClick={() => act(d => toggleKept(d, k)
              ? `${nameOf(k)} gardé ✓` : `${nameOf(k)} retiré des gardés`)}>
              {row.owned ? <><Icon name="check" stroke={3} /> Gardé</> : 'Marquer comme gardé'}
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
        </div>

        <section class="detail-sec">
          <span class="eyebrow">Plan · {dex ? (row.owned ? 'au Pokédex de ta partie' : 'à enregistrer au Pokédex') : famMissing ? `${famMissing} spécimen${famMissing > 1 ? 's' : ''} à produire dans la lignée` : 'lignée complète'}</span>
          <ol class="steps">{steps.map((t, i) => <li key={i}><span class="step-n">{i + 1}</span><span>{t}</span></li>)}</ol>
        </section>

        <div class="spare-row">
          <span><b>Réserve</b> <span class="note">spécimens en plus, pour évoluer ou échanger</span></span>
          <span class="stepper">
            <button type="button" onClick={() => act(d => { changeSpare(d, k, -1); })} disabled={!spare} aria-label="Une réserve de moins"><Icon name="minus" /></button>
            <b>{spare}</b>
            <button type="button" onClick={() => act(d => { changeSpare(d, k, 1); })} aria-label="Une réserve de plus"><Icon name="plus" /></button>
          </span>
        </div>

        {kept && (
          <div class="spare-row">
            <span><b>Chromatique</b> <span class="note">{kept.shiny ? 'ton spécimen gardé brille ✨' : 'ton spécimen gardé est-il shiny ?'}</span></span>
            <button type="button" class={'btn btn-sm ' + (kept.shiny ? 'btn-shiny' : 'btn-ghost')} aria-pressed={!!kept.shiny}
              onClick={() => act(d => `${nameOf(k)} — ${markShiny(d, kept.id, !kept.shiny)}`)}>
              <Icon name="sparkle" size={16} /> {kept.shiny ? 'Shiny' : 'Pas shiny'}
            </button>
          </div>
        )}

        {kept && (
          <div class="spare-row">
            <span><b>Ball</b> <span class="note">{kept.ball ? 'notée à la capture' : 'pas encore notée'}{kept.at ? ` · obtenu le ${new Date(kept.at).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })}` : ''}</span></span>
            <BallSelect value={kept.ball ?? null} onChange={b => act(d => { setBall(d, kept.id, b); }, b ? `${nameOf(k)} : ${BALL_BY_ID[b].name}` : 'Ball retirée')} />
          </div>
        )}

        {kept && (
          <div class="spare-row">
            <span><b>Emplacement</b> <span class="note">{kept.loc === 'home' ? 'dans HOME' : `dans la boîte de ${G.D.title}`}</span></span>
            {kept.loc === 'home'
              ? <button type="button" class="btn btn-ghost btn-sm" onClick={() => act(d => { bringBack(d, k); }, `${nameOf(k)} revenu dans ${G.D.title}`)}>Ramener dans {G.D.title}</button>
              : <button type="button" class="btn btn-ghost btn-sm" onClick={() => act(d => { sendToHome(d, [k]); }, `${nameOf(k)} transféré dans HOME`)}><Icon name="home" size={16} /> Transféré dans HOME</button>}
          </div>
        )}

        {row.owned && evos.length > 0 && (
          <section class="detail-sec">
            <span class="eyebrow">Tu as fait évoluer ce spécimen ?</span>
            <div class="chips">
              {evos.map(e => (
                <button type="button" class="btn btn-ghost btn-sm" onClick={() => act(d => { evolve(d, k, e.to, dex); },
                  `${nameOf(e.to)} ✓ — il te faut un autre ${nameOf(k)}`)}>→ {nameOf(e.to)} ({howText(e.how)})</button>
              ))}
            </div>
            <p class="note">Le spécimen évolué est gardé et {nameOf(k)} repasse en manquant.</p>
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
