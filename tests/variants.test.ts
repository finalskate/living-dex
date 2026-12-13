import { describe, expect, it } from 'vitest';
import { applyImport, parseImport, planImport } from '../src/core/importHome';
import { defaultSave, migrate } from '../src/core/save';
import { VARIANT_TIPS, pokepediaUrl } from '../src/home/variant-tips';
import { VARIANT_BY_ID, VARIANT_SPECIES, VARIANT_TOTAL, matchVariant, toggleVariant, unknownVariants, variantStates } from '../src/home/variants';

describe('Formes à collectionner : la liste', () => {
  it('formes gardables seulement, Charmilly en 9 crèmes', () => {
    expect(VARIANT_TOTAL).toBe(179);
    const n = (x: number) => VARIANT_SPECIES.find(s => s.n === x)?.forms.length;
    expect(n(201)).toBe(28);
    expect(n(666)).toBe(20);
    expect(n(869)).toBe(9);
    expect(n(676)).toBe(10);
    // Pas de forme qui tient à un objet ou au combat, ni de différence mâle / femelle.
    for (const x of [493, 773, 487, 888, 1017, 351, 555, 678, 876]) expect(n(x)).toBeUndefined();
  });
  it('chaque forme a un nom français et une image', () => {
    for (const sp of VARIANT_SPECIES) for (const f of sp.forms) expect(f.fr.length, f.id).toBeGreaterThan(0);
  });
});

describe('Formes : lire la colonne « Forme »', () => {
  it('Zarbi : une lettre, même D et L', () => {
    expect(matchVariant(201, 'B')).toBe('unown-b');
    expect(matchVariant(201, 'D')).toBe('unown-d');
    expect(matchVariant(201, 'Lettre L')).toBe('unown-l');
    expect(matchVariant(201, '?')).toBe('unown-question');
    expect(matchVariant(201, '!')).toBe('unown-exclamation');
  });
  it('noms français, anglais, avec ou sans « Motif »', () => {
    expect(matchVariant(666, 'Motif Rivage')).toBe('vivillon-marine');
    expect(matchVariant(666, 'Rivage')).toBe('vivillon-marine');
    expect(matchVariant(666, 'Marine Pattern')).toBe('vivillon-marine');
    expect(matchVariant(666, 'Motif Poké Ball')).toBe('vivillon-poke-ball');
    expect(matchVariant(676, 'Coupe Cœur')).toBe('furfrou-heart');
    expect(matchVariant(710, 'Taille Ultra')).toBe('pumpkaboo-super');
    expect(matchVariant(479, 'Lavage')).toBe('rotom-wash');
    expect(matchVariant(479, 'Motisma Lavage')).toBe('rotom-wash');
    expect(matchVariant(422, 'Mer Orient')).toBe('shellos-east');
    expect(matchVariant(25, 'Casquette Originale')).toBe('pikachu-original-cap');
    expect(matchVariant(901, 'Lune Vermeille')).toBe('ursaluna-bloodmoon');
    expect(matchVariant(718, 'Forme 10 %')).toBe('zygarde-10');
  });
  it('Charmilly : Lait et Mélange ne se confondent pas', () => {
    expect(matchVariant(869, 'Lait Ruby')).toBe('alcremie-ruby-cream-strawberry-sweet');
    expect(matchVariant(869, 'Mélange Ruby')).toBe('alcremie-ruby-swirl-strawberry-sweet');
    expect(matchVariant(869, 'Ruby')).toBeUndefined(); // ambigu : jamais deviné
  });
  it('forme de base, vide ou inconnue', () => {
    expect(matchVariant(676, 'Forme Sauvage')).toBe('furfrou-natural');
    expect(matchVariant(479, 'Normale')).toBe('rotom');
    expect(matchVariant(666, '')).toBeUndefined();
    expect(matchVariant(666, 'Motif Inventé')).toBeUndefined();
    expect(matchVariant(1, 'Motif Rivage')).toBeUndefined(); // espèce sans formes
  });
});

describe('Formes : import et état', () => {
  const csv = `N° Dex,Pokémon,Forme,Chromatique
0201,Zarbi,B,Non
0201,Zarbi,,Non
0666,Prismillon,Motif Rivage,Non
0019,Rattata,d'Alola,Non`;

  it('l’import range la forme lue sur le Pokémon', () => {
    const s = defaultSave();
    const p = parseImport(csv);
    expect(p.rows.map(r => r.variant)).toEqual(['unown-b', undefined, 'vivillon-marine', undefined]);
    expect(p.rows[3].match.key).toBe('19-alola');
    applyImport(s, planImport(s, p));
    const st = variantStates(s);
    expect(st['unown-b']).toBe('home');
    expect(st['vivillon-marine']).toBe('home');
    expect(st['unown-a']).toBe('missing');
    expect(unknownVariants(s)).toEqual({ 201: 1 });
  });

  it('réimport : la forme lue complète un Pokémon déjà connu', () => {
    const s = defaultSave();
    applyImport(s, planImport(s, parseImport(`N° Dex,Pokémon,Chromatique\n0201,Zarbi,Non`)));
    expect(unknownVariants(s)).toEqual({ 201: 1 });
    const id = s.specimens.find(x => x.form === '201')!.id;
    applyImport(s, planImport(s, parseImport(`N° Dex,Pokémon,Forme,Chromatique\n0201,Zarbi,Z,Non`)));
    const z = s.specimens.filter(x => x.form === '201');
    expect(z).toHaveLength(1);
    expect(z[0].id).toBe(id);
    expect(z[0].variant).toBe('unown-z');
    expect(unknownVariants(s)).toEqual({});
  });

  it('coche à la main, gardée par la sauvegarde', () => {
    const s = defaultSave();
    expect(toggleVariant(s, 'furfrou-heart')).toBe(true);
    expect(variantStates(s)['furfrou-heart']).toBe('hand');
    const back = migrate(JSON.parse(JSON.stringify(s)));
    expect(back.formsHave).toEqual({ 'furfrou-heart': true });
    expect(toggleVariant(back, 'furfrou-heart')).toBe(false);
    expect(variantStates(back)['furfrou-heart']).toBe('missing');
    expect(VARIANT_BY_ID['furfrou-heart'].n).toBe(676);
  });
});

describe('Formes : comment les avoir', () => {
  it('une fiche par espèce, et rien de plus', () => {
    for (const sp of VARIANT_SPECIES) expect(VARIANT_TIPS[sp.n]?.length, sp.name).toBeGreaterThan(40);
    expect(Object.keys(VARIANT_TIPS).map(Number).sort((a, b) => a - b)).toEqual(VARIANT_SPECIES.map(s => s.n).sort((a, b) => a - b));
  });
  it('lien Poképédia de l’espèce', () => {
    expect(pokepediaUrl('Prismillon')).toBe('https://www.pokepedia.fr/Prismillon');
    expect(pokepediaUrl('Flabébé')).toBe('https://www.pokepedia.fr/Flab%C3%A9b%C3%A9');
  });
});
