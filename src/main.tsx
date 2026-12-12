import {StrictMode, Suspense, lazy, useEffect, useState} from 'react';
import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';

const LiquidGlassStudio = lazy(() => import('./components/modules/liquid-glass/LiquidGlassStudio.tsx'));
const VyronAILab = lazy(() => import('./components/VyronAILab.tsx'));

type StandaloneRoute = 'liquid-glass' | 'vyron-lab' | null;

function getStandaloneRoute(): StandaloneRoute {
  if (typeof window === 'undefined') return null;
  const normalized = window.location.pathname.replace(/\/+$/, '');
  if (normalized === '/liquid-glass-studio') return 'liquid-glass';
  if (normalized === '/vyron-ai-lab' || normalized.startsWith('/vyron-ai-lab/')) return 'vyron-lab';
  return null;
}

function RootEntry() {
  const [standaloneRoute, setStandaloneRoute] = useState<StandaloneRoute>(() => getStandaloneRoute());

  useEffect(() => {
    const onPopState = () => setStandaloneRoute(getStandaloneRoute());
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  if (standaloneRoute === 'liquid-glass') {
    return (
      <Suspense fallback={<div className="min-h-screen bg-[#0b0f17] text-slate-300 flex items-center justify-center text-sm">Loading Liquid Glass Studio...</div>}>
        <LiquidGlassStudio />
      </Suspense>
    );
  }

  if (standaloneRoute === 'vyron-lab') {
    return (
      <Suspense fallback={<div className="min-h-screen bg-[#070b14] text-slate-300 flex items-center justify-center text-sm">Loading VYRON AI LAB...</div>}>
        <VyronAILab />
      </Suspense>
    );
  }

  return <App />;
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <RootEntry />
  </StrictMode>,
);
