// AUTOMATICALLY GENERATED TYPES - DO NOT EDIT

export type LookupValue = { key: string; label: string };
export type GeoLocation = { lat: number; long: number; info?: string };

export interface Mitarbeiter {
  record_id: string;
  createdat: string;
  updatedat: string | null;
  fields: {
    vorname?: string;
    nachname?: string;
    rolle?: LookupValue;
    abteilung?: string;
    email?: string;
    telefon?: string;
    notizen_mitarbeiter?: string;
  };
}

export interface Aufgabenkategorien {
  record_id: string;
  createdat: string;
  updatedat: string | null;
  fields: {
    kategorie_name?: string;
    kategorie_beschreibung?: string;
    prioritaet?: LookupValue;
    farbe?: LookupValue;
  };
}

export interface Tagesplanung {
  record_id: string;
  createdat: string;
  updatedat: string | null;
  fields: {
    datum?: string; // Format: YYYY-MM-DD oder ISO String
    mitarbeiter_ref?: string; // applookup -> URL zu 'Mitarbeiter' Record
    aufgabe_kategorie_ref?: string; // applookup -> URL zu 'Aufgabenkategorien' Record
    aufgabe_titel?: string;
    aufgabe_beschreibung?: string;
    status?: LookupValue;
    prioritaet_aufgabe?: LookupValue;
    geplante_dauer?: number;
    zeit_von?: string;
    zeit_bis?: string;
    notizen_aufgabe?: string;
  };
}

export const APP_IDS = {
  MITARBEITER: '69ccd700440885132932b86f',
  AUFGABENKATEGORIEN: '69ccd705674c82b1735d8827',
  TAGESPLANUNG: '69ccd706f9d447999fd85eb1',
} as const;


export const LOOKUP_OPTIONS: Record<string, Record<string, {key: string, label: string}[]>> = {
  'mitarbeiter': {
    rolle: [{ key: "entwicklung", label: "Entwicklung" }, { key: "qualitaetssicherung", label: "Qualitätssicherung" }, { key: "support", label: "Support" }, { key: "projektleitung", label: "Projektleitung" }, { key: "design", label: "Design" }, { key: "vertrieb", label: "Vertrieb" }, { key: "administration", label: "Administration" }, { key: "head_of_marketing", label: "Head of Marketing" }],
  },
  'aufgabenkategorien': {
    prioritaet: [{ key: "niedrig", label: "Niedrig" }, { key: "mittel", label: "Mittel" }, { key: "hoch", label: "Hoch" }, { key: "kritisch", label: "Kritisch" }],
    farbe: [{ key: "blau", label: "Blau" }, { key: "gruen", label: "Grün" }, { key: "gelb", label: "Gelb" }, { key: "orange", label: "Orange" }, { key: "rot", label: "Rot" }, { key: "lila", label: "Lila" }, { key: "grau", label: "Grau" }],
  },
  'tagesplanung': {
    status: [{ key: "offen", label: "Offen" }, { key: "in_bearbeitung", label: "In Bearbeitung" }, { key: "abgeschlossen", label: "Abgeschlossen" }, { key: "blockiert", label: "Blockiert" }, { key: "verschoben", label: "Verschoben" }],
    prioritaet_aufgabe: [{ key: "niedrig", label: "Niedrig" }, { key: "mittel", label: "Mittel" }, { key: "hoch", label: "Hoch" }, { key: "kritisch", label: "Kritisch" }],
  },
};

export const FIELD_TYPES: Record<string, Record<string, string>> = {
  'mitarbeiter': {
    'vorname': 'string/text',
    'nachname': 'string/text',
    'rolle': 'lookup/select',
    'abteilung': 'string/text',
    'email': 'string/email',
    'telefon': 'string/tel',
    'notizen_mitarbeiter': 'string/textarea',
  },
  'aufgabenkategorien': {
    'kategorie_name': 'string/text',
    'kategorie_beschreibung': 'string/textarea',
    'prioritaet': 'lookup/radio',
    'farbe': 'lookup/select',
  },
  'tagesplanung': {
    'datum': 'date/date',
    'mitarbeiter_ref': 'applookup/select',
    'aufgabe_kategorie_ref': 'applookup/select',
    'aufgabe_titel': 'string/text',
    'aufgabe_beschreibung': 'string/textarea',
    'status': 'lookup/select',
    'prioritaet_aufgabe': 'lookup/radio',
    'geplante_dauer': 'number',
    'zeit_von': 'string/text',
    'zeit_bis': 'string/text',
    'notizen_aufgabe': 'string/textarea',
  },
};

type StripLookup<T> = {
  [K in keyof T]: T[K] extends LookupValue | undefined ? string | LookupValue | undefined
    : T[K] extends LookupValue[] | undefined ? string[] | LookupValue[] | undefined
    : T[K];
};

// Helper Types for creating new records (lookup fields as plain strings for API)
export type CreateMitarbeiter = StripLookup<Mitarbeiter['fields']>;
export type CreateAufgabenkategorien = StripLookup<Aufgabenkategorien['fields']>;
export type CreateTagesplanung = StripLookup<Tagesplanung['fields']>;