/* Forces et faiblesses : table des types selon la génération, et aide-mémoire
 * des grands combats (équipes Poképédia). */
import { describe, expect, it } from 'vitest';
import { chartGen, defense, effect, typesIn, typesExisting, bestStab } from '../src/core/typechart';
import { battlesHere, battlesOf, bestAttackTypes, monKey, picksFor } from '../src/games/battles';
import { kitFor } from '../src/games/current';
import { missionsOf } from '../src/games/missions';

describe('table des types', () => {
  it('6e génération et après', () => {
    expect(effect('sol', ['electrik', 'vol'], 6)).toBe(0);
    expect(effect('glace', ['dragon', 'vol'], 6)).toBe(4);
    expect(effect('dragon', ['fee'], 6)).toBe(0);
    expect(effect('spectre', ['acier'], 6)).toBe(1);
    // Dracaufeu : ×4 Roche, immunisé Sol.
    const d = defense(typesIn('6', 6), 6);
    expect(d.x4).toEqual(['roche']);
    expect(d.zero).toEqual(['sol']);
    expect(d.quarter).toEqual(expect.arrayContaining(['plante', 'insecte']));
  });
  it('2e à 5e génération : pas de Fée, Acier résiste à Spectre et Ténèbres', () => {
    expect(typesExisting(2)).not.toContain('fee');
    expect(effect('spectre', ['acier'], 2)).toBe(0.5);
    expect(effect('tenebres', ['acier'], 2)).toBe(0.5);
    expect(typesIn('35', 2)).toEqual(['normal']); // Mélofée
    expect(typesIn('282', chartGen(3))).toEqual(['psy']); // Gardevoir (Rouge Feu)
    expect(typesIn('35', 6)).toEqual(['fee']);
  });
  it('1re génération : Insecte / Poison, Spectre sur Psy, Glace sur Feu, Magnéti', () => {
    expect(typesExisting(1)).toHaveLength(15);
    expect(effect('insecte', ['poison'], 1)).toBe(2);
    expect(effect('poison', ['insecte'], 1)).toBe(2);
    expect(effect('spectre', ['psy'], 1)).toBe(0);
    expect(effect('glace', ['feu'], 1)).toBe(1);
    expect(effect('glace', ['feu'], 2)).toBe(0.5);
    expect(typesIn('81', 1)).toEqual(['electrik']);
    expect(typesIn('81', 2)).toEqual(['electrik', 'acier']);
  });
  it('bonus de même type : le meilleur des deux types', () => {
    expect(bestStab(['eau', 'sol'], ['feu'], 6)).toBe(2);
    expect(bestStab(['normal'], ['spectre'], 6)).toBe(0);
  });
});

