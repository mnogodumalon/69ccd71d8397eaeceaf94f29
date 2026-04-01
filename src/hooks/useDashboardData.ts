import { useState, useEffect, useMemo, useCallback } from 'react';
import type { Mitarbeiter, Aufgabenkategorien, Tagesplanung } from '@/types/app';
import { LivingAppsService } from '@/services/livingAppsService';

export function useDashboardData() {
  const [mitarbeiter, setMitarbeiter] = useState<Mitarbeiter[]>([]);
  const [aufgabenkategorien, setAufgabenkategorien] = useState<Aufgabenkategorien[]>([]);
  const [tagesplanung, setTagesplanung] = useState<Tagesplanung[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  const fetchAll = useCallback(async () => {
    setError(null);
    try {
      const [mitarbeiterData, aufgabenkategorienData, tagesplanungData] = await Promise.all([
        LivingAppsService.getMitarbeiter(),
        LivingAppsService.getAufgabenkategorien(),
        LivingAppsService.getTagesplanung(),
      ]);
      setMitarbeiter(mitarbeiterData);
      setAufgabenkategorien(aufgabenkategorienData);
      setTagesplanung(tagesplanungData);
    } catch (err) {
      setError(err instanceof Error ? err : new Error('Fehler beim Laden der Daten'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchAll(); }, [fetchAll]);

  // Silent background refresh (no loading state change → no flicker)
  useEffect(() => {
    async function silentRefresh() {
      try {
        const [mitarbeiterData, aufgabenkategorienData, tagesplanungData] = await Promise.all([
          LivingAppsService.getMitarbeiter(),
          LivingAppsService.getAufgabenkategorien(),
          LivingAppsService.getTagesplanung(),
        ]);
        setMitarbeiter(mitarbeiterData);
        setAufgabenkategorien(aufgabenkategorienData);
        setTagesplanung(tagesplanungData);
      } catch {
        // silently ignore — stale data is better than no data
      }
    }
    function handleRefresh() { void silentRefresh(); }
    window.addEventListener('dashboard-refresh', handleRefresh);
    return () => window.removeEventListener('dashboard-refresh', handleRefresh);
  }, []);

  const mitarbeiterMap = useMemo(() => {
    const m = new Map<string, Mitarbeiter>();
    mitarbeiter.forEach(r => m.set(r.record_id, r));
    return m;
  }, [mitarbeiter]);

  const aufgabenkategorienMap = useMemo(() => {
    const m = new Map<string, Aufgabenkategorien>();
    aufgabenkategorien.forEach(r => m.set(r.record_id, r));
    return m;
  }, [aufgabenkategorien]);

  return { mitarbeiter, setMitarbeiter, aufgabenkategorien, setAufgabenkategorien, tagesplanung, setTagesplanung, loading, error, fetchAll, mitarbeiterMap, aufgabenkategorienMap };
}