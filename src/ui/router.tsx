import { lazy, Suspense, type ReactNode } from 'react';
import { createBrowserRouter, Navigate } from 'react-router-dom';
import { getAppHomePath, isStandaloneOrNativeApp } from '../core/appEnv';
import { AppShell } from './shell/AppShell';
import { HomeRoute } from './routes/home';
import { AddFlowRoute } from './routes/add';
import { ActivityRoute } from './routes/activity';
import { ReceiptDetailRoute } from './routes/activity/ReceiptDetailRoute';
import { WalletsRoute } from './routes/wallets';
import { GoalsRoute } from './routes/goals';
import { InsightsRoute } from './routes/insights';
import { BudgetsRoute } from './routes/budgets';
import { SummaryRoute } from './routes/summary';
import { ShareStudioRoute } from './routes/share';
import { MascotRoute } from './routes/mascot';
import { AquariumRoute } from './routes/aquarium';
import { ChatRoute } from './routes/chat';
import { SettingsRoute } from './routes/settings';
import { WelcomeRoute } from './routes/welcome';
import { IntroDemoRoute } from './routes/intro-demo';

const LandingRoute = lazy(() =>
  import('./routes/landing').then((m) => ({ default: m.LandingRoute })),
);
const BetaRegisterRoute = lazy(() =>
  import('./routes/beta').then((m) => ({ default: m.BetaRegisterRoute })),
);

function withLazy(node: ReactNode) {
  return (
    <Suspense
      fallback={
        <div
          style={{
            minHeight: '40vh',
            backgroundColor: 'var(--bg-page)',
          }}
          aria-busy="true"
        />
      }
    >
      {node}
    </Suspense>
  );
}

const isNativeApp = isStandaloneOrNativeApp();

export const router = createBrowserRouter([
  { path: '/welcome', element: <WelcomeRoute /> },
  { path: '/landing', element: withLazy(<LandingRoute />) },
  { path: '/beta', element: withLazy(<BetaRegisterRoute />) },
  { path: '/register', element: <Navigate to="/beta" replace /> },
  { path: '/join', element: <Navigate to="/beta" replace /> },
  { path: '/beta-tester', element: <Navigate to="/beta" replace /> },
  { path: '/intro-demo', element: <IntroDemoRoute /> },
  ...(isNativeApp ? [] : [{ path: '/', element: withLazy(<LandingRoute />) }]),
  {
    element: <AppShell />,
    children: [
      ...(isNativeApp ? [{ path: '/', element: <HomeRoute /> }] : []),
      { path: '/home', element: <HomeRoute /> },
      { path: '/add', element: <AddFlowRoute /> },
      { path: '/activity', element: <ActivityRoute /> },
      { path: '/activity/:id', element: <ReceiptDetailRoute /> },
      { path: '/wallets', element: <WalletsRoute /> },
      { path: '/goals', element: <GoalsRoute /> },
      { path: '/insights', element: <InsightsRoute /> },
      { path: '/budgets', element: <BudgetsRoute /> },
      { path: '/summary', element: <SummaryRoute /> },
      { path: '/share', element: <ShareStudioRoute /> },
      { path: '/mascot', element: <MascotRoute /> },
      { path: '/aquarium', element: <AquariumRoute /> },
      { path: '/chat', element: <ChatRoute /> },
      { path: '/settings', element: <SettingsRoute /> },
    ],
  },
  { path: '*', element: <Navigate to={getAppHomePath()} replace /> },
]);
