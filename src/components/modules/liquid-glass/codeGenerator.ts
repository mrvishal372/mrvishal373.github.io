import { CodeLanguage, ComponentPresetId, GlassConfig, SampleCopy } from './types';

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function hexToRgba(hex: string, alphaPercent: number): string {
  const sanitized = hex.replace('#', '').trim();
  const full =
    sanitized.length === 3
      ? sanitized
          .split('')
          .map((ch) => ch + ch)
          .join('')
      : sanitized;

  if (!/^[0-9a-fA-F]{6}$/.test(full)) {
    const a = Number((clamp(alphaPercent, 0, 100) / 100).toFixed(2));
    return `rgba(255, 255, 255, ${a})`;
  }

  const r = parseInt(full.slice(0, 2), 16);
  const g = parseInt(full.slice(2, 4), 16);
  const b = parseInt(full.slice(4, 6), 16);
  const a = Number((clamp(alphaPercent, 0, 100) / 100).toFixed(2));
  return `rgba(${r}, ${g}, ${b}, ${a})`;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function escapeJsString(text: string): string {
  return text.replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/\r?\n/g, ' ');
}

export interface ComputedGlassTokens {
  background: string;
  backdropFilter: string;
  border: string;
  borderRadius: string;
  boxShadow: string;
  sheenGradient: string;
  textColor: string;
  mutedTextColor: string;
  subSurfaceBg: string;
  subSurfaceBorder: string;
  refractionFilterUrl: string;
}

export function buildGlassTokens(
  config: GlassConfig,
  filterId = 'liquid-glass-refract'
): ComputedGlassTokens {
  const topTint = hexToRgba(config.tintHex, Math.min(96, config.opacity + 6));
  const baseTint = hexToRgba(config.tintHex, config.opacity);
  const borderColor = hexToRgba(config.borderHex, config.borderOpacity);
  const backdropFilter = `blur(${config.blurPx}px) saturate(${config.saturationPct}%) brightness(${config.brightnessPct}%)`;

  const shadows: string[] = [
    `0 ${config.shadowY}px ${config.shadowBlur}px -8px rgba(2, 6, 23, ${(config.shadowOpacity / 100).toFixed(2)})`,
    `inset 0 1.5px 1px 0 rgba(255, 255, 255, ${(config.innerHighlightOpacity / 100).toFixed(2)})`,
    `inset 0 -1px 1.5px 0 rgba(15, 23, 42, ${(config.innerDepthOpacity / 100).toFixed(2)})`,
  ];

  if (config.glowEnabled && config.glowOpacity > 0) {
    shadows.push(`0 0 ${config.glowBlurPx}px -4px ${hexToRgba(config.glowHex, config.glowOpacity)}`);
  }

  const sheenPeak = (config.sheenOpacity / 100).toFixed(2);
  const sheenMid = ((config.sheenOpacity * 0.22) / 100).toFixed(2);
  const sheenGradient = `linear-gradient(${config.sheenAngle}deg, rgba(255, 255, 255, ${sheenPeak}) 0%, rgba(255, 255, 255, ${sheenMid}) 38%, rgba(255, 255, 255, 0) 68%)`;

  const isDarkText = config.textTone === 'dark';

  return {
    background: `linear-gradient(160deg, ${topTint} 0%, ${baseTint} 100%)`,
    backdropFilter,
    border: config.borderWidthPx > 0 ? `${config.borderWidthPx}px solid ${borderColor}` : 'none',
    borderRadius: `${config.radiusPx}px`,
    boxShadow: shadows.join(',\n    '),
    sheenGradient,
    textColor: isDarkText ? '#0f172a' : '#f8fafc',
    mutedTextColor: isDarkText ? 'rgba(15, 23, 42, 0.72)' : 'rgba(241, 245, 249, 0.80)',
    subSurfaceBg: isDarkText ? 'rgba(15, 23, 42, 0.08)' : 'rgba(255, 255, 255, 0.14)',
    subSurfaceBorder: isDarkText ? 'rgba(15, 23, 42, 0.14)' : 'rgba(255, 255, 255, 0.26)',
    refractionFilterUrl: config.refractionEnabled ? `url(#${filterId})` : 'none',
  };
}