describe('grands combats de Let’s Go', () => {
  const kit = kitFor('lgpe');
  it('chaque combat a un jalon et une zone qui existent, et une équipe complète', () => {
    const all = battlesOf('lgpe');
    expect(all.length).toBeGreaterThanOrEqual(15);
    for (const b of all) {
      expect(kit.D.MILESTONES.some(m => m.id === b.milestone), b.id).toBe(true);
      expect(kit.E.ZONE_BY_ID[b.zone!], b.id).toBeTruthy();
      expect(b.team.length, b.id).toBeGreaterThan(0);
      for (const m of b.team) {
        expect(monKey(m), m.name).toBeTruthy();
        expect(m.types.length, m.name).toBeGreaterThan(0);
        m.moves.forEach(x => expect(x.type, x.name).toBeTruthy());
      }
    }
  });
  it('le Maître dépend de la version (partenaire de Trace)', () => {
    const p = battlesOf('lgpe', 'pikachu').filter(b => b.id === 'trace');
    const e = battlesOf('lgpe', 'evoli').filter(b => b.id === 'trace');
    expect(p).toHaveLength(1);
    expect(e).toHaveLength(1);
    expect(p[0].team.map(m => m.name)).not.toEqual(e[0].team.map(m => m.name));
  });
  it('Olga (Glace / Eau) : Électrik et Combat en tête, Pikachu proposé, Dracaufeu prévenu', () => {
    const olga = battlesOf('lgpe').find(b => b.id === 'olga')!;
    const best = bestAttackTypes(olga.team, 6).slice(0, 3).map(x => x.type);
    expect(best).toEqual(expect.arrayContaining(['electrik']));
    const picks = picksFor(olga.team, ['25', '6', '129'], 6);
    expect(picks[0].key).toBe('25');
    expect(picks.find(p => p.key === '129')).toBeUndefined(); // Magicarpe : rien de super efficace
    const drac = picks.find(p => p.key === '6');
    if (drac) expect(drac.fears.length).toBeGreaterThan(0);
  });
  it('une famille : on propose le plus évolué que tu as', () => {
    const olga = battlesOf('lgpe').find(b => b.id === 'olga')!;
    const picks = picksFor(olga.team, ['81', '82', '25'], 6, k => kit.D.EVOLUTIONS[k]?.from).map(p => p.key);
    expect(picks).toContain('82');
    expect(picks).not.toContain('81');
  });
  it('Plateau Indigo : la Ligue avant, la revanche après (Trace n’en a pas : il disparaît)', () => {
    const all = battlesOf('lgpe', 'evoli');
    const before = battlesHere(all, 'plateau-indigo', () => false);
    const after = battlesHere(all, 'plateau-indigo', () => true);
    expect(before.map(b => b.id)).toEqual(['olga', 'aldo', 'agatha', 'peter', 'trace']);
    expect(before.some(b => b.rematch)).toBe(false);
    expect(after.map(b => b.id)).toEqual(['olga', 'aldo', 'agatha', 'peter']);
    expect(after.every(b => b.rematch)).toBe(true);
    expect(after[0].team[0].level).toBeGreaterThan(before[0].team[0].level!);
  });
  it('Abri, Mur Lumière… ne comptent pas comme une menace', () => {
    const koga = battlesOf('lgpe').find(b => b.id === 'koga')!;
    expect(koga.team.flatMap(m => m.moves).find(x => x.name === 'Abri')?.status).toBe(true);
  });
});

describe('combats de Légendes Arceus', () => {
  const kit = kitFor('pla');
  const missions = missionsOf('pla')!;
  const all = battlesOf('pla');
  it('chaque combat a une étape ou une mission qui existent, ses lieux existent, ses Pokémon sont reconnus', () => {
    expect(all.length).toBeGreaterThanOrEqual(20);
    for (const b of all) {
      expect(!!(b.milestone || b.mission), b.id).toBe(true);
      if (b.milestone) expect(kit.D.MILESTONES.some(m => m.id === b.milestone), b.id).toBe(true);
      if (b.zone) expect(kit.E.ZONE_BY_ID[b.zone], `${b.id} : ${b.zone}`).toBeTruthy();
      if (b.mission) {
        const n = Number(b.mission.slice(1));
        expect((b.mission[0] === 'p' ? missions.main : missions.side).some(m => m.n === n), b.mission).toBe(true);
      }
      b.team.forEach(m => expect(monKey(m), m.name).toBeTruthy());
    }
  });
  it('Hachécateur (mission 7) : Seigneur Insecte / Roche, conseils de types', () => {
    const k = all.find(b => b.id === 'seigneur-900')!;
    expect(k.mission).toBe('p7');
    expect(k.team[0].types).toEqual(['insecte', 'roche']);
    const best = bestAttackTypes(k.team, 6).map(x => x.type);
    expect(best).toEqual(expect.arrayContaining(['eau', 'roche', 'acier']));
  });
  it('Percupio : deux phases (la 2e contre Giratina)', () => {
    const v = all.filter(b => b.id === 'percupio-fin');
    expect(v).toHaveLength(2);
    expect(v[1].team.every(m => m.name === 'Giratina')).toBe(true);
  });
  it('mission secondaire : le combat disparaît de la zone une fois la mission cochée', () => {
    const done = new Set<string>();
    const isDone = (b: { milestone?: string; mission?: string }) => b.milestone ? false : done.has(b.mission!);
    expect(battlesHere(all, 'lakevalor', isDone).map(b => b.id)).toEqual(['adamantin-89']);
    done.add('s89');
    expect(battlesHere(all, 'lakevalor', isDone)).toEqual([]);
  });
});

describe('combats de Légendes Z-A et de Méga-Dimension', () => {
  const kit = kitFor('za', 'za', ['megadimension']);
  const missions = missionsOf('za', ['megadimension'])!;
  const all = battlesOf('za');
  it('chaque combat a une mission qui existe, une étape de l’appli, des Pokémon reconnus', () => {
    expect(all.length).toBeGreaterThanOrEqual(50);
    const kinds = { p: missions.main, e: missions.extra, s: missions.side } as const;
    for (const b of all) {
      const n = Number(b.mission!.slice(1));
      expect(kinds[b.mission![0] as 'p' | 'e' | 's'].some(m => m.n === n), `${b.id} : ${b.mission}`).toBe(true);
      if (b.mission![0] !== 's') expect(kit.D.MILESTONES.some(m => m.id === b.milestone), `${b.id} : ${b.milestone}`).toBe(true);
      if (b.zone) expect(kit.E.ZONE_BY_ID[b.zone], `${b.id} : ${b.zone}`).toBeTruthy();
      b.team.forEach(m => expect(monKey(m), m.name).toBeTruthy());
    }
  });
  it('Boro / Cety : l’équipe dépend de ton starter (il garde les deux autres)', () => {
    expect(all.filter(b => b.id === 'boro-3')).toHaveLength(3);
    const g = battlesOf('za', 'za', '152').filter(b => b.id === 'boro-3');
    expect(g).toHaveLength(1);
    expect(g[0].name).toBe('Boro / Cety');
    expect(g[0].team.map(m => m.name).sort()).toEqual(['Gruikui', 'Kaiminus']);
    // Starter pas noté : les trois, nommées.
    expect(all.find(b => b.id === 'boro-3')!.name).toMatch(/si ton starter est/);
  });
  it('étape de l’appli : Inno (mission 7) avant « Mission 9 », L (mission 42) avec « Mission 42 »', () => {
    expect(all.find(b => b.id === 'inno-7')!.milestone).toBe('m09');
    expect(all.find(b => b.id === 'boro-3' )!.milestone).toBe('m03');
    expect(all.find(b => b.id === 'l-42')!.milestone).toBe('m42');
    expect(all.find(b => b.id === 'ferox-heatran')!.milestone).toBe('e09');
  });
  it('Méga-Ferox : types de la Méga (Altaria Dragon / Fée), conseils', () => {
    const a = all.find(b => b.id === 'ferox-altaria')!;
    expect(a.mission).toBe('p28');
    expect(a.team[0].types).toEqual(['dragon', 'fee']);
    expect(bestAttackTypes(a.team, 6).map(x => x.type)).toEqual(expect.arrayContaining(['glace', 'acier', 'poison']));
    expect(all.filter(b => b.role === 'Pokémon Méga-Ferox')).toHaveLength(24);
  });
});

