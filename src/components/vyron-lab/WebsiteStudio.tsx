import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Check,
  Copy,
  Download,
  Loader2,
  Monitor,
  RefreshCw,
  Smartphone,
  Sparkles,
  Tablet,
} from 'lucide-react';
import { extractHtmlDocumentFromReply, requestLabChat } from './labApi';
import { copyTextToClipboard, downloadTextFile } from './types';

type EditorTab = 'html' | 'css' | 'js';
type ViewportMode = 'desktop' | 'tablet' | 'mobile';

interface SiteTemplate {
  id: string;
  label: string;
  html: string;
  css: string;
  js: string;
}

const TEMPLATES: SiteTemplate[] = [
  {
    id: 'landing',
    label: 'Landing Hero',
    html: `<main class="page">
  <header class="nav">
    <span class="brand">Northstar</span>
    <nav class="links">
      <a href="#features">Features</a>
      <a href="#updates">Updates</a>
      <button id="ctaBtn" class="btn-primary">Get Access</button>
    </nav>
  </header>
  <section class="hero">
    <h1>Ship focused web interfaces in half the time.</h1>
    <p>Organize reusable blocks, verify layout clarity on mobile screens, and export clean HTML without bloat.</p>
    <div class="actions">
      <button id="demoBtn" class="btn-primary">Toggle Accent</button>
      <a href="#features" class="btn-ghost">Explore blocks</a>
    </div>
    <p id="statusNote" class="note"></p>
  </section>
  <section id="features" class="grid">
    <article class="card">
      <h2>Zero Lock-In</h2>
      <p>Export standard HTML, CSS, and JavaScript files you can deploy anywhere.</p>
    </article>
    <article class="card">
      <h2>Responsive Grid</h2>
      <p>Fluid CSS layouts adapt cleanly from desktop widescreens to mobile devices.</p>
    </article>
    <article class="card">
      <h2>Accessible Defaults</h2>
      <p>High-contrast ink pairings and crisp focus rings built into every control.</p>
    </article>
  </section>
</main>`,
    css: `:root {
  --accent-a: #3b82f6;
  --accent-b: #7c3aed;
}
* { box-sizing: border-box; margin: 0; padding: 0; }
body {
  font-family: system-ui, -apple-system, sans-serif;
  background: radial-gradient(circle at 15% 10%, rgba(59,130,246,0.22), transparent 45%), #070b14;
  color: #f1f5f9;
  min-height: 100vh;
}
.page { max-width: 960px; margin: 0 auto; padding: 28px 20px 56px; }
.nav { display: flex; align-items: center; justify-content: space-between; gap: 16px; padding-bottom: 24px; border-bottom: 1px solid rgba(148,163,184,0.16); }
.brand { font-weight: 700; letter-spacing: -0.02em; }
.links { display: flex; align-items: center; gap: 18px; font-size: 14px; }
.links a { color: #cbd5e1; text-decoration: none; }
.hero { padding: 64px 0 44px; max-width: 640px; }
.hero h1 { font-size: clamp(2rem, 5vw, 3.1rem); line-height: 1.08; letter-spacing: -0.03em; }
.hero p { margin-top: 16px; color: #94a3b8; line-height: 1.6; }
.actions { margin-top: 26px; display: flex; flex-wrap: wrap; gap: 12px; }
.btn-primary {
  background: linear-gradient(135deg, var(--accent-a), var(--accent-b));
  color: #fff; border: 0; border-radius: 10px; padding: 10px 18px;
  font-weight: 600; cursor: pointer;
}
.btn-ghost {
  border: 1px solid rgba(148,163,184,0.28); color: #e2e8f0;
  border-radius: 10px; padding: 10px 18px; text-decoration: none; font-size: 14px;
}
.note { font-size: 13px; color: #93c5fd; min-height: 20px; }
.grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 16px; margin-top: 16px; }
.card {
  background: rgba(15,23,42,0.68); border: 1px solid rgba(148,163,184,0.16);
  border-radius: 14px; padding: 20px;
}
.card h2 { font-size: 16px; margin-bottom: 8px; }
.card p { font-size: 14px; color: #94a3b8; line-height: 1.55; }`,
    js: `const pairs = [
  ['#3b82f6', '#7c3aed', 'Cobalt Violet'],
  ['#06b6d4', '#4f46e5', 'Cyan Indigo'],
  ['#10b981', '#0d9488', 'Emerald Teal']
];
let idx = 0;
const root = document.documentElement;
const note = document.getElementById('statusNote');
document.getElementById('demoBtn')?.addEventListener('click', () => {
  idx = (idx + 1) % pairs.length;
  const [a, b, name] = pairs[idx];
  root.style.setProperty('--accent-a', a);
  root.style.setProperty('--accent-b', b);
  if (note) note.textContent = 'Switched gradient accent to ' + name + '.';
});
document.getElementById('ctaBtn')?.addEventListener('click', () => {
  if (note) note.textContent = 'Preview interaction triggered inside sandbox.';
});`,
  },
  {
    id: 'portfolio',
    label: 'Profile Sheet',
    html: `<main class="wrap">
  <section class="sheet">
    <h1>Aarav Mehta</h1>
    <p class="role">Frontend Developer · Web Performance & UI Systems</p>
    <p class="bio">Building accessible React applications, lightweight tooling, and clean editorial sites for growing teams.</p>
    <div class="list">
      <div class="row"><span>Canvas Notes</span><span class="meta">TypeScript · Offline-first</span></div>
      <div class="row"><span>GridKit CLI</span><span class="meta">Node.js · Layout tokens</span></div>
      <div class="row"><span>MetricLite</span><span class="meta">React · Web Vitals viewer</span></div>
    </div>
  </section>
</main>`,
    css: `* { box-sizing: border-box; margin: 0; padding: 0; }
body {
  font-family: system-ui, sans-serif;
  background: #080d18;
  color: #f8fafc;
  min-height: 100vh;
  display: grid;
  place-items: center;
  padding: 24px;
}
.wrap { width: 100%; max-width: 600px; }
.sheet {
  background: rgba(15, 23, 42, 0.72);
  border: 1px solid rgba(148, 163, 184, 0.18);
  border-radius: 18px;
  padding: 32px;
}
h1 { font-size: 28px; letter-spacing: -0.02em; }
.role { color: #93c5fd; font-size: 14px; margin-top: 6px; }
.bio { color: #cbd5e1; font-size: 15px; line-height: 1.6; margin-top: 16px; }
.list { margin-top: 28px; border-top: 1px solid rgba(148, 163, 184, 0.16); }
.row {
  display: flex; justify-content: space-between; gap: 12px;
  padding: 14px 0; border-bottom: 1px solid rgba(148, 163, 184, 0.12);
  font-size: 14px;
}
.meta { color: #94a3b8; }`,
    js: ``,
  },
  {
    id: 'waitlist',
    label: 'Waitlist Page',
    html: `<main class="center">
  <form id="waitlistForm" class="box">
    <h1>Early release invitations</h1>
    <p>Leave your email to get a single message when the beta workspace opens.</p>
    <div class="field">
      <input id="emailInput" type="email" required placeholder="name@domain.com" />
      <button type="submit">Join</button>
    </div>
    <p id="feedback" class="feedback"></p>
  </form>
</main>`,
    css: `* { box-sizing: border-box; margin: 0; padding: 0; }
body {
  font-family: system-ui, sans-serif;
  background: radial-gradient(circle at 75% 20%, rgba(124,58,237,0.24), transparent 48%), #070b14;
  color: #f1f5f9;
  min-height: 100vh;
  display: grid;
  place-items: center;
  padding: 20px;
}
.box {
  width: 100%; max-width: 440px;
  background: rgba(15, 23, 42, 0.72);
  border: 1px solid rgba(148, 163, 184, 0.2);
  border-radius: 18px;
  padding: 28px;
}
h1 { font-size: 22px; }
p { color: #94a3b8; font-size: 14px; line-height: 1.55; margin-top: 8px; }
.field { display: flex; gap: 8px; margin-top: 20px; }
input {
  flex: 1; min-width: 0; padding: 10px 12px; border-radius: 10px;
  border: 1px solid rgba(148, 163, 184, 0.24);
  background: rgba(7, 11, 20, 0.8); color: #fff;
}
button {
  padding: 10px 18px; border: 0; border-radius: 10px; font-weight: 600; color: #fff;
  background: linear-gradient(135deg, #3b82f6, #7c3aed); cursor: pointer;
}
.feedback { color: #6ee7b7; min-height: 20px; font-size: 13px; margin-top: 12px; }`,
    js: `document.getElementById('waitlistForm')?.addEventListener('submit', (e) => {
  e.preventDefault();
  const input = document.getElementById('emailInput');
  const feedback = document.getElementById('feedback');
  if (input && feedback) {
    feedback.textContent = 'Preview recorded locally for ' + input.value + '.';
    input.value = '';
  }
});`,
  },
];