function getSvgFilterMarkup(config: GlassConfig): string {
  if (!config.refractionEnabled) return '';
  return `<svg width="0" height="0" aria-hidden="true" style="position:absolute;pointer-events:none">
  <defs>
    <filter id="liquid-glass-refract" x="-10%" y="-10%" width="120%" height="120%">
      <feTurbulence type="fractalNoise" baseFrequency="0.012 0.018" numOctaves="2" seed="7" result="noise" />
      <feGaussianBlur in="noise" stdDeviation="2" result="softNoise" />
      <feDisplacementMap in="SourceGraphic" in2="softNoise" scale="${config.refractionScale}" xChannelSelector="R" yChannelSelector="G" />
    </filter>
  </defs>
</svg>

`;
}

export function generateHtml(
  component: ComponentPresetId,
  config: GlassConfig,
  copy: SampleCopy
): string {
  const title = escapeHtml(copy.title.trim() || 'Acoustic Layer');
  const subtitle = escapeHtml(
    copy.subtitle.trim() || 'Adaptive frosted glass tuned for sharp legibility.'
  );
  const action = escapeHtml(copy.actionLabel.trim() || 'Continue');
  const placeholder = escapeHtml(copy.placeholder.trim() || 'Search library...');
  const svg = getSvgFilterMarkup(config);

  switch (component) {
    case 'button':
      return `${svg}<button type="button" class="liquid-glass liquid-glass-button" data-liquid-glass>
  <span>${action}</span>
</button>`;

    case 'navbar':
      return `${svg}<header class="liquid-glass liquid-glass-navbar" data-liquid-glass>
  <a href="#top" class="lg-brand">${title}</a>
  <nav class="lg-nav-links" aria-label="Primary">
    <a href="#overview" class="lg-nav-link is-active">Overview</a>
    <a href="#gallery" class="lg-nav-link">Gallery</a>
    <a href="#specs" class="lg-nav-link">Specs</a>
  </nav>
  <button type="button" class="lg-action-btn">${action}</button>
</header>`;

    case 'modal':
      return `${svg}<button type="button" class="lg-open-trigger" data-lg-open>Open Dialog</button>

<div class="lg-modal-backdrop" data-lg-modal role="dialog" aria-modal="true" aria-labelledby="lg-modal-title">
  <div class="liquid-glass liquid-glass-modal" data-liquid-glass>
    <div class="lg-modal-header">
      <h2 id="lg-modal-title" class="lg-title">${title}</h2>
      <button type="button" class="lg-close-btn" data-lg-close aria-label="Close dialog">&times;</button>
    </div>
    <p class="lg-subtitle">${subtitle}</p>
    <div class="lg-modal-actions">
      <button type="button" class="lg-ghost-btn" data-lg-close>Cancel</button>
      <button type="button" class="lg-action-btn" data-lg-close>${action}</button>
    </div>
  </div>
</div>`;

    case 'input':
      return `${svg}<form class="lg-input-group" data-lg-form>
  <label for="lg-field" class="lg-sr-only">${title}</label>
  <div class="liquid-glass liquid-glass-input" data-liquid-glass>
    <input id="lg-field" type="text" placeholder="${placeholder}" autocomplete="off" />
    <button type="submit" class="lg-action-btn">${action}</button>
  </div>
</form>`;

    case 'badge':
      return `${svg}<div class="liquid-glass liquid-glass-badge" data-liquid-glass>
  <span class="lg-badge-label">${title}</span>
  <span class="lg-badge-sep" aria-hidden="true">&middot;</span>
  <span class="lg-badge-meta">${action}</span>
</div>`;

    case 'card':
    default:
      return `${svg}<article class="liquid-glass liquid-glass-card" data-liquid-glass>
  <h2 class="lg-title">${title}</h2>
  <p class="lg-subtitle">${subtitle}</p>
  <div class="lg-card-footer">
    <button type="button" class="lg-action-btn">${action}</button>
    <a href="#details" class="lg-text-link">Learn more</a>
  </div>
</article>`;
  }
}

