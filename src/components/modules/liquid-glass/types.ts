export type ComponentPresetId = 'card' | 'button' | 'navbar' | 'modal' | 'input' | 'badge';

export type BackdropId =
  | 'prism-arch'
  | 'twilight-wave'
  | 'mesh-indigo'
  | 'studio-grid'
  | 'daylight-stone'
  | 'custom';

export type ViewportFrame = 'full' | 'desktop' | 'tablet' | 'mobile';

export type CodeLanguage = 'html' | 'css' | 'js' | 'react';

export type StudioShellTheme = 'dark' | 'light';

export interface GlassConfig {
  opacity: number; // 0 - 90 (%)
  tintHex: string;
  blurPx: number; // 0 - 48 (px)
  saturationPct: number; // 100 - 260 (%)
  brightnessPct: number; // 85 - 135 (%)
  borderWidthPx: number; // 0 - 3 (px)
  borderHex: string;
  borderOpacity: number; // 0 - 100 (%)
  radiusPx: number; // 0 - 48 (px)
  shadowY: number; // 0 - 48 (px)
  shadowBlur: number; // 0 - 96 (px)
  shadowOpacity: number; // 0 - 75 (%)
  innerHighlightOpacity: number; // 0 - 95 (%)
  innerDepthOpacity: number; // 0 - 55 (%)
  sheenOpacity: number; // 0 - 70 (%)
  sheenAngle: number; // 0 - 360 (deg)
  refractionEnabled: boolean;
  refractionScale: number; // 0 - 28
  glowEnabled: boolean;
  glowHex: string;
  glowBlurPx: number; // 8 - 80 (px)
  glowOpacity: number; // 0 - 70 (%)
  pointerGlareEnabled: boolean;
  textTone: 'light' | 'dark';
}

export interface SampleCopy {
  title: string;
  subtitle: string;
  actionLabel: string;
  placeholder: string;
}

export interface MaterialPreset {
  id: string;
  name: string;
  config: GlassConfig;
  swatchGradient: string;
}

export interface SavedGlassPreset {
  id: string;
  name: string;
  component: ComponentPresetId;
  config: GlassConfig;
  createdAt: number;
}

export const COMPONENT_PRESETS: { id: ComponentPresetId; label: string }[] = [
  { id: 'card', label: 'Card' },
  { id: 'button', label: 'Button' },
  { id: 'navbar', label: 'Navbar' },
  { id: 'modal', label: 'Modal' },
  { id: 'input', label: 'Input' },
  { id: 'badge', label: 'Badge' },
];

export const DEFAULT_SAMPLE_COPY: SampleCopy = {
  title: 'Acoustic Layer',
  subtitle: 'Adaptive frosted glass tuned for sharp legibility across sunlit and low-light scenes.',
  actionLabel: 'Continue',
  placeholder: 'Search library or enter URL...',
};

export const TINT_SWATCHES = [
  { label: 'Pure White', hex: '#ffffff' },
  { label: 'Glacier Mist', hex: '#e0f2fe' },
  { label: 'Cool Slate', hex: '#0f172a' },
  { label: 'Warm Sand', hex: '#fef3c7' },
  { label: 'Deep Cobalt', hex: '#1e3a8a' },
  { label: 'Sea Glass', hex: '#ccfbf1' },
];

export const GLOW_SWATCHES = [
  { label: 'Sky', hex: '#38bdf8' },
  { label: 'Ice White', hex: '#f8fafc' },
  { label: 'Amber', hex: '#fbbf24' },
  { label: 'Emerald', hex: '#34d399' },
  { label: 'Indigo', hex: '#818cf8' },
];

export const DEFAULT_GLASS_CONFIG: GlassConfig = {
  opacity: 16,
  tintHex: '#ffffff',
  blurPx: 22,
  saturationPct: 185,
  brightnessPct: 106,
  borderWidthPx: 1,
  borderHex: '#ffffff',
  borderOpacity: 36,
  radiusPx: 24,
  shadowY: 20,
  shadowBlur: 48,
  shadowOpacity: 28,
  innerHighlightOpacity: 54,
  innerDepthOpacity: 16,
  sheenOpacity: 26,
  sheenAngle: 132,
  refractionEnabled: false,
  refractionScale: 10,
  glowEnabled: false,
  glowHex: '#38bdf8',
  glowBlurPx: 36,
  glowOpacity: 28,
  pointerGlareEnabled: true,
  textTone: 'light',
};

