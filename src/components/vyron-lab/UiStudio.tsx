import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  Check,
  Copy,
  Download,
  Monitor,
  Search,
  Smartphone,
  Sparkles,
  Tablet,
} from 'lucide-react';
import { FormattedOutput } from './FormattedOutput';
import { requestLabChat } from './labApi';
import { copyTextToClipboard, downloadTextFile } from './types';

type PatternId = 'card' | 'auth' | 'pricing' | 'metrics' | 'command';
type FrameSize = 'desktop' | 'tablet' | 'mobile';
type CodeTab = 'html' | 'react';

interface AccentPreset {
  id: string;
  label: string;
  from: string;
  to: string;
}

const PATTERNS: Array<{ id: PatternId; label: string }> = [
  { id: 'card', label: 'Feature Card' },
  { id: 'auth', label: 'Sign-In Panel' },
  { id: 'pricing', label: 'Pricing Tier' },
  { id: 'metrics', label: 'Metric Strip' },
  { id: 'command', label: 'Command Bar' },
];

const ACCENTS: AccentPreset[] = [
  { id: 'cobalt', label: 'Cobalt Violet', from: '#3b82f6', to: '#7c3aed' },
  { id: 'cyan', label: 'Cyan Indigo', from: '#06b6d4', to: '#4f46e5' },
  { id: 'violet', label: 'Violet Rose', from: '#8b5cf6', to: '#e11d48' },
  { id: 'emerald', label: 'Emerald Teal', from: '#10b981', to: '#0d9488' },
];

const FRAME_WIDTHS: Record<FrameSize, string> = {
  desktop: '100%',
  tablet: '560px',
  mobile: '340px',
};

