import { describe, expect, it } from 'vitest';
import { applyImport, matchMon, parseCsv, parseImport, planImport } from '../src/core/importHome';
import { defaultSave, keptOf } from '../src/core/save';
import { homeStates } from '../src/core/home';
import { DEX_BY_ID, dexProgress } from '../src/core/dexes';

const fresh = () => { const s = defaultSave(); s.specimens = []; return s; };

/** Exemple au format d'un essai Gemini (vidéo HOME, ordre du Pokédex), anonymisé. */
const SAMPLE = `N° Dex,Pokémon,Sexe,Niv.,Langue,D.O.,N° ID,Talent,Nature,PV / Atq / Déf / Atq. Spé / Déf. Spé / Vit,Attaques,Provenance / Date / Lieu,"Spécificités (Marque, Shiny, Ball, etc.)"
0001,Bulbizarre,♂,6,FRA,Sacha,111111,Engrais,Malpoli,22 / 12 / 12 / 14 / 15 / 9,"Charge, Rugissement, Fouet Lianes",Pokémon GO (marque),Poké Ball
0001,Bulbizarre,♂,8,FRA,Sacha,222222,Engrais,Relax,26 / 15 / 15 / 17 / 17 / 10,"Charge, Rugissement, Fouet Lianes",Pokémon GO (marque),"Chromatique (Shiny), Poké Ball, Favori"
0003,Florizarre,♀,35,FRA,Sacha,333333,Engrais,Pressé,106 / 68 / 56 / 84 / 78 / 78,"Poudre Dodo, Poudre Toxik, Danse Fleurs, Tranch'Herbe",Banque Pokémon (marque),"Poké Ball, 1 marque noire (Pentagone)"
0004,Salamèche (Charmander),♂,1,ENG,Régis,555555,Brasier,Rigide,12 / 6 / 6 / 5 / 6 / 6,"Griffe, Rugissement, Riposte, Danse Draco",Kalos — Route 7 (31/07/2014),"Poké Ball, 1 marque noire (Pentagone), « Il est un peu vaniteux. »"
0006,Dracaufeu,♂,49,FRA,Sacha,444444,Brasier,Malpoli,142 / 109 / 91 / 122 / 107 / 96,"Lame d'Air, Crocs Feu, Lance-Flammes, Draco-Souffle",Paldea — Zone Est n° 1 (04/12/2022),"Téracristal Feu, Hyper Ball, « Il aime se démener. »"
0007,Carapuce,♂,14,FRA,HOME,210601,Torrent,Modeste,40 / 19 / 21 / 25 / 27 / 27,"Pistolet à O, Repli, Tour Rapide, Morsure",Pokémon HOME — Force du destin (10/07/2021),"Facteur Gigamax, Poké Ball, « Il adore manger. »"
0011,Chrysacier,♀,7,FRA,Sacha,333333,Mue,Pressé,18 / 7 / 8 / 7 / 7 / 7,Armure,Kalos — Forêt de Neuvartault (28/09/2016),"Poké Ball, 1 marque noire (Pentagone), « Il est très astucieux. »"`;

describe('CSV', () => {
  it('guillemets, virgules dans les cellules, bloc ``` collé', () => {
    const t = parseCsv('```csv\na,b\n"x, y",2\n```');
    expect(t).toEqual([['a', 'b'], ['x, y', '2']]);
  });
  it('points-virgules et tableau Markdown', () => {
    expect(parseCsv('N°;Pokémon\n1;Bulbizarre')).toEqual([['N°', 'Pokémon'], ['1', 'Bulbizarre']]);
  });
});

