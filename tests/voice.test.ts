import { describe, expect, it } from 'vitest';
import { COMMANDS } from '../src/voice/commands';
import { norm, stripWake } from '../src/voice/parse';

/** Quelle commande reconnaît la phrase, et avec quoi. */
function understand(raw: string) {
  const t = stripWake(norm(raw));
  for (const c of COMMANDS) { const m = c.match(t); if (m) return { id: c.id, m }; }
  return { id: null, m: null };
}

describe('commandes vocales', () => {
  it('ajoute un Pokémon, avec shiny et Ball', () => {
    expect(understand('Living Dex, ajoute Rattata.')).toMatchObject({ id: 'add', m: { key: '19', n: 1, shiny: false, ball: null } });
    expect(understand('Living Dex ajoute Rattata shiny en Super Ball')).toMatchObject({ id: 'add', m: { key: '19', shiny: true, ball: 'super' } });
    expect(understand('ajoute trois Roucool')).toMatchObject({ id: 'add', m: { key: '16', n: 3 } });
    expect(understand('ajoute un Goupix d’Alola avec une Hyper Ball')).toMatchObject({ id: 'add', m: { key: '37-alola', n: 1, ball: 'hyper' } });
  });
  it('tolère les fautes de transcription', () => {
    expect(understand('Livingdex, ajoute Ratata')).toMatchObject({ id: 'add', m: { key: '19' } });
    expect(understand('ajoute Nidoran femelle')).toMatchObject({ id: 'add', m: { key: '29' } });
    expect(understand('ajoute Mister Mime')).toMatchObject({ id: 'add', m: { key: '122' } });
    expect(understand('ajoute Noeunoeuf pas shiny')).toMatchObject({ id: 'add', m: { key: '102', shiny: false } });
  });
  it('autres commandes', () => {
    expect(understand('Living Dex, annule').id).toBe('undo');
    expect(understand('c’était un shiny').id).toBe('shiny-last');
    expect(understand('je suis sur la route douze')).toMatchObject({ id: 'zone', m: { value: 'route-12' } });
    expect(understand('je suis à Carmin sur Mer')).toMatchObject({ id: 'zone', m: { value: 'carmin' } });
    expect(understand('ouvre la carte')).toMatchObject({ id: 'tab', m: { value: 'map' } });
    expect(understand('change de jeu Rouge Feu')).toMatchObject({ id: 'game', m: { value: 'frlg' } });
    expect(understand('change de jeu Épée')).toMatchObject({ id: 'game', m: { value: 'swsh' } });
    expect(understand('change de jeu Écarlate')).toMatchObject({ id: 'game', m: { value: 'sv' } });
    expect(understand('change de jeu Arceus')).toMatchObject({ id: 'game', m: { value: 'pla' } });
    expect(understand('passe sur HOME')).toMatchObject({ id: 'game', m: { value: 'home' } });
    expect(understand('combo cassé')).toMatchObject({ id: 'combo', m: { n: 0 } });
    expect(understand('aide').id).toBe('help');
    expect(understand('il fait beau aujourd’hui').id).toBeNull();
  });
});

describe('navigation en langage naturel', () => {
  const nav = (raw: string) => understand(raw);
  it('écrans', () => {
    const cases: [string, string][] = [
      ['Living Dex, va à la carte', 'map'], ['montre-moi la carte', 'map'], ['aller à la carte', 'map'], ['la carte', 'map'],
      ['allons dans les paramètres', 'settings'], ['ouvre les réglages', 'settings'], ['affiche-moi les options', 'settings'],
      ['va au Pokédex', 'dex'], ['je veux voir le journal', 'journal'], ['emmène-moi à la frise', 'journal'],
      ['retourne à l’accueil', 'session'], ['passe à la carte', 'map'], ['ouvre l’onglet boîtes', 'boxes'],
      ['montre-moi les transferts', 'transfers'], ['est-ce que tu peux ouvrir la carte s’il te plaît', 'map'], ['réglages', 'settings']
    ];
    for (const [phrase, tab] of cases) expect(nav(phrase), phrase).toMatchObject({ id: 'tab', m: { kind: 'nav', value: tab } });
  });
  it('fiche d’un Pokémon, zone sur la carte', () => {
    expect(nav('montre-moi Rattata')).toMatchObject({ id: 'tab', m: { kind: 'mon', value: '19' } });
    expect(nav('affiche Goupix d’Alola')).toMatchObject({ id: 'tab', m: { kind: 'mon', value: '37-alola' } });
    expect(nav('montre Azuria sur la carte')).toMatchObject({ id: 'tab', m: { kind: 'zone', value: 'azuria' } });
  });
  it('« je suis à » reste « Tu es ici », « Rattata » seul reste « ajoute »', () => {
    expect(nav('je vais à Azuria').id).toBe('zone');
    expect(nav('Rattata').id).toBe('add');
  });
  it('recherche et choix d’un résultat', () => {
    expect(nav('Living Dex, recherche Rattata shiny')).toMatchObject({ id: 'search', m: { q: 'rattata shiny' } });
    expect(nav('cherche export')).toMatchObject({ id: 'search', m: { q: 'export' } });
    expect(nav('le deuxième')).toMatchObject({ id: 'pick', m: { n: 2 } });
    expect(nav('ouvre le premier')).toMatchObject({ id: 'pick', m: { n: 1 } });
  });
});
