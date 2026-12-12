import React, { useEffect, useRef, useState } from 'react';
import {
  ImagePlus,
  Monitor,
  Smartphone,
  Tablet,
  Maximize2,
  Sun,
  Moon,
  X,
  Check,
  ArrowRight,
  Search,
  ShieldCheck,
} from 'lucide-react';
import prismBackdrop from '../../../assets/images/glass_backdrop_prism_1797016110198.jpg';
import oceanBackdrop from '../../../assets/images/glass_backdrop_ocean_1797016109364.jpg';
import { buildGlassTokens } from './codeGenerator';
import {
  BackdropId,
  ComponentPresetId,
  GlassConfig,
  SampleCopy,
  StudioShellTheme,
  ViewportFrame,
} from './types';

interface StudioPreviewStageProps {
  component: ComponentPresetId;
  config: GlassConfig;
  copy: SampleCopy;
  backdrop: BackdropId;
  onBackdropChange: (next: BackdropId) => void;
  customBackdropUrl: string | null;
  onCustomBackdropUpload: (url: string) => void;
  viewport: ViewportFrame;
  onViewportChange: (next: ViewportFrame) => void;
  shellTheme: StudioShellTheme;
  onToggleShellTheme: () => void;
}

const BACKDROP_OPTIONS: { id: Exclude<BackdropId, 'custom'>; label: string }[] = [
  { id: 'prism-arch', label: 'Prism' },
  { id: 'twilight-wave', label: 'Ocean' },
  { id: 'mesh-indigo', label: 'Mesh' },
  { id: 'studio-grid', label: 'Grid' },
  { id: 'daylight-stone', label: 'Daylight' },
];

const VIEWPORT_OPTIONS: { id: ViewportFrame; label: string; widthClass: string; Icon: React.FC<{ className?: string }> }[] = [
  { id: 'full', label: 'Full', widthClass: 'w-full', Icon: Maximize2 },
  { id: 'desktop', label: 'Desktop', widthClass: 'w-full max-w-[780px]', Icon: Monitor },
  { id: 'tablet', label: 'Tablet', widthClass: 'w-full max-w-[540px]', Icon: Tablet },
  { id: 'mobile', label: 'Mobile', widthClass: 'w-full max-w-[350px]', Icon: Smartphone },
];

const FILTER_ID = 'lgs-refract-filter';