describe('reconnaissance', () => {
  it('nom FR, nom anglais entre parenthèses, formes régionales', () => {
    expect(matchMon('Salamèche (Charmander)', '0004')).toEqual({ key: '4', status: 'ok', why: undefined });
    expect(matchMon("Taupiqueur d'Alola", '0050').key).toBe('50-alola');
    expect(matchMon('Taupiqueur', '0050', "d'Alola").key).toBe('50-alola');
    expect(matchMon('Miaouss de Galar', '52').key).toBe('52-galar');
    expect(matchMon('Galarian Meowth', '52').key).toBe('52-galar');
    expect(matchMon('Tauros', '128', 'de Paldea Race Aquatique').key).toBe('128-paldea-aqua');
    expect(matchMon('Nidoran♀', '29')).toMatchObject({ key: '29', status: 'ok' });
    expect(matchMon('Nidoran♂', '0032')).toMatchObject({ key: '32', status: 'ok' });
    expect(matchMon('Nidoran', '32')).toMatchObject({ key: '32', status: 'ok' });
    expect(matchMon('Nidoran mâle', '')).toMatchObject({ key: '32', status: 'ok' });
    expect(matchMon('Nidoran♂', '29').status).toBe('name');
  });
  it('désaccord nom / numéro : signalé, on garde le nom', () => {
    const m = matchMon('Carapuce', '0008');
    expect(m.key).toBe('7');
    expect(m.status).toBe('name');
  });
  it('petite faute de lecture', () => {
    expect(matchMon('Bulbizare', '1')).toMatchObject({ key: '1', status: 'fuzzy' });
  });
  it('nom illisible : on suit le numéro', () => {
    expect(matchMon('???', '25')).toMatchObject({ key: '25', status: 'num' });
  });
});

describe('import des boîtes', () => {
  it('lit le tableau de Gemini : shiny, Ball, Gigamax, favori, détails', () => {
    const p = parseImport(SAMPLE);
    expect(p.kind).toBe('boxes');
    expect(p.unknownColumns).toEqual([]);
    expect(p.rows).toHaveLength(7);
    expect(p.rows.every(r => r.match.status === 'ok')).toBe(true);
    expect(p.rows.map(r => r.shiny)).toEqual([false, true, false, false, false, false, false]);
    expect(p.rows[1].info.fav).toBe(true);
    expect(p.rows[4].ball).toBe('hyper');
    expect(p.rows[5].info.gmax).toBe(true);
    expect(p.rows[3].info).toMatchObject({ lang: 'ENG', ot: 'Régis', lvl: 1, nature: 'Rigide' });
  });
  it('applique : un gardé par forme (le shiny de préférence), le reste en double ; réimport sans doublon', () => {
    const s = fresh();
    const plan = planImport(s, parseImport(SAMPLE));
    expect(plan.range).toEqual([1, 11]);
    expect(plan.newForms.sort()).toEqual(['1', '11', '3', '4', '6', '7']);
    applyImport(s, plan);
    expect(s.specimens).toHaveLength(7);
    expect(keptOf(s, '1', null)!.shiny).toBe(true);
    expect(s.specimens.filter(x => x.form === '1' && !x.kept)).toHaveLength(1);
    const st = homeStates(s);
    expect([st['1'], st['2'], st['4']]).toEqual(['home', 'missing', 'home']);
    // Deuxième import de la même vidéo : remplace, ne double pas.
    applyImport(s, planImport(s, parseImport(SAMPLE)));
    expect(s.specimens).toHaveLength(7);
  });
  it('un gardé dans Let’s Go reste gardé ; le doublon HOME compte quand même comme « dans HOME »', () => {
    const s = fresh();
    s.specimens.push({ id: 'x', form: '1', loc: 'lgpe', kept: true });
    applyImport(s, planImport(s, parseImport(SAMPLE)));
    expect(keptOf(s, '1')!.loc).toBe('lgpe');
    expect(homeStates(s)['1']).toBe('home');
  });
});

describe('import du Pokédex et Pokédex de jeu', () => {
  it('statut enregistré / non → Pokédex HOME', () => {
    const s = fresh();
    const p = parseImport('N° Dex,Pokémon,Statut\n0001,Bulbizarre,Enregistré\n0002,,Non\n0025,Pikachu,Enregistré');
    expect(p.kind).toBe('dex');
    applyImport(s, planImport(s, p));
    expect(s.homeSeen).toEqual({ '1': true, '25': true });
    const lg = dexProgress(DEX_BY_ID.lgpe, homeStates(s));
    expect(lg).toMatchObject({ total: 153, registered: 2, inHome: 0 });
  });
  it('une forme régionale suffit pour l’espèce dans un Pokédex de jeu', () => {
    const s = fresh();
    s.specimens.push({ id: 'a', form: '50-alola', loc: 'home', kept: true });
    expect(dexProgress(DEX_BY_ID.lgpe, homeStates(s))).toMatchObject({ registered: 1, inHome: 1 });
  });
});