export const MATERIAL_PRESETS: MaterialPreset[] = [
  {
    id: 'clear-ice',
    name: 'Clear Ice',
    config: { ...DEFAULT_GLASS_CONFIG },
    swatchGradient: 'linear-gradient(135deg, rgba(255,255,255,0.42), rgba(224,242,254,0.12))',
  },
  {
    id: 'frosted-obsidian',
    name: 'Frosted Obsidian',
    config: {
      ...DEFAULT_GLASS_CONFIG,
      opacity: 42,
      tintHex: '#0f172a',
      blurPx: 26,
      saturationPct: 170,
      brightnessPct: 95,
      borderHex: '#e2e8f0',
      borderOpacity: 22,
      shadowY: 24,
      shadowBlur: 56,
      shadowOpacity: 48,
      innerHighlightOpacity: 28,
      innerDepthOpacity: 36,
      sheenOpacity: 18,
      textTone: 'light',
    },
    swatchGradient: 'linear-gradient(135deg, rgba(30,41,59,0.88), rgba(15,23,42,0.58))',
  },
  {
    id: 'warm-champagne',
    name: 'Warm Champagne',
    config: {
      ...DEFAULT_GLASS_CONFIG,
      opacity: 22,
      tintHex: '#fef3c7',
      blurPx: 20,
      saturationPct: 165,
      brightnessPct: 108,
      borderHex: '#fde68a',
      borderOpacity: 44,
      innerHighlightOpacity: 58,
      sheenOpacity: 30,
      sheenAngle: 120,
      glowEnabled: true,
      glowHex: '#fbbf24',
      glowBlurPx: 34,
      glowOpacity: 22,
      textTone: 'light',
    },
    swatchGradient: 'linear-gradient(135deg, rgba(254,243,199,0.55), rgba(217,119,6,0.18))',
  },
  {
    id: 'coastal-prism',
    name: 'Coastal Prism',
    config: {
      ...DEFAULT_GLASS_CONFIG,
      opacity: 14,
      tintHex: '#ccfbf1',
      blurPx: 14,
      saturationPct: 215,
      brightnessPct: 108,
      borderHex: '#ffffff',
      borderOpacity: 48,
      innerHighlightOpacity: 68,
      sheenOpacity: 34,
      sheenAngle: 145,
      refractionEnabled: true,
      refractionScale: 12,
      glowEnabled: true,
      glowHex: '#38bdf8',
      glowBlurPx: 40,
      glowOpacity: 24,
      textTone: 'light',
    },
    swatchGradient: 'linear-gradient(135deg, rgba(204,251,241,0.48), rgba(56,189,248,0.2))',
  },
  {
    id: 'milky-daylight',
    name: 'Milky Daylight',
    config: {
      ...DEFAULT_GLASS_CONFIG,
      opacity: 62,
      tintHex: '#ffffff',
      blurPx: 28,
      saturationPct: 145,
      brightnessPct: 112,
      borderHex: '#ffffff',
      borderOpacity: 82,
      shadowY: 16,
      shadowBlur: 40,
      shadowOpacity: 14,
      innerHighlightOpacity: 86,
      innerDepthOpacity: 8,
      sheenOpacity: 24,
      textTone: 'dark',
    },
    swatchGradient: 'linear-gradient(135deg, rgba(255,255,255,0.92), rgba(241,245,249,0.68))',
  },
  {
    id: 'smoked-cobalt',
    name: 'Smoked Cobalt',
    config: {
      ...DEFAULT_GLASS_CONFIG,
      opacity: 30,
      tintHex: '#1e3a8a',
      blurPx: 24,
      saturationPct: 195,
      brightnessPct: 102,
      borderHex: '#bae6fd',
      borderOpacity: 34,
      innerHighlightOpacity: 42,
      innerDepthOpacity: 28,
      sheenOpacity: 28,
      glowEnabled: true,
      glowHex: '#38bdf8',
      glowBlurPx: 44,
      glowOpacity: 26,
      textTone: 'light',
    },
    swatchGradient: 'linear-gradient(135deg, rgba(37,99,235,0.58), rgba(30,58,138,0.34))',
  },
];

export const SAVED_PRESETS_STORAGE_KEY = 'vyron_liquid_glass_presets_v1';

export function loadSavedGlassPresets(): SavedGlassPreset[] {
  try {
    const raw = window.localStorage.getItem(SAVED_PRESETS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is SavedGlassPreset =>
        item &&
        typeof item.id === 'string' &&
        typeof item.name === 'string' &&
        typeof item.component === 'string' &&
        typeof item.config === 'object' &&
        item.config !== null
    );
  } catch {
    return [];
  }
}

export function persistSavedGlassPresets(presets: SavedGlassPreset[]): boolean {
  try {
    window.localStorage.setItem(SAVED_PRESETS_STORAGE_KEY, JSON.stringify(presets));
    return true;
  } catch {
    return false;
  }
}

export function createRandomizedGlassConfig(): GlassConfig {
  const tints = [
    { hex: '#ffffff', textTone: 'light' as const, maxOpacity: 32 },
    { hex: '#e0f2fe', textTone: 'light' as const, maxOpacity: 28 },
    { hex: '#0f172a', textTone: 'light' as const, maxOpacity: 50 },
    { hex: '#1e3a8a', textTone: 'light' as const, maxOpacity: 38 },
    { hex: '#fef3c7', textTone: 'light' as const, maxOpacity: 28 },
    { hex: '#ccfbf1', textTone: 'light' as const, maxOpacity: 26 },
  ];
  const glows = ['#38bdf8', '#f8fafc', '#fbbf24', '#34d399', '#818cf8'];
  const pickTint = tints[Math.floor(Math.random() * tints.length)];
  const rand = (min: number, max: number) => Math.floor(Math.random() * (max - min + 1)) + min;
  const glowEnabled = Math.random() > 0.45;
  const refractionEnabled = Math.random() > 0.65;

  return {
    opacity: rand(12, pickTint.maxOpacity),
    tintHex: pickTint.hex,
    blurPx: rand(12, 34),
    saturationPct: rand(145, 225),
    brightnessPct: rand(96, 114),
    borderWidthPx: Math.random() > 0.72 ? 2 : 1,
    borderHex: '#ffffff',
    borderOpacity: rand(22, 58),
    radiusPx: rand(12, 34),
    shadowY: rand(12, 32),
    shadowBlur: rand(28, 68),
    shadowOpacity: rand(18, 44),
    innerHighlightOpacity: rand(32, 74),
    innerDepthOpacity: rand(10, 30),
    sheenOpacity: rand(14, 42),
    sheenAngle: rand(100, 165),
    refractionEnabled,
    refractionScale: refractionEnabled ? rand(6, 16) : 10,
    glowEnabled,
    glowHex: glows[Math.floor(Math.random() * glows.length)],
    glowBlurPx: rand(24, 52),
    glowOpacity: rand(16, 36),
    pointerGlareEnabled: true,
    textTone: pickTint.textTone,
  };
}
