/* GoView — ce qu'il faut amener depuis Pokémon GO (via le Parc GO). */

import { nameOf, numLabel, dexNum } from '../home/forms';
import * as D from '../games/lgpe/data';
import { catchOne } from '../core/save';
import { useApp } from './ctx';
import { Art, Icon, typeVars } from './bits';

export function GoView() {
  const { plan, act, openMon } = useApp();
  const items = Object.entries(plan.goTodo).sort((a, b) => dexNum(a[0]) - dexNum(b[0]));
  return (
    <div class="go-view">
      <div class="panel">
        <h1 class="h1">Pokémon GO</h1>
        <div class="banner banner-info">
          <Icon name="warn" />
          <span>Passe <b>toujours par le Parc GO de Parmanie</b>, jamais par GO → HOME : un Pokémon arrivé dans HOME depuis GO ne peut plus entrer dans Let’s Go. Pour les évolutions par échange (Alakazam, Mackogneur, Grolem, Ectoplasma), amène directement la forme évoluée.</span>
        </div>
        <p class="note">{plan.stats.goCount} Pokémon à amener. Quand tu l’as attrapé dans le Parc GO, appuie sur « Reçu ».</p>
      </div>
      <div class="go-list">
        {items.map(([k, g]) => (
          <div class="target" style={typeVars(k)}>
            <button type="button" class="target-sprite" onClick={() => openMon(k)} aria-label={`Fiche de ${nameOf(k)}`}><Art k={k} size={56} /></button>
            <div class="target-body">
              <div class="target-name"><span class="num">{numLabel(k)}</span><span class="name">{nameOf(k)}</span>{g.count > 1 && <span class="count">×{g.count}</span>}</div>
              <span class="why wrap">{D.GO_ONLY_REASON[k] || 'Pas faisable en solo dans Let’s Go'}{g.for.some(f => f !== k) ? ` · pour ${Array.from(new Set(g.for)).map(nameOf).join(', ')}` : ''}</span>
            </div>
            <button type="button" class="btn btn-yellow" onClick={() => act(d => { const sp = catchOne(d, k, { kind: 'go' }); return `${nameOf(k)} reçu — ${sp.kept ? 'gardé ✓' : 'en réserve'}`; })}>Reçu</button>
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
