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
    expect(understand('change de jeu Rouge Feu')).toMatchObject({ id: 'game', m: { value: 'soon:Rouge Feu' } });
    expect(understand('combo cassé')).toMatchObject({ id: 'combo', m: { n: 0 } });
    expect(understand('aide').id).toBe('help');
    expect(understand('il fait beau aujourd’hui').id).toBeNull();
  });
});