export function generateCss(component: ComponentPresetId, config: GlassConfig): string {
  const t = buildGlassTokens(config);
  const pointerRules = config.pointerGlareEnabled
    ? `
.liquid-glass::after {
  content: "";
  position: absolute;
  inset: 0;
  border-radius: inherit;
  pointer-events: none;
  background: radial-gradient(
    240px circle at var(--lg-x, 50%) var(--lg-y, 20%),
    rgba(255, 255, 255, 0.28),
    transparent 68%
  );
  opacity: var(--lg-glare, 0);
  transition: opacity 180ms cubic-bezier(0.16, 1, 0.3, 1);
}`
    : '';

  const refractionLine = config.refractionEnabled
    ? `\n  filter: ${t.refractionFilterUrl};`
    : '';

  let presetCss = '';
  switch (component) {
    case 'button':
      presetCss = `.liquid-glass-button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.5rem;
  padding: 0.85rem 1.85rem;
  font-size: 0.95rem;
  font-weight: 600;
  letter-spacing: 0.01em;
  cursor: pointer;
  user-select: none;
}

.liquid-glass-button:hover {
  transform: translateY(-1px);
}

.liquid-glass-button:active {
  transform: scale(0.98);
}`;
      break;

    case 'navbar':
      presetCss = `.liquid-glass-navbar {
  width: min(100%, 680px);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1.5rem;
  padding: 0.7rem 0.9rem 0.7rem 1.35rem;
}

.lg-brand {
  font-weight: 600;
  font-size: 0.95rem;
  color: inherit;
  text-decoration: none;
  white-space: nowrap;
}

.lg-nav-links {
  display: flex;
  align-items: center;
  gap: 1.25rem;
}

.lg-nav-link {
  font-size: 0.875rem;
  color: var(--lg-muted);
  text-decoration: none;
  white-space: nowrap;
  transition: color 160ms ease;
}

.lg-nav-link:hover,
.lg-nav-link.is-active {
  color: var(--lg-text);
}

@media (max-width: 560px) {
  .lg-nav-links {
    display: none;
  }
}`;
      break;

    case 'modal':
      presetCss = `.lg-modal-backdrop {
  display: grid;
  place-items: center;
  padding: 1.25rem;
}

.lg-modal-backdrop[hidden] {
  display: none;
}

.liquid-glass-modal {
  width: min(100%, 420px);
  padding: 1.75rem;
}

.lg-modal-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  margin-bottom: 0.65rem;
}

.lg-close-btn {
  width: 2rem;
  height: 2rem;
  border-radius: 0.5rem;
  border: 1px solid var(--lg-sub-border);
  background: var(--lg-sub-bg);
  color: var(--lg-text);
  font-size: 1.15rem;
  line-height: 1;
  cursor: pointer;
}

.lg-modal-actions {
  display: flex;
  justify-content: flex-end;
  gap: 0.65rem;
  margin-top: 1.5rem;
}

.lg-ghost-btn {
  padding: 0.55rem 1rem;
  border-radius: ${Math.max(8, config.radiusPx - 10)}px;
  border: 1px solid var(--lg-sub-border);
  background: transparent;
  color: var(--lg-text);
  font-size: 0.875rem;
  font-weight: 500;
  cursor: pointer;
}`;
      break;

    case 'input':
      presetCss = `.lg-input-group {
  width: min(100%, 440px);
}

.liquid-glass-input {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.4rem 0.45rem 0.4rem 1.1rem;
}

.liquid-glass-input:focus-within {
  outline: 2px solid ${hexToRgba(config.borderHex, Math.min(100, config.borderOpacity + 30))};
  outline-offset: 2px;
}

.liquid-glass-input input {
  flex: 1;
  min-width: 0;
  background: transparent;
  border: 0;
  outline: none;
  color: var(--lg-text);
  font-size: 0.92rem;
}

.liquid-glass-input input::placeholder {
  color: var(--lg-muted);
}

.lg-sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
}`;
      break;

    case 'badge':
      presetCss = `.liquid-glass-badge {
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
  padding: 0.45rem 0.95rem;
  font-size: 0.8125rem;
  line-height: 1.2;
  white-space: nowrap;
}

.lg-badge-label {
  font-weight: 600;
}

.lg-badge-sep,
.lg-badge-meta {
  color: var(--lg-muted);
}`;
      break;

    case 'card':
    default:
      presetCss = `.liquid-glass-card {
  width: min(100%, 380px);
  padding: 1.75rem;
}

.lg-card-footer {
  display: flex;
  align-items: center;
  gap: 1.1rem;
  margin-top: 1.5rem;
}

.lg-text-link {
  font-size: 0.875rem;
  font-weight: 500;
  color: var(--lg-muted);
  text-decoration: none;
}

.lg-text-link:hover {
  color: var(--lg-text);
  text-decoration: underline;
}`;
      break;
  }

  const sharedHelpers =
    component === 'card' || component === 'navbar' || component === 'modal' || component === 'input'
      ? `
.lg-title {
  margin: 0;
  font-size: 1.35rem;
  font-weight: 600;
  letter-spacing: -0.02em;
  line-height: 1.25;
}

.lg-subtitle {
  margin: 0.5rem 0 0;
  font-size: 0.9rem;
  line-height: 1.55;
  color: var(--lg-muted);
}

.lg-action-btn {
  position: relative;
  z-index: 1;
  padding: 0.55rem 1.15rem;
  border-radius: ${Math.max(8, config.radiusPx - 10)}px;
  border: 1px solid var(--lg-sub-border);
  background: var(--lg-sub-bg);
  color: var(--lg-text);
  font-size: 0.875rem;
  font-weight: 600;
  white-space: nowrap;
  cursor: pointer;
  transition: transform 150ms cubic-bezier(0.16, 1, 0.3, 1), opacity 150ms ease;
}

.lg-action-btn:hover {
  opacity: 0.92;
}

.lg-action-btn:active {
  transform: scale(0.97);
}
`
      : '';

  return `:root {
  --lg-bg: ${t.background};
  --lg-blur: ${t.backdropFilter};
  --lg-border: ${t.border};
  --lg-radius: ${t.borderRadius};
  --lg-text: ${t.textColor};
  --lg-muted: ${t.mutedTextColor};
  --lg-sub-bg: ${t.subSurfaceBg};
  --lg-sub-border: ${t.subSurfaceBorder};
}

.liquid-glass {
  position: relative;
  overflow: hidden;
  isolation: isolate;
  color: var(--lg-text);
  background: var(--lg-bg);
  border: var(--lg-border);
  border-radius: var(--lg-radius);
  -webkit-backdrop-filter: var(--lg-blur);
  backdrop-filter: var(--lg-blur);
  box-shadow:
    ${t.boxShadow};${refractionLine}
  transition: transform 180ms cubic-bezier(0.16, 1, 0.3, 1);
}

.liquid-glass > * {
  position: relative;
  z-index: 1;
}

.liquid-glass::before {
  content: "";
  position: absolute;
  inset: 0;
  border-radius: inherit;
  pointer-events: none;
  background: ${t.sheenGradient};
}${pointerRules}

${presetCss}
${sharedHelpers}
@media (prefers-reduced-motion: reduce) {
  .liquid-glass,
  .liquid-glass::after {
    transition: none;
    transform: none !important;
  }
}`;
}

