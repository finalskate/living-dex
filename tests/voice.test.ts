import { describe, expect, it } from 'vitest';
import { COMMANDS, interpret } from '../src/voice/commands';
import { bagCount, catchOne, defaultSave, isKept, setBag, type SaveData } from '../src/core/save';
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

describe('« machin a évolué »', () => {
  it('comprend les tournures', () => {
    const cases: [string, string | null, string | null][] = [
      ['Living Dex, Rattata a évolué', '19', null],
      ['Rattata à évolué', '19', null],
      ['mon Rattata vient d’évoluer', '19', null],
      ['Rattata a évolué en Rattatac', '19', '20'],
      ['Évoli a évolué en Aquali', '133', '134'],
      ['j’ai fait évoluer Salamèche en Dracaufeu', '4', '6'],
      ['évolution de Ptitard', '60', null],
      ['Rattata est devenu Rattatac', '19', '20']
    ];
    for (const [phrase, from, to] of cases) expect(understand(phrase), phrase).toMatchObject({ id: 'evolve', m: { from, to } });
    expect(understand('ajoute Rattata').id).toBe('add');
  });

  it('exécute : double d’abord, choix demandé pour Évoli, chaîne complète', () => {
    const save = defaultSave(); save.specimens = [];
    const api = { save, act: (f: (d: SaveData) => unknown) => f(save) } as any;
    const ctx = { api, undoLast: () => false, openHelp: () => {}, openSearch: () => {} };
    catchOne(save, '19'); catchOne(save, '19');
    expect(interpret('Rattata a évolué', ctx).reply).toBe('Rattata a évolué en Rattatac. Nouveau !');
    expect(isKept(save, '19')).toBe(true);
    expect(interpret('Évoli a évolué', ctx).reply).toContain('Aquali');
    expect(save.specimens.some(x => x.form === '134')).toBe(false);
    catchOne(save, '4');
    expect(interpret('j’ai fait évoluer Salamèche en Dracaufeu', ctx).reply).toContain('Il te manque de nouveau Salamèche');
    expect(save.specimens.filter(x => x.form === '6')).toHaveLength(1);
    expect(save.specimens.some(x => x.form === '4' || x.form === '5')).toBe(false);
    expect(save.log.filter(e => e.kind === 'evolve').map(e => e.form)).toEqual(['20', '5', '6']);
    // Seule la forme évoluée est dite : elle vient d'apparaître par évolution.
    expect(interpret('Rattatac a évolué', ctx).reply).toContain('Rattata a évolué en Rattatac');
  });

  it('une évolution par pierre dite à voix haute retire la pierre du sac', () => {
    const save = defaultSave(); save.specimens = [];
    const api = { save, act: (f: (d: SaveData) => unknown) => f(save) } as any;
    const ctx = { api, undoLast: () => false, openHelp: () => {}, openSearch: () => {} };
    catchOne(save, '133'); catchOne(save, '133');
    setBag(save, 'Pierre Eau', 2);
    expect(interpret('Évoli a évolué en Aquali', ctx).reply).toContain('Sac : −1 Pierre Eau');
    expect(bagCount(save, 'Pierre Eau')).toBe(1);
    expect(save.log.at(-1)).toMatchObject({ kind: 'evolve', form: '134', items: ['Pierre Eau'] });
    // Sac vide : l'évolution est notée quand même, et on le dit.
    catchOne(save, '133');
    setBag(save, 'Pierre Foudre', 0);
    expect(interpret('Évoli a évolué en Voltali', ctx).reply).toContain('Sac : pas de Pierre Foudre');
  });
});

/* Transcriptions RÉELLES de Whisper (journal du service vocal, 30/11/2026) : ce qu'il a écrit → ce qu'il fallait comprendre. */
describe('transcriptions réelles mal écrites', () => {
  const ctx = () => {
    const save = defaultSave(); save.specimens = [];
    const api = { save, act: (f: (d: SaveData) => unknown) => f(save) } as any;
    return { api, undoLast: () => false, openHelp: () => {}, openSearch: () => {} };
  };
  it('captures : le nom est retrouvé au son', () => {
    const cases: [string, string][] = [
      ['Un fantôme minus avec une Hyper Ball.', '92'], ['J’ai capturé un fantôme NUS avec une Hyper Ball.', '92'],
      ['J’attrape un oslet avec Hyper Ball.', '104'], ['J’ai attrapé un Oslay avec une Hyper Ball.', '104'],
      ['J’ai capturé un support effic niveau 13 avec une Super Ball.', '96'], ['Et j’ai capturé un SOPORIFIC NIVAW 15 avec une Super Ball.', '96'],
      ['Boosty Floir attrapé avec Super Ball.', '70'], ['Ajoute sac de noeuf en Honor Ball.', '114'], ['J’ai attrapé un X-langue.', '108'], ['Ajoute Kokia.', '90']
    ];
    for (const [raw, key] of cases) expect(understand(raw), raw).toMatchObject({ id: 'add', m: { key } });
  });
  it('évolutions : Nidoran sans précision, ordre inversé, Alola collé', () => {
    expect(understand('Nidoran masculin à évoluer.')).toMatchObject({ id: 'evolve', m: { from: '32' } });
    expect(understand('Nidorino évolué depuis Nidoran.')).toMatchObject({ id: 'evolve', m: { from: '32', to: '33' } });
    expect(understand('Toupiqueur Dalola a évolué.')).toMatchObject({ id: 'evolve', m: { from: '50-alola' } });
    expect(understand('Carapus a évolué en Carabaf.')).toMatchObject({ id: 'evolve', m: { from: '7', to: '8' } });
  });
  it('« … a évolué » mal compris ne devient jamais une capture', () => {
    expect(understand('À quoi qu’a évolué ?').id).not.toBe('add');
  });
  it('la phrase affichée porte les noms corrigés, et seulement eux', () => {
    expect(interpret('Boosty Floor, attrapé avec Hyper Ball.', ctx()).text).toBe('Boustiflor, attrapé avec Hyper Ball.');
    expect(interpret('Carapus a évolué en Carabaf.', ctx()).text).toBe('Carapuce a évolué en Carabaffe.');
    expect(interpret('Topicur Dalola a évolué.', ctx()).text).toBe("Taupiqueur d'Alola a évolué.");
    expect(interpret('Nidorino évolué depuis Nidoran.', ctx()).text).toBe('Nidorino évolué depuis Nidoran♂.');
    expect(interpret('bla bla bla', ctx()).text).toBe('bla bla bla');
  });
});
