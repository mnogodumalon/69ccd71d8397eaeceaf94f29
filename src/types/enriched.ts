import type { Tagesplanung } from './app';

export type EnrichedTagesplanung = Tagesplanung & {
  mitarbeiter_refName: string;
  aufgabe_kategorie_refName: string;
};