export function generateJs(component: ComponentPresetId, config: GlassConfig): string {
  const blocks: string[] = [];

  if (config.pointerGlareEnabled) {
    blocks.push(`const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

document.querySelectorAll('[data-liquid-glass]').forEach((surface) => {
  let rafId = 0;

  surface.addEventListener('pointermove', (event) => {
    const rect = surface.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;

    if (rafId) cancelAnimationFrame(rafId);
    rafId = requestAnimationFrame(() => {
      surface.style.setProperty('--lg-x', x.toFixed(1) + 'px');
      surface.style.setProperty('--lg-y', y.toFixed(1) + 'px');
      surface.style.setProperty('--lg-glare', '1');

      if (!reducedMotion) {
        const rotateY = ((x / rect.width) - 0.5) * 6;
        const rotateX = ((y / rect.height) - 0.5) * -6;
        surface.style.transform = \`perspective(900px) rotateX(\${rotateX.toFixed(2)}deg) rotateY(\${rotateY.toFixed(2)}deg)\`;
      }
    });
  });

  surface.addEventListener('pointerleave', () => {
    if (rafId) cancelAnimationFrame(rafId);
    surface.style.setProperty('--lg-glare', '0');
    surface.style.transform = '';
  });
});`);
  }

  if (component === 'navbar') {
    blocks.push(`document.querySelectorAll('.lg-nav-link').forEach((link) => {
  link.addEventListener('click', (event) => {
    event.preventDefault();
    document.querySelectorAll('.lg-nav-link').forEach((item) => item.classList.remove('is-active'));
    link.classList.add('is-active');
  });
});`);
  } else if (component === 'modal') {
    blocks.push(`const modal = document.querySelector('[data-lg-modal]');
const openBtn = document.querySelector('[data-lg-open]');

if (modal && openBtn) {
  openBtn.addEventListener('click', () => {
    modal.hidden = false;
  });

  modal.querySelectorAll('[data-lg-close]').forEach((btn) => {
    btn.addEventListener('click', () => {
      modal.hidden = true;
    });
  });

  window.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && !modal.hidden) {
      modal.hidden = true;
    }
  });
}`);
  } else if (component === 'input') {
    blocks.push(`const form = document.querySelector('[data-lg-form]');
if (form) {
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const input = form.querySelector('input');
    if (input) {
      console.log('Submitted value:', input.value.trim());
    }
  });
}`);
  } else if (!config.pointerGlareEnabled) {
    blocks.push(`// Pointer glare & tilt are currently turned off.
// Pure CSS handles this glass surface with zero JavaScript required.
const surfaces = document.querySelectorAll('[data-liquid-glass]');
console.log(\`Liquid Glass initialized on \${surfaces.length} element(s).\`);`);
  }

  return blocks.join('\n\n');
}

export function generateReact(
  component: ComponentPresetId,
  config: GlassConfig,
  copy: SampleCopy
): string {
  const t = buildGlassTokens(config, 'lg-refract-react');
  const title = escapeJsString(copy.title.trim() || 'Acoustic Layer');
  const subtitle = escapeJsString(
    copy.subtitle.trim() || 'Adaptive frosted glass tuned for sharp legibility.'
  );
  const action = escapeJsString(copy.actionLabel.trim() || 'Continue');
  const placeholder = escapeJsString(copy.placeholder.trim() || 'Search library...');
  const innerRadius = Math.max(8, config.radiusPx - 10);

  const componentNames: Record<ComponentPresetId, string> = {
    card: 'LiquidGlassCard',
    button: 'LiquidGlassButton',
    navbar: 'LiquidGlassNavbar',
    modal: 'LiquidGlassModal',
    input: 'LiquidGlassInput',
    badge: 'LiquidGlassBadge',
  };
  const name = componentNames[component];
  const needsState = component === 'navbar' || component === 'modal' || component === 'input' || config.pointerGlareEnabled;
  const reactImport = needsState
    ? "import React, { useState } from 'react';"
    : "import React from 'react';";

  const pointerState = config.pointerGlareEnabled
    ? `  const [glare, setGlare] = useState({ x: 50, y: 20, active: false, rx: 0, ry: 0 });

  const handlePointerMove = (e: React.PointerEvent<HTMLElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const ry = (x / rect.width - 0.5) * 6;
    const rx = (y / rect.height - 0.5) * -6;
    setGlare({ x, y, active: true, rx, ry });
  };

  const handlePointerLeave = () => {
    setGlare((prev) => ({ ...prev, active: false, rx: 0, ry: 0 }));
  };
`
    : '';

  const pointerProps = config.pointerGlareEnabled
    ? '\n      onPointerMove={handlePointerMove}\n      onPointerLeave={handlePointerLeave}'
    : '';

  const transformProp = config.pointerGlareEnabled
    ? `\n    transform: glare.active ? \`perspective(900px) rotateX(\${glare.rx.toFixed(2)}deg) rotateY(\${glare.ry.toFixed(2)}deg)\` : undefined,`
    : '';

  const glareOverlay = config.pointerGlareEnabled
    ? `
      <span
        aria-hidden="true"
        style={{
          position: 'absolute',
          inset: 0,
          borderRadius: 'inherit',
          pointerEvents: 'none',
          background: \`radial-gradient(240px circle at \${glare.x}px \${glare.y}px, rgba(255,255,255,0.28), transparent 68%)\`,
          opacity: glare.active ? 1 : 0,
          transition: 'opacity 180ms cubic-bezier(0.16, 1, 0.3, 1)',
        }}
      />`
    : '';

  const svgFilterJsx = config.refractionEnabled
    ? `      <svg width="0" height="0" aria-hidden="true" style={{ position: 'absolute', pointerEvents: 'none' }}>
        <defs>
          <filter id="lg-refract-react" x="-10%" y="-10%" width="120%" height="120%">
            <feTurbulence type="fractalNoise" baseFrequency="0.012 0.018" numOctaves={2} seed={7} result="noise" />
            <feGaussianBlur in="noise" stdDeviation="2" result="softNoise" />
            <feDisplacementMap in="SourceGraphic" in2="softNoise" scale={${config.refractionScale}} xChannelSelector="R" yChannelSelector="G" />
          </filter>
        </defs>
      </svg>\n`
    : '';

  const singleLineShadow = t.boxShadow.replace(/\n\s+/g, ' ');
  const surfaceStyle = `  const surfaceStyle: React.CSSProperties = {
    position: 'relative',
    overflow: 'hidden',
    isolation: 'isolate',
    color: '${t.textColor}',
    background: '${t.background}',
    border: '${t.border}',
    borderRadius: '${t.borderRadius}',
    backdropFilter: '${t.backdropFilter}',
    WebkitBackdropFilter: '${t.backdropFilter}',
    boxShadow: '${singleLineShadow}',${config.refractionEnabled ? `\n    filter: '${t.refractionFilterUrl}',` : ''}${transformProp}
    transition: 'transform 180ms cubic-bezier(0.16, 1, 0.3, 1)',
  };

  const sheenStyle: React.CSSProperties = {
    position: 'absolute',
    inset: 0,
    borderRadius: 'inherit',
    pointerEvents: 'none',
    background: '${t.sheenGradient}',
  };`;

  const actionBtnStyle = `padding: '0.55rem 1.15rem', borderRadius: ${innerRadius}, border: '1px solid ${t.subSurfaceBorder}', background: '${t.subSurfaceBg}', color: '${t.textColor}', fontWeight: 600, fontSize: 14, cursor: 'pointer', whiteSpace: 'nowrap'`;

  let extraState = '';
  let body = '';

  switch (component) {
    case 'button':
      body = `    <button
      type="button"${pointerProps}
      style={{ ...surfaceStyle, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', padding: '0.85rem 1.85rem', fontSize: 15, fontWeight: 600, cursor: 'pointer' }}
    >
      <span aria-hidden="true" style={sheenStyle} />${glareOverlay}
      <span style={{ position: 'relative', zIndex: 1 }}>{'${action}'}</span>
    </button>`;
      break;

    case 'navbar':
      extraState = `  const [active, setActive] = useState('Overview');\n  const links = ['Overview', 'Gallery', 'Specs'];\n\n`;
      body = `    <header${pointerProps}
      style={{ ...surfaceStyle, width: 'min(100%, 680px)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 20, padding: '0.7rem 0.9rem 0.7rem 1.35rem' }}
    >
      <span aria-hidden="true" style={sheenStyle} />${glareOverlay}
      <span style={{ position: 'relative', zIndex: 1, fontWeight: 600, whiteSpace: 'nowrap' }}>{'${title}'}</span>
      <nav style={{ position: 'relative', zIndex: 1, display: 'flex', gap: 18 }}>
        {links.map((item) => (
          <button
            key={item}
            type="button"
            onClick={() => setActive(item)}
            style={{ background: 'none', border: 0, padding: 0, fontSize: 14, cursor: 'pointer', color: active === item ? '${t.textColor}' : '${t.mutedTextColor}' }}
          >
            {item}
          </button>
        ))}
      </nav>
      <button type="button" style={{ position: 'relative', zIndex: 1, ${actionBtnStyle} }}>{'${action}'}</button>
    </header>`;
      break;

    case 'modal':
      extraState = `  const [open, setOpen] = useState(true);\n\n`;
      body = `    open ? (
      <div role="dialog" aria-modal="true"${pointerProps} style={{ ...surfaceStyle, width: 'min(100%, 420px)', padding: '1.75rem' }}>
        <span aria-hidden="true" style={sheenStyle} />${glareOverlay}
        <div style={{ position: 'relative', zIndex: 1 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
            <h2 style={{ margin: 0, fontSize: 21, fontWeight: 600 }}>{'${title}'}</h2>
            <button type="button" onClick={() => setOpen(false)} aria-label="Close" style={{ background: '${t.subSurfaceBg}', border: '1px solid ${t.subSurfaceBorder}', borderRadius: 8, width: 32, height: 32, color: '${t.textColor}', cursor: 'pointer' }}>&times;</button>
          </div>
          <p style={{ margin: '0.6rem 0 0', fontSize: 14, lineHeight: 1.55, color: '${t.mutedTextColor}' }}>{'${subtitle}'}</p>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 24 }}>
            <button type="button" onClick={() => setOpen(false)} style={{ padding: '0.55rem 1rem', borderRadius: ${innerRadius}, border: '1px solid ${t.subSurfaceBorder}', background: 'transparent', color: '${t.textColor}', fontSize: 14, cursor: 'pointer' }}>Cancel</button>
            <button type="button" onClick={() => setOpen(false)} style={{ ${actionBtnStyle} }}>{'${action}'}</button>
          </div>
        </div>
      </div>
    ) : (
      <button type="button" onClick={() => setOpen(true)} style={{ ${actionBtnStyle} }}>Open Dialog</button>
    )`;
      break;

    case 'input':
      extraState = `  const [value, setValue] = useState('');\n\n`;
      body = `    <form
      onSubmit={(e) => {
        e.preventDefault();
        console.log(value);
      }}
      style={{ width: 'min(100%, 440px)' }}
    >
      <div${pointerProps} style={{ ...surfaceStyle, display: 'flex', alignItems: 'center', gap: 8, padding: '0.4rem 0.45rem 0.4rem 1.1rem' }}>
        <span aria-hidden="true" style={sheenStyle} />${glareOverlay}
        <input
          type="text"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder={'${placeholder}'}
          style={{ position: 'relative', zIndex: 1, flex: 1, minWidth: 0, background: 'transparent', border: 0, outline: 'none', color: '${t.textColor}', fontSize: 15 }}
        />
        <button type="submit" style={{ position: 'relative', zIndex: 1, ${actionBtnStyle} }}>{'${action}'}</button>
      </div>
    </form>`;
      break;

    case 'badge':
      body = `    <span${pointerProps}
      style={{ ...surfaceStyle, display: 'inline-flex', alignItems: 'center', gap: 8, padding: '0.45rem 0.95rem', fontSize: 13, whiteSpace: 'nowrap' }}
    >
      <span aria-hidden="true" style={sheenStyle} />${glareOverlay}
      <span style={{ position: 'relative', zIndex: 1, fontWeight: 600 }}>{'${title}'}</span>
      <span style={{ position: 'relative', zIndex: 1, color: '${t.mutedTextColor}' }}>&middot; {'${action}'}</span>
    </span>`;
      break;

    case 'card':
    default:
      body = `    <article${pointerProps} style={{ ...surfaceStyle, width: 'min(100%, 380px)', padding: '1.75rem' }}>
      <span aria-hidden="true" style={sheenStyle} />${glareOverlay}
      <div style={{ position: 'relative', zIndex: 1 }}>
        <h2 style={{ margin: 0, fontSize: 22, fontWeight: 600, letterSpacing: '-0.02em' }}>{'${title}'}</h2>
        <p style={{ margin: '0.55rem 0 0', fontSize: 14, lineHeight: 1.55, color: '${t.mutedTextColor}' }}>{'${subtitle}'}</p>
        <div style={{ display: 'flex', alignItems: 'center', gap: 16, marginTop: 24 }}>
          <button type="button" style={{ ${actionBtnStyle} }}>{'${action}'}</button>
        </div>
      </div>
    </article>`;
      break;
  }

  return `${reactImport}

export function ${name}() {
${extraState}${pointerState}${surfaceStyle}

  return (
    <>
${svgFilterJsx}${body}
    </>
  );
}`;
}

