/* ==========================================================================
 * Report — « Signaler une erreur » dans les données d'une zone
 * --------------------------------------------------------------------------
 * Les données de zones sont écrites à la main : si le jeu dit autre chose,
 * on le note ici (zone, Pokémon, quoi, détail). Le signalement est gardé
 * dans la sauvegarde (il suit la synchro et l'export) et peut, au choix,
 * ouvrir une « issue » GitHub déjà remplie pour qu'on corrige la donnée.
 * Liste et suivi : Réglages → Erreurs signalées.
 * ========================================================================== */

import { useState } from 'preact/hooks';
import { nameOf, type FormKey } from '../home/forms';
import { G, hasKit, kitFor } from '../games/current';
import { GAME_BY_ID } from '../core/catalog';
import { newId, type Report, type ReportKind } from '../core/save';
import { useApp } from './ctx';
import { Icon } from './bits';

export const REPORT_KIND: Record<ReportKind, string> = {
  absent: 'Ce Pokémon n’est pas ici',
  missing: 'Il manque un Pokémon',
  rate: 'Taux ou mode faux (sol, eau, ciel…)',
  access: 'Accès ou condition faux',
  other: 'Autre'
};

const REPO = 'https://github.com/finalskate/living-dex/issues/new';

/** Lien d'une issue GitHub pré-remplie (aucune donnée personnelle). */
export function issueUrl(r: Report): string {
  const zone = (hasKit(r.game) ? kitFor(r.game).E.ZONE_BY_ID[r.zone]?.name : '') || r.zone;
  const title = `[Données ${GAME_BY_ID[r.game]?.short || r.game}] ${zone}${r.form ? ` · ${nameOf(r.form)}` : ''} : ${REPORT_KIND[r.kind]}`;
  const body = [
    `**Zone** : ${zone} (\`${r.zone}\`)`,
    r.form ? `**Pokémon** : ${nameOf(r.form)} (\`${r.form}\`)` : '',
    `**Problème** : ${REPORT_KIND[r.kind]}`,
    '', r.text || '(pas de détail)', '',
    `_Signalé depuis l'appli le ${new Date(r.at).toLocaleDateString('fr-FR')}._`
  ].filter((l, i) => l || i > 2).join('\n');
  return `${REPO}?title=${encodeURIComponent(title)}&body=${encodeURIComponent(body)}&labels=donnees`;
}

export function ReportButton({ zone, form, label = 'Signaler une erreur' }: { zone: string; form?: FormKey; label?: string }) {
  const { save } = useApp();
  const [open, setOpen] = useState(false);
  const n = (save.reports || []).filter(r => r.zone === zone && r.status === 'open').length;
  return <>
    <button type="button" class="btn btn-ghost btn-sm report-btn" onClick={() => setOpen(true)}>
      <Icon name="warn" size={16} /> {label}{n > 0 && <span class="pill-n">{n}</span>}
    </button>
    {open && <ReportSheet zone={zone} form={form} onClose={() => setOpen(false)} />}
  </>;
}

