import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Copy,
  Download,
  Image as ImageIcon,
  Loader2,
  Palette,
  Sparkles,
  XCircle,
} from 'lucide-react';
import { LabImageRequest, requestLabImage } from './labApi';
import { copyTextToClipboard, downloadTextFile } from './types';

type DesignTab = 'tokens' | 'concept';
type ExportFormat = 'css' | 'tailwind' | 'json';
type TypeScale = 1.125 | 1.2 | 1.25 | 1.333;

interface DesignTokens {
  background: string;
  surface: string;
  primary: string;
  secondary: string;
  text: string;
  angle: number;
  baseFontSize: number;
  typeScale: TypeScale;
  radius: number;
}

interface PalettePreset {
  id: string;
  name: string;
  tokens: Pick<DesignTokens, 'background' | 'surface' | 'primary' | 'secondary' | 'text'>;
}

interface ConceptItem {
  id: string;
  prompt: string;
  imageUrl: string;
  text: string;
  modelUsed: string;
  aspectRatio: LabImageRequest['aspectRatio'];
  quality: LabImageRequest['quality'];
  failed?: boolean;
}

const PALETTE_PRESETS: PalettePreset[] = [
  {
    id: 'cobalt-glass',
    name: 'Cobalt Glass',
    tokens: {
      background: '#070b14',
      surface: '#11192e',
      primary: '#3b82f6',
      secondary: '#7c3aed',
      text: '#f1f5f9',
    },
  },
  {
    id: 'obsidian-violet',
    name: 'Obsidian Violet',
    tokens: {
      background: '#0b0816',
      surface: '#17112b',
      primary: '#8b5cf6',
      secondary: '#ec4899',
      text: '#f5f3ff',
    },
  },
  {
    id: 'arctic-slate',
    name: 'Arctic Slate',
    tokens: {
      background: '#081119',
      surface: '#10202e',
      primary: '#0ea5e9',
      secondary: '#14b8a6',
      text: '#f0f9ff',
    },
  },
  {
    id: 'emerald-night',
    name: 'Emerald Night',
    tokens: {
      background: '#06120e',
      surface: '#0e221b',
      primary: '#10b981',
      secondary: '#06b6d4',
      text: '#ecfdf5',
    },
  },
  {
    id: 'amber-carbon',
    name: 'Amber Carbon',
    tokens: {
      background: '#110e0a',
      surface: '#1f1912',
      primary: '#d97706',
      secondary: '#ea580c',
      text: '#fef3c7',
    },
  },
];

const COLOR_FIELDS: Array<{ key: keyof PalettePreset['tokens']; label: string }> = [
  { key: 'background', label: 'Background' },
  { key: 'surface', label: 'Surface' },
  { key: 'primary', label: 'Primary Accent' },
  { key: 'secondary', label: 'Secondary Accent' },
  { key: 'text', label: 'Text' },
];

const TYPE_SCALES: Array<{ value: TypeScale; label: string }> = [
  { value: 1.125, label: '1.125' },
  { value: 1.2, label: '1.200' },
  { value: 1.25, label: '1.250' },
  { value: 1.333, label: '1.333' },
];

const ASPECT_RATIOS: LabImageRequest['aspectRatio'][] = ['16:9', '1:1', '4:3', '3:4', '9:16'];

const CONCEPT_PROMPTS = [
  'Minimal dark architectural glass pavilion reflected in calm water at dusk, soft cobalt and violet rim lighting, editorial photography.',
  'Abstract translucent layered sapphire and amethyst optical prism on matte obsidian studio surface, subtle specular refraction, clean composition.',
  'Precision matte aluminum audio synthesizer knob macro photo under moody indigo studio key light, shallow depth of field.',
  'Clean futuristic ceramic desk lamp casting warm subtle light across dark slate concrete desk, Scandinavian industrial design.',
];

function normalizeHex(value: string): string | null {
  const trimmed = value.trim();
  const full = /^#([0-9a-fA-F]{6})$/.exec(trimmed);
  if (full) return `#${full[1].toLowerCase()}`;
  const short = /^#([0-9a-fA-F]{3})$/.exec(trimmed);
  if (short) {
    const [r, g, b] = short[1].toLowerCase().split('');
    return `#${r}${r}${g}${g}${b}${b}`;
  }
  return null;
}