function generateMarkup(
  pattern: PatternId,
  opts: { blur: number; opacity: number; borderOpacity: number; radius: number; accent: AccentPreset },
  format: CodeTab,
): string {
  const { blur, opacity, borderOpacity, radius, accent } = opts;
  const surfaceBg = `rgba(15, 23, 42, ${opacity.toFixed(2)})`;
  const borderColor = `rgba(148, 163, 184, ${borderOpacity.toFixed(2)})`;
  const gradient = `linear-gradient(135deg, ${accent.from}, ${accent.to})`;

  if (format === 'react') {
    const bodyByPattern: Record<PatternId, string> = {
      card: `      <h3 className="text-lg font-semibold text-white">Adaptive Edge Routing</h3>
      <p className="mt-2 text-sm leading-relaxed text-slate-300">
        Serve static assets and API responses with predictable failover across regions.
      </p>
      <button
        type="button"
        className="mt-5 inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold text-white"
        style={{ background: '${gradient}' }}
      >
        Inspect routing
      </button>`,
      auth: `      <h3 className="text-lg font-semibold text-white">Sign in to workspace</h3>
      <p className="mt-1 text-xs text-slate-400">Use your account credentials to continue.</p>
      <div className="mt-4 space-y-3">
        <input type="email" placeholder="you@company.com" className="w-full rounded-lg border border-slate-700/70 bg-slate-950/70 px-3 py-2 text-sm text-white" />
        <input type="password" placeholder="Password" className="w-full rounded-lg border border-slate-700/70 bg-slate-950/70 px-3 py-2 text-sm text-white" />
        <button type="submit" className="w-full rounded-lg py-2 text-sm font-semibold text-white" style={{ background: '${gradient}' }}>
          Continue
        </button>
      </div>`,
      pricing: `      <div className="text-xs font-medium text-slate-400">Team Plan</div>
      <div className="mt-2 flex items-baseline gap-1">
        <span className="text-3xl font-semibold text-white">$29</span>
        <span className="text-xs text-slate-400">/ month</span>
      </div>
      <ul className="mt-4 space-y-2 text-sm text-slate-300">
        <li>Shared design and code sandboxes</li>
        <li>Unlimited local token exports</li>
        <li>Role-scoped project access</li>
      </ul>
      <button type="button" className="mt-5 w-full rounded-lg py-2 text-sm font-semibold text-white" style={{ background: '${gradient}' }}>
        Select Team
      </button>`,
      metrics: `      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div>
          <div className="text-xs text-slate-400">Active Workspaces</div>
          <div className="mt-1 text-2xl font-semibold text-white">128</div>
        </div>
        <div>
          <div className="text-xs text-slate-400">Components Shipped</div>
          <div className="mt-1 text-2xl font-semibold text-white">640</div>
        </div>
        <div>
          <div className="text-xs text-slate-400">Contrast Pass Rate</div>
          <div className="mt-1 text-2xl font-semibold text-white">98.4%</div>
        </div>
      </div>`,
      command: `      <div className="flex items-center gap-3 border-b border-slate-700/50 pb-3">
        <input type="text" placeholder="Search commands or modules..." className="w-full bg-transparent text-sm text-white outline-none" />
        <kbd className="rounded border border-slate-700 px-1.5 py-0.5 text-[11px] text-slate-400">Esc</kbd>
      </div>
      <div className="mt-3 space-y-1 text-sm text-slate-300">
        <div className="rounded-lg bg-white/10 px-3 py-2 text-white">Open Token Exporter</div>
        <div className="rounded-lg px-3 py-2">Create New Blueprint</div>
      </div>`,
    };

    return `export function GlassComponent() {
  return (
    <section
      className="p-6 text-slate-100"
      style={{
        background: '${surfaceBg}',
        backdropFilter: 'blur(${blur}px)',
        WebkitBackdropFilter: 'blur(${blur}px)',
        border: '1px solid ${borderColor}',
        borderRadius: '${radius}px',
      }}
    >
${bodyByPattern[pattern]}
    </section>
  );
}`;
  }

  const htmlByPattern: Record<PatternId, string> = {
    card: `<section class="glass-surface">
  <h3>Adaptive Edge Routing</h3>
  <p>Serve static assets and API responses with predictable failover across regions.</p>
  <button class="glass-cta" type="button">Inspect routing</button>
</section>`,
    auth: `<form class="glass-surface">
  <h3>Sign in to workspace</h3>
  <p>Use your account credentials to continue.</p>
  <input class="glass-input" type="email" placeholder="you@company.com" />
  <input class="glass-input" type="password" placeholder="Password" />
  <button class="glass-cta" type="submit">Continue</button>
</form>`,
    pricing: `<section class="glass-surface">
  <span class="glass-label">Team Plan</span>
  <div class="glass-price">$29 <span>/ month</span></div>
  <ul class="glass-list">
    <li>Shared design and code sandboxes</li>
    <li>Unlimited local token exports</li>
    <li>Role-scoped project access</li>
  </ul>
  <button class="glass-cta" type="button">Select Team</button>
</section>`,
    metrics: `<section class="glass-surface glass-metrics">
  <div><span class="glass-label">Active Workspaces</span><strong>128</strong></div>
  <div><span class="glass-label">Components Shipped</span><strong>640</strong></div>
  <div><span class="glass-label">Contrast Pass Rate</span><strong>98.4%</strong></div>
</section>`,
    command: `<div class="glass-surface">
  <input class="glass-input" type="search" placeholder="Search commands or modules..." />
  <ul class="glass-list">
    <li>Open Token Exporter</li>
    <li>Create New Blueprint</li>
  </ul>
</div>`,
  };

  return `${htmlByPattern[pattern]}

<style>
.glass-surface {
  background: ${surfaceBg};
  backdrop-filter: blur(${blur}px);
  -webkit-backdrop-filter: blur(${blur}px);
  border: 1px solid ${borderColor};
  border-radius: ${radius}px;
  padding: 24px;
  color: #f1f5f9;
  font-family: 'Plus Jakarta Sans', system-ui, sans-serif;
}
.glass-cta {
  margin-top: 16px;
  background: ${gradient};
  color: #ffffff;
  border: 0;
  border-radius: ${Math.max(6, radius - 6)}px;
  padding: 10px 16px;
  font-weight: 600;
  cursor: pointer;
}
.glass-input {
  width: 100%;
  margin-top: 10px;
  padding: 10px 12px;
  border-radius: 8px;
  border: 1px solid ${borderColor};
  background: rgba(7, 11, 20, 0.72);
  color: #f1f5f9;
}
.glass-metrics {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(120px, 1fr));
  gap: 16px;
}
.glass-label {
  display: block;
  font-size: 12px;
  color: #94a3b8;
}
</style>`;
}

