import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeft,
  FlaskConical,
  FolderKanban,
  Globe,
  Layers,
  Menu,
  MessageSquare,
  Palette,
  Sparkles,
  Terminal,
  X,
} from 'lucide-react';
import '../styles/vyron-ai-lab.css';
import { AiPlayground } from './vyron-lab/AiPlayground';
import { CodeStudio } from './vyron-lab/CodeStudio';
import { DesignStudio } from './vyron-lab/DesignStudio';
import { ProjectStudio } from './vyron-lab/ProjectStudio';
import { LAB_BASE_PATH, LAB_STUDIOS, LabStudioId, resolveStudioFromPath } from './vyron-lab/types';
import { UiStudio } from './vyron-lab/UiStudio';
import { WebsiteStudio } from './vyron-lab/WebsiteStudio';

const STUDIO_ICONS: Record<LabStudioId, React.ComponentType<{ className?: string }>> = {
  ui: Layers,
  code: Terminal,
  website: Globe,
  playground: MessageSquare,
  project: FolderKanban,
  design: Palette,
};

function navigateAppPath(path: string): void {
  if (typeof window === 'undefined') return;
  if (window.location.pathname !== path) {
    window.history.pushState({}, '', path);
  }
  window.dispatchEvent(new PopStateEvent('popstate'));
}

const VyronAILab: React.FC = () => {
  const [activeStudio, setActiveStudio] = useState<LabStudioId>(() =>
    typeof window !== 'undefined' ? resolveStudioFromPath(window.location.pathname) : 'ui',
  );
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const currentStudio = LAB_STUDIOS.find((studio) => studio.id === activeStudio) ?? LAB_STUDIOS[0];

  useEffect(() => {
    const onPopState = () => {
      if (window.location.pathname.startsWith(LAB_BASE_PATH)) {
        setActiveStudio(resolveStudioFromPath(window.location.pathname));
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    const previousTitle = document.title;
    document.title = `${currentStudio.title} — VYRON AI LAB`;
    return () => {
      document.title = previousTitle;
    };
  }, [currentStudio.title]);

  useEffect(() => {
    if (!mobileNavOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMobileNavOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileNavOpen]);

  const handleSelectStudio = (studioId: LabStudioId) => {
    const target = `${LAB_BASE_PATH}/${studioId}`;
    setActiveStudio(studioId);
    setMobileNavOpen(false);
    if (typeof window !== 'undefined' && window.location.pathname !== target) {
      window.history.pushState({}, '', target);
    }
  };

  const renderStudioWorkspace = () => {
    switch (activeStudio) {
      case 'ui':
        return <UiStudio />;
      case 'code':
        return <CodeStudio />;
      case 'website':
        return <WebsiteStudio />;
      case 'playground':
        return <AiPlayground />;
      case 'project':
        return <ProjectStudio />;
      case 'design':
        return <DesignStudio />;
      default:
        return <UiStudio />;
    }
  };

  const navContent = (
    <>
      <div className="px-4 h-14 flex items-center justify-between vlab-hairline-b shrink-0">
        <button
          type="button"
          onClick={() => handleSelectStudio('ui')}
          className="flex items-center gap-2.5 text-left min-w-0 cursor-pointer"
        >
          <span className="w-8 h-8 rounded-lg vlab-brand-mark flex items-center justify-center shrink-0">
            <FlaskConical className="w-4 h-4 text-white" />
          </span>
          <span className="min-w-0">
            <span className="block text-sm font-semibold tracking-tight text-white truncate">VYRON AI LAB</span>
          </span>
        </button>
        <button
          type="button"
          onClick={() => setMobileNavOpen(false)}
          aria-label="Close navigation menu"
          className="lg:hidden p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800/70 transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1" aria-label="Vyron AI Lab studios">
        {LAB_STUDIOS.map((studio) => {
          const Icon = STUDIO_ICONS[studio.id];
          const isActive = studio.id === activeStudio;
          return (
            <button
              key={studio.id}
              type="button"
              data-active={isActive}
              aria-current={isActive ? 'page' : undefined}
              onClick={() => handleSelectStudio(studio.id)}
              className="vlab-nav-item w-full flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-xl text-sm font-medium cursor-pointer"
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-blue-300' : 'text-slate-400'}`} />
                <span className="truncate whitespace-nowrap">{studio.label}</span>
              </span>
              <span className="vlab-mono text-[11px] opacity-65 shrink-0">{studio.index}</span>
            </button>
          );
        })}
      </nav>

      <div className="p-3 vlab-hairline-t space-y-1 shrink-0">
        <button
          type="button"
          onClick={() => navigateAppPath('/liquid-glass-studio')}
          className="vlab-nav-item w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium cursor-pointer"
        >
          <Sparkles className="w-3.5 h-3.5 text-violet-400 shrink-0" />
          <span className="truncate whitespace-nowrap">Liquid Glass Studio</span>
        </button>
        <button
          type="button"
          onClick={() => navigateAppPath('/')}
          className="vlab-nav-item w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5 text-slate-400 shrink-0" />
          <span className="truncate whitespace-nowrap">Return to VYRON AI</span>
        </button>
      </div>
    </>
  );

  return (
    <div className="vyron-ai-lab-root flex min-h-dvh">
      <div className="vlab-backdrop" aria-hidden="true" />
      <div className="vlab-grid-overlay" aria-hidden="true" />

      <aside className="hidden lg:flex flex-col w-[252px] shrink-0 vlab-sidebar sticky top-0 h-dvh z-20">
        {navContent}
      </aside>

      <AnimatePresence>
        {mobileNavOpen && (
          <div className="fixed inset-0 z-40 lg:hidden flex">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.16 }}
              onClick={() => setMobileNavOpen(false)}
              className="fixed inset-0 bg-slate-950/75 backdrop-blur-xs"
            />
            <motion.aside
              initial={{ x: -260 }}
              animate={{ x: 0 }}
              exit={{ x: -260 }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              className="relative z-10 w-[260px] max-w-[82vw] h-full flex flex-col vlab-sidebar"
            >
              {navContent}
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      <div className="flex-1 min-w-0 flex flex-col relative z-10">
        <header className="vlab-topbar sticky top-0 z-20 h-14 px-4 sm:px-6 flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Open studio navigation"
              className="lg:hidden p-1.5 -ml-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800/70 transition-colors cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-xs sm:text-sm min-w-0">
              <span className="text-slate-400 font-medium whitespace-nowrap hidden sm:inline">VYRON AI LAB</span>
              <span className="text-slate-600 hidden sm:inline" aria-hidden="true">
                /
              </span>
              <span className="text-white font-semibold truncate">{currentStudio.title}</span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => navigateAppPath('/')}
            className="vlab-btn-secondary inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Site</span>
          </button>
        </header>

        <main className="flex-1 w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-6">
          <div className="mb-6">
            <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-white vlab-heading-balance">
              {currentStudio.title}
            </h1>
            <p className="text-sm text-slate-400 mt-1 max-w-2xl leading-relaxed">{currentStudio.summary}</p>
          </div>

          <AnimatePresence mode="wait">
            <motion.div
              key={activeStudio}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
            >
              {renderStudioWorkspace()}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>
    </div>
  );
};

export default VyronAILab;
