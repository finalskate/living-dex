/* GoView — ce qu'il faut amener depuis Pokémon GO (via le Parc GO). */

import { nameOf, numLabel, dexNum } from '../home/forms';
import * as D from '../games/lgpe/data';
import { lg, lgId, catchOne, isKept, spareCount, inBoxMap } from '../core/save';
import { ALL_KEYS } from '../games/lgpe/engine';
import { useApp } from './ctx';
import { goHave, goHaveText, goSendable, leaveGo } from '../core/importGames';
import { Art, Icon, typeVars } from './bits';
import { GAME_BY_ID, versionName } from '../core/catalog';
import { G } from '../games/current';
import { needsFriend } from './text';

export function GoView() {
  const { plan, act, openMon, save, setUi } = useApp();
  if (G.D.game !== 'lgpe') return <FriendTrades />;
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
            <button type="button" class="btn btn-yellow" onClick={() => act(d => { leaveGo(d, k); const sp = catchOne(d, k, { kind: 'go' }); return `${nameOf(k)} reçu — ${sp.kept ? 'nouveau ✓' : 'en double'}`; })}>Reçu</button>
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
 * « À faire avec quelqu'un » : tout ce qu'une seule séance d'échange règle
 * d'un coup (évolutions par échange, exclusivités de l'autre version). L'ami
 * a en général les mêmes jeux ; sinon, sa Switch empruntée suffit (deux
 * consoles côte à côte). Évolution par échange = ÉCHANGE MIROIR : chacun
 * donne la même espèce, les deux évoluent (code communautaire si le jeu en a).
 * Exclusivités : si tu as une partie de l'autre version, elles viennent de là.
 */
