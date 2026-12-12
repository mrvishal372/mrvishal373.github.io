/**
 * Scoped stylesheet injected strictly while LiquidGlassStudio is mounted
 * under `.lgs-root`. Never touches or alters existing VYRON AI global CSS.
 */
export const LIQUID_GLASS_STUDIO_SCOPED_CSS = `
.lgs-root {
  color-scheme: dark;
  font-feature-settings: "cv02", "cv03", "cv04";
}

.lgs-root[data-shell="light"] {
  color-scheme: light;
}

.lgs-root input[type="range"].lgs-slider {
  -webkit-appearance: none;
  appearance: none;
  width: 100%;
  height: 4px;
  border-radius: 9999px;
  outline: none;
  cursor: pointer;
  font-size: 14px !important;
}

.lgs-root[data-shell="dark"] input[type="range"].lgs-slider {
  background: rgba(148, 163, 184, 0.22);
}

.lgs-root[data-shell="light"] input[type="range"].lgs-slider {
  background: rgba(15, 23, 42, 0.14);
}

.lgs-root input[type="range"].lgs-slider::-webkit-slider-thumb {
  -webkit-appearance: none;
  appearance: none;
  width: 15px;
  height: 15px;
  border-radius: 9999px;
  background: #0ea5e9;
  border: 2px solid #ffffff;
  box-shadow: 0 1px 4px rgba(2, 6, 23, 0.35);
  transition: transform 140ms cubic-bezier(0.16, 1, 0.3, 1);
}

.lgs-root input[type="range"].lgs-slider::-webkit-slider-thumb:hover {
  transform: scale(1.14);
}

.lgs-root input[type="range"].lgs-slider::-moz-range-thumb {
  width: 15px;
  height: 15px;
  border-radius: 9999px;
  background: #0ea5e9;
  border: 2px solid #ffffff;
  box-shadow: 0 1px 4px rgba(2, 6, 23, 0.35);
  transition: transform 140ms cubic-bezier(0.16, 1, 0.3, 1);
}

.lgs-root input[type="range"].lgs-slider:focus-visible::-webkit-slider-thumb {
  box-shadow: 0 0 0 3px rgba(14, 165, 233, 0.45);
}

.lgs-root .lgs-surface-input::placeholder {
  color: var(--lgs-placeholder);
}

/* Override the global app's dark-mode pointer-events:none on button children only for safe layout */
.lgs-root .lgs-spec-interactive {
  pointer-events: auto !important;
}

/* Syntax token tones scoped to studio chrome */
.lgs-root[data-shell="dark"] .lgs-tok-plain { color: #e2e8f0; }
.lgs-root[data-shell="dark"] .lgs-tok-keyword { color: #38bdf8; }
.lgs-root[data-shell="dark"] .lgs-tok-string { color: #86efac; }
.lgs-root[data-shell="dark"] .lgs-tok-number { color: #fcd34d; }
.lgs-root[data-shell="dark"] .lgs-tok-comment { color: #64748b; }
.lgs-root[data-shell="dark"] .lgs-tok-property { color: #93c5fd; }
.lgs-root[data-shell="dark"] .lgs-tok-tag { color: #7dd3fc; }

.lgs-root[data-shell="light"] .lgs-tok-plain { color: #1e293b; }
.lgs-root[data-shell="light"] .lgs-tok-keyword { color: #0369a1; }
.lgs-root[data-shell="light"] .lgs-tok-string { color: #15803d; }
.lgs-root[data-shell="light"] .lgs-tok-number { color: #b45309; }
.lgs-root[data-shell="light"] .lgs-tok-comment { color: #64748b; }
.lgs-root[data-shell="light"] .lgs-tok-property { color: #1d4ed8; }
.lgs-root[data-shell="light"] .lgs-tok-tag { color: #0284c7; }
`;
