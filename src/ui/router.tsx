import { Capacitor } from '@capacitor/core';
import { createBrowserRouter, Navigate } from 'react-router-dom';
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
import { LandingRoute } from './routes/landing';

const isStandalonePwa =
  typeof window !== 'undefined' &&
  (((window.navigator as Navigator & { standalone?: boolean }).standalone === true) ||
    window.matchMedia('(display-mode: standalone)').matches);

const isNativeApp = Capacitor.isNativePlatform() || isStandalonePwa;

export const router = createBrowserRouter([
  { path: '/welcome', element: <WelcomeRoute /> },
  { path: '/landing', element: <LandingRoute /> },
  ...(isNativeApp ? [] : [{ path: '/', element: <LandingRoute /> }]),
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
  { path: '*', element: <Navigate to="/" replace /> },
]);
