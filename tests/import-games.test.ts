import { describe, expect, it } from 'vitest';
import { parseImport } from '../src/core/importHome';
import { applyGameImport, goHave, leaveGo, planGameImport } from '../src/core/importGames';
import { addSlot, catchOne, defaultSave, keptOf, undoEntry } from '../src/core/save';
import { homeStates } from '../src/core/home';

const fresh = () => { const s = defaultSave(); s.specimens = []; s.log = []; return s; };

const LGPE = `N° Dex,Pokémon,Forme,Chromatique,Niv.
0016,Roucool,,Non,5
0016,Roucool,,Oui,7
0019,Rattata,,Non,3
0050,Taupiqueur,d'Alola,Non,12
0252,Arcko,,Non,5`;

describe('import Let’s Go (boîte)', () => {
  it('ajoute ce qui manque : un gardé par forme (le chromatique), le reste en réserve ; hors Let’s Go ignoré', () => {
    const s = fresh();
    const plan = planGameImport(s, parseImport(LGPE), 'lgpe');
    expect(plan.outside.map(r => r.match.key)).toEqual(['252']);
    expect(plan.added).toBe(4);
    expect(plan.newKept.sort()).toEqual(['16', '19', '50-alola']);
    applyGameImport(s, plan);
    expect(s.specimens.filter(x => x.form === '16')).toHaveLength(2);
    expect(keptOf(s, '16')?.shiny).toBe(true);
    expect(s.specimens.filter(x => x.form === '16' && !x.kept)).toHaveLength(1);
    expect(keptOf(s, '50-alola')?.loc).toBe('lgpe');
    expect(s.log.at(-1)?.kind).toBe('import');
  });

  it('rapproche sans toucher aux spécimens déjà notés (date, Ball) ; retire d’abord les réserves', () => {
    const s = fresh();
    const a = catchOne(s, '16', { ball: 'hyper' });
    catchOne(s, '16'); catchOne(s, '16'); // 3 Roucool : 1 gardé + 2 réserves
    catchOne(s, '19');
    const plan = planGameImport(s, parseImport('N° Dex,Pokémon\n0016,Roucool\n0016,Roucool\n0019,Rattata'), 'lgpe');
    expect(plan.diffs.map(d => [d.key, d.before, d.after])).toEqual([['16', 3, 2]]);
    applyGameImport(s, plan);
    const left = s.specimens.filter(x => x.form === '16');
    expect(left).toHaveLength(2);
    expect(left.find(x => x.id === a.id)?.ball).toBe('hyper'); // le gardé est resté
    expect(keptOf(s, '16')?.id).toBe(a.id);
  });

  it('plage lue : une espèce absente du tableau est retirée (et signalée si elle était gardée) ; décoché = rien retiré', () => {
    const s = fresh();
    catchOne(s, '17');
    const p = parseImport('N° Dex,Pokémon\n0016,Roucool\n0019,Rattata');
    const plan = planGameImport(s, p, 'lgpe');
    expect(plan.lostKept).toEqual(['17']);
    expect(planGameImport(s, p, 'lgpe', false).removed).toBe(0);
    applyGameImport(s, plan);
    expect(keptOf(s, '17')).toBeUndefined();
  });

  it('réimporter le même tableau ne change rien', () => {
    const s = fresh();
    applyGameImport(s, planGameImport(s, parseImport(LGPE), 'lgpe'));
    expect(planGameImport(s, parseImport(LGPE), 'lgpe').diffs).toEqual([]);
  });
});

const GO = `N° Dex,Pokémon,Forme,Chromatique,Obscur,Costume,PC
0025,Pikachu,,Non,Non,Oui,512
0025,Pikachu,,Non,Non,Non,800
0052,Miaouss,de Galar,Non,Non,Non,300
0808,Meltan,,Non,Oui,Non,250`;

