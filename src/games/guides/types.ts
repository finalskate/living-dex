/* Guides pas à pas : types et petites aides (voir index.ts). */

import type { FormKey } from '../../home/forms';

/** Capture d'écran hébergée par Poképédia. */
export interface GuideImage {
  /** Adresse de l'image elle-même (https://www.pokepedia.fr/images/…). */
  src: string;
  /** Page « Fichier: » de Poképédia (crédit, grand format). */
  page: string;
  caption: string;
}

/** Un endroit : un lieu, ses étapes, ses images. */
export interface GuideSpot {
  title: string;
  /** Zone du jeu (bouton « Voir sur la carte »). */
  zone?: string;
  /** Quand c'est accessible (« après la Ligue »…). */
  when?: string;
  steps: string[];
  images?: GuideImage[];
  /** Ce qui n'est pas confirmé par deux sources : à vérifier en jeu. */
  check?: string;
}

export interface Guide {
  id: string;
  title: string;
  /** Objets que ce guide aide à trouver (noms du sac). */
  items?: string[];
  /** Pokémon que ce guide aide à trouver. */
  forms?: FormKey[];
  /** Missions que ce guide aide à faire (« s22 », « p7 »). */
  missions?: string[];
  /** Une phrase : ce qu'il faut retenir. */
  intro: string;
  /** Schéma dessiné (src/ui/GuideSchemas.tsx), seulement si le plan est sûr. */
  schema?: string;
  /** Liste à cocher de l'appli à ouvrir depuis le guide (Arceus : Flammes Étranges, Zarbi). */
  tool?: 'wisps' | 'unown';
  spots: GuideSpot[];
  /** Méthode de chasse : une idée par ligne. */
  hunt?: string[];
  sources: { label: string; url: string }[];
}

/** Image Poképédia : `file` = nom du fichier, `path` = son chemin (« 5/58 »). */
export const pkp = (path: string, file: string, caption: string): GuideImage => ({
  src: `https://www.pokepedia.fr/images/${path}/${encodeURIComponent(file)}`,
  page: `https://www.pokepedia.fr/Fichier:${encodeURIComponent(file)}`,
  caption
});
/** Page de Poképédia. */
export const pkpPage = (title: string) => ({ label: `Poképédia : ${title.replace(/_/g, ' ')}`, url: `https://www.pokepedia.fr/${encodeURIComponent(title)}` });

/** Rencontres moyennes pour en voir un, à un taux donné (en %). */
export const meanTries = (rate: number) => Math.round(100 / rate);