const VIEWPORT_WIDTHS: Record<ViewportMode, string> = {
  desktop: '100%',
  tablet: '768px',
  mobile: '375px',
};

function assembleDocument(html: string, css: string, js: string): string {
  const safeJs = js.replace(/<\/script>/gi, '<\\/script>');
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>Vyron AI Lab Preview</title>
<style>
${css}
</style>
</head>
<body>
${html}
<script>
${safeJs}
</script>
</body>
</html>`;
}

export const WebsiteStudio: React.FC = () => {
  const [activeTemplateId, setActiveTemplateId] = useState(TEMPLATES[0].id);
  const [html, setHtml] = useState(TEMPLATES[0].html);
  const [css, setCss] = useState(TEMPLATES[0].css);
  const [js, setJs] = useState(TEMPLATES[0].js);
  const [editorTab, setEditorTab] = useState<EditorTab>('html');
  const [viewport, setViewport] = useState<ViewportMode>('desktop');
  const [reloadNonce, setReloadNonce] = useState(0);
  const [copied, setCopied] = useState(false);

  const [sitePrompt, setSitePrompt] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [genNotice, setGenNotice] = useState<{ modelUsed: string; isFallback: boolean } | null>(null);
  const [genError, setGenError] = useState<string | null>(null);

  const fullDocument = useMemo(() => assembleDocument(html, css, js), [html, css, js]);

  const currentValue = editorTab === 'html' ? html : editorTab === 'css' ? css : js;
  const setCurrentValue = (value: string) => {
    if (editorTab === 'html') setHtml(value);
    else if (editorTab === 'css') setCss(value);
    else setJs(value);
  };

  const applyTemplate = (template: SiteTemplate) => {
    setActiveTemplateId(template.id);
    setHtml(template.html);
    setCss(template.css);
    setJs(template.js);
    setReloadNonce((n) => n + 1);
    setGenError(null);
    setGenNotice(null);
  };

  const handleTabKey = (event: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key !== 'Tab') return;
    event.preventDefault();
    const target = event.currentTarget;
    const start = target.selectionStart;
    const end = target.selectionEnd;
    setCurrentValue(`${currentValue.slice(0, start)}  ${currentValue.slice(end)}`);
    window.requestAnimationFrame(() => {
      target.selectionStart = start + 2;
      target.selectionEnd = start + 2;
    });
  };

  const handleCopyHtml = async () => {
    const ok = await copyTextToClipboard(fullDocument);
    if (ok) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    }
  };

  const handleGeneratePage = async (event: React.FormEvent) => {
    event.preventDefault();
    const trimmed = sitePrompt.trim();
    if (!trimmed || isGenerating) return;

    setIsGenerating(true);
    setGenError(null);
    setGenNotice(null);

    try {
      const response = await requestLabChat({
        message: `Build a clean, responsive static webpage for: ${trimmed}\n\nReturn exactly three fenced code blocks: \`\`\`html (body inner markup only), \`\`\`css, and \`\`\`js. Do not rely on external CDNs.`,
        answerMode: 'pro',
        systemInstruction:
          'You are a frontend web developer. Return valid, self-contained responsive HTML (body contents), CSS, and optional vanilla JavaScript inside fenced code blocks labeled html, css, and js.',
      });

      const parsed = extractHtmlDocumentFromReply(response.text);
      if (!parsed) {
        setGenError('The AI response did not include extractable HTML, CSS, or JS blocks.');
        return;
      }

      setActiveTemplateId('custom');
      setHtml(parsed.html);
      setCss(parsed.css);
      setJs(parsed.js);
      setReloadNonce((n) => n + 1);
      setGenNotice({ modelUsed: response.modelUsed, isFallback: response.isFallback });
    } catch (error) {
      setGenError(error instanceof Error ? error.message : 'Unable to generate page layout.');
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Top template & AI draft toolbar */}
      <section className="vlab-panel p-4 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="vlab-segment inline-flex flex-wrap gap-1" role="group" aria-label="Starter page templates">
            {TEMPLATES.map((template) => (
              <button
                key={template.id}
                type="button"
                data-active={activeTemplateId === template.id}
                onClick={() => applyTemplate(template)}
                className="vlab-segment-btn px-3 py-1.5 text-xs font-medium whitespace-nowrap cursor-pointer"
              >
                {template.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => void handleCopyHtml()}
              className="vlab-btn-secondary inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs whitespace-nowrap cursor-pointer"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? 'Copied' : 'Copy HTML'}</span>
            </button>
            <button
              type="button"
              onClick={() => downloadTextFile('index.html', fullDocument, 'text/html;charset=utf-8')}
              className="vlab-btn-secondary inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs whitespace-nowrap cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export HTML</span>
            </button>
          </div>
        </div>

        <form onSubmit={handleGeneratePage} className="flex flex-col sm:flex-row gap-2.5">
          <input
            type="text"
            value={sitePrompt}
            onChange={(event) => setSitePrompt(event.target.value)}
            placeholder="Generate a starter page with Vyron AI (e.g. dark product launch page for a focus timer app)"
            aria-label="Website generation prompt"
            className="vlab-input flex-1 px-3.5 py-2 text-sm"
          />
          <button
            type="submit"
            disabled={isGenerating || !sitePrompt.trim()}
            className="vlab-btn-primary inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg text-xs whitespace-nowrap shrink-0 cursor-pointer"
          >
            {isGenerating ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
            <span>{isGenerating ? 'Building...' : 'Generate Page'}</span>
          </button>
        </form>

        {genError && (
          <div role="alert" className="flex items-start gap-2 rounded-lg border border-rose-500/35 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">
            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
            <span>{genError}</span>
          </div>
        )}

        {genNotice && (
          <div
            className={`flex items-start justify-between gap-3 rounded-lg border px-3 py-2 text-xs ${
              genNotice.isFallback
                ? 'border-amber-500/30 bg-amber-500/10 text-amber-200'
                : 'border-indigo-400/30 bg-indigo-500/10 text-slate-200'
            }`}
          >
            <span className="flex items-start gap-2">
              {genNotice.isFallback && <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />}
              <span>
                {genNotice.isFallback
                  ? `Loaded fallback output from ${genNotice.modelUsed}.`
                  : `Loaded page markup generated by ${genNotice.modelUsed}.`}
              </span>
            </span>
            <button type="button" onClick={() => setGenNotice(null)} className="opacity-80 hover:opacity-100 cursor-pointer">
              Dismiss
            </button>
          </div>
        )}
      </section>

      {/* Split code + sandboxed live preview */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5 items-stretch">
        <section className="vlab-panel overflow-hidden flex flex-col min-h-[460px]">
          <div className="flex items-center justify-between gap-2 px-4 py-3 vlab-hairline-b">
            <div className="vlab-segment inline-grid grid-cols-3 gap-1" role="tablist" aria-label="Source file">
              {(
                [
                  { id: 'html', label: 'HTML' },
                  { id: 'css', label: 'CSS' },
                  { id: 'js', label: 'JavaScript' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={editorTab === tab.id}
                  data-active={editorTab === tab.id}
                  onClick={() => setEditorTab(tab.id)}
                  className="vlab-segment-btn px-3 py-1 text-xs font-medium whitespace-nowrap cursor-pointer"
                >
                  {tab.label}
                </button>
              ))}
            </div>
            <span className="vlab-mono text-[11px] text-slate-500">
              {currentValue.split('\n').length} lines
            </span>
          </div>
          <textarea
            value={currentValue}
            onChange={(event) => setCurrentValue(event.target.value)}
            onKeyDown={handleTabKey}
            spellCheck={false}
            aria-label={`${editorTab.toUpperCase()} code`}
            className="vlab-code-surface flex-1 w-full p-4 min-h-[420px] resize-none focus:outline-none overflow-auto whitespace-pre"
          />
        </section>

        <section className="vlab-panel overflow-hidden flex flex-col min-h-[460px]">
          <div className="flex items-center justify-between gap-2 px-4 py-3 vlab-hairline-b">
            <span className="text-xs font-medium text-slate-300">Sandboxed Preview</span>
            <div className="flex items-center gap-2">
              <div className="vlab-segment inline-grid grid-cols-3 gap-1" role="group" aria-label="Preview size">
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
                    data-active={viewport === id}
                    onClick={() => setViewport(id)}
                    aria-label={label}
                    className="vlab-segment-btn p-1.5 cursor-pointer"
                  >
                    <Icon className="w-3.5 h-3.5" />
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => setReloadNonce((n) => n + 1)}
                aria-label="Reload preview"
                className="vlab-btn-secondary p-1.5 rounded-lg cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div className="flex-1 bg-[#04070e] p-3 flex justify-center overflow-auto">
            <iframe
              key={reloadNonce}
              title="Vyron AI Lab website preview"
              sandbox="allow-scripts"
              srcDoc={fullDocument}
              className="h-[460px] xl:h-full min-h-[420px] w-full rounded-lg border border-slate-800 bg-[#070b14] transition-[max-width] duration-200"
              style={{ maxWidth: VIEWPORT_WIDTHS[viewport] }}
            />
          </div>
        </section>
      </div>
    </div>
  );
};