describe('import GO (stockage)', () => {
  it('jamais « gardé », ne change pas le Pokédex ni HOME ; obscur / costumé notés', () => {
    const s = fresh();
    applyGameImport(s, planGameImport(s, parseImport(GO), 'go'));
    expect(s.specimens.filter(x => x.loc === 'go')).toHaveLength(4);
    expect(s.specimens.some(x => x.kept)).toBe(false);
    expect(homeStates(s)['25']).toBe('missing');
    expect(goHave(s, '25')).toMatchObject({ n: 2, costume: 1 });
    expect(goHave(s, '808')).toMatchObject({ n: 1, shadow: 1 });
    expect(goHave(s, '52-galar')?.n).toBe(1);
  });

  it('un obscur purifié est vu comme un changement', () => {
    const s = fresh();
    applyGameImport(s, planGameImport(s, parseImport(GO), 'go'));
    const plan = planGameImport(s, parseImport(GO.replace('0808,Meltan,,Non,Oui', '0808,Meltan,,Non,Non')), 'go');
    expect(plan.diffs.map(d => d.key)).toEqual(['808']);
    applyGameImport(s, plan);
    expect(goHave(s, '808')?.shadow).toBe(0);
  });

  it('reçu par le Parc GO : il quitte le stockage GO (pas le costumé)', () => {
    const s = fresh();
    applyGameImport(s, planGameImport(s, parseImport(GO), 'go'));
    leaveGo(s, '25');
    expect(goHave(s, '25')).toMatchObject({ n: 1, costume: 1 });
  });
});

describe('Juge HOME', () => {
  it('la colonne Juge est lue telle quelle', () => {
    const p = parseImport('N° Dex,Pokémon,Juge\n0001,Bulbizarre,Exceptionnel / Bien / Bien / Pas mal / Exceptionnel / Pas terrible');
    expect(p.rows[0].info.judge).toBe('Exceptionnel / Bien / Bien / Pas mal / Exceptionnel / Pas terrible');
  });
});

describe('import de la boîte : évolutions, annulation, autres jeux', () => {
  it('Miaouss −1 / Persian +1 = une évolution : même spécimen, date et Ball gardées, ligne au journal', () => {
    const s = fresh();
    const m = catchOne(s, '52', { ball: 'super' });
    catchOne(s, '19');
    const plan = planGameImport(s, parseImport('N° Dex,Pokémon\n0019,Rattata\n0053,Persian'), 'lgpe');
    expect(plan.evolutions).toEqual([{ from: '52', to: '53', n: 1 }]);
    expect([plan.added, plan.removed]).toEqual([0, 0]);
    applyGameImport(s, plan);
    const p = keptOf(s, '53')!;
    expect(p.id).toBe(m.id);
    expect(p.ball).toBe('super');
    expect(s.log.some(e => e.kind === 'evolve' && e.from === '52' && e.form === '53')).toBe(true);
  });

  it('chaîne sur deux stades (Bulbizarre → Florizarre), lecture depuis le début', () => {
    const s = fresh();
    catchOne(s, '1'); catchOne(s, '19');
    const p = parseImport('N° Dex,Pokémon\n0003,Florizarre');
    expect(planGameImport(s, p, 'lgpe').evolutions).toEqual([]); // Bulbizarre hors de la plage lue (n° 3)
    const plan = planGameImport(s, p, 'lgpe', true, true);      // « commence au tout début »
    expect(plan.evolutions).toEqual([{ from: '1', to: '3', n: 1 }]);
    expect(plan.removed).toBe(0); // Rattata (n° 19) est après la plage lue : on n’y touche pas
  });

  it('la ligne « Import » du journal défait tout l’import', () => {
    const s = fresh();
    const m = catchOne(s, '52');
    catchOne(s, '19');
    applyGameImport(s, planGameImport(s, parseImport('N° Dex,Pokémon\n0053,Persian\n0016,Roucool'), 'lgpe'));
    const e = s.log.at(-1)!;
    expect(e.kind).toBe('import');
    expect(undoEntry(s, e.id)).toBe('Import défait');
    expect(s.specimens.map(x => x.form).sort()).toEqual(['19', '52']);
    expect(keptOf(s, '52')!.id).toBe(m.id);
    expect(s.log.some(x => x.kind === 'evolve')).toBe(false);
  });

  it('marche pour une sauvegarde Rouge Feu (Pokédex de ce jeu)', () => {
    const s = fresh();
    const rf = addSlot(s, { game: 'frlg', version: 'rouge-feu', label: 'RF' });
    const plan = planGameImport(s, parseImport('N° Dex,Pokémon\n0004,Salamèche\n0133,Évoli\n0252,Arcko'), rf.id);
    expect(plan.outside.map(r => r.match.key)).toEqual(['252']);
    applyGameImport(s, plan);
    expect(keptOf(s, '4', 'frlg')?.loc).toBe(rf.id);
    expect(keptOf(s, '4', 'lgpe')).toBeUndefined();
    expect(s.log.at(-1)!.game).toBe('frlg');
  });
});