export const StudioPreviewStage: React.FC<StudioPreviewStageProps> = ({
  component,
  config,
  copy,
  backdrop,
  onBackdropChange,
  customBackdropUrl,
  onCustomBackdropUpload,
  viewport,
  onViewportChange,
  shellTheme,
  onToggleShellTheme,
}) => {
  const isDark = shellTheme === 'dark';
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const rafRef = useRef<number>(0);

  const [imgFailed, setImgFailed] = useState<Record<string, boolean>>({});
  const [uploadError, setUploadError] = useState<string | null>(null);

  // Interactive specimen states
  const [navActive, setNavActive] = useState<'Overview' | 'Gallery' | 'Specs'>('Overview');
  const [modalOpen, setModalOpen] = useState(true);
  const [inputValue, setInputValue] = useState('');
  const [specimenFeedback, setSpecimenFeedback] = useState<string | null>(null);
  const [glare, setGlare] = useState({ x: 50, y: 20, active: false, rx: 0, ry: 0 });

  useEffect(() => {
    setModalOpen(true);
    setSpecimenFeedback(null);
  }, [component]);

  useEffect(() => {
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, []);

  const flashFeedback = (message: string) => {
    setSpecimenFeedback(message);
    window.setTimeout(() => {
      setSpecimenFeedback((prev) => (prev === message ? null : prev));
    }, 1800);
  };

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setUploadError('Select a PNG, JPG, or WebP image file.');
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      setUploadError('Image must be 8 MB or smaller.');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setUploadError(null);
        setImgFailed((prev) => ({ ...prev, custom: false }));
        onCustomBackdropUpload(reader.result);
      }
    };
    reader.onerror = () => {
      setUploadError('Unable to read the selected image.');
    };
    reader.readAsDataURL(file);
  };

  const handlePointerMove = (event: React.PointerEvent<HTMLElement>) => {
    if (!config.pointerGlareEnabled) return;
    const target = event.currentTarget;
    const rect = target.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    rafRef.current = requestAnimationFrame(() => {
      const ry = prefersReduced || rect.width === 0 ? 0 : (x / rect.width - 0.5) * 6;
      const rx = prefersReduced || rect.height === 0 ? 0 : (y / rect.height - 0.5) * -6;
      setGlare({ x, y, active: true, rx, ry });
    });
  };

  const handlePointerLeave = () => {
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    setGlare((prev) => ({ ...prev, active: false, rx: 0, ry: 0 }));
  };

  const tokens = buildGlassTokens(config, FILTER_ID);
  const innerRadius = Math.max(8, config.radiusPx - 10);
  const boxShadowInline = tokens.boxShadow.replace(/\n\s+/g, ' ');

  const glassSurfaceStyle: React.CSSProperties = {
    position: 'relative',
    overflow: 'hidden',
    isolation: 'isolate',
    color: tokens.textColor,
    background: tokens.background,
    border: tokens.border,
    borderRadius: tokens.borderRadius,
    backdropFilter: tokens.backdropFilter,
    WebkitBackdropFilter: tokens.backdropFilter,
    boxShadow: boxShadowInline,
    filter: tokens.refractionFilterUrl,
    transform:
      config.pointerGlareEnabled && glare.active
        ? `perspective(900px) rotateX(${glare.rx.toFixed(2)}deg) rotateY(${glare.ry.toFixed(2)}deg)`
        : undefined,
    transition: 'transform 180ms cubic-bezier(0.16, 1, 0.3, 1)',
  };

  const sheenOverlay = (
    <span
      aria-hidden="true"
      className="absolute inset-0 pointer-events-none"
      style={{ borderRadius: 'inherit', background: tokens.sheenGradient }}
    />
  );

  const glareOverlay = config.pointerGlareEnabled ? (
    <span
      aria-hidden="true"
      className="absolute inset-0 pointer-events-none transition-opacity duration-200"
      style={{
        borderRadius: 'inherit',
        background: `radial-gradient(240px circle at ${glare.x}px ${glare.y}px, rgba(255, 255, 255, 0.28), transparent 68%)`,
        opacity: glare.active ? 1 : 0,
      }}
    />
  ) : null;

  const secondaryBtnStyle: React.CSSProperties = {
    borderRadius: `${innerRadius}px`,
    border: `1px solid ${tokens.subSurfaceBorder}`,
    background: tokens.subSurfaceBg,
    color: tokens.textColor,
  };

  const displayTitle = copy.title.trim() || 'Acoustic Layer';
  const displaySubtitle =
    copy.subtitle.trim() ||
    'Adaptive frosted glass tuned for sharp legibility across sunlit and low-light scenes.';
  const displayAction = copy.actionLabel.trim() || 'Continue';
  const displayPlaceholder = copy.placeholder.trim() || 'Search library or enter URL...';

  const activeViewportConfig =
    VIEWPORT_OPTIONS.find((item) => item.id === viewport) || VIEWPORT_OPTIONS[0];

  const backdropSrc =
    backdrop === 'prism-arch'
      ? prismBackdrop
      : backdrop === 'twilight-wave'
        ? oceanBackdrop
        : backdrop === 'custom'
          ? customBackdropUrl
          : null;

  const backdropAlt =
    backdrop === 'prism-arch'
      ? 'Ribbed architectural glass catching warm sunlight and blue sky'
      : backdrop === 'twilight-wave'
        ? 'Twilight ocean waves with teal and silver highlights'
        : 'Custom uploaded backdrop image';

  const cssBackdropStyle: React.CSSProperties = (() => {
    switch (backdrop) {
      case 'twilight-wave':
        return {
          background:
            'radial-gradient(circle at 22% 76%, #0f766e 0%, transparent 48%), radial-gradient(circle at 78% 22%, #1d4ed8 0%, transparent 50%), linear-gradient(155deg, #020617 0%, #0f172a 55%, #111827 100%)',
        };
      case 'mesh-indigo':
        return {
          background:
            'radial-gradient(at 14% 20%, #0284c7 0px, transparent 52%), radial-gradient(at 84% 18%, #f59e0b 0px, transparent 44%), radial-gradient(at 74% 84%, #1e40af 0px, transparent 56%), radial-gradient(at 18% 86%, #0f766e 0px, transparent 48%), #0b1120',
        };
      case 'studio-grid':
        return {
          backgroundColor: isDark ? '#0f172a' : '#e2e8f0',
          backgroundImage: isDark
            ? 'linear-gradient(to right, rgba(148,163,184,0.16) 1px, transparent 1px), linear-gradient(to bottom, rgba(148,163,184,0.16) 1px, transparent 1px), radial-gradient(circle at 50% 42%, rgba(14,165,233,0.28), transparent 55%)'
            : 'linear-gradient(to right, rgba(15,23,42,0.12) 1px, transparent 1px), linear-gradient(to bottom, rgba(15,23,42,0.12) 1px, transparent 1px), radial-gradient(circle at 50% 42%, rgba(2,132,199,0.20), transparent 55%)',
          backgroundSize: '36px 36px, 36px 36px, 100% 100%',
        };
      case 'daylight-stone':
        return {
          background:
            'radial-gradient(circle at 20% 20%, #ffffff 0%, transparent 50%), radial-gradient(circle at 82% 28%, #bae6fd 0%, transparent 45%), radial-gradient(circle at 60% 88%, #fde68a 0%, transparent 45%), linear-gradient(145deg, #f1f5f9 0%, #cbd5e1 100%)',
        };
      case 'prism-arch':
      case 'custom':
      default:
        return {
          background:
            'radial-gradient(circle at 18% 35%, #d97706 0%, transparent 48%), radial-gradient(circle at 82% 30%, #0369a1 0%, transparent 50%), linear-gradient(135deg, #1c1917 0%, #0f172a 100%)',
        };
    }
  })();

  const isCompactFrame = viewport === 'mobile';

  const toolbarBg = isDark
    ? 'bg-[#111622] border-white/[0.09] text-slate-300'
    : 'bg-white border-slate-900/[0.08] text-slate-700';

  const segWrap = isDark ? 'bg-white/[0.05]' : 'bg-slate-100';
  const segActive = isDark
    ? 'bg-slate-800 text-white shadow-xs'
    : 'bg-white text-slate-900 shadow-xs';
  const segIdle = isDark
    ? 'text-slate-400 hover:text-slate-100'
    : 'text-slate-600 hover:text-slate-900';

  const renderSpecimen = () => {
    switch (component) {
      case 'button':
        return (
          <button
            type="button"
            style={glassSurfaceStyle}
            onPointerMove={handlePointerMove}
            onPointerLeave={handlePointerLeave}
            onClick={() => flashFeedback('Button clicked')}
            className="inline-flex items-center justify-center gap-2 px-7 py-3.5 text-[15px] font-semibold tracking-[0.01em] cursor-pointer active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-sky-400 focus-visible:outline-offset-2 whitespace-nowrap select-none min-h-[44px]"
          >
            {sheenOverlay}
            {glareOverlay}
            <span className="relative z-10">{displayAction}</span>
            <ArrowRight className="relative z-10 w-4 h-4 shrink-0" />
          </button>
        );

      case 'navbar':
        return (
          <div
            style={glassSurfaceStyle}
            onPointerMove={handlePointerMove}
            onPointerLeave={handlePointerLeave}
            className={`w-full max-w-[660px] flex items-center justify-between gap-4 ${
              isCompactFrame ? 'px-3.5 py-2.5' : 'pl-5 pr-3 py-2.5'
            }`}
          >
            {sheenOverlay}
            {glareOverlay}
            <span className="relative z-10 text-sm font-semibold tracking-tight whitespace-nowrap truncate max-w-[140px]">
              {displayTitle}
            </span>
            {!isCompactFrame && (
              <nav
                aria-label="Preview navigation"
                className="relative z-10 hidden sm:flex items-center gap-5"
              >
                {(['Overview', 'Gallery', 'Specs'] as const).map((item) => (
                  <button
                    key={item}
                    type="button"
                    onClick={() => setNavActive(item)}
                    className="text-sm font-medium whitespace-nowrap cursor-pointer transition-opacity focus-visible:underline focus-visible:outline-none"
                    style={{
                      color: navActive === item ? tokens.textColor : tokens.mutedTextColor,
                      textDecoration: navActive === item ? 'underline' : 'none',
                      textUnderlineOffset: '6px',
                    }}
                  >
                    {item}
                  </button>
                ))}
              </nav>
            )}
            <button
              type="button"
              style={secondaryBtnStyle}
              onClick={() => flashFeedback(`Active tab: ${navActive}`)}
              className="relative z-10 px-4 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer active:scale-[0.97] transition-transform min-h-[34px]"
            >
              {displayAction}
            </button>
          </div>
        );

      case 'modal':
        return modalOpen ? (
          <div
            role="dialog"
            aria-label={displayTitle}
            style={glassSurfaceStyle}
            onPointerMove={handlePointerMove}
            onPointerLeave={handlePointerLeave}
            className="w-full max-w-[410px] p-6"
          >
            {sheenOverlay}
            {glareOverlay}
            <div className="relative z-10">
              <div className="flex items-start justify-between gap-3">
                <h2 className="text-lg font-semibold tracking-tight leading-snug text-balance">
                  {displayTitle}
                </h2>
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  aria-label="Close preview modal"
                  style={secondaryBtnStyle}
                  className="w-8 h-8 inline-flex items-center justify-center shrink-0 cursor-pointer hover:opacity-85 transition-opacity"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <p
                className="mt-2.5 text-sm leading-relaxed"
                style={{ color: tokens.mutedTextColor }}
              >
                {displaySubtitle}
              </p>
              <div className="mt-6 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  style={{
                    borderRadius: `${innerRadius}px`,
                    border: `1px solid ${tokens.subSurfaceBorder}`,
                    color: tokens.textColor,
                  }}
                  className="px-4 py-2 text-xs font-medium whitespace-nowrap cursor-pointer hover:opacity-85 transition-opacity min-h-[38px]"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setModalOpen(false);
                    flashFeedback('Confirmed');
                  }}
                  style={secondaryBtnStyle}
                  className="px-4 py-2 text-xs font-semibold whitespace-nowrap cursor-pointer active:scale-[0.97] transition-transform min-h-[38px]"
                >
                  {displayAction}
                </button>
              </div>
            </div>
          </div>
        ) : (
          <button
            type="button"
            style={glassSurfaceStyle}
            onClick={() => setModalOpen(true)}
            className="px-5 py-2.5 text-sm font-semibold cursor-pointer whitespace-nowrap min-h-[44px]"
          >
            {sheenOverlay}
            <span className="relative z-10">Reopen dialog</span>
          </button>
        );

      case 'input':
        return (
          <form
            className="w-full max-w-[440px]"
            onSubmit={(event) => {
              event.preventDefault();
              flashFeedback(inputValue.trim() ? `Submitted "${inputValue.trim()}"` : 'Enter text first');
            }}
          >
            <div
              style={{
                ...glassSurfaceStyle,
                ['--lgs-placeholder' as string]: tokens.mutedTextColor,
              }}
              onPointerMove={handlePointerMove}
              onPointerLeave={handlePointerLeave}
              className="flex items-center gap-2 pl-4 pr-1.5 py-1.5 focus-within:ring-2 focus-within:ring-white/60"
            >
              {sheenOverlay}
              {glareOverlay}
              <Search
                className="relative z-10 w-4 h-4 shrink-0"
                style={{ color: tokens.mutedTextColor }}
              />
              <input
                type="text"
                value={inputValue}
                onChange={(event) => setInputValue(event.target.value)}
                placeholder={displayPlaceholder}
                aria-label={displayTitle}
                className="lgs-surface-input relative z-10 flex-1 min-w-0 bg-transparent border-0 outline-none text-sm py-1.5"
                style={{ color: tokens.textColor }}
              />
              <button
                type="submit"
                style={secondaryBtnStyle}
                className="relative z-10 px-4 py-2 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer active:scale-[0.97] transition-transform min-h-[36px]"
              >
                {displayAction}
              </button>
            </div>
          </form>
        );

      case 'badge':
        return (
          <div className="flex flex-wrap items-center justify-center gap-3">
            <div
              style={glassSurfaceStyle}
              onPointerMove={handlePointerMove}
              onPointerLeave={handlePointerLeave}
              className="inline-flex items-center gap-2 px-4 py-2 text-[13px] leading-none whitespace-nowrap"
            >
              {sheenOverlay}
              {glareOverlay}
              <ShieldCheck className="relative z-10 w-3.5 h-3.5 shrink-0" />
              <span className="relative z-10 font-semibold">{displayTitle}</span>
              <span
                className="relative z-10"
                aria-hidden="true"
                style={{ color: tokens.mutedTextColor }}
              >
                ·
              </span>
              <span className="relative z-10" style={{ color: tokens.mutedTextColor }}>
                {displayAction}
              </span>
            </div>
          </div>
        );

      case 'card':
      default:
        return (
          <article
            style={glassSurfaceStyle}
            onPointerMove={handlePointerMove}
            onPointerLeave={handlePointerLeave}
            className={`w-full max-w-[380px] ${isCompactFrame ? 'p-5' : 'p-7'}`}
          >
            {sheenOverlay}
            {glareOverlay}
            <div className="relative z-10">
              <p
                className="text-xs font-medium tracking-wide"
                style={{ color: tokens.mutedTextColor }}
              >
                Surface specimen · {config.blurPx}px blur
              </p>
              <h2 className="mt-2 text-xl sm:text-2xl font-semibold tracking-tight leading-snug text-balance">
                {displayTitle}
              </h2>
              <p
                className="mt-2.5 text-sm leading-relaxed"
                style={{ color: tokens.mutedTextColor }}
              >
                {displaySubtitle}
              </p>
              <div className="mt-6 flex items-center gap-4">
                <button
                  type="button"
                  style={secondaryBtnStyle}
                  onClick={() => flashFeedback('Primary action triggered')}
                  className="px-4 py-2 text-sm font-semibold whitespace-nowrap cursor-pointer active:scale-[0.97] transition-transform min-h-[40px]"
                >
                  {displayAction}
                </button>
                <button
                  type="button"
                  onClick={() => flashFeedback('Secondary link clicked')}
                  className="text-sm font-medium whitespace-nowrap cursor-pointer hover:underline underline-offset-4 bg-transparent border-0 p-1"
                  style={{ color: tokens.mutedTextColor }}
                >
                  Learn more
                </button>
              </div>
            </div>
          </article>
        );
    }
  };

  return (
    <section
      aria-label="Live liquid glass preview"
      className="flex flex-col flex-1 min-h-0 min-w-0"
    >
      {/* Inline scoped SVG displacement filter for optional liquid refraction */}
      <svg
        width="0"
        height="0"
        aria-hidden="true"
        className="absolute pointer-events-none"
      >
        <defs>
          <filter id={FILTER_ID} x="-10%" y="-10%" width="120%" height="120%">
            <feTurbulence
              type="fractalNoise"
              baseFrequency="0.012 0.018"
              numOctaves={2}
              seed={7}
              result="noise"
            />
            <feGaussianBlur in="noise" stdDeviation="2" result="softNoise" />
            <feDisplacementMap
              in="SourceGraphic"
              in2="softNoise"
              scale={config.refractionScale}
              xChannelSelector="R"
              yChannelSelector="G"
            />
          </filter>
        </defs>
      </svg>

      <input
        ref={fileInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/avif"
        onChange={handleFileChange}
        className="hidden"
        aria-label="Upload custom backdrop image"
      />

      {/* Compact Stage Toolbar */}
      <div
        className={`flex items-center justify-between gap-3 px-4 py-2.5 border-b overflow-x-auto no-scrollbar shrink-0 ${toolbarBg}`}
      >
        <div className={`inline-flex items-center gap-0.5 p-0.5 rounded-lg shrink-0 ${segWrap}`}>
          {BACKDROP_OPTIONS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setUploadError(null);
                onBackdropChange(item.id);
              }}
              className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer min-h-[32px] ${
                backdrop === item.id ? segActive : segIdle
              }`}
            >
              {item.label}
            </button>
          ))}
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer min-h-[32px] ${
              backdrop === 'custom' ? segActive : segIdle
            }`}
          >
            <ImagePlus className="w-3.5 h-3.5 shrink-0" />
            <span>Upload</span>
          </button>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <div className={`hidden sm:inline-flex items-center gap-0.5 p-0.5 rounded-lg ${segWrap}`}>
            {VIEWPORT_OPTIONS.map(({ id, label, Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => onViewportChange(id)}
                title={`${label} viewport`}
                aria-label={`${label} preview frame`}
                className={`inline-flex items-center justify-center w-8 h-8 rounded-md transition-colors cursor-pointer ${
                  viewport === id ? segActive : segIdle
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={onToggleShellTheme}
            aria-label={isDark ? 'Switch studio chrome to light' : 'Switch studio chrome to dark'}
            title={isDark ? 'Light studio theme' : 'Dark studio theme'}
            className={`inline-flex items-center justify-center w-8 h-8 rounded-lg border transition-colors cursor-pointer shrink-0 ${
              isDark
                ? 'border-white/[0.1] text-slate-300 hover:text-white hover:bg-white/[0.06]'
                : 'border-slate-900/[0.1] text-slate-600 hover:text-slate-900 hover:bg-slate-100'
            }`}
          >
            {isDark ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>

      {uploadError && (
        <div
          role="alert"
          className={`flex items-center justify-between gap-2 px-4 py-2 text-xs border-b ${
            isDark
              ? 'bg-red-950/60 border-red-500/30 text-red-200'
              : 'bg-red-50 border-red-200 text-red-700'
          }`}
        >
          <span>{uploadError}</span>
          <button
            type="button"
            onClick={() => setUploadError(null)}
            aria-label="Dismiss error"
            className="p-0.5 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Stage Viewport */}
      <div
        className={`flex-1 min-h-[300px] lg:min-h-[380px] flex items-center justify-center p-4 sm:p-6 overflow-hidden ${
          isDark ? 'bg-[#080b12]' : 'bg-[#e9edf3]'
        }`}
      >
        <div
          style={cssBackdropStyle}
          className={`relative h-full min-h-[268px] lg:min-h-[330px] rounded-xl overflow-hidden flex items-center justify-center p-5 sm:p-10 transition-[max-width] duration-200 ${activeViewportConfig.widthClass} ${
            viewport !== 'full'
              ? isDark
                ? 'ring-1 ring-white/15'
                : 'ring-1 ring-slate-900/15'
              : ''
          }`}
        >
          {backdropSrc && !imgFailed[backdrop] && (
            <img
              src={backdropSrc}
              alt={backdropAlt}
              referrerPolicy="no-referrer"
              onError={() => setImgFailed((prev) => ({ ...prev, [backdrop]: true }))}
              className="absolute inset-0 w-full h-full object-cover select-none pointer-events-none"
            />
          )}

          {/* Subtle vignette scrim for optical depth on photographic scenes */}
          {backdropSrc && !imgFailed[backdrop] && (
            <div
              aria-hidden="true"
              className="absolute inset-0 pointer-events-none bg-gradient-to-t from-slate-950/30 via-transparent to-slate-950/15"
            />
          )}

          {/* Live Glass Specimen */}
          <div className="relative z-10 w-full flex items-center justify-center">
            {renderSpecimen()}
          </div>

          {/* Quiet Interaction Confirmation Toast */}
          {specimenFeedback && (
            <div
              role="status"
              className="absolute bottom-3 right-3 z-20 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-slate-950/85 text-slate-100 text-xs font-medium border border-white/15 backdrop-blur-md"
            >
              <Check className="w-3.5 h-3.5 text-sky-400 shrink-0" />
              <span>{specimenFeedback}</span>
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
