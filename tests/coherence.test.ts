/* Cohérence entre les actions (audit du 3 décembre 2026) : une action faite
 * à un endroit se défait proprement partout, et l'import ne casse pas ce que
 * l'appli suit déjà. */
import { describe, expect, it } from 'vitest';
import {
  addSlot, bringBack, catchOne, defaultSave, deleteSlot, evolve, homeCycle, lg, lgId, lgpeCharm, migrate, originGame,
  ownedMap, sendSlotToHome, sendSpecimenToHome, setMilestone, setPlaying, slotById, tradeIn, undoEntry, undoSpecimen, type SaveData
} from '../src/core/save';
import { applyImport, parseImport, planImport } from '../src/core/importHome';
import { applyGameImport, planGameImport } from '../src/core/importGames';
import { toggleRescue } from '../src/core/rescue';
import { willCountFor } from '../src/core/home';

const fresh = (): SaveData => { const s = defaultSave(); s.specimens = []; s.slots[0].reg = {}; s.games.lgpe.gifts = {}; return s; };
const CSV = (rows: string) => `N° Dex,Pokémon,Forme,Jeu (logo),Marque d'origine,Chromatique\n${rows}`;
const last = (s: SaveData) => s.log[s.log.length - 1];

describe('import HOME : rapprochement', () => {
  it('le Pikachu transféré par l’appli est reconnu : il garde sa partie, son journal', () => {
    const s = fresh(); setPlaying('lgpe');
    const sp = catchOne(s, '25');
    sendSpecimenToHome(s, sp.id);
    const plan = planImport(s, parseImport(CSV('0025,Pikachu,,Évoli,Let\'s Go,Non\n0025,Pikachu,,Pokémon GO,GO,Non')), true);
    expect(plan.links.size).toBe(1);
    expect(plan.removed).toHaveLength(0);
    applyImport(s, plan);
    const x = s.specimens.find(y => y.id === sp.id)!;
    expect(x.loc).toBe('home');
    expect(x.came).toBe('lgpe');
    expect(ownedMap(s, 'lgpe')['25']).toBe(true);
    expect(s.specimens.filter(y => y.form === '25')).toHaveLength(2);
    // Annuler l'import le remet tel qu'il était.
    undoEntry(s, last(s).id);
    expect(s.specimens.filter(y => y.form === '25')).toHaveLength(1);
    expect(s.specimens.find(y => y.id === sp.id)!.came).toBeUndefined();
  });

  it('un logo différent n’est pas le même Pokémon', () => {
    const s = fresh(); setPlaying('lgpe');
    const sp = catchOne(s, '25');
    sendSpecimenToHome(s, sp.id);
    const plan = planImport(s, parseImport(CSV('0025,Pikachu,,Épée,Galar,Non')), true);
    expect(plan.links.size).toBe(0);
    expect(plan.removed.map(x => x.id)).toEqual([sp.id]);
  });

  it('sans « remplacer », réimporter ne crée pas de doublon', () => {
    const s = fresh(); setPlaying('lgpe');
    applyImport(s, planImport(s, parseImport(CSV('0001,Bulbizarre,,Épée,Galar,Non')), false));
    applyImport(s, planImport(s, parseImport(CSV('0001,Bulbizarre,,Épée,Galar,Non')), false));
    expect(s.specimens.filter(x => x.form === '1')).toHaveLength(1);
  });

  it('Sauvetage 3DS : cartouche cochée « vidée » → ses Pokémon sont reconnus dans HOME, sans doublon', () => {
    const s = fresh(); setPlaying('xy');
    const y = addSlot(s, { game: 'xy', version: 'y', label: 'Cartouche' });
    const sp = catchOne(s, '650');
    toggleRescue(s, `bank:${y.id}`, true, 'Y');
    const plan = planImport(s, parseImport(CSV('0650,Marisson,,Pokémon Bank,Pentagone,Non')), true);
    expect(plan.moved).toBe(1);
    applyImport(s, plan);
    expect(s.specimens.filter(x => x.form === '650')).toHaveLength(1);
    expect(s.specimens.find(x => x.id === sp.id)).toMatchObject({ loc: 'home', from: y.id });
    expect(originGame(s, sp)).toBe('xy');
  });

  it('cartouche pas cochée : rien n’est pris dans sa boîte', () => {
    const s = fresh(); setPlaying('xy');
    addSlot(s, { game: 'xy', version: 'y', label: 'Cartouche' });
    catchOne(s, '650');
    expect(planImport(s, parseImport(CSV('0650,Marisson,,Pokémon Bank,Pentagone,Non')), true).moved).toBe(0);
  });

  it('« Les N sont partis » : toute la cartouche passe dans HOME, doubles compris, annulable', () => {
    const s = fresh(); setPlaying('xy');
    const y = addSlot(s, { game: 'xy', version: 'y', label: 'Cartouche' });
    catchOne(s, '650'); catchOne(s, '650');
    expect(sendSlotToHome(s, y.id)).toBe(2);
    expect(s.specimens.filter(x => x.loc === y.id)).toHaveLength(0);
    expect(s.homeSeen['650']).toBe(true);
    undoEntry(s, last(s).id);
    expect(s.specimens.filter(x => x.loc === y.id)).toHaveLength(2);
    expect(s.homeSeen['650']).toBeUndefined();
  });
});

describe('reçu d’un ami ≠ Parc GO', () => {
  it('une ancienne réception notée « go » dans Écarlate perd la marque GO au chargement', () => {
    const s = fresh(); setPlaying('sv');
    addSlot(s, { game: 'sv', version: 'ecarlate', label: 'x' });
    const sp = catchOne(s, '1', { kind: 'go' });
    sp.mark = 'go'; // posée à tort par une version précédente
    const s2 = migrate(structuredClone(s));
    const sp2 = s2.specimens.find(x => x.id === sp.id)!;
    expect(sp2.mark).toBeUndefined();
    expect(willCountFor(s2, sp2, 'sv')).toBe(true);
  });

  it('Parc GO de Let’s Go : la marque GO reste, et annuler remet le Pokémon dans le stockage GO', () => {
    const s = fresh(); setPlaying('lgpe');
    s.specimens.push({ id: 'g1', form: '1', loc: 'go', kept: false });
    const sp = catchOne(s, '1', { kind: 'go' });
    expect(s.specimens.some(x => x.id === 'g1')).toBe(false);
    expect(migrate(structuredClone(s)).specimens.find(x => x.id === sp.id)!.mark).toBe('go');
    undoEntry(s, last(s).id);
    expect(s.specimens.filter(x => x.loc === 'go').map(x => x.id)).toEqual(['g1']);
  });
});

describe('annuler défait tout ce que l’action a changé', () => {
  it('capture annulée : plus au Pokédex de la partie (Charme Chroma)', () => {
    const s = fresh(); setPlaying('lgpe');
    catchOne(s, '16');
    expect(lgpeCharm(s).done).toBe(1);
    undoEntry(s, last(s).id);
    expect(lgpeCharm(s).done).toBe(0);
  });

  it('… sauf si un autre Pokémon de la partie l’y garde', () => {
    const s = fresh(); setPlaying('lgpe');
    const a = catchOne(s, '16');
    catchOne(s, '16');
    undoSpecimen(s, a.id);
    expect(slotById(s, 'lgpe')!.reg['16']).toBe(true);
  });

  it('cadeau annulé : il redevient à recevoir (cadeau et choix)', () => {
    const s = fresh(); setPlaying('lgpe');
    catchOne(s, '1', { kind: 'gift', gift: 'g:1', choice: 'starter' });
    expect(lg(s).gifts['g:1']).toBe(true);
    expect(lg(s).choices.starter).toBe('1');
    undoEntry(s, last(s).id);
    expect(lg(s).gifts['g:1']).toBeUndefined();
    expect(lg(s).choices.starter).toBeUndefined();
  });

  it('évolution annulée : la forme évoluée quitte le Pokédex de la partie', () => {
    const s = fresh(); setPlaying('lgpe');
    catchOne(s, '16');
    evolve(s, '16', '17');
    expect(slotById(s, 'lgpe')!.reg['17']).toBe(true);
    undoEntry(s, last(s).id);
    expect(slotById(s, 'lgpe')!.reg['17']).toBeUndefined();
  });

  it('« Effacer : erreur de saisie » d’un Pokémon reçu en échange : celui donné revient', () => {
    const s = fresh(); setPlaying('lgpe');
    const give = catchOne(s, '50');
    tradeIn(s, '50', '50-alola');
    const got = s.specimens.find(x => x.form === '50-alola')!;
    undoSpecimen(s, got.id);
    expect(s.specimens.some(x => x.id === give.id)).toBe(true);
  });

  it('effacer un Pokémon transféré : la ligne de transfert s’en va aussi', () => {
    const s = fresh(); setPlaying('lgpe');
    const sp = catchOne(s, '19');
    sendSpecimenToHome(s, sp.id);
    undoSpecimen(s, sp.id);
    expect(s.log.some(e => e.kind === 'home')).toBe(false);
  });

  it('étape d’histoire : annulable du journal', () => {
    const s = fresh(); setPlaying('lgpe');
    setMilestone(s, 'x1', true, 'Badge X');
    undoEntry(s, last(s).id);
    expect(lg(s).milestones.x1).toBe(false);
  });
});