export const UiStudio: React.FC = () => {
  const [pattern, setPattern] = useState<PatternId>('card');
  const [accentId, setAccentId] = useState(ACCENTS[0].id);
  const [blur, setBlur] = useState(18);
  const [opacity, setOpacity] = useState(0.58);
  const [borderOpacity, setBorderOpacity] = useState(0.2);
  const [radius, setRadius] = useState(18);
  const [frameSize, setFrameSize] = useState<FrameSize>('desktop');
  const [codeTab, setCodeTab] = useState<CodeTab>('react');
  const [copied, setCopied] = useState(false);
  const [commandFilter, setCommandFilter] = useState('');

  const [aiPrompt, setAiPrompt] = useState('');
  const [isDrafting, setIsDrafting] = useState(false);
  const [aiDraft, setAiDraft] = useState<{ text: string; modelUsed: string; isFallback: boolean } | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);

  const accent = ACCENTS.find((item) => item.id === accentId) ?? ACCENTS[0];
  const gradient = `linear-gradient(135deg, ${accent.from}, ${accent.to})`;

  const code = useMemo(
    () => generateMarkup(pattern, { blur, opacity, borderOpacity, radius, accent }, codeTab),
    [pattern, blur, opacity, borderOpacity, radius, accent, codeTab],
  );

  const glassStyle: React.CSSProperties = {
    background: `rgba(15, 23, 42, ${opacity.toFixed(2)})`,
    backdropFilter: `blur(${blur}px)`,
    WebkitBackdropFilter: `blur(${blur}px)`,
    border: `1px solid rgba(148, 163, 184, ${borderOpacity.toFixed(2)})`,
    borderRadius: `${radius}px`,
    boxShadow: '0 24px 48px -24px rgba(2, 6, 23, 0.8), inset 0 1px 0 rgba(255, 255, 255, 0.08)',
  };

  const handleCopy = async () => {
    const ok = await copyTextToClipboard(code);
    if (ok) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    }
  };

  const handleDownload = () => {
    const ext = codeTab === 'react' ? 'tsx' : 'html';
    downloadTextFile(`vyron-${pattern}.${ext}`, code);
  };

  const handleDraftWithAi = async (event: React.FormEvent) => {
    event.preventDefault();
    const trimmed = aiPrompt.trim();
    if (!trimmed || isDrafting) return;

    setIsDrafting(true);
    setAiError(null);

    try {
      const response = await requestLabChat({
        message: `Create a responsive dark glassmorphic ${codeTab === 'react' ? 'React + Tailwind CSS TSX component' : 'standalone HTML + CSS snippet'} using accent colors ${accent.from} and ${accent.to}, blur ${blur}px, border-radius ${radius}px.\n\nRequest: ${trimmed}`,
        answerMode: 'pro',
        systemInstruction:
          'You are a senior UI engineer. Output clean, accessible, responsive component code in a single fenced code block followed by at most two short usage notes.',
      });
      setAiDraft({
        text: response.text,
        modelUsed: response.modelUsed,
        isFallback: response.isFallback,
      });
    } catch (error) {
      setAiError(error instanceof Error ? error.message : 'Unable to reach the AI drafting service.');
    } finally {
      setIsDrafting(false);
    }
  };

  const commandItems = ['Open Token Exporter', 'Create New Blueprint', 'Inspect Contrast Ratios', 'Download HTML Bundle'].filter(
    (item) => item.toLowerCase().includes(commandFilter.trim().toLowerCase()),
  );

  return (
    <div className="grid grid-cols-1 xl:grid-cols-[310px_minmax(0,1fr)] gap-5 items-start">
      {/* Surface controls */}
      <aside className="vlab-panel p-4 sm:p-5 space-y-5">
        <div className="space-y-2">
          <div className="text-xs font-medium text-slate-300">Component Pattern</div>
          <div className="space-y-1">
            {PATTERNS.map((item) => (
              <button
                key={item.id}
                type="button"
                data-active={pattern === item.id}
                onClick={() => setPattern(item.id)}
                className="vlab-nav-item w-full text-left px-3 py-2 rounded-lg text-xs font-medium cursor-pointer"
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        <div className="vlab-hairline-t pt-4 space-y-2.5">
          <div className="text-xs font-medium text-slate-300">Accent Gradient</div>
          <div className="grid grid-cols-2 gap-2">
            {ACCENTS.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setAccentId(item.id)}
                className={`flex items-center gap-2 px-2.5 py-2 rounded-lg border text-xs transition-colors cursor-pointer ${
                  accentId === item.id
                    ? 'border-indigo-400/60 bg-indigo-500/15 text-white'
                    : 'border-slate-800 bg-slate-950/50 text-slate-400 hover:text-slate-200'
                }`}
              >
                <span
                  className="w-3.5 h-3.5 rounded-full shrink-0"
                  style={{ background: `linear-gradient(135deg, ${item.from}, ${item.to})` }}
                  aria-hidden="true"
                />
                <span className="truncate">{item.label}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="vlab-hairline-t pt-4 space-y-4">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <label htmlFor="vlab-ui-blur" className="text-slate-300">Backdrop Blur</label>
              <span className="vlab-mono text-slate-400">{blur}px</span>
            </div>
            <input id="vlab-ui-blur" type="range" min={4} max={32} value={blur} onChange={(e) => setBlur(Number(e.target.value))} className="vlab-range" />
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <label htmlFor="vlab-ui-opacity" className="text-slate-300">Surface Opacity</label>
              <span className="vlab-mono text-slate-400">{Math.round(opacity * 100)}%</span>
            </div>
            <input id="vlab-ui-opacity" type="range" min={0.18} max={0.88} step={0.02} value={opacity} onChange={(e) => setOpacity(Number(e.target.value))} className="vlab-range" />
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <label htmlFor="vlab-ui-border" className="text-slate-300">Border Opacity</label>
              <span className="vlab-mono text-slate-400">{Math.round(borderOpacity * 100)}%</span>
            </div>
            <input id="vlab-ui-border" type="range" min={0.08} max={0.48} step={0.02} value={borderOpacity} onChange={(e) => setBorderOpacity(Number(e.target.value))} className="vlab-range" />
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <label htmlFor="vlab-ui-radius" className="text-slate-300">Corner Radius</label>
              <span className="vlab-mono text-slate-400">{radius}px</span>
            </div>
            <input id="vlab-ui-radius" type="range" min={8} max={28} value={radius} onChange={(e) => setRadius(Number(e.target.value))} className="vlab-range" />
          </div>
        </div>
      </aside>

      {/* Preview stage, code export, and AI draft */}
      <div className="space-y-5 min-w-0">
        <section className="vlab-panel overflow-hidden">
          <div className="flex items-center justify-between gap-3 px-4 py-3 vlab-hairline-b">
            <span className="text-xs font-medium text-slate-300">Responsive Preview</span>
            <div className="vlab-segment inline-grid grid-cols-3 gap-1" role="group" aria-label="Preview viewport width">
              {(
                [
                  { id: 'desktop', label: 'Desktop', icon: Monitor },
                  { id: 'tablet', label: 'Tablet', icon: Tablet },
                  { id: 'mobile', label: 'Mobile', icon: Smartphone },
                ] as const
              ).map(({ id, label, icon: Icon }) => (
                <button
                  key={id}
                  type="button"
                  data-active={frameSize === id}
                  onClick={() => setFrameSize(id)}
                  aria-label={label}
                  className="vlab-segment-btn inline-flex items-center gap-1.5 px-2.5 py-1 text-xs cursor-pointer"
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">{label}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="vlab-stage-surface p-6 sm:p-10 min-h-[320px] flex items-center justify-center overflow-x-auto">
            <div className="w-full transition-[max-width] duration-200 mx-auto" style={{ maxWidth: FRAME_WIDTHS[frameSize] }}>
              <div className="p-6 max-w-lg mx-auto" style={glassStyle}>
                {pattern === 'card' && (
                  <div>
                    <h3 className="text-lg font-semibold text-white">Adaptive Edge Routing</h3>
                    <p className="mt-2 text-sm leading-relaxed text-slate-300">
                      Serve static assets and API responses with predictable failover across regions while keeping latency transparent.
                    </p>
                    <button
                      type="button"
                      className="mt-5 inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white cursor-pointer"
                      style={{ background: gradient, borderRadius: `${Math.max(6, radius - 6)}px` }}
                    >
                      <span>Inspect routing</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                )}

                {pattern === 'auth' && (
                  <form onSubmit={(e) => e.preventDefault()} className="space-y-3.5">
                    <div>
                      <h3 className="text-lg font-semibold text-white">Sign in to workspace</h3>
                      <p className="text-xs text-slate-400 mt-1">Preview form — inputs are local only.</p>
                    </div>
                    <input type="email" placeholder="you@company.com" aria-label="Preview email" className="vlab-input w-full px-3 py-2 text-sm" />
                    <input type="password" placeholder="Password" aria-label="Preview password" className="vlab-input w-full px-3 py-2 text-sm" />
                    <button
                      type="submit"
                      className="w-full py-2 text-sm font-semibold text-white cursor-pointer"
                      style={{ background: gradient, borderRadius: `${Math.max(6, radius - 6)}px` }}
                    >
                      Continue
                    </button>
                  </form>
                )}

                {pattern === 'pricing' && (
                  <div>
                    <div className="text-xs font-medium text-slate-400">Team Plan</div>
                    <div className="mt-2 flex items-baseline gap-1.5">
                      <span className="text-3xl font-semibold text-white vlab-tabular">$29</span>
                      <span className="text-xs text-slate-400">/ month</span>
                    </div>
                    <ul className="mt-4 space-y-2 text-sm text-slate-300">
                      <li className="flex items-center gap-2"><Check className="w-4 h-4 text-blue-400 shrink-0" />Shared design and code sandboxes</li>
                      <li className="flex items-center gap-2"><Check className="w-4 h-4 text-blue-400 shrink-0" />Unlimited local token exports</li>
                      <li className="flex items-center gap-2"><Check className="w-4 h-4 text-blue-400 shrink-0" />Role-scoped project access</li>
                    </ul>
                    <button
                      type="button"
                      className="mt-5 w-full py-2 text-sm font-semibold text-white cursor-pointer"
                      style={{ background: gradient, borderRadius: `${Math.max(6, radius - 6)}px` }}
                    >
                      Select Team
                    </button>
                  </div>
                )}

                {pattern === 'metrics' && (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div>
                      <div className="text-xs text-slate-400">Active Workspaces</div>
                      <div className="mt-1 text-2xl font-semibold text-white vlab-tabular">128</div>
                    </div>
                    <div>
                      <div className="text-xs text-slate-400">Components Shipped</div>
                      <div className="mt-1 text-2xl font-semibold text-white vlab-tabular">640</div>
                    </div>
                    <div>
                      <div className="text-xs text-slate-400">Contrast Pass Rate</div>
                      <div className="mt-1 text-2xl font-semibold text-white vlab-tabular">98.4%</div>
                    </div>
                  </div>
                )}

                {pattern === 'command' && (
                  <div>
                    <div className="flex items-center gap-2.5 pb-3 vlab-hairline-b">
                      <Search className="w-4 h-4 text-slate-400 shrink-0" />
                      <input
                        type="text"
                        value={commandFilter}
                        onChange={(e) => setCommandFilter(e.target.value)}
                        placeholder="Filter sample actions..."
                        aria-label="Filter sample command actions"
                        className="w-full bg-transparent text-sm text-white placeholder:text-slate-500 focus:outline-none"
                      />
                      <kbd className="vlab-mono text-[11px] text-slate-400 border border-slate-700 rounded px-1.5 py-0.5 shrink-0">Esc</kbd>
                    </div>
                    <ul className="mt-3 space-y-1 text-sm">
                      {commandItems.length > 0 ? (
                        commandItems.map((item, idx) => (
                          <li
                            key={item}
                            className={`px-3 py-2 rounded-lg ${idx === 0 ? 'bg-white/10 text-white' : 'text-slate-300'}`}
                          >
                            {item}
                          </li>
                        ))
                      ) : (
                        <li className="px-3 py-2 text-xs text-slate-500">No matching commands</li>
                      )}
                    </ul>
                  </div>
                )}
              </div>
            </div>
          </div>
        </section>

        <section className="vlab-panel overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 vlab-hairline-b">
            <div className="vlab-segment inline-grid grid-cols-2 gap-1">
              <button type="button" data-active={codeTab === 'react'} onClick={() => setCodeTab('react')} className="vlab-segment-btn px-3 py-1 text-xs font-medium whitespace-nowrap cursor-pointer">
                React TSX
              </button>
              <button type="button" data-active={codeTab === 'html'} onClick={() => setCodeTab('html')} className="vlab-segment-btn px-3 py-1 text-xs font-medium whitespace-nowrap cursor-pointer">
                HTML + CSS
              </button>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button type="button" onClick={() => void handleCopy()} className="vlab-btn-secondary inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs whitespace-nowrap cursor-pointer">
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? 'Copied' : 'Copy'}</span>
              </button>
              <button type="button" onClick={handleDownload} className="vlab-btn-secondary inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs whitespace-nowrap cursor-pointer">
                <Download className="w-3.5 h-3.5" />
                <span>Download</span>
              </button>
            </div>
          </div>
          <pre className="p-4 sm:p-5 overflow-x-auto vlab-code-surface text-xs leading-6 max-h-72 m-0">
            <code>{code}</code>
          </pre>
        </section>

        <section className="vlab-panel p-4 sm:p-5 space-y-3.5">
          <div className="text-sm font-medium text-white">Draft Custom Component with Vyron AI</div>
          <form onSubmit={handleDraftWithAi} className="flex flex-col sm:flex-row gap-2.5">
            <input
              type="text"
              value={aiPrompt}
              onChange={(e) => setAiPrompt(e.target.value)}
              placeholder="Describe a UI block (e.g. notification drawer with filter tabs and empty state)"
              aria-label="Custom UI component prompt"
              className="vlab-input flex-1 px-3.5 py-2 text-sm"
            />
            <button
              type="submit"
              disabled={isDrafting || !aiPrompt.trim()}
              className="vlab-btn-primary inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg text-xs whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>{isDrafting ? 'Generating...' : 'Generate UI'}</span>
            </button>
          </form>

          {aiError && (
            <div role="alert" className="flex items-start gap-2 rounded-lg border border-rose-500/35 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">
              <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
              <span>{aiError}</span>
            </div>
          )}

          {aiDraft && (
            <div className="rounded-xl border border-slate-800/90 bg-slate-950/60 p-4 space-y-3">
              <div className="flex items-center justify-between gap-2 text-xs text-slate-400 vlab-hairline-b pb-2">
                <span className="vlab-mono">{aiDraft.modelUsed}</span>
                <button type="button" onClick={() => setAiDraft(null)} className="hover:text-white cursor-pointer">
                  Dismiss
                </button>
              </div>
              {aiDraft.isFallback && (
                <div className="flex items-start gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-200">
                  <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                  <span>Fallback response returned by the backend because the live model was unavailable.</span>
                </div>
              )}
              <FormattedOutput text={aiDraft.text} />
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
