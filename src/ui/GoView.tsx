/* GoView — ce qu'il faut amener depuis Pokémon GO (via le Parc GO). */

import { nameOf, numLabel, dexNum } from '../home/forms';
import * as D from '../games/lgpe/data';
import { catchOne, isKept, spareCount } from '../core/save';
import { ALL_KEYS } from '../games/lgpe/engine';
import { useApp } from './ctx';
import { goHave, goHaveText, goSendable, leaveGo } from '../core/importGames';
import { Art, Icon, typeVars } from './bits';

export function GoView() {
  const { plan, act, openMon, save, setUi } = useApp();
  const items = Object.entries(plan.goTodo).sort((a, b) => dexNum(a[0]) - dexNum(b[0]));
  const goKnown = save.specimens.some(x => x.loc === 'go');
  const ready = items.filter(([k]) => goSendable(goHave(save, k))).length;
  return (
    <div class="go-view">
      <div class="panel">
        <h1 class="h1">Pokémon GO et échanges</h1>
        <div class="banner banner-info">
          <Icon name="warn" />
          <span>Passe <b>toujours par le Parc GO de Parmanie</b>, jamais par GO → HOME : un Pokémon arrivé dans HOME depuis GO ne peut plus entrer dans Let’s Go. Pour les évolutions par échange (Alakazam, Mackogneur, Grolem, Ectoplasma), amène directement la forme évoluée.</span>
        </div>
        <p class="note">{plan.stats.goCount} Pokémon à amener{goKnown ? ` · ${ready} déjà dans ton stockage GO` : ''}. Quand tu l’as attrapé dans le Parc GO, appuie sur « Reçu ».</p>
        <div class="chips">
          <button type="button" class="btn btn-ghost btn-sm" onClick={() => setUi({ tab: 'himport', importKind: 'go' })}><Icon name="upload" size={16} /> {goKnown ? 'Réimporter' : 'Importer'} mon stockage GO</button>
        </div>
      </div>
      <WithFriend />
      <span class="eyebrow go-eyebrow">Sinon, via Pokémon GO</span>
      <div class="go-list">
        {items.map(([k, g]) => (
          <div class="target" style={typeVars(k)}>
            <button type="button" class="target-sprite" onClick={() => openMon(k)} aria-label={`Fiche de ${nameOf(k)}`}><Art k={k} size={56} /></button>
            <div class="target-body">
              <div class="target-name"><span class="num">{numLabel(k)}</span><span class="name">{nameOf(k)}</span>{g.count > 1 && <span class="count">×{g.count}</span>}</div>
              <span class="why wrap">{D.GO_ONLY_REASON[k] || 'Pas faisable en solo dans Let’s Go'}{g.for.some(f => f !== k) ? ` · pour ${Array.from(new Set(g.for)).map(nameOf).join(', ')}` : ''}</span>
              {(() => { const h = goHave(save, k); return h ? <span class={'why wrap' + (goSendable(h) ? ' go-ready' : '')}>{goSendable(h) ? '✓ ' : ''}{goHaveText(h)}</span> : goKnown ? <span class="why">Pas dans ton stockage GO</span> : null; })()}
            </div>
            <button type="button" class="btn btn-yellow" onClick={() => act(d => { leaveGo(d, k); const sp = catchOne(d, k, { kind: 'go' }); return `${nameOf(k)} reçu — ${sp.kept ? 'gardé ✓' : 'en réserve'}`; })}>Reçu</button>
          </div>
        ))}
        {plan.specialTodo.map(s => (
          <div class="target" style={typeVars(s.key)}>
            <span class="target-sprite"><Art k={s.key} size={56} /></span>
            <div class="target-body"><span class="name">{nameOf(s.key)}</span><span class="why wrap">{s.text}</span></div>
          </div>
        ))}
        {!items.length && !plan.specialTodo.length && <p class="empty">Rien à amener depuis Pokémon GO.</p>}
      </div>
    </div>
  );
}

/**
 * « À faire avec quelqu'un » : tout ce qu'une seule séance d'échange avec un
 * ami règle d'un coup (évolutions par échange, exclusivités Pikachu). C'est
 * l'alternative au Parc GO pour les mêmes Pokémon.
 */
function WithFriend() {
  const { save, openMon, plan } = useApp();
  const showAlola = save.games.lgpe.showAlola;
  const evo = ALL_KEYS.filter(k => D.EVOLUTIONS[k]?.how.trade && !isKept(save, k) && (showAlola || !k.endsWith('-alola')));
  const excl = Object.keys(D.GO_ONLY_REASON).filter(k => /Pikachu/.test(D.GO_ONLY_REASON[k]) && !isKept(save, k) && (showAlola || !k.endsWith('-alola')));
  if (!evo.length && !excl.length) return null;
  return (
    <div class="panel friend">
      <h2 class="h2">À faire avec quelqu’un</h2>
      <p class="note">Une seule séance d’échange avec un ami qui a Let’s Go (Pikachu de préférence) règle tout ça, sans passer par GO.</p>
      {evo.length > 0 && <>
        <span class="h4">Évolutions par échange · il te le renvoie évolué</span>
        <ul class="friend-list">
          {evo.map(k => {
            const from = D.EVOLUTIONS[k].from;
            const have = isKept(save, from) || spareCount(save, from) > 0;
            return (
              <li><button type="button" class="friend-item" onClick={() => openMon(k)}>
                <Art k={from} size={40} alt="" /><Icon name="trade" size={16} /><Art k={k} size={40} alt="" />
                <span><b>{nameOf(k)}</b><span class="note">{have ? `envoie ton ${nameOf(from)}${spareCount(save, from) ? ' (réserve)' : ''}` : `il te faut d’abord un ${nameOf(from)}`}</span></span>
              </button></li>
            );
          })}
        </ul>
      </>}
      {excl.length > 0 && <>
        <span class="h4">Exclusifs Let’s Go Pikachu · demande-les à l’ami</span>
        <ul class="friend-list">
          {excl.map(k => (
            <li><button type="button" class="friend-item" onClick={() => openMon(k)}>
              <Art k={k} size={40} alt="" /><span><b>{nameOf(k)}</b><span class="note">{D.GO_ONLY_REASON[k]}{plan.goTodo[k]?.count > 1 ? ` · ×${plan.goTodo[k].count}` : ''}</span></span>
            </button></li>
          ))}
        </ul>
      </>}
    </div>
  );
}
