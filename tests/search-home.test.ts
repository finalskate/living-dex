import { describe, expect, it } from 'vitest';
import { prepare, search, type SearchItem } from '../src/core/search';
import { homeStates, homeSummary, NATIONAL_KEYS, nationalBoxes } from '../src/core/home';
import { defaultSave, homeAdd, homeCycle, homeRemove, sendToHome } from '../src/core/save';
import { resolveTab } from '../src/voice/commands';

const item = (id: string, group: SearchItem['group'], title: string, keys: string[] = []): SearchItem => ({ id, group, title, keys, run: () => {} });

describe('recherche globale', () => {
  const items = prepare([
    item('mon:19', 'mon', 'Rattata', ['19', '019']),
    item('mon:20', 'mon', 'Rattatac', ['20', '020']),
    item('mon:25', 'mon', 'Pikachu', ['25', '025']),
    item('set:export', 'setting', 'Exporter la sauvegarde (JSON)', ['export', 'json']),
    item('nav:map', 'screen', 'Carte de Kanto', ['carte', 'plan']),
    item('log:1', 'log', 'Rattata capturé', ['capture', 'jeudi 27 novembre 2026', 'hier'])
  ]);
  const ids = (q: string) => search(items, q).flat.map(i => i.id);

  it('nom exact avant début de nom', () => { expect(ids('rattata').slice(0, 2)).toEqual(['mon:19', 'mon:20']); });
  it('numéro', () => { expect(ids('25')[0]).toBe('mon:25'); expect(ids('#025')[0]).toBe('mon:25'); });
  it('fautes de frappe', () => { expect(ids('pikachou')).toContain('mon:25'); expect(ids('ratata')).toContain('mon:19'); });
  it('accents, mots vides', () => { expect(ids('la carte')[0]).toBe('nav:map'); expect(ids('exporter')[0]).toBe('set:export'); });
  it('journal par date', () => { expect(ids('27 novembre')).toEqual(['log:1']); expect(ids('rattata hier')).toEqual(['log:1']); });
  it('rien', () => { expect(ids('zzzz')).toEqual([]); });
});

describe('HOME : 3 écarts', () => {
  it('états dérivés et saisie rapide', () => {
    const s = defaultSave();
    s.specimens = [];
    let st = homeStates(s);
    expect(st['25']).toBe('missing');
    // Gardé dans Let's Go → à transférer → transféré
    s.specimens.push({ id: 'a', form: '25', loc: 'lgpe', kept: true });
    expect(homeStates(s)['25']).toBe('transfer');
    sendToHome(s, ['25']);
    expect(homeStates(s)['25']).toBe('home');
    // Retiré des boîtes → enregistré mais absent
    homeRemove(s, '25');
    expect(homeStates(s)['25']).toBe('seen');
    // Pokémon d'un autre jeu, ajouté directement dans HOME
    homeAdd(s, '700');
    st = homeStates(s);
    expect(st['700']).toBe('home');
    expect(homeCycle(s, '700')).toBe('seen');
    expect(homeCycle(s, '700')).toBe('missing');
    expect(homeCycle(s, '700')).toBe('home');
    const sum = homeSummary(s);
    expect(sum.total).toBe(NATIONAL_KEYS.length);
    expect(sum.counts.home).toBe(1);
    expect(sum.counts.seen).toBe(1);
    expect(sum.registered).toBe(2);
  });
  it('boîtes nationales de 30', () => {
    const b = nationalBoxes();
    expect(b[0][0]).toBe('1');
    expect(b[0].length).toBe(30);
    expect(b.flat().length).toBe(NATIONAL_KEYS.length);
  });
  it('« les boîtes » = celles du jeu affiché', () => {
    expect(resolveTab('boxes', 'home')).toBe('hboxes');
    expect(resolveTab('hdex', 'lgpe')).toBe('dex');
    expect(resolveTab('transfers', 'lgpe')).toBe('transfers');
    expect(resolveTab('journal', 'home')).toBe('journal');
  });
});

describe('recherche : nom exact d’un écran', () => {
  it('« home » = le résumé HOME, même depuis Let’s Go', () => {
    const items = prepare([
      { id: 'nav:boxes', group: 'screen', title: 'Boîtes HOME de Let’s Go', keys: ['boites'], boost: 0.5, run: () => {} },
      { id: 'nav:home', group: 'screen', title: 'Pokémon HOME · Résumé', keys: ['home', 'resume'], run: () => {} }
    ]);
    expect(search(items, 'home').flat[0].id).toBe('nav:home');
  });
});

import { mergeEventFiles } from '../src/core/events';
describe('événements : fusion PC + en ligne', () => {
  it('chaque source vient du fichier où elle a été lue avec succès', () => {
    const ev = (id: string, source: string) => ({ id, kind: 'go', title: id, mons: [], games: [], start: null, end: null, region: 'global', link: '', source }) as any;
    const pc = { generated: '2026-11-27T10:00', sources: [{ id: 'serebii', name: 'S', ok: true, at: '2026-11-27T10:00' }, { id: 'leekduck', name: 'L', ok: true, at: '2026-11-27T10:00' }], events: [ev('s-new', 'serebii'), ev('g-old', 'leekduck')] };
    const web = { generated: '2026-11-28T05:00', sources: [{ id: 'serebii', name: 'S', ok: false, at: '2026-11-26T10:00' }, { id: 'leekduck', name: 'L', ok: true, at: '2026-11-28T05:00' }], events: [ev('s-old', 'serebii'), ev('g-new', 'leekduck')] };
    const m = mergeEventFiles([web, pc])!;
    expect(m.events.map(e => e.id).sort()).toEqual(['g-new', 's-new']);
    expect(m.generated).toBe('2026-11-28T05:00');
  });
});