function WithFriend() {
  const { save, openMon, plan } = useApp();
  const g = GAME_BY_ID.lgpe;
  const showAlola = lg(save).showAlola;
  const evo = ALL_KEYS.filter(k => D.EVOLUTIONS[k]?.how.trade && !isKept(save, k) && (showAlola || !k.endsWith('-alola')));
  const excl = Object.keys(D.GO_ONLY_REASON).filter(k => /Pikachu/.test(D.GO_ONLY_REASON[k]) && !isKept(save, k) && (showAlola || !k.endsWith('-alola')));
  if (!evo.length && !excl.length) return null;
  const playingPika = save.slots.find(x => x.id === lgId(save))?.version === 'pikachu';
  const pika = playingPika ? undefined : save.slots.find(x => x.game === 'lgpe' && x.version === 'pikachu' && !x.archived);
  const code = (from: string) => g.trade.mirror ? `code ${g.trade.mirror(dexNum(from))}` : null;
  return (
    <div class="panel friend">
      <h2 class="h2">À faire avec quelqu’un</h2>
      <p class="note">Ton ami a sûrement Let’s Go : une seule séance d’échange règle tout ça, sans passer par GO. Sinon, emprunte sa Switch (deux consoles côte à côte).</p>
      {evo.length > 0 && <>
        <span class="h4">Évolutions par échange · échange miroir</span>
        <p class="note">Vous échangez chacun la même espèce : les deux évoluent, et vous gardez chacun le vôtre évolué. {g.trade.note}</p>
        <ul class="friend-list">
          {evo.map(k => {
            const from = D.EVOLUTIONS[k].from;
            const spare = spareCount(save, from);
            const have = isKept(save, from) || spare > 0;
            const c = code(from);
            return (
              <li><button type="button" class="friend-item" onClick={() => openMon(k)}>
                <Art k={from} size={40} alt="" /><Icon name="trade" size={16} /><Art k={k} size={40} alt="" />
                <span><b>{nameOf(k)}</b><span class="note">{have ? `${nameOf(from)} contre ${nameOf(from)}${spare ? ' (ton double)' : ''}` : `il te faut d’abord un ${nameOf(from)}`}{c ? ` · ${c}` : ''}</span></span>
              </button></li>
            );
          })}
        </ul>
      </>}
      {excl.length > 0 && <>
        <span class="h4">{playingPika ? 'Exclusifs Pikachu · à attraper dans cette partie' : pika ? `Exclusifs Pikachu · dans ta partie « ${pika.label} »` : 'Exclusifs Let’s Go Pikachu · demande-les à l’ami'}</span>
        {pika && <p class="note">Attrape-les dans ta partie Pikachu, puis échange-les entre tes deux parties (deux consoles : Let’s Go → HOME est sans retour, HOME ne peut pas servir de relais).</p>}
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

/**
 * Rouge Feu / Vert Feuille (et les jeux sans Pokémon GO) : tout ce qui se
 * fait avec quelqu'un, en échange local (deux consoles côte à côte) :
 * évolutions par échange (aller-retour ou miroir), exclusivités de l'autre
 * version et starters non choisis (de l'ami, ou de ta partie de l'autre
 * version), cas particuliers. HOME est sans retour : il ne sert pas de relais.
 */
function FriendTrades() {
  const { plan, act, openMon, save } = useApp();
  const game = G.D.game as keyof typeof GAME_BY_ID;
  const cat = GAME_BY_ID[game];
  const evo = plan.rows.filter(r => !r.owned && needsFriend(r));
  const recv = Object.entries(plan.goTodo).sort((a, b) => dexNum(a[0]) - dexNum(b[0]));
  const mine = save.slots.find(x => x.game === game && x.version !== G.version && !x.archived);
  const box = inBoxMap(save);
  return (
    <div class="go-view">
      <div class="panel">
        <h1 class="h1">Échanges · {G.D.title}</h1>
        <div class="banner banner-info">
          <Icon name="warn" />
          <span>Échange <b>local sans fil</b> uniquement : deux consoles côte à côte, au 1er étage d’un Centre Pokémon (Club Sans Fil ou salle Union). {cat?.name} → HOME est <b>sans retour</b> : HOME ne peut pas servir de relais entre deux parties.</span>
        </div>
        <p class="note">{evo.length} évolution{evo.length > 1 ? 's' : ''} par échange · {plan.stats.goCount} Pokémon à recevoir{mine ? ` · ta partie ${versionName(game, mine.version)} « ${mine.label} » peut fournir ses exclusivités` : ''}.</p>
      </div>
      {evo.length > 0 && (
        <div class="panel friend">
          <h2 class="h2">Évolutions par échange</h2>
          <p class="note">Aller-retour : tu envoies le Pokémon, il évolue chez l’ami, l’ami te le renvoie. Ou échange miroir : chacun donne la même espèce et les deux évoluent.</p>
          <ul class="friend-list">
            {evo.map(r => {
              const st = r.plan!.steps.find(x => x.type === 'evolution' && x.how.trade)!;
              const have = !!box[st.from];
              return (
                <li><button type="button" class="friend-item" onClick={() => openMon(r.key)}>
                  <Art k={st.from} size={40} alt="" /><Icon name="trade" size={16} /><Art k={r.key} size={40} alt="" />
                  <span><b>{nameOf(r.key)}</b><span class="note">{have ? `ton ${nameOf(st.from)} est prêt` : `il te faut d’abord un ${nameOf(st.from)}`}</span></span>
                </button></li>
              );
            })}
          </ul>
        </div>
      )}
      <span class="eyebrow go-eyebrow">À recevoir {mine ? `(de ta partie ${versionName(game, mine.version)} ou d’un ami)` : 'd’un ami'}</span>
      <div class="go-list">
        {recv.map(([k, g]) => (
          <div class="target" style={typeVars(k)}>
            <button type="button" class="target-sprite" onClick={() => openMon(k)} aria-label={`Fiche de ${nameOf(k)}`}><Art k={k} size={56} /></button>
            <div class="target-body">
              <div class="target-name"><span class="num">{numLabel(k)}</span><span class="name">{nameOf(k)}</span>{g.count > 1 && <span class="count">×{g.count}</span>}</div>
              <span class="why wrap">{G.D.AWAY_REASON[k] || G.D.away.reason}{g.for.some(f => f !== k) ? ` · pour ${Array.from(new Set(g.for)).map(nameOf).join(', ')}` : ''}</span>
            </div>
            <button type="button" class="btn btn-yellow" onClick={() => act(d => { const sp = catchOne(d, k, { kind: 'go' }); return `${nameOf(k)} reçu — ${sp.kept ? 'nouveau ✓' : 'en double'}`; })}>Reçu</button>
          </div>
        ))}
        {plan.specialTodo.map(s => (
          <div class="target" style={typeVars(s.key)}>
            <span class="target-sprite"><Art k={s.key} size={56} /></span>
            <div class="target-body"><span class="name">{nameOf(s.key)}</span><span class="why wrap">{s.text}</span></div>
          </div>
        ))}
        {!recv.length && !plan.specialTodo.length && <p class="empty">Rien à recevoir d’un ami.</p>}
      </div>
    </div>
  );
}
