import { HashRouter, Routes, Route } from 'react-router-dom';
import { lazy, Suspense } from 'react';
import { ActionsProvider } from '@/context/ActionsContext';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { Layout } from '@/components/Layout';
import DashboardOverview from '@/pages/DashboardOverview';
import AdminPage from '@/pages/AdminPage';
import MitarbeiterPage from '@/pages/MitarbeiterPage';
import AufgabenkategorienPage from '@/pages/AufgabenkategorienPage';
import TagesplanungPage from '@/pages/TagesplanungPage';

const TagesplanErstellenPage = lazy(() => import('@/pages/intents/TagesplanErstellenPage'));
const TagesstatusAktualisierenPage = lazy(() => import('@/pages/intents/TagesstatusAktualisierenPage'));

export default function App() {
  return (
    <ErrorBoundary>
      <HashRouter>
        <ActionsProvider>
          <Routes>
            <Route element={<Layout />}>
              <Route index element={<DashboardOverview />} />
              <Route path="mitarbeiter" element={<MitarbeiterPage />} />
              <Route path="aufgabenkategorien" element={<AufgabenkategorienPage />} />
              <Route path="tagesplanung" element={<TagesplanungPage />} />
              <Route path="admin" element={<AdminPage />} />
              <Route path="intents/tagesplan-erstellen" element={<Suspense><TagesplanErstellenPage /></Suspense>} />
              <Route path="intents/tagesstatus-aktualisieren" element={<Suspense><TagesstatusAktualisierenPage /></Suspense>} />
            </Route>
          </Routes>
        </ActionsProvider>
      </HashRouter>
    </ErrorBoundary>
  );
}