describe('combats de Rouge Feu / Vert Feuille', () => {
  const kit = kitFor('frlg', 'rouge-feu');
  const all = battlesOf('frlg');
  it('chaque combat a un jalon et une zone qui existent, des Pokémon reconnus, sans type Fée', () => {
    expect(all.length).toBeGreaterThanOrEqual(45);
    for (const b of all) {
      expect(kit.D.MILESTONES.some(m => m.id === b.milestone), `${b.id} : ${b.milestone}`).toBe(true);
      expect(kit.E.ZONE_BY_ID[b.zone!], `${b.id} : ${b.zone}`).toBeTruthy();
      for (const m of b.team) {
        expect(monKey(m), m.name).toBeTruthy();
        expect(m.types, m.name).not.toContain('fee');
      }
    }
  });
  it('le rival a le starter fort contre le tien', () => {
    const lab = battlesOf('frlg', 'rouge-feu', '4').filter(b => b.id === 'rival-1');
    expect(lab).toHaveLength(1);
    expect(lab[0].team.map(m => m.name)).toEqual(['Carapuce']);
    expect(lab[0].name).toBe('Blue (rival)');
    expect(all.filter(b => b.id === 'rival-1')).toHaveLength(3);
  });
  it('Conseil 4 et Maître : revanche après le Saphir', () => {
    const mine = battlesOf('frlg', 'rouge-feu', '1');
    const done = (ms: string[]) => (b: { milestone?: string }) => ms.includes(b.milestone!);
    expect(battlesHere(mine, 'plateau-indigo', done([])).map(b => b.id)).toEqual(['olga', 'aldo', 'agatha', 'peter', 'blue-maitre']);
    expect(battlesHere(mine, 'plateau-indigo', done(['ligue']))).toEqual([]);
    const again = battlesHere(mine, 'plateau-indigo', done(['ligue', 'saphir']));
    expect(again.map(b => b.id)).toEqual(['olga', 'aldo', 'agatha', 'peter', 'blue-maitre']);
    expect(again.every(b => b.rematch && b.note)).toBe(true);
  });
});

describe('combats de Jaune', () => {
  const kit = kitFor('vc1');
  const all = battlesOf('vc1');
  it('chaque combat a un jalon et une zone qui existent, des Pokémon reconnus', () => {
    expect(all.length).toBeGreaterThanOrEqual(30);
    for (const b of all) {
      expect(kit.D.MILESTONES.some(m => m.id === b.milestone), `${b.id} : ${b.milestone}`).toBe(true);
      expect(kit.E.ZONE_BY_ID[b.zone!], `${b.id} : ${b.zone}`).toBeTruthy();
      b.team.forEach(m => expect(monKey(m), m.name).toBeTruthy());
    }
  });
  it('types de la 1re génération : Morsure Normal, Magnéton Électrik seul', () => {
    const moves = all.flatMap(b => b.team.flatMap(m => m.moves));
    expect(moves.find(x => x.name === 'Morsure')?.type).toBe('normal');
    const magneton = all.flatMap(b => b.team).find(m => m.name === 'Magnéton')!;
    expect(magneton.types).toEqual(['electrik']);
  });
  it('le rival : une équipe par évolution de son Évoli, expliquée', () => {
    const v = all.filter(b => b.id === 'blue-maitre');
    expect(v.map(b => b.team.at(-1)!.name).sort()).toEqual(['Aquali', 'Pyroli', 'Voltali']);
    expect(v[0].name).toMatch(/^Blue · si Évoli a évolué en/);
    expect(v[0].note).toMatch(/Voltali/);
  });
});

describe('combats de Cristal (Or, Argent, Cristal)', () => {
  const kit = kitFor('vc2', 'cristal');
  const all = battlesOf('vc2');
  it('chaque combat a une zone, une étape qui existe (sauf Red), des Pokémon reconnus', () => {
    expect(all.length).toBeGreaterThanOrEqual(43);
    for (const b of all) {
      if (b.id !== 'red') expect(kit.D.MILESTONES.some(m => m.id === b.milestone), `${b.id} : ${b.milestone}`).toBe(true);
      expect(kit.E.ZONE_BY_ID[b.zone!], `${b.id} : ${b.zone}`).toBeTruthy();
      b.team.forEach(m => expect(monKey(m), m.name).toBeTruthy());
    }
  });
  it('Silver a le starter fort contre le tien ; Charme et Rayon Lune sont Normal', () => {
    const s = battlesOf('vc2', 'cristal', '155').filter(b => b.id === 'silver-1');
    expect(s.map(b => b.team[0].name)).toEqual(['Kaiminus']);
    const moves = all.flatMap(b => b.team.flatMap(m => m.moves));
    expect(moves.find(x => x.name === 'Rayon Lune')?.type).toBe('normal');
    expect(all.flatMap(b => b.team).find(m => m.name === 'Mélofée')!.types).toEqual(['normal']);
  });
  it('arènes de Kanto : proposées dès qu’on y est ; Red reste au Mont Argenté', () => {
    expect(all.filter(b => b.milestone === 'kanto8').every(b => b.open)).toBe(true);
    expect(battlesHere(all, 'mont-argente', () => false).map(b => b.id)).toEqual(['red']);
  });
});