function ReportSheet({ zone, form, onClose }: { zone: string; form?: FormKey; onClose: () => void }) {
  const { act } = useApp();
  const { ALL_KEYS, encounterKey } = G.E;
  const z = G.E.ZONE_BY_ID[zone];
  const mons = [...new Set(z.enc.map(e => encounterKey(e[0])).filter(Boolean) as FormKey[])];
  const [kind, setKind] = useState<ReportKind>(form ? 'absent' : 'missing');
  const [mon, setMon] = useState<FormKey | ''>(form || '');
  const [text, setText] = useState('');
  const build = (): Report => ({ id: newId(), at: new Date().toISOString(), game: G.game, zone, ...(mon && { form: mon }), kind, text: text.trim(), status: 'open' });
  const keep = (alsoGithub: boolean) => {
    const r = build();
    if (alsoGithub) window.open(issueUrl(r), '_blank', 'noopener');
    act(d => { (d.reports ||= []).push(alsoGithub ? { ...r, status: 'sent' } : r); }, alsoGithub ? 'Signalement noté, GitHub ouvert' : 'Signalement noté (Réglages → Erreurs signalées)');
    onClose();
  };
  return (
    <div class="sheet-backdrop" onClick={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div class="sheet" role="dialog" aria-label="Signaler une erreur">
        <div class="sheet-head"><span class="h2">Signaler une erreur · {z.name}</span>
          <button type="button" class="icon-btn" onClick={onClose} aria-label="Fermer"><Icon name="close" /></button></div>
        <span class="eyebrow">Qu’est-ce qui ne va pas ?</span>
        <div class="chips">
          {(Object.keys(REPORT_KIND) as ReportKind[]).map(k => (
            <button type="button" class={'chip' + (kind === k ? ' chip-on' : '')} aria-pressed={kind === k} onClick={() => setKind(k)}>{REPORT_KIND[k]}</button>
          ))}
        </div>
        <label class="field">
          <span class="eyebrow">Pokémon concerné</span>
          <select class="input" value={mon} onChange={e => setMon((e.target as HTMLSelectElement).value)}>
            <option value="">— aucun en particulier —</option>
            {(kind === 'missing' ? ALL_KEYS.filter(k => !mons.includes(k)) : mons).map(k => <option value={k}>{nameOf(k)}</option>)}
          </select>
        </label>
        <label class="field">
          <span class="eyebrow">Détail (ce que tu vois dans le jeu)</span>
          <textarea class="import-text" rows={3} value={text} placeholder={kind === 'missing' ? 'Ex. : Magicarpe pêché à la Canne' : kind === 'rate' ? 'Ex. : apparaît seulement dans les hautes herbes, très rare' : 'Ex. : …'}
            onInput={e => setText((e.target as HTMLTextAreaElement).value)} />
        </label>
        <p class="note">Gardé dans ta sauvegarde (il suit la synchro). « Envoyer sur GitHub » ouvre une fiche déjà remplie sur le dépôt de l’appli : rien d’autre n’est envoyé, et tu valides toi-même sur GitHub.</p>
        <div class="sheet-foot">
          <button type="button" class="btn btn-ghost" onClick={() => keep(false)}>Noter seulement</button>
          <button type="button" class="btn btn-yellow" onClick={() => keep(true)}><Icon name="link" size={18} /> Envoyer sur GitHub</button>
        </div>
      </div>
    </div>
  );
}

/** Réglages : les signalements, avec leur suivi. */
export function ReportList() {
  const { save, act, openZone } = useApp();
  const list = [...(save.reports || [])].sort((a, b) => b.at.localeCompare(a.at));
  if (!list.length) return <p class="note">Aucun pour l’instant. Sur la carte, la fiche d’une zone a un bouton « Signaler une erreur ».</p>;
  const set = (id: string, status: Report['status'] | null, msg: string) => act(d => {
    d.reports = (d.reports || []).flatMap(r => r.id !== id ? [r] : status ? [{ ...r, status }] : []);
  }, msg);
  return (
    <ul class="report-list">
      {list.map(r => (
        <li class={'report-item st-' + r.status}>
          <span class="report-text">
            <b>{(hasKit(r.game) ? kitFor(r.game).E.ZONE_BY_ID[r.zone]?.name : '') || r.zone}{r.form ? ` · ${nameOf(r.form)}` : ''}</b>
            <span class="note">{REPORT_KIND[r.kind]}{r.text ? ` — ${r.text}` : ''}</span>
            <span class="note">{new Date(r.at).toLocaleDateString('fr-FR')} · {r.status === 'open' ? 'à envoyer' : r.status === 'sent' ? 'envoyé sur GitHub' : 'corrigé ✓'}</span>
          </span>
          <span class="chips">
            <button type="button" class="btn btn-ghost btn-sm" onClick={() => openZone(r.zone)}>Zone</button>
            {r.status === 'open' && <button type="button" class="btn btn-ghost btn-sm" onClick={() => { window.open(issueUrl(r), '_blank', 'noopener'); set(r.id, 'sent', 'GitHub ouvert'); }}>GitHub</button>}
            {r.status !== 'fixed' && <button type="button" class="btn btn-ghost btn-sm" onClick={() => set(r.id, 'fixed', 'Marqué corrigé')}>Corrigé</button>}
            <button type="button" class="btn btn-ghost btn-sm" onClick={() => set(r.id, null, 'Signalement supprimé')} aria-label="Supprimer"><Icon name="close" size={14} /></button>
          </span>
        </li>
      ))}
    </ul>
  );
}
