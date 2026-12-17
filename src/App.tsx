import { useEffect } from 'react';
import { RouterProvider } from 'react-router-dom';
import { useFlowStore } from './state/useFlowStore';
import { AppIconSync } from './ui/mascot/AppIconSync';
import { router } from './ui/router';

export function App() {
  const hydrate = useFlowStore((s) => s.hydrate);
  const hydrated = useFlowStore((s) => s.hydrated);

  useEffect(() => {
    void hydrate();
  }, [hydrate]);

  if (!hydrated) {
    return (
      <>
        <AppIconSync />
        <div
          style={{
            minHeight: '100dvh',
            backgroundColor: 'var(--bg-page)',
          }}
          aria-busy="true"
        />
      </>
    );
  }

  return (
    <>
      <AppIconSync />
      <RouterProvider router={router} />
    </>
  );
}