describe('HOME et les parties', () => {
  it('saisie rapide : retirer de HOME un Pokémon d’une partie = « parti », annulable', () => {
    const s = fresh(); setPlaying('lgpe');
    const sp = catchOne(s, '19');
    homeCycle(s, '19'); // transféré
    homeCycle(s, '19'); // plus dans les boîtes
    const e = last(s);
    expect(e).toMatchObject({ kind: 'gone', game: 'home', form: '19' });
    undoEntry(s, e.id);
    expect(s.specimens.find(x => x.id === sp.id)?.loc).toBe('home');
  });

  it('« Ramené » sans partie pour ce jeu : rien ne se passe (pas de plantage)', () => {
    const s = fresh(); setPlaying('sv');
    s.specimens.push({ id: 'h1', form: '1', loc: 'home', kept: true });
    expect(bringBack(s, '1', 'h1')).toBe('');
  });

  it('« Ramené » d’une partie recommencée : la nouvelle partie l’enregistre et le possède', async () => {
    const { restartSlot } = await import('../src/core/save');
    const s = fresh(); setPlaying('lgpe');
    const sp = catchOne(s, '25');
    sendSpecimenToHome(s, sp.id);
    const neu = restartSlot(s, 'lgpe')!;
    bringBack(s, '25', sp.id);
    const x = s.specimens.find(y => y.id === sp.id)!;
    expect(x).toMatchObject({ loc: neu.id, from: neu.id });
    expect(slotById(s, neu.id)!.reg['25']).toBe(true);
  });

  it('une sauvegarde dont des Pokémon sont dans HOME ne peut pas être retirée', () => {
    const s = fresh(); setPlaying('sv');
    const sv = addSlot(s, { game: 'sv', version: 'ecarlate', label: 'x' });
    applyGameImport(s, planGameImport(s, parseImport('N° Dex,Pokémon,Forme,Chromatique,Niv.,Ball\n0906,Poussacha,,Non,5,'), sv.id));
    const id = s.specimens.find(x => x.loc === sv.id)!.id;
    sendSpecimenToHome(s, id);
    expect(deleteSlot(s, sv.id)).toBe(false);
  });

  it('deux parties du même jeu : l’évolution s’inscrit dans la partie du Pokémon', () => {
    const s = fresh(); setPlaying('lgpe');
    const b = addSlot(s, { game: 'lgpe', version: 'pikachu', label: 'Compte 2' });
    s.active.lgpe = b.id;
    const sp = catchOne(s, '16');
    s.active.lgpe = 'lgpe';
    evolve(s, '16', '17', sp.id);
    expect(last(s)).toMatchObject({ kind: 'evolve', slot: b.id });
    expect(lgId(s)).toBe('lgpe');
  });
});
