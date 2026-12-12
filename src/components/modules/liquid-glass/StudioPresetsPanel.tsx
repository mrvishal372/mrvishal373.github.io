import React, { useState } from 'react';
import { Trash2 } from 'lucide-react';
import {
  ComponentPresetId,
  GlassConfig,
  MATERIAL_PRESETS,
  SavedGlassPreset,
  StudioShellTheme,
} from './types';

interface StudioPresetsPanelProps {
  currentConfig: GlassConfig;
  currentComponent: ComponentPresetId;
  activeMaterialId: string | null;
  onSelectMaterial: (id: string, config: GlassConfig) => void;
  savedPresets: SavedGlassPreset[];
  onSavePreset: (name: string) => void;
  onLoadSavedPreset: (preset: SavedGlassPreset) => void;
  onDeleteSavedPreset: (id: string) => void;
  storageNotice: string | null;
  shellTheme: StudioShellTheme;
}

export const StudioPresetsPanel: React.FC<StudioPresetsPanelProps> = ({
  activeMaterialId,
  onSelectMaterial,
  savedPresets,
  onSavePreset,
  onLoadSavedPreset,
  onDeleteSavedPreset,
  storageNotice,
  shellTheme,
}) => {
  const isDark = shellTheme === 'dark';
  const [nameInput, setNameInput] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    const trimmed = nameInput.trim();
    if (!trimmed) {
      setErrorMsg('Enter a name for this glass style.');
      return;
    }
    setErrorMsg(null);
    onSavePreset(trimmed);
    setNameInput('');
  };

  const dividerClass = isDark ? 'border-white/[0.08]' : 'border-slate-900/[0.08]';
  const headingClass = isDark
    ? 'text-xs font-semibold text-slate-100'
    : 'text-xs font-semibold text-slate-900';

  return (
    <div>
      {/* Curated Material Presets */}
      <div className={`p-4 space-y-3 border-b ${dividerClass}`}>
        <h3 className={headingClass}>Materials</h3>
        <div className="grid grid-cols-2 gap-2">
          {MATERIAL_PRESETS.map((preset) => {
            const isActive = activeMaterialId === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => onSelectMaterial(preset.id, preset.config)}
                className={`text-left p-2.5 rounded-lg border transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-sky-500 ${
                  isActive
                    ? isDark
                      ? 'border-sky-500 bg-sky-500/10 text-white'
                      : 'border-sky-600 bg-sky-50 text-slate-900'
                    : isDark
                      ? 'border-white/[0.09] hover:border-white/20 text-slate-200 bg-[#0b0f17]'
                      : 'border-slate-900/[0.09] hover:border-slate-900/20 text-slate-800 bg-slate-50'
                }`}
              >
                <span
                  aria-hidden="true"
                  className="block w-full h-9 rounded-md border border-white/25 mb-2"
                  style={{ background: preset.swatchGradient }}
                />
                <span className="block text-xs font-medium truncate">{preset.name}</span>
                <span
                  className={`block font-mono tabular-nums text-[11px] mt-0.5 ${
                    isDark ? 'text-slate-400' : 'text-slate-500'
                  }`}
                >
                  {preset.config.opacity}% · {preset.config.blurPx}px
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Saved Browser-Local Presets */}
      <div className="p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className={headingClass}>Saved locally</h3>
          <span
            className={`font-mono tabular-nums text-[11px] ${
              isDark ? 'text-slate-400' : 'text-slate-500'
            }`}
          >
            {savedPresets.length}
          </span>
        </div>

        <form onSubmit={handleSubmit} className="space-y-2">
          <div className="flex items-center gap-2">
            <input
              type="text"
              maxLength={40}
              value={nameInput}
              onChange={(event) => {
                setNameInput(event.target.value);
                if (errorMsg) setErrorMsg(null);
              }}
              placeholder="Style name"
              aria-label="New saved style name"
              className={`flex-1 min-w-0 px-3 py-2 rounded-lg border focus:outline-none focus:border-sky-500 ${
                isDark
                  ? 'bg-[#0b0f17] border-white/[0.1] text-slate-100 placeholder:text-slate-500'
                  : 'bg-slate-50 border-slate-900/[0.12] text-slate-900 placeholder:text-slate-400'
              }`}
            />
            <button
              type="submit"
              className="px-3.5 py-2 rounded-lg bg-[#0369a1] hover:bg-[#0284c7] text-white text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors min-h-[38px]"
            >
              Save
            </button>
          </div>
          {errorMsg && (
            <p className={`text-xs ${isDark ? 'text-red-300' : 'text-red-600'}`}>{errorMsg}</p>
          )}
          {storageNotice && (
            <p className={`text-xs ${isDark ? 'text-amber-300' : 'text-amber-700'}`}>
              {storageNotice}
            </p>
          )}
        </form>

        {savedPresets.length === 0 ? (
          <p
            className={`text-xs leading-relaxed py-4 ${
              isDark ? 'text-slate-400' : 'text-slate-600'
            }`}
          >
            No saved styles yet. Tune the sliders in Controls, give your glass look a name above,
            and save it here for quick reuse in this browser.
          </p>
        ) : (
          <ul className={`divide-y border-t border-b ${dividerClass}`}>
            {savedPresets.map((item) => (
              <li key={item.id} className="flex items-center justify-between gap-2 py-2.5">
                <button
                  type="button"
                  onClick={() => onLoadSavedPreset(item)}
                  className="flex-1 min-w-0 text-left cursor-pointer group"
                >
                  <span
                    className={`block text-xs font-medium truncate group-hover:underline underline-offset-2 ${
                      isDark ? 'text-slate-100' : 'text-slate-900'
                    }`}
                  >
                    {item.name}
                  </span>
                  <span
                    className={`block text-[11px] capitalize font-mono tabular-nums mt-0.5 ${
                      isDark ? 'text-slate-400' : 'text-slate-500'
                    }`}
                  >
                    {item.component} · {item.config.opacity}% · {item.config.blurPx}px
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => onDeleteSavedPreset(item.id)}
                  aria-label={`Delete ${item.name}`}
                  className={`p-1.5 rounded-md cursor-pointer transition-colors shrink-0 ${
                    isDark
                      ? 'text-slate-400 hover:text-red-300 hover:bg-white/[0.06]'
                      : 'text-slate-500 hover:text-red-600 hover:bg-slate-100'
                  }`}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
};
