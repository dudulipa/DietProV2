import { useLiveQuery } from 'dexie-react-hooks';
import { lazy, useEffect, useState } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AppShell } from './components/layout/AppShell';
import { OfflineBanner } from './components/layout/OfflineBanner';
import { PageSkeleton } from './components/ui/Skeleton';
import { ToastContainer } from './components/ui/ToastContainer';
import { getProfile } from './db/repositories/profileRepo';
import { ensureTacoSeedLoaded } from './db/seed';
import { DashboardPage } from './features/dashboard/DashboardPage';
import { DiaryPage } from './features/diary/DiaryPage';
import { OnboardingPage } from './features/onboarding/OnboardingPage';
import { SettingsPage } from './features/settings/SettingsPage';
import { WeightPage } from './features/weight/WeightPage';

// Recharts só é baixado por quem abre os gráficos.
const AnalyticsPage = lazy(() => import('./features/analytics/AnalyticsPage').then((module) => ({ default: module.AnalyticsPage })));

const Loading = () => (
  <main className="mx-auto max-w-5xl px-4 py-6 md:px-8">
    <PageSkeleton />
  </main>
);

function AppRoutes() {
  // `null` = banco lido e sem perfil; `undefined` = ainda lendo.
  const profile = useLiveQuery(async () => (await getProfile()) ?? null);
  const [boot, setBoot] = useState<{ ready: boolean; error?: Error }>({ ready: false });

  useEffect(() => {
    ensureTacoSeedLoaded().then(
      () => setBoot({ ready: true }),
      (cause: unknown) => setBoot({ ready: false, error: cause instanceof Error ? cause : new Error(String(cause)) }),
    );
  }, []);

  if (boot.error) throw boot.error;
  if (!boot.ready || profile === undefined) return <Loading />;
  if (!profile?.onboardingCompleted) {
    return (
      <Routes>
        <Route
          path="/onboarding"
          element={
            <>
              {/* Também registra o service worker: o app abre offline já a partir da primeira visita. */}
              <OfflineBanner />
              <OnboardingPage />
            </>
          }
        />
        <Route path="*" element={<Navigate to="/onboarding" replace />} />
      </Routes>
    );
  }
  return (
    <Routes>
      <Route element={<AppShell profile={profile} />}>
        <Route index element={<DashboardPage />} />
        <Route path="diary" element={<DiaryPage />} />
        <Route path="weight" element={<WeightPage />} />
        <Route path="analytics" element={<AnalyticsPage />} />
        <Route path="settings" element={<SettingsPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}

export const App = () => (
  <ErrorBoundary>
    <AppRoutes />
    <ToastContainer />
  </ErrorBoundary>
);
