import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, Check, Copy, RotateCcw, Shuffle } from 'lucide-react';
import { generateCodeByLanguage, getExportFileName } from './codeGenerator';
import { StudioCodeDock } from './StudioCodeDock';
import { StudioInspector } from './StudioInspector';
import { StudioPresetsPanel } from './StudioPresetsPanel';
import { StudioPreviewStage } from './StudioPreviewStage';
import { LIQUID_GLASS_STUDIO_SCOPED_CSS } from './studioStyles';
import {
  BackdropId,
  CodeLanguage,
  COMPONENT_PRESETS,
  ComponentPresetId,
  createRandomizedGlassConfig,
  DEFAULT_GLASS_CONFIG,
  DEFAULT_SAMPLE_COPY,
  GlassConfig,
  loadSavedGlassPresets,
  persistSavedGlassPresets,
  SampleCopy,
  SavedGlassPreset,
  StudioShellTheme,
  ViewportFrame,
} from './types';

type SidebarTab = 'controls' | 'presets';
type MobileTab = 'controls' | 'code' | 'presets';

export default function LiquidGlassStudio() {
  const [component, setComponent] = useState<ComponentPresetId>('card');
  const [config, setConfig] = useState<GlassConfig>(() => ({ ...DEFAULT_GLASS_CONFIG }));
  const [copy, setCopy] = useState<SampleCopy>(() => ({ ...DEFAULT_SAMPLE_COPY }));
  const [activeMaterialId, setActiveMaterialId] = useState<string | null>('clear-ice');
  const [backdrop, setBackdrop] = useState<BackdropId>('prism-arch');
  const [customBackdropUrl, setCustomBackdropUrl] = useState<string | null>(null);
  const [viewport, setViewport] = useState<ViewportFrame>('full');
  const [codeTab, setCodeTab] = useState<CodeLanguage>('css');
  const [codeExpanded, setCodeExpanded] = useState(true);
  const [sidebarTab, setSidebarTab] = useState<SidebarTab>('controls');
  const [mobileTab, setMobileTab] = useState<MobileTab>('controls');
  const [shellTheme, setShellTheme] = useState<StudioShellTheme>('dark');
  const [savedPresets, setSavedPresets] = useState<SavedGlassPreset[]>(() =>
    loadSavedGlassPresets()
  );
  const [storageNotice, setStorageNotice] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState<string | null>(null);
  const copyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const previousTitle = document.title;
    document.title = 'Liquid Glass Studio — VYRON AI';
    return () => {
      document.title = previousTitle;
      if (copyTimerRef.current) window.clearTimeout(copyTimerRef.current);
    };
  }, []);

  const generatedCode = useMemo(
    () => generateCodeByLanguage(codeTab, component, config, copy),
    [codeTab, component, config, copy]
  );

  const exportFileName = useMemo(
    () => getExportFileName(component, codeTab),
    [component, codeTab]
  );

  const handleConfigChange = useCallback(
    <K extends keyof GlassConfig>(key: K, value: GlassConfig[K]) => {
      setActiveMaterialId(null);
      setConfig((prev) => ({ ...prev, [key]: value }));
    },
    []
  );

  const handleCopyTextChange = useCallback(
    <K extends keyof SampleCopy>(key: K, value: SampleCopy[K]) => {
      setCopy((prev) => ({ ...prev, [key]: value }));
    },
    []
  );

  const handleSelectMaterial = useCallback((id: string, nextConfig: GlassConfig) => {
    setActiveMaterialId(id);
    setConfig({ ...nextConfig });
  }, []);

  const handleReset = useCallback(() => {
    setActiveMaterialId('clear-ice');
    setConfig({ ...DEFAULT_GLASS_CONFIG });
    setCopy({ ...DEFAULT_SAMPLE_COPY });
  }, []);

  const handleRandomize = useCallback(() => {
    setActiveMaterialId(null);
    setConfig(createRandomizedGlassConfig());
  }, []);

  const handleSavePreset = useCallback(
    (name: string) => {
      const nextPreset: SavedGlassPreset = {
        id: `lgs_${Date.now()}`,
        name,
        component,
        config: { ...config },
        createdAt: Date.now(),
      };
      setSavedPresets((prev) => {
        const updated = [nextPreset, ...prev];
        const ok = persistSavedGlassPresets(updated);
        setStorageNotice(ok ? null : 'Could not save to browser storage (storage limit reached).');
        return updated;
      });
    },
    [component, config]
  );

  const handleLoadSavedPreset = useCallback((preset: SavedGlassPreset) => {
    setComponent(preset.component);
    setConfig({ ...preset.config });
    setActiveMaterialId(null);
  }, []);

  const handleDeleteSavedPreset = useCallback((id: string) => {
    setSavedPresets((prev) => {
      const updated = prev.filter((item) => item.id !== id);
      persistSavedGlassPresets(updated);
      return updated;
    });
  }, []);

  const handleCopyCode = useCallback(async () => {
    setCopyError(null);
    let success = false;

    if (navigator.clipboard && window.isSecureContext) {
      try {
        await navigator.clipboard.writeText(generatedCode);
        success = true;
      } catch {
        success = false;
      }
    }

    if (!success) {
      try {
        const textarea = document.createElement('textarea');
        textarea.value = generatedCode;
        textarea.setAttribute('readonly', '');
        textarea.style.position = 'fixed';
        textarea.style.opacity = '0';
        document.body.appendChild(textarea);
        textarea.select();
        success = document.execCommand('copy');
        document.body.removeChild(textarea);
      } catch {
        success = false;
      }
    }

    if (success) {
      setCopied(true);
      if (copyTimerRef.current) window.clearTimeout(copyTimerRef.current);
      copyTimerRef.current = window.setTimeout(() => setCopied(false), 1800);
    } else {
      setCopyError('Copy blocked — select and copy directly.');
    }
  }, [generatedCode]);

  const handleDownloadCode = useCallback(() => {
    const blob = new Blob([generatedCode], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = exportFileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }, [generatedCode, exportFileName]);

  const handleReturnHome = () => {
    window.location.assign('/');
  };

  const isDark = shellTheme === 'dark';
  const rootThemeClass = isDark
    ? 'bg-[#0b0f17] text-slate-100'
    : 'bg-[#f4f6f9] text-slate-900';
  const panelClass = isDark
    ? 'bg-[#111622] border-white/[0.09]'
    : 'bg-white border-slate-900/[0.08]';
  const segWrap = isDark ? 'bg-white/[0.05]' : 'bg-slate-100';
  const segActive = isDark
    ? 'bg-slate-800 text-white shadow-xs'
    : 'bg-white text-slate-900 shadow-xs';
  const segIdle = isDark
    ? 'text-slate-400 hover:text-slate-100'
    : 'text-slate-600 hover:text-slate-900';

  return (
    <div
      data-shell={shellTheme}
      className={`lgs-root min-h-screen lg:h-screen flex flex-col font-['Poppins',sans-serif] overflow-x-hidden lg:overflow-hidden ${rootThemeClass}`}
    >
      <style>{LIQUID_GLASS_STUDIO_SCOPED_CSS}</style>

      {/* Single-Row Three-Zone Header */}
      <header
        className={`sticky top-0 z-30 h-14 px-4 sm:px-6 border-b flex items-center justify-between gap-8 shrink-0 ${panelClass}`}
      >
        <span className="text-[15px] sm:text-base font-semibold tracking-tight whitespace-nowrap shrink-0">
          Liquid Glass Studio
        </span>

        <nav
          aria-label="Component presets"
          className="hidden lg:flex items-center gap-6 text-sm font-medium min-w-0"
        >
          {COMPONENT_PRESETS.map((item) => {
            const active = component === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setComponent(item.id)}
                className={`relative py-1 whitespace-nowrap shrink-0 cursor-pointer transition-colors bg-transparent border-0 ${
                  active
                    ? isDark
                      ? 'text-white'
                      : 'text-slate-950'
                    : isDark
                      ? 'text-slate-400 hover:text-slate-100'
                      : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {item.label}
                {active && (
                  <span
                    aria-hidden="true"
                    className="absolute left-0 right-0 -bottom-[15px] h-[2px] bg-sky-500"
                  />
                )}
              </button>
            );
          })}
        </nav>

        <button
          type="button"
          onClick={handleCopyCode}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0369a1] hover:bg-[#0284c7] text-white text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors min-h-[36px] focus-visible:outline-2 focus-visible:outline-sky-500 focus-visible:outline-offset-2"
        >
          {copied ? (
            <Check className="w-3.5 h-3.5 shrink-0" />
          ) : (
            <Copy className="w-3.5 h-3.5 shrink-0" />
          )}
          <span>{copied ? 'Copied' : 'Copy Code'}</span>
        </button>
      </header>

      {/* Mobile & Tablet Horizontal Component Strip */}
      <div
        className={`lg:hidden flex items-center justify-between gap-3 px-4 py-2 border-b overflow-x-auto no-scrollbar ${panelClass}`}
      >
        <button
          type="button"
          onClick={handleReturnHome}
          className={`inline-flex items-center gap-1 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer min-h-[36px] pr-2 border-r ${
            isDark
              ? 'text-slate-300 border-white/[0.09]'
              : 'text-slate-700 border-slate-900/[0.09]'
          }`}
        >
          <ArrowLeft className="w-3.5 h-3.5 shrink-0" />
          <span>VYRON AI</span>
        </button>

        <div className="flex items-center gap-1 shrink-0">
          {COMPONENT_PRESETS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setComponent(item.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap shrink-0 cursor-pointer transition-colors min-h-[36px] ${
                component === item.id ? segActive : segIdle
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {/* Main Responsive Studio Workspace */}
      <div className="flex-1 min-h-0 flex flex-col lg:flex-row">
        {/* Desktop Left Sidebar */}
        <aside
          aria-label="Design controls and presets"
          className={`hidden lg:flex lg:flex-col w-[300px] xl:w-[316px] shrink-0 border-r min-h-0 ${panelClass}`}
        >
          <div
            className={`flex items-center justify-between gap-2 px-4 py-2.5 border-b shrink-0 ${
              isDark ? 'border-white/[0.08]' : 'border-slate-900/[0.08]'
            }`}
          >
            <button
              type="button"
              onClick={handleReturnHome}
              className={`inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap cursor-pointer transition-colors ${
                isDark ? 'text-slate-400 hover:text-white' : 'text-slate-600 hover:text-slate-950'
              }`}
            >
              <ArrowLeft className="w-3.5 h-3.5 shrink-0" />
              <span>Back to VYRON AI</span>
            </button>

            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={handleRandomize}
                title="Randomize glass parameters"
                aria-label="Randomize glass parameters"
                className={`inline-flex items-center justify-center w-8 h-8 rounded-md transition-colors cursor-pointer ${
                  isDark
                    ? 'text-slate-400 hover:text-white hover:bg-white/[0.06]'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                }`}
              >
                <Shuffle className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={handleReset}
                title="Reset to default style"
                aria-label="Reset to default style"
                className={`inline-flex items-center justify-center w-8 h-8 rounded-md transition-colors cursor-pointer ${
                  isDark
                    ? 'text-slate-400 hover:text-white hover:bg-white/[0.06]'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                }`}
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div
            className={`px-4 py-2.5 border-b shrink-0 ${
              isDark ? 'border-white/[0.08]' : 'border-slate-900/[0.08]'
            }`}
          >
            <div className={`grid grid-cols-2 gap-1 p-0.5 rounded-lg ${segWrap}`}>
              <button
                type="button"
                onClick={() => setSidebarTab('controls')}
                className={`py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                  sidebarTab === 'controls' ? segActive : segIdle
                }`}
              >
                Controls
              </button>
              <button
                type="button"
                onClick={() => setSidebarTab('presets')}
                className={`py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                  sidebarTab === 'presets' ? segActive : segIdle
                }`}
              >
                Presets
              </button>
            </div>
          </div>

          <div className="flex-1 min-h-0 overflow-y-auto">
            {sidebarTab === 'controls' ? (
              <StudioInspector
                component={component}
                config={config}
                onChange={handleConfigChange}
                copy={copy}
                onCopyChange={handleCopyTextChange}
                shellTheme={shellTheme}
              />
            ) : (
              <StudioPresetsPanel
                currentConfig={config}
                currentComponent={component}
                activeMaterialId={activeMaterialId}
                onSelectMaterial={handleSelectMaterial}
                savedPresets={savedPresets}
                onSavePreset={handleSavePreset}
                onLoadSavedPreset={handleLoadSavedPreset}
                onDeleteSavedPreset={handleDeleteSavedPreset}
                storageNotice={storageNotice}
                shellTheme={shellTheme}
              />
            )}
          </div>
        </aside>

        {/* Right Primary Canvas + Desktop Code Dock */}
        <main className="flex-1 min-w-0 min-h-0 flex flex-col">
          <StudioPreviewStage
            component={component}
            config={config}
            copy={copy}
            backdrop={backdrop}
            onBackdropChange={setBackdrop}
            customBackdropUrl={customBackdropUrl}
            onCustomBackdropUpload={(url) => {
              setCustomBackdropUrl(url);
              setBackdrop('custom');
            }}
            viewport={viewport}
            onViewportChange={setViewport}
            shellTheme={shellTheme}
            onToggleShellTheme={() =>
              setShellTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))
            }
          />

          {/* Desktop Code Dock */}
          <div className="hidden lg:block shrink-0">
            <StudioCodeDock
              activeTab={codeTab}
              onTabChange={setCodeTab}
              code={generatedCode}
              fileName={exportFileName}
              copied={copied}
              copyError={copyError}
              onCopy={handleCopyCode}
              onDownload={handleDownloadCode}
              expanded={codeExpanded}
              onToggleExpanded={() => setCodeExpanded((prev) => !prev)}
              shellTheme={shellTheme}
            />
          </div>

          {/* Mobile & Tablet Segmented Drawer */}
          <div className={`lg:hidden flex flex-col border-t ${panelClass}`}>
            <div
              className={`flex items-center justify-between gap-2 px-4 py-2.5 border-b ${
                isDark ? 'border-white/[0.08]' : 'border-slate-900/[0.08]'
              }`}
            >
              <div className={`inline-grid grid-cols-3 gap-1 p-0.5 rounded-lg flex-1 ${segWrap}`}>
                {(
                  [
                    { id: 'controls', label: 'Controls' },
                    { id: 'code', label: 'Code' },
                    { id: 'presets', label: 'Presets' },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setMobileTab(tab.id)}
                    className={`py-2 text-xs font-medium rounded-md transition-colors cursor-pointer min-h-[38px] ${
                      mobileTab === tab.id ? segActive : segIdle
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={handleRandomize}
                  aria-label="Randomize glass parameters"
                  className={`inline-flex items-center justify-center w-10 h-10 rounded-md cursor-pointer ${
                    isDark ? 'text-slate-300 hover:bg-white/[0.06]' : 'text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <Shuffle className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={handleReset}
                  aria-label="Reset to default style"
                  className={`inline-flex items-center justify-center w-10 h-10 rounded-md cursor-pointer ${
                    isDark ? 'text-slate-300 hover:bg-white/[0.06]' : 'text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <RotateCcw className="w-4 h-4" />
                </button>
              </div>
            </div>

            {mobileTab === 'controls' && (
              <StudioInspector
                component={component}
                config={config}
                onChange={handleConfigChange}
                copy={copy}
                onCopyChange={handleCopyTextChange}
                shellTheme={shellTheme}
              />
            )}
            {mobileTab === 'code' && (
              <StudioCodeDock
                activeTab={codeTab}
                onTabChange={setCodeTab}
                code={generatedCode}
                fileName={exportFileName}
                copied={copied}
                copyError={copyError}
                onCopy={handleCopyCode}
                onDownload={handleDownloadCode}
                expanded={true}
                shellTheme={shellTheme}
                isMobileView={true}
              />
            )}
            {mobileTab === 'presets' && (
              <StudioPresetsPanel
                currentConfig={config}
                currentComponent={component}
                activeMaterialId={activeMaterialId}
                onSelectMaterial={handleSelectMaterial}
                savedPresets={savedPresets}
                onSavePreset={handleSavePreset}
                onLoadSavedPreset={handleLoadSavedPreset}
                onDeleteSavedPreset={handleDeleteSavedPreset}
                storageNotice={storageNotice}
                shellTheme={shellTheme}
              />
            )}
          </div>
        </main>
      </div>
    </div>
  );
}
