import { useEffect } from 'react';
import { RouterProvider } from 'react-router-dom';
import { useFlowStore } from './state/useFlowStore';
import { AppIconSync } from './ui/mascot/AppIconSync';
import { router } from './ui/router';

export function App() {
  const hydrate = useFlowStore((s) => s.hydrate);

  useEffect(() => {
    void hydrate();
  }, [hydrate]);

  return (
    <>
      <AppIconSync />
      <RouterProvider router={router} />
    </>
  );
}