describe('combats de X / Y', () => {
  const kit = kitFor('xy', 'x');
  const all = battlesOf('xy');
  it('chaque combat a un jalon et une zone qui existent, des Pokémon reconnus', () => {
    expect(all.length).toBeGreaterThanOrEqual(50);
    for (const b of all) {
      expect(kit.D.MILESTONES.some(m => m.id === b.milestone), `${b.id} : ${b.milestone}`).toBe(true);
      expect(kit.E.ZONE_BY_ID[b.zone!], `${b.id} : ${b.zone}`).toBeTruthy();
      b.team.forEach(m => expect(monKey(m), m.name).toBeTruthy());
    }
  });
  it('Kalem / Serena a le starter fort contre le tien ; Lysandre deux fois au Repaire', () => {
    const r = battlesOf('xy', 'x', '653').filter(b => b.id === 'rival-7');
    expect(r).toHaveLength(1);
    expect(r[0].team.at(-1)!.name).toBe('Croâporal');
    expect(all.find(b => b.id === 'lysandre-2')!.team.at(-1)!.level).toBeGreaterThan(all.find(b => b.id === 'lysandre-1')!.team.at(-1)!.level!);
  });
});

describe('combats de Rubis Oméga / Saphir Alpha', () => {
  const all = battlesOf('oras');
  it('chaque combat a un jalon et une zone qui existent (dans sa version), des Pokémon reconnus', () => {
    expect(all.length).toBeGreaterThanOrEqual(45);
    for (const b of all) {
      const kit = kitFor('oras', b.version || 'rubis');
      expect(kit.D.MILESTONES.some(m => m.id === b.milestone), `${b.id} : ${b.milestone}`).toBe(true);
      expect(kit.E.ZONE_BY_ID[b.zone!], `${b.id} : ${b.zone}`).toBeTruthy();
      b.team.forEach(m => expect(monKey(m), m.name).toBeTruthy());
    }
  });
  it('Team Magma dans Rubis Oméga, Team Aqua dans Saphir Alpha', () => {
    const r = battlesHere(battlesOf('oras', 'rubis'), 'mont-chimnee', () => false).map(b => b.id);
    const s = battlesHere(battlesOf('oras', 'saphir'), 'mont-chimnee', () => false).map(b => b.id);
    expect(r).toEqual(['max-chimnee']);
    expect(s).toEqual(['arthur-chimnee']);
  });
  it('Brice / Flora : premier duel puis dernier duel après la Ligue, au même endroit', () => {
    const mine = battlesOf('oras', 'rubis', '255');
    const done = (ms: string[]) => (b: { milestone?: string }) => ms.includes(b.milestone!);
    expect(battlesHere(mine, 'route-103', done(['depart'])).map(b => b.team[0].name)).toEqual(['Gobou']);
    const fin = battlesHere(mine, 'route-103', done(['roxanne', 'ligue']));
    expect(fin.map(b => b.id)).toEqual(['rival-103-fin']);
    expect(fin[0].team.at(-1)!.name).toBe('Laggron');
  });
  it('Conseil 4 : revanche après l’Épisode Delta', () => {
    const damien = all.filter(b => b.id === 'damien');
    expect(damien.map(b => b.milestone)).toEqual(['ligue', 'delta']);
    expect(damien[1].note).toMatch(/Delta/);
  });
});

