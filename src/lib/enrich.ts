import type { EnrichedTagesplanung } from '@/types/enriched';
import type { Aufgabenkategorien, Mitarbeiter, Tagesplanung } from '@/types/app';
import { extractRecordId } from '@/services/livingAppsService';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function resolveDisplay(url: unknown, map: Map<string, any>, ...fields: string[]): string {
  if (!url) return '';
  const id = extractRecordId(url);
  if (!id) return '';
  const r = map.get(id);
  if (!r) return '';
  return fields.map(f => String(r.fields[f] ?? '')).join(' ').trim();
}

interface TagesplanungMaps {
  mitarbeiterMap: Map<string, Mitarbeiter>;
  aufgabenkategorienMap: Map<string, Aufgabenkategorien>;
}

export function enrichTagesplanung(
  tagesplanung: Tagesplanung[],
  maps: TagesplanungMaps
): EnrichedTagesplanung[] {
  return tagesplanung.map(r => ({
    ...r,
    mitarbeiter_refName: resolveDisplay(r.fields.mitarbeiter_ref, maps.mitarbeiterMap, 'vorname', 'nachname'),
    aufgabe_kategorie_refName: resolveDisplay(r.fields.aufgabe_kategorie_ref, maps.aufgabenkategorienMap, 'kategorie_name'),
  }));
}