export function generateCodeByLanguage(
  language: CodeLanguage,
  component: ComponentPresetId,
  config: GlassConfig,
  copy: SampleCopy
): string {
  switch (language) {
    case 'html':
      return generateHtml(component, config, copy);
    case 'css':
      return generateCss(component, config);
    case 'js':
      return generateJs(component, config);
    case 'react':
      return generateReact(component, config, copy);
  }
}

export function getExportFileName(component: ComponentPresetId, language: CodeLanguage): string {
  const extMap: Record<CodeLanguage, string> = {
    html: 'html',
    css: 'css',
    js: 'js',
    react: 'tsx',
  };
  return `liquid-glass-${component}.${extMap[language]}`;
}

export type TokenType = 'plain' | 'keyword' | 'string' | 'number' | 'comment' | 'property' | 'tag';

export interface CodeToken {
  type: TokenType;
  text: string;
}

const JS_KEYWORDS = new Set([
  'const',
  'let',
  'var',
  'function',
  'return',
  'export',
  'import',
  'from',
  'if',
  'else',
  'true',
  'false',
  'null',
  'undefined',
  'new',
  'type',
  'interface',
  'as',
]);

export function tokenizeCodeLine(line: string, language: CodeLanguage): CodeToken[] {
  if (!line) return [{ type: 'plain', text: ' ' }];

  const trimmed = line.trimStart();
  if (
    (language === 'js' || language === 'react') &&
    (trimmed.startsWith('//') || trimmed.startsWith('/*'))
  ) {
    return [{ type: 'comment', text: line }];
  }
  if (language === 'css' && (trimmed.startsWith('/*') || trimmed.startsWith('*'))) {
    return [{ type: 'comment', text: line }];
  }

  const tokens: CodeToken[] = [];
  const regex =
    language === 'html'
      ? /(<\/?[\w-]+|\/>|>|[\w-]+(?==)|"[^"]*"|'[^']*')/g
      : language === 'css'
        ? /((?:--)?[a-z-]+(?=\s*:)|@[\w-]+|"[^"]*"|'[^']*'|\b\d+(?:\.\d+)?(?:px|rem|em|%|deg|ms|s)?\b|#[0-9a-fA-F]{3,8})/g
        : /("(?:\\.|[^"])*"|'(?:\\.|[^'])*'|`(?:\\.|[^`])*`|<\/?[A-Z]?[\w-]+|\b[a-zA-Z_][\w]*\b|\b\d+(?:\.\d+)?\b)/g;

  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(line)) !== null) {
    if (match.index > lastIndex) {
      tokens.push({ type: 'plain', text: line.slice(lastIndex, match.index) });
    }
    const value = match[0];
    let type: TokenType = 'plain';

    if (value.startsWith('"') || value.startsWith("'") || value.startsWith('`')) {
      type = 'string';
    } else if (language === 'html') {
      if (value.startsWith('<') || value === '>' || value === '/>') {
        type = 'tag';
      } else {
        type = 'property';
      }
    } else if (language === 'css') {
      if (value.startsWith('@')) {
        type = 'keyword';
      } else if (value.startsWith('#') || /^\d/.test(value)) {
        type = 'number';
      } else {
        type = 'property';
      }
    } else {
      if (value.startsWith('<')) {
        type = 'tag';
      } else if (JS_KEYWORDS.has(value)) {
        type = 'keyword';
      } else if (/^\d/.test(value)) {
        type = 'number';
      }
    }

    tokens.push({ type, text: value });
    lastIndex = regex.lastIndex;
  }

  if (lastIndex < line.length) {
    tokens.push({ type: 'plain', text: line.slice(lastIndex) });
  }

  return tokens;
}
