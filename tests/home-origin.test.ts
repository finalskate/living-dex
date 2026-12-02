/* Import HOME : le logo du jeu (fiche HOME) et les Pokédex de l'onglet « Jeux ». */
import { describe, expect, it } from 'vitest';
import { defaultSave } from '../src/core/save';
import { applyImport, parseHomeSource, parseImport, parseOriginMark, planImport } from '../src/core/importHome';
import { HOME_GAME_DEXES, caughtIn, homeDexProgress, homeGameProgress, sourceLabel } from '../src/core/home';

const fresh = () => { const s = defaultSave(); s.specimens = []; return s; };

describe('marque d’origine', () => {
  it('reconnaît les marques décrites dans la consigne', () => {
    expect(parseOriginMark('Pentagone')).toBe('6g');
    expect(parseOriginMark('Trèfle')).toBe('7g');
    expect(parseOriginMark('Game Boy')).toBe('vc');
    expect(parseOriginMark("Let's Go")).toBe('lgpe');
    expect(parseOriginMark('GO')).toBe('go');
    expect(parseOriginMark('Galar')).toBe('galar');
    expect(parseOriginMark('Sinnoh')).toBe('sinnoh');
    expect(parseOriginMark('Hisui')).toBe('hisui');
    expect(parseOriginMark('Paldea')).toBe('paldea');
    expect(parseOriginMark('Z-A')).toBe('za');
    expect(parseOriginMark('Aucune')).toBe('none');
    expect(parseOriginMark('un petit soleil')).toBe('other');
    expect(parseOriginMark('')).toBeNull();
  });

  it('les récompenses suivent la marque, l’onglet Jeux suit le logo', () => {
    const s = fresh();
    const csv = [
      "N° Dex,Pokémon,Jeu (logo),Marque d'origine,D.O.",
      '0004,Salamèche,Évoli,GO,Brendan',          // attrapé dans GO, passé par Let's Go
      '0810,Ouistempo,Écarlate,Galar,Brendan',     // attrapé dans Épée, passé par Écarlate
      '0813,Flambino,Bouclier,Galar,Brendan'
    ].join('\n');
    const p = parseImport(csv);
    applyImport(s, planImport(s, p));
    const [sala, ouis] = s.specimens.filter(x => x.loc === 'home');
    expect(sala.came).toBe('lgpe');
    expect(sala.mark).toBe('go');
    expect(caughtIn(s, sala)).toBe('go');
    expect(caughtIn(s, ouis)).toBe('swsh');
    const by = Object.fromEntries(homeGameProgress(s).map(g => [g.dex.id, g]));
    expect(by.lgpe.inHome).toBe(1);            // onglet Jeux : logo Évoli
    expect(by['swsh-galar'].inHome).toBe(1);   // Flambino seulement (Ouistempo a le logo Écarlate)
    // Récompense de Galar : les deux sont marqués Galar.
    expect(homeDexProgress(s, 'swsh', new Set(['810', '813']), undefined, true).done).toBe(2);
  });
});

describe('logo du jeu', () => {
  it('reconnaît les logos décrits dans la consigne', () => {
    expect(parseHomeSource('Pokémon Bank')).toEqual({ came: 'bank' });
    expect(parseHomeSource('Pokémon GO')).toEqual({ came: 'go' });
    expect(parseHomeSource('Pokémon HOME')).toEqual({ came: 'home' });
    expect(parseHomeSource('Évoli')).toEqual({ came: 'lgpe', ver: 'evoli' });
    expect(parseHomeSource("Let's Go Pikachu")).toEqual({ came: 'lgpe', ver: 'pikachu' });
    expect(parseHomeSource('Bouclier')).toEqual({ came: 'swsh', ver: 'bouclier' });
    expect(parseHomeSource('Épée')).toEqual({ came: 'swsh', ver: 'epee' });
    expect(parseHomeSource('Perle Scintillante')).toEqual({ came: 'bdsp', ver: 'perle' });
    expect(parseHomeSource('Légendes Arceus')).toEqual({ came: 'pla' });
    expect(parseHomeSource('Violet')).toEqual({ came: 'sv', ver: 'violet' });
    expect(parseHomeSource('Écarlate')).toEqual({ came: 'sv', ver: 'ecarlate' });
    expect(parseHomeSource('Légendes Z-A')).toEqual({ came: 'za' });
    expect(parseHomeSource('Rouge Feu')).toEqual({ came: 'frlg', ver: 'rouge-feu' });
    expect(parseHomeSource('logo rond inconnu')).toEqual({ came: 'other' });
    expect(parseHomeSource('')).toBeNull();
    expect(sourceLabel('swsh', 'bouclier')).toBe('Bouclier');
    expect(sourceLabel('bank')).toMatch(/Bank/);
  });

  it('compte un Pokédex de jeu avec les Pokémon venus de ce jeu seulement', () => {
    const s = fresh();
    const csv = [
      'N° Dex,Pokémon,Forme,Sexe,Niv.,Langue,Jeu (logo),D.O.,N° ID',
      '0001,Bulbizarre,,♂,1,FRA,Pokémon Bank,Brendan,37663',
      '0001,Bulbizarre,,♂,14,FRA,Pokémon HOME,HOME,210601',
      '0001,Bulbizarre,,♂,8,FRA,Pokémon GO,Brendan,763637',
      '0004,Salamèche,,♂,3,FRA,Évoli,Brendan,673096',
      '0810,Ouistempo,,♂,5,FRA,Bouclier,Brendan,1'
    ].join('\n');
    const p = parseImport(csv);
    expect(p.rows.map(r => r.came?.came)).toEqual(['bank', 'home', 'go', 'lgpe', 'swsh']);
    applyImport(s, planImport(s, p));
    expect(s.specimens.filter(x => x.loc === 'home').map(x => x.came)).toEqual(['bank', 'home', 'go', 'lgpe', 'swsh']);
    const by = Object.fromEntries(homeGameProgress(s).map(g => [g.dex.id, g]));
    expect(by.lgpe.inHome).toBe(1);        // Salamèche (Évoli) ; Bulbizarre ne vient pas de Let's Go
    expect(by.frlg.inHome).toBe(0);        // rien ne vient de Rouge Feu
    expect(by.go.inHome).toBe(1);          // Bulbizarre de GO
    expect(by['swsh-galar'].inHome).toBe(1);
    expect(by.lgpe.unknown).toBe(0);
    expect(HOME_GAME_DEXES).toHaveLength(14);
  });
});