describe('combats de Soleil / Lune et d’Ultra-Soleil / Ultra-Lune', () => {
  for (const [game, version] of [['sm', 'soleil'], ['usum', 'ultra-soleil']] as const) {
    it(`${game} : chaque combat a un jalon et une zone qui existent, des Pokémon reconnus`, () => {
      const all = battlesOf(game);
      expect(all.length).toBeGreaterThanOrEqual(40);
      for (const b of all) {
        const kit = kitFor(game, b.version || version);
        expect(kit.D.MILESTONES.some(m => m.id === b.milestone), `${b.id} : ${b.milestone}`).toBe(true);
        expect(kit.E.ZONE_BY_ID[b.zone!], `${b.id} : ${b.zone}`).toBeTruthy();
        for (const m of b.team) {
          expect(monKey(m), m.name).toBeTruthy();
          expect(m.level, `${b.id} ${m.name}`).toBeGreaterThan(0);
        }
      }
    });
  }
  it('formes d’Alola : nom de l’espèce, forme à part, image d’Alola', () => {
    const feunard = battlesOf('sm').find(b => b.id === 'euphorbe')!.team.find(m => m.name === 'Feunard')!;
    expect(feunard.form).toBe('Alola');
    expect(feunard.types).toEqual(['glace', 'fee']);
    expect(monKey(feunard)).toBe('38-alola');
  });
  it('Gladio : son Silvallié bat ton starter (texte au-dessus du tableau)', () => {
    const g = battlesOf('sm', 'soleil', '728').filter(b => b.id === 'gladio-lanakila');
    expect(g).toHaveLength(1);
    expect(g[0].team.find(m => m.name === 'Silvallié')!.types).toEqual(['plante']);
  });
  it('USUL : Tili pour le titre, puis en défense ; Giovanni selon la version', () => {
    const t = battlesOf('usum', 'ultra-lune', '722').filter(b => b.id === 'tili-ligue');
    expect(t.map(b => !!b.rematch)).toEqual([false, true]);
    const gio = battlesOf('usum', 'ultra-lune').filter(b => b.id === 'giovanni-rr');
    expect(gio).toHaveLength(1);
    expect(gio[0].team.at(-1)!.form).toBe('Méga Y');
  });
});

describe('combats de Diamant Étincelant / Perle Scintillante', () => {
  const kit = kitFor('bdsp', 'diamant');
  const all = battlesOf('bdsp');
  it('chaque combat a un jalon et une zone qui existent, des Pokémon reconnus', () => {
    expect(all.length).toBeGreaterThanOrEqual(40);
    for (const b of all) {
      expect(kit.D.MILESTONES.some(m => m.id === b.milestone), `${b.id} : ${b.milestone}`).toBe(true);
      expect(kit.E.ZONE_BY_ID[b.zone!], `${b.id} : ${b.zone}`).toBeTruthy();
      b.team.forEach(m => expect(monKey(m), m.name).toBeTruthy());
    }
  });
  it('Louka a le starter fort contre le tien ; revanches avec le Pokédex National', () => {
    expect(battlesOf('bdsp', 'diamant', '390').filter(b => b.id === 'louka-202').map(b => b.team[0].name)).toEqual(['Tortipouss']);
    const flo = all.filter(b => b.id === 'flo');
    expect(flo.map(b => b.milestone)).toEqual(['foret', 'national']);
    expect(flo[1].rematch).toBe(true);
  });
  it('Puissance (page d’homonymie) : l’attaque de statut est bien lue', () => {
    const p = all.flatMap(b => b.team.flatMap(m => m.moves)).find(x => x.name === 'Puissance');
    expect(p).toEqual({ name: 'Puissance', type: 'normal', status: true });
  });
});

