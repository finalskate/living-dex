/* ==========================================================================
 * Story — « Toute l'histoire » : étapes à cocher, choix uniques, cadeaux reçus.
 * C'est la progression de la partie (pas un réglage) : ouverte depuis
 * « Ma partie », le Bilan, la recherche (Ctrl+K) et la voix.
 * ========================================================================== */

import { nameOf, type FormKey } from '../home/forms';
import { G } from '../games/current';
import { lg, setMilestone } from '../core/save';
import { useApp } from './ctx';
import { Icon } from './bits';
import { MissionsButton } from './Missions';
import { WispsButton } from './Wisps';

/** Libellés et conseils des choix connus (Kanto) ; les autres sont nommés par leur lieu. */
const CHOICE_TEXT: Record<string, { label: string; note?: (lgpe: boolean) => string }> = {
  starter: { label: 'Starter', note: () => 'Les deux autres : avec un ami (ou ta sauvegarde de l’autre version), puis des œufs à la Pension pour leurs évolutions.' },
  'fossile-ms': {
    label: 'Fossile pris au Mont Sélénite',
    note: lgpe => lgpe ? 'L’autre fossile, et le 2e de chaque pour Amonistar / Kabutops, viennent de la Caverne Azurée (point scintillant renouvelé chaque jour, après la Ligue).'
      : 'Le 2e de chaque pour Amonistar / Kabutops : un œuf à la Pension de l’Île 4. L’autre fossile : avec un ami.'
  },
  dojo: {
    label: 'Dojo de Safrania',
    note: lgpe => lgpe ? 'Celui que tu ne prends pas : apparition rare sur la Route Victoire (Kicklee au 1er étage, Tygnon au 2e).'
      : 'Celui que tu ne prends pas : un œuf (Debugant) à la Pension de l’Île 4, qui évolue au niv. 20 selon son Attaque et sa Défense.'
  }
};

/** Groupes « un seul au choix » du jeu, avec leurs membres. */
function choiceGroups() {
  const groups = new Map<string, { keys: FormKey[]; zone: string }>();
  G.E.ALL_KEYS.forEach(k => G.E.SOURCES[k].forEach(s => {
    if (s.mode !== 'cadeau' || !s.group) return;
    const g = groups.get(s.group) || { keys: [], zone: s.zoneName };
    if (!g.keys.includes(k)) g.keys.push(k);
    groups.set(s.group, g);
  }));
  return [...groups.entries()].filter(([, g]) => g.keys.length > 1);
}

export function StorySheet({ onClose }: { onClose: () => void }) {
  const { save, act, plan } = useApp();
  const g = lg(save);
  const lgpe = G.D.game === 'lgpe';
  const done = G.D.MILESTONES.filter(m => m.id === 'depart' || plan.done.has(m.id)).length;

  const gifts: { key: string; giftId: string; zone: string; note: string }[] = [];
  G.E.ALL_KEYS.forEach(k => G.E.SOURCES[k].filter(s => s.mode === 'cadeau').forEach(s => {
    if (!gifts.some(x => x.giftId === s.giftId && x.key === k)) gifts.push({ key: k, giftId: s.giftId!, zone: s.zoneName, note: s.note });
  }));
  const choices = choiceGroups();

  return (
    <div class="sheet-backdrop" onClick={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div class="sheet sheet-wide story" role="dialog" aria-label="Toute l’histoire">
        <div class="sheet-head">
          <span class="h2">Toute l’histoire · {G.D.title}</span>
          <button type="button" class="icon-btn" onClick={onClose} aria-label="Fermer"><Icon name="close" /></button>
        </div>

        <section id="story-jalons" class="story-part">
          <span class="eyebrow">Étapes · {done} / {G.D.MILESTONES.length}</span>
          <p class="note">Coche au fur et à mesure : les zones, cadeaux et captures se débloquent dans le plan.</p>
          <MissionsButton />
          <WispsButton />
          <div class="checklist">
            {G.D.MILESTONES.map(m => (
              <label class="check-row" data-ms={m.id}>
                <input type="checkbox" checked={m.id === 'depart' || plan.done.has(m.id)} disabled={m.id === 'depart'}
                  onChange={e => { const on = (e.target as HTMLInputElement).checked; act(d => { setMilestone(d, m.id, on, m.label); }, on ? `Étape faite : ${m.label}` : `Étape décochée : ${m.label}`); }} />
                <span><b>{m.label}</b>{m.hint && <span class="note"> — {m.hint}</span>}</span>
              </label>
            ))}
          </div>
        </section>

        {choices.length > 0 && (
          <section id="story-choix" class="story-part">
            <span class="eyebrow">Choix uniques</span>
            {choices.map(([grp, c]) => {
              const t = CHOICE_TEXT[grp];
              return <>
                <div class="field"><span>{t?.label || `Au choix · ${c.zone}`}</span>
                  <select value={g.choices[grp] || ''} onChange={e => {
                    const v = (e.target as HTMLSelectElement).value;
                    act(d => { if (v) lg(d).choices[grp] = v; else delete lg(d).choices[grp]; });
                  }}>
                    <option value="">Pas encore choisi</option>
                    {c.keys.map(k => <option value={k}>{nameOf(k)}</option>)}
                  </select>
                </div>
                {t?.note && <p class="note">{t.note(lgpe)}</p>}
              </>;
            })}
          </section>
        )}

        {gifts.length > 0 && (
          <section id="story-cadeaux" class="story-part">
            <span class="eyebrow">Cadeaux reçus</span>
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
          </section>
        )}
      </div>
    </div>
  );
}