function relativeLuminance(hex: string): number {
  const normalized = normalizeHex(hex) ?? '#000000';
  const r = parseInt(normalized.slice(1, 3), 16) / 255;
  const g = parseInt(normalized.slice(3, 5), 16) / 255;
  const b = parseInt(normalized.slice(5, 7), 16) / 255;
  const toLinear = (channel: number) =>
    channel <= 0.03928 ? channel / 12.92 : Math.pow((channel + 0.055) / 1.055, 2.4);
  return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
}

function computeContrastRatio(foreground: string, background: string): number {
  const l1 = relativeLuminance(foreground);
  const l2 = relativeLuminance(background);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

function gradeContrast(ratio: number): { label: string; passing: boolean; colorClass: string } {
  if (ratio >= 7) return { label: 'AAA', passing: true, colorClass: 'text-emerald-300' };
  if (ratio >= 4.5) return { label: 'AA', passing: true, colorClass: 'text-emerald-300' };
  if (ratio >= 3) return { label: 'AA Large', passing: true, colorClass: 'text-amber-300' };
  return { label: 'Fail', passing: false, colorClass: 'text-rose-300' };
}

export const DesignStudio: React.FC = () => {
  const [activeTab, setActiveTab] = useState<DesignTab>('tokens');
  const [tokens, setTokens] = useState<DesignTokens>({
    ...PALETTE_PRESETS[0].tokens,
    angle: 135,
    baseFontSize: 16,
    typeScale: 1.25,
    radius: 14,
  });
  const [hexDrafts, setHexDrafts] = useState<PalettePreset['tokens']>({ ...PALETTE_PRESETS[0].tokens });
  const [exportFormat, setExportFormat] = useState<ExportFormat>('css');
  const [copiedCode, setCopiedCode] = useState(false);

  const [prompt, setPrompt] = useState('');
  const [aspectRatio, setAspectRatio] = useState<LabImageRequest['aspectRatio']>('16:9');
  const [quality, setQuality] = useState<LabImageRequest['quality']>('standard');
  const [isGenerating, setIsGenerating] = useState(false);
  const [imageError, setImageError] = useState<string | null>(null);
  const [gallery, setGallery] = useState<ConceptItem[]>([]);
  const [selectedConceptId, setSelectedConceptId] = useState<string | null>(null);

  const typeSteps = useMemo(() => {
    const sizeAt = (step: number) => Math.round(tokens.baseFontSize * Math.pow(tokens.typeScale, step) * 10) / 10;
    return [
      { name: 'Display', size: sizeAt(3), sample: 'Design once, scale cleanly.' },
      { name: 'Heading', size: sizeAt(2), sample: 'Balanced visual hierarchy' },
      { name: 'Subheading', size: sizeAt(1), sample: 'Accessible surfaces and controls' },
      { name: 'Body', size: sizeAt(0), sample: 'Measured legibility across dark interfaces and compact viewports.' },
    ];
  }, [tokens.baseFontSize, tokens.typeScale]);

  const contrastChecks = useMemo(
    () => [
      { label: 'Text on Background', ratio: computeContrastRatio(tokens.text, tokens.background) },
      { label: 'Text on Surface', ratio: computeContrastRatio(tokens.text, tokens.surface) },
      { label: 'White on Primary', ratio: computeContrastRatio('#ffffff', tokens.primary) },
    ],
    [tokens.background, tokens.surface, tokens.primary, tokens.text],
  );

  const exportOutput = useMemo(() => {
    const h1 = typeSteps[0].size;
    const h2 = typeSteps[1].size;
    const h3 = typeSteps[2].size;
    const body = typeSteps[3].size;
    const gradient = `linear-gradient(${tokens.angle}deg, ${tokens.primary}, ${tokens.secondary})`;

    if (exportFormat === 'tailwind') {
      return [
        '@theme {',
        `  --color-bg: ${tokens.background};`,
        `  --color-surface: ${tokens.surface};`,
        `  --color-primary: ${tokens.primary};`,
        `  --color-secondary: ${tokens.secondary};`,
        `  --color-foreground: ${tokens.text};`,
        `  --radius-base: ${tokens.radius}px;`,
        `  --text-body: ${body}px;`,
        `  --text-subheading: ${h3}px;`,
        `  --text-heading: ${h2}px;`,
        `  --text-display: ${h1}px;`,
        '}',
      ].join('\n');
    }

    if (exportFormat === 'json') {
      return JSON.stringify(
        {
          color: {
            background: tokens.background,
            surface: tokens.surface,
            primary: tokens.primary,
            secondary: tokens.secondary,
            text: tokens.text,
          },
          gradient: {
            brand: gradient,
            angle: `${tokens.angle}deg`,
          },
          typography: {
            basePx: body,
            scale: tokens.typeScale,
            subheadingPx: h3,
            headingPx: h2,
            displayPx: h1,
          },
          radius: {
            basePx: tokens.radius,
          },
        },
        null,
        2,
      );
    }

    return [
      ':root {',
      `  --color-bg: ${tokens.background};`,
      `  --color-surface: ${tokens.surface};`,
      `  --color-primary: ${tokens.primary};`,
      `  --color-secondary: ${tokens.secondary};`,
      `  --color-text: ${tokens.text};`,
      `  --gradient-accent: ${gradient};`,
      `  --font-size-body: ${body}px;`,
      `  --font-size-subheading: ${h3}px;`,
      `  --font-size-heading: ${h2}px;`,
      `  --font-size-display: ${h1}px;`,
      `  --radius-base: ${tokens.radius}px;`,
      '}',
    ].join('\n');
  }, [exportFormat, tokens, typeSteps]);

  const applyPreset = (preset: PalettePreset) => {
    setTokens((prev) => ({ ...prev, ...preset.tokens }));
    setHexDrafts({ ...preset.tokens });
  };

  const handleColorPicker = (key: keyof PalettePreset['tokens'], value: string) => {
    const normalized = value.toLowerCase();
    setTokens((prev) => ({ ...prev, [key]: normalized }));
    setHexDrafts((prev) => ({ ...prev, [key]: normalized }));
  };

  const handleHexInput = (key: keyof PalettePreset['tokens'], value: string) => {
    setHexDrafts((prev) => ({ ...prev, [key]: value }));
    const valid = normalizeHex(value);
    if (valid) {
      setTokens((prev) => ({ ...prev, [key]: valid }));
    }
  };

  const handleCopyExport = async () => {
    const ok = await copyTextToClipboard(exportOutput);
    if (ok) {
      setCopiedCode(true);
      window.setTimeout(() => setCopiedCode(false), 1600);
    }
  };

  const handleDownloadExport = () => {
    const isJson = exportFormat === 'json';
    downloadTextFile(
      isJson ? 'vyron-tokens.json' : 'vyron-tokens.css',
      exportOutput,
      isJson ? 'application/json;charset=utf-8' : 'text/css;charset=utf-8',
    );
  };

  const handleGenerateConcept = async (event: React.FormEvent) => {
    event.preventDefault();
    const trimmed = prompt.trim();
    if (!trimmed || isGenerating) return;

    setIsGenerating(true);
    setImageError(null);

    try {
      const response = await requestLabImage({
        prompt: trimmed,
        aspectRatio,
        quality,
      });
      const item: ConceptItem = {
        id: `img-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        prompt: trimmed,
        imageUrl: response.imageUrl,
        text: response.text,
        modelUsed: response.modelUsed,
        aspectRatio,
        quality,
      };
      setGallery((prev) => [item, ...prev]);
      setSelectedConceptId(item.id);
    } catch (error) {
      setImageError(error instanceof Error ? error.message : 'Image generation request failed.');
    } finally {
      setIsGenerating(false);
    }
  };

  const markConceptFailed = (id: string) => {
    setGallery((prev) => prev.map((item) => (item.id === id ? { ...item, failed: true } : item)));
  };

  const activeConcept = useMemo(
    () => gallery.find((item) => item.id === selectedConceptId) ?? gallery[0] ?? null,
    [gallery, selectedConceptId],
  );

  const accentGradient = `linear-gradient(${tokens.angle}deg, ${tokens.primary}, ${tokens.secondary})`;

  return (
    <div className="space-y-5">
      <div className="vlab-segment inline-grid grid-cols-2 gap-1" role="tablist" aria-label="Design studio mode">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'tokens'}
          data-active={activeTab === 'tokens'}
          onClick={() => setActiveTab('tokens')}
          className="vlab-segment-btn inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Palette className="w-3.5 h-3.5" />
          <span>Token System</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'concept'}
          data-active={activeTab === 'concept'}
          onClick={() => setActiveTab('concept')}
          className="vlab-segment-btn inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer"
        >
          <ImageIcon className="w-3.5 h-3.5" />
          <span>AI Concept</span>
        </button>
      </div>

      {activeTab === 'tokens' ? (
        <div className="grid grid-cols-1 xl:grid-cols-[340px_minmax(0,1fr)] gap-5 items-start">
          <aside className="vlab-panel p-4 sm:p-5 space-y-5">
            <div className="space-y-2.5">
              <div className="text-xs font-medium text-slate-300">Starter Palettes</div>
              <div className="grid grid-cols-1 gap-1.5">
                {PALETTE_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => applyPreset(preset)}
                    className="flex items-center justify-between gap-3 px-3 py-2 rounded-lg border border-slate-800/90 bg-slate-950/50 hover:border-slate-700 hover:bg-slate-900/60 transition-colors text-xs text-slate-200 cursor-pointer"
                  >
                    <span className="truncate">{preset.name}</span>
                    <span className="flex items-center gap-1 shrink-0" aria-hidden="true">
                      <span className="w-3.5 h-3.5 rounded-sm border border-white/15" style={{ backgroundColor: preset.tokens.background }} />
                      <span className="w-3.5 h-3.5 rounded-sm border border-white/15" style={{ backgroundColor: preset.tokens.surface }} />
                      <span className="w-3.5 h-3.5 rounded-sm border border-white/15" style={{ backgroundColor: preset.tokens.primary }} />
                      <span className="w-3.5 h-3.5 rounded-sm border border-white/15" style={{ backgroundColor: preset.tokens.secondary }} />
                    </span>
                  </button>
                ))}
              </div>
            </div>

            <div className="vlab-hairline-t pt-4 space-y-3">
              <div className="text-xs font-medium text-slate-300">Color Tokens</div>
              {COLOR_FIELDS.map((field) => (
                <div key={field.key} className="flex items-center justify-between gap-3">
                  <label htmlFor={`token-${field.key}`} className="text-xs text-slate-300">
                    {field.label}
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={tokens[field.key]}
                      onChange={(event) => handleColorPicker(field.key, event.target.value)}
                      aria-label={`${field.label} color picker`}
                      className="w-7 h-7 rounded-md border border-slate-700 bg-transparent cursor-pointer p-0"
                    />
                    <input
                      id={`token-${field.key}`}
                      type="text"
                      value={hexDrafts[field.key]}
                      onChange={(event) => handleHexInput(field.key, event.target.value)}
                      onBlur={() => setHexDrafts((prev) => ({ ...prev, [field.key]: tokens[field.key] }))}
                      className="vlab-input vlab-mono w-24 px-2.5 py-1 text-xs"
                    />
                  </div>
                </div>
              ))}
            </div>

            <div className="vlab-hairline-t pt-4 space-y-4">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <label htmlFor="vlab-angle" className="text-slate-300">
                    Gradient Angle
                  </label>
                  <span className="vlab-mono text-slate-400">{tokens.angle}deg</span>
                </div>
                <input
                  id="vlab-angle"
                  type="range"
                  min={0}
                  max={360}
                  value={tokens.angle}
                  onChange={(event) => setTokens((prev) => ({ ...prev, angle: Number(event.target.value) }))}
                  className="vlab-range"
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <label htmlFor="vlab-font-size" className="text-slate-300">
                    Base Font Size
                  </label>
                  <span className="vlab-mono text-slate-400">{tokens.baseFontSize}px</span>
                </div>
                <input
                  id="vlab-font-size"
                  type="range"
                  min={14}
                  max={18}
                  value={tokens.baseFontSize}
                  onChange={(event) => setTokens((prev) => ({ ...prev, baseFontSize: Number(event.target.value) }))}
                  className="vlab-range"
                />
              </div>

              <div className="space-y-1.5">
                <div className="text-xs text-slate-300">Modular Type Scale</div>
                <div className="vlab-segment grid grid-cols-4 gap-1">
                  {TYPE_SCALES.map((scale) => (
                    <button
                      key={scale.value}
                      type="button"
                      data-active={tokens.typeScale === scale.value}
                      onClick={() => setTokens((prev) => ({ ...prev, typeScale: scale.value }))}
                      className="vlab-segment-btn vlab-mono py-1.5 text-[11px] font-medium whitespace-nowrap cursor-pointer"
                    >
                      {scale.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <label htmlFor="vlab-radius" className="text-slate-300">
                    Base Radius
                  </label>
                  <span className="vlab-mono text-slate-400">{tokens.radius}px</span>
                </div>
                <input
                  id="vlab-radius"
                  type="range"
                  min={6}
                  max={24}
                  value={tokens.radius}
                  onChange={(event) => setTokens((prev) => ({ ...prev, radius: Number(event.target.value) }))}
                  className="vlab-range"
                />
              </div>
            </div>

            <div className="vlab-hairline-t pt-4 space-y-2.5">
              <div className="text-xs font-medium text-slate-300">WCAG 2.1 Contrast</div>
              <div className="space-y-2">
                {contrastChecks.map((check) => {
                  const grade = gradeContrast(check.ratio);
                  return (
                    <div key={check.label} className="flex items-center justify-between gap-2 text-xs">
                      <span className="text-slate-400">{check.label}</span>
                      <span className={`inline-flex items-center gap-1.5 vlab-mono shrink-0 ${grade.colorClass}`}>
                        {grade.passing ? <CheckCircle2 className="w-3.5 h-3.5" /> : <XCircle className="w-3.5 h-3.5" />}
                        <span>{check.ratio.toFixed(2)}:1</span>
                        <span className="font-sans text-[11px] font-medium">{grade.label}</span>
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </aside>

          <div className="space-y-5 min-w-0">
            <section
              className="rounded-2xl border border-slate-700/60 p-5 sm:p-7 space-y-6 transition-colors"
              style={{ backgroundColor: tokens.background, color: tokens.text }}
            >
              <div
                className="p-5 sm:p-6 text-white"
                style={{ background: accentGradient, borderRadius: `${tokens.radius}px` }}
              >
                <div className="text-xs opacity-90">Accent Surface · {tokens.angle}deg</div>
                <h2 className="text-xl sm:text-2xl font-semibold mt-1 tracking-tight">Live Token Specimen</h2>
                <p className="text-sm opacity-90 mt-1.5 max-w-lg">
                  Every swatch, radius slider, and scale ratio updates this preview and the generated code block below.
                </p>
              </div>

              <div
                className="p-5 border border-white/10 space-y-4"
                style={{ backgroundColor: tokens.surface, borderRadius: `${tokens.radius}px` }}
              >
                <div className="space-y-3">
                  {typeSteps.map((step) => (
                    <div key={step.name} className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-1 border-b border-white/10 pb-2.5 last:border-b-0 last:pb-0">
                      <span className="font-semibold leading-tight break-words" style={{ fontSize: `${step.size}px` }}>
                        {step.sample}
                      </span>
                      <span className="vlab-mono text-[11px] opacity-70 whitespace-nowrap shrink-0">
                        {step.name} · {step.size}px
                      </span>
                    </div>
                  ))}
                </div>

                <div className="pt-2 flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                  <button
                    type="button"
                    className="px-4 py-2 text-sm font-semibold text-white whitespace-nowrap shrink-0"
                    style={{ background: accentGradient, borderRadius: `${Math.max(6, tokens.radius - 4)}px` }}
                  >
                    Primary Action
                  </button>
                  <button
                    type="button"
                    className="px-4 py-2 text-sm font-medium border border-white/20 whitespace-nowrap shrink-0"
                    style={{ color: tokens.text, borderRadius: `${Math.max(6, tokens.radius - 4)}px` }}
                  >
                    Secondary
                  </button>
                  <input
                    type="text"
                    readOnly
                    value="Sample input field"
                    aria-label="Sample token input"
                    className="flex-1 min-w-0 px-3 py-2 text-sm border border-white/15 bg-black/25 focus:outline-none"
                    style={{ color: tokens.text, borderRadius: `${Math.max(6, tokens.radius - 4)}px` }}
                  />
                </div>
              </div>
            </section>

            <section className="vlab-panel overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 vlab-hairline-b">
                <div className="vlab-segment inline-grid grid-cols-3 gap-1">
                  {(
                    [
                      { id: 'css', label: 'CSS Variables' },
                      { id: 'tailwind', label: 'Tailwind @theme' },
                      { id: 'json', label: 'JSON' },
                    ] as const
                  ).map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      data-active={exportFormat === item.id}
                      onClick={() => setExportFormat(item.id)}
                      className="vlab-segment-btn px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      {item.label}
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => void handleCopyExport()}
                    className="vlab-btn-secondary inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {copiedCode ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedCode ? 'Copied' : 'Copy'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleDownloadExport}
                    className="vlab-btn-secondary inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Download</span>
                  </button>
                </div>
              </div>
              <pre className="p-4 sm:p-5 overflow-x-auto vlab-code-surface text-xs leading-6 m-0">
                <code>{exportOutput}</code>
              </pre>
            </section>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-[360px_minmax(0,1fr)] gap-5 items-start">
          <form onSubmit={handleGenerateConcept} className="vlab-panel p-4 sm:p-5 space-y-5">
            <div className="space-y-2">
              <label htmlFor="vlab-concept-prompt" className="block text-xs font-medium text-slate-300">
                Visual Concept Prompt
              </label>
              <textarea
                id="vlab-concept-prompt"
                value={prompt}
                onChange={(event) => setPrompt(event.target.value)}
                rows={4}
                placeholder="Describe lighting, subject, material, mood, and composition..."
                className="vlab-input w-full px-3.5 py-2.5 text-sm leading-relaxed resize-y"
              />
            </div>

            <div className="space-y-2">
              <div className="text-xs font-medium text-slate-300">Aspect Ratio</div>
              <div className="vlab-segment grid grid-cols-5 gap-1">
                {ASPECT_RATIOS.map((ratio) => (
                  <button
                    key={ratio}
                    type="button"
                    data-active={aspectRatio === ratio}
                    onClick={() => setAspectRatio(ratio)}
                    className="vlab-segment-btn vlab-mono py-1.5 text-[11px] font-medium whitespace-nowrap cursor-pointer"
                  >
                    {ratio}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <div className="text-xs font-medium text-slate-300">Quality</div>
              <div className="vlab-segment grid grid-cols-2 gap-1">
                {(
                  [
                    { id: 'standard', label: 'Standard' },
                    { id: 'pro', label: 'Pro' },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    data-active={quality === item.id}
                    onClick={() => setQuality(item.id)}
                    className="vlab-segment-btn py-1.5 text-xs font-medium whitespace-nowrap cursor-pointer"
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            <button
              type="submit"
              disabled={isGenerating || !prompt.trim()}
              className="vlab-btn-primary w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-lg text-sm whitespace-nowrap cursor-pointer"
            >
              {isGenerating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
              <span>{isGenerating ? 'Generating concept...' : 'Generate concept'}</span>
            </button>

            <div className="vlab-hairline-t pt-4 space-y-2">
              <div className="text-xs font-medium text-slate-400">Starter Prompts</div>
              <div className="space-y-1.5">
                {CONCEPT_PROMPTS.map((sample) => (
                  <button
                    key={sample}
                    type="button"
                    onClick={() => setPrompt(sample)}
                    className="w-full text-left px-3 py-2 rounded-lg border border-slate-800/90 bg-slate-950/50 hover:border-indigo-400/40 text-xs text-slate-300 hover:text-white leading-relaxed transition-colors cursor-pointer"
                  >
                    {sample}
                  </button>
                ))}
              </div>
            </div>

            <p className="text-[11px] text-slate-500 leading-relaxed">
              Uses the existing <span className="vlab-mono text-slate-400">/api/ai/image</span> route. Generated images remain in this session only.
            </p>
          </form>

          <section className="vlab-panel overflow-hidden">
            <div className="flex items-center justify-between gap-3 px-4 sm:px-5 py-3.5 vlab-hairline-b">
              <div className="text-xs text-slate-400 truncate">
                {activeConcept ? (
                  <>
                    <span className="vlab-mono text-slate-200">{activeConcept.aspectRatio}</span>
                    <span className="mx-1.5" aria-hidden="true">·</span>
                    <span className="capitalize">{activeConcept.quality}</span>
                    <span className="mx-1.5" aria-hidden="true">·</span>
                    <span className="vlab-mono">{activeConcept.modelUsed}</span>
                  </>
                ) : (
                  <span className="text-sm font-medium text-white">Concept Stage</span>
                )}
              </div>
              {activeConcept && !activeConcept.failed && (
                <a
                  href={activeConcept.imageUrl}
                  download={`vyron-concept-${activeConcept.id}.png`}
                  className="vlab-btn-secondary inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs whitespace-nowrap shrink-0"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download</span>
                </a>
              )}
            </div>

            <div className="p-4 sm:p-6 vlab-stage-surface min-h-[420px] flex flex-col items-center justify-center gap-4">
              {imageError && (
                <div
                  role="alert"
                  className="w-full max-w-xl flex items-start gap-2.5 rounded-xl border border-rose-500/35 bg-rose-500/10 px-4 py-3 text-xs text-rose-200"
                >
                  <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                  <span>{imageError}</span>
                </div>
              )}

              {isGenerating ? (
                <div className="w-full max-w-lg aspect-video rounded-xl border border-slate-700/60 bg-slate-950/60 flex flex-col items-center justify-center gap-3 p-6">
                  <Loader2 className="w-6 h-6 text-indigo-400 animate-spin" />
                  <p className="text-xs text-slate-300">Requesting image from the backend service...</p>
                </div>
              ) : activeConcept ? (
                <div className="w-full flex flex-col items-center gap-3">
                  {activeConcept.failed ? (
                    <div className="w-full max-w-lg aspect-video rounded-xl border border-slate-700/60 bg-slate-950/75 flex flex-col items-center justify-center gap-2 p-6 text-center">
                      <ImageIcon className="w-6 h-6 text-slate-500" />
                      <p className="text-xs text-slate-300">The returned image could not be displayed.</p>
                    </div>
                  ) : (
                    <img
                      src={activeConcept.imageUrl}
                      alt={activeConcept.prompt}
                      referrerPolicy="no-referrer"
                      onError={() => markConceptFailed(activeConcept.id)}
                      className="max-h-[520px] w-auto max-w-full rounded-xl border border-white/10 object-contain bg-slate-950/60"
                    />
                  )}
                  <p className="text-xs text-slate-300 text-center max-w-2xl leading-relaxed">
                    {activeConcept.prompt}
                  </p>
                  {activeConcept.text && (
                    <p className="text-xs text-slate-400 text-center max-w-2xl leading-relaxed">
                      {activeConcept.text}
                    </p>
                  )}
                </div>
              ) : (
                <div className="text-center max-w-sm space-y-2 py-12">
                  <ImageIcon className="w-8 h-8 text-slate-500 mx-auto" />
                  <p className="text-sm font-medium text-slate-200">No visual concept generated yet</p>
                  <p className="text-xs text-slate-400 leading-relaxed">
                    Enter a prompt on the left to generate artwork through the existing backend image route.
                  </p>
                </div>
              )}
            </div>

            {gallery.length > 1 && (
              <div className="p-3.5 vlab-hairline-t flex items-center gap-2.5 overflow-x-auto">
                {gallery.map((item) => {
                  const isSelected = activeConcept?.id === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setSelectedConceptId(item.id)}
                      className={`w-20 h-14 rounded-lg overflow-hidden border shrink-0 bg-slate-950 cursor-pointer transition-colors ${
                        isSelected ? 'border-indigo-400' : 'border-slate-800 hover:border-slate-600'
                      }`}
                      aria-label={`View concept: ${item.prompt}`}
                    >
                      {item.failed ? (
                        <div className="w-full h-full flex items-center justify-center text-slate-500">
                          <ImageIcon className="w-4 h-4" />
                        </div>
                      ) : (
                        <img
                          src={item.imageUrl}
                          alt={item.prompt}
                          referrerPolicy="no-referrer"
                          onError={() => markConceptFailed(item.id)}
                          className="w-full h-full object-cover"
                        />
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
};