describe('combats d’Épée / Bouclier', () => {
  const all = battlesOf('swsh');
  it('chaque combat a un jalon et une zone qui existent (dans sa version), des Pokémon reconnus', () => {
    expect(all.length).toBeGreaterThanOrEqual(50);
    for (const b of all) {
      const kit = kitFor('swsh', b.version || 'epee');
      expect(kit.D.MILESTONES.some(m => m.id === b.milestone), `${b.id} : ${b.milestone}`).toBe(true);
      expect(kit.E.ZONE_BY_ID[b.zone!], `${b.id} : ${b.zone}`).toBeTruthy();
      b.team.forEach(m => expect(monKey(m), m.name).toBeTruthy());
    }
  });
  it('4e et 6e arènes selon la version ; formes de Galar avec leur image', () => {
    const ep = battlesHere(battlesOf('swsh', 'epee'), 'old-chister', () => false).map(b => b.id);
    const bo = battlesHere(battlesOf('swsh', 'bouclier'), 'old-chister', () => false).map(b => b.id);
    expect(ep).toContain('faiza');
    expect(ep).not.toContain('alistair');
    expect(bo).toContain('alistair');
    const ponyta = all.find(b => b.id === 'travis-mine2')!.team.find(m => m.name === 'Ponyta')!;
    expect(monKey(ponyta)).toBe('77-galar');
    expect(ponyta.types).toEqual(['psy']);
  });
  it('Tarak a le starter fort contre le tien', () => {
    const t = battlesOf('swsh', 'epee', '813').filter(b => b.id === 'tarak');
    expect(t).toHaveLength(1);
    expect(t[0].team.map(m => m.name)).toContain('Lézargus');
  });
});

describe('combats d’Écarlate / Violet', () => {
  const all = battlesOf('sv');
  it('chaque combat a un jalon qui existe, sa zone existe, des Pokémon reconnus', () => {
    expect(all.length).toBeGreaterThanOrEqual(45);
    for (const b of all) {
      const kit = kitFor('sv', b.version || 'ecarlate');
      expect(kit.D.MILESTONES.some(m => m.id === b.milestone), `${b.id} : ${b.milestone}`).toBe(true);
      if (b.zone) expect(kit.E.ZONE_BY_ID[b.zone], `${b.id} : ${b.zone}`).toBeTruthy();
      b.team.forEach(m => expect(monKey(m), m.name).toBeTruthy());
    }
  });
  it('Téracristal : Teddiursa d’Éra devient Insecte, les conseils suivent', () => {
    const era = all.find(b => b.id === 'era')!;
    const ted = era.team.find(m => m.name === 'Teddiursa')!;
    expect(ted.types).toEqual(['normal']);
    expect(ted.tera).toBe('insecte');
    // Feu bat tout le monde chez Éra, Combat ne touche plus Teddiursa en super efficace.
    const best = bestAttackTypes(era.team, 9);
    expect(best[0].type).toBe('feu');
    expect(best.find(x => x.type === 'combat')?.strong ?? 0).toBe(0);
  });
  it('Titans : un par capacité de Koraidon / Miraidon, celui du désert selon la version', () => {
    const ec = battlesOf('sv', 'ecarlate').filter(b => b.role === 'Pokémon Dominant').map(b => b.id);
    const vi = battlesOf('sv', 'violet').filter(b => b.role === 'Pokémon Dominant').map(b => b.id);
    expect(ec).toEqual(['titan-950', 'titan-962', 'titan-968', 'titan-984', 'titan-977']);
    expect(vi).toContain('titan-990');
    expect(all.find(b => b.id === 'titan-977')!.team.map(m => m.name)).toHaveLength(2);
  });
  it('arènes proposées dans leur ville à tout moment', () => {
    expect(battlesOf('sv').filter(b => b.zone === 'medali' && !b.rematch).every(b => b.open)).toBe(true);
  });
});
