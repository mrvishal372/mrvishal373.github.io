import React from 'react';
import {
  ComponentPresetId,
  GlassConfig,
  GLOW_SWATCHES,
  SampleCopy,
  StudioShellTheme,
  TINT_SWATCHES,
} from './types';

interface StudioInspectorProps {
  component: ComponentPresetId;
  config: GlassConfig;
  onChange: <K extends keyof GlassConfig>(key: K, value: GlassConfig[K]) => void;
  copy: SampleCopy;
  onCopyChange: <K extends keyof SampleCopy>(key: K, value: SampleCopy[K]) => void;
  shellTheme: StudioShellTheme;
}

interface SliderRowProps {
  id: string;
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  unit: string;
  onChange: (value: number) => void;
  isDark: boolean;
}

const SliderRow: React.FC<SliderRowProps> = ({
  id,
  label,
  value,
  min,
  max,
  step = 1,
  unit,
  onChange,
  isDark,
}) => (
  <div className="space-y-1.5">
    <div className="flex items-center justify-between gap-2 text-xs">
      <label
        htmlFor={id}
        className={isDark ? 'text-slate-300 font-normal' : 'text-slate-700 font-normal'}
      >
        {label}
      </label>
      <span
        className={`font-mono tabular-nums text-[11px] ${
          isDark ? 'text-slate-400' : 'text-slate-600'
        }`}
      >
        {value}
        {unit}
      </span>
    </div>
    <input
      id={id}
      type="range"
      min={min}
      max={max}
      step={step}
      value={value}
      onChange={(event) => onChange(Number(event.target.value))}
      className="lgs-slider"
    />
  </div>
);

interface ToggleRowProps {
  id: string;
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  isDark: boolean;
}

const ToggleRow: React.FC<ToggleRowProps> = ({ id, label, checked, onChange, isDark }) => (
  <div className="flex items-center justify-between gap-3 py-0.5 min-h-[32px]">
    <label
      htmlFor={id}
      className={`text-xs cursor-pointer ${isDark ? 'text-slate-300' : 'text-slate-700'}`}
    >
      {label}
    </label>
    <button
      id={id}
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-sky-500 focus-visible:outline-offset-2 ${
        checked ? 'bg-[#0369a1]' : isDark ? 'bg-slate-700' : 'bg-slate-300'
      }`}
    >
      <span
        className={`inline-block h-3.5 w-3.5 rounded-full bg-white transition-transform duration-150 ${
          checked ? 'translate-x-[18px]' : 'translate-x-[3px]'
        }`}
      />
    </button>
  </div>
);

export const StudioInspector: React.FC<StudioInspectorProps> = ({
  component,
  config,
  onChange,
  copy,
  onCopyChange,
  shellTheme,
}) => {
  const isDark = shellTheme === 'dark';
  const dividerClass = isDark ? 'border-white/[0.08]' : 'border-slate-900/[0.08]';
  const headingClass = isDark
    ? 'text-xs font-semibold text-slate-100'
    : 'text-xs font-semibold text-slate-900';
  const inputClass = isDark
    ? 'w-full px-3 py-2 rounded-lg bg-[#0b0f17] border border-white/[0.1] text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-sky-500'
    : 'w-full px-3 py-2 rounded-lg bg-slate-50 border border-slate-900/[0.12] text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-sky-600';
  const segWrap = isDark ? 'bg-white/[0.05]' : 'bg-slate-100';
  const segActive = isDark ? 'bg-slate-800 text-white' : 'bg-white text-slate-900 shadow-xs';
  const segIdle = isDark ? 'text-slate-400 hover:text-slate-200' : 'text-slate-600 hover:text-slate-900';

  const showTitle = component !== 'button';
  const showSubtitle = component === 'card' || component === 'modal';
  const showPlaceholder = component === 'input';

  return (
    <div className="divide-y divide-transparent">
      {/* Surface */}
      <div className={`p-4 space-y-3.5 border-b ${dividerClass}`}>
        <h3 className={headingClass}>Surface</h3>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs">
            <span className={isDark ? 'text-slate-300' : 'text-slate-700'}>Tint color</span>
            <span className={`font-mono tabular-nums text-[11px] ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
              {config.tintHex}
            </span>
          </div>
          <div className="flex items-center gap-2">
            {TINT_SWATCHES.map((swatch) => {
              const selected = config.tintHex.toLowerCase() === swatch.hex.toLowerCase();
              return (
                <button
                  key={swatch.hex}
                  type="button"
                  title={swatch.label}
                  aria-label={`Set tint color to ${swatch.label}`}
                  onClick={() => onChange('tintHex', swatch.hex)}
                  style={{ backgroundColor: swatch.hex }}
                  className={`w-6 h-6 rounded-md border cursor-pointer transition-transform ${
                    selected
                      ? 'ring-2 ring-sky-500 ring-offset-1 scale-105 border-white'
                      : isDark
                        ? 'border-white/25 hover:scale-105'
                        : 'border-slate-900/20 hover:scale-105'
                  } ${isDark ? 'ring-offset-[#111622]' : 'ring-offset-white'}`}
                />
              );
            })}
            <label
              title="Pick custom tint color"
              className={`ml-auto relative w-6 h-6 rounded-md border overflow-hidden cursor-pointer ${
                isDark ? 'border-white/25' : 'border-slate-900/20'
              }`}
              style={{ backgroundColor: config.tintHex }}
            >
              <input
                type="color"
                value={config.tintHex}
                onChange={(event) => onChange('tintHex', event.target.value)}
                aria-label="Custom tint color"
                className="absolute inset-0 opacity-0 cursor-pointer w-full h-full"
              />
            </label>
          </div>
        </div>

        <SliderRow
          id="lgs-opacity"
          label="Opacity"
          value={config.opacity}
          min={0}
          max={90}
          unit="%"
          onChange={(v) => onChange('opacity', v)}
          isDark={isDark}
        />
        <SliderRow
          id="lgs-blur"
          label="Background blur"
          value={config.blurPx}
          min={0}
          max={48}
          unit="px"
          onChange={(v) => onChange('blurPx', v)}
          isDark={isDark}
        />
        <SliderRow
          id="lgs-saturation"
          label="Saturation"
          value={config.saturationPct}
          min={100}
          max={260}
          step={5}
          unit="%"
          onChange={(v) => onChange('saturationPct', v)}
          isDark={isDark}
        />
        <SliderRow
          id="lgs-brightness"
          label="Brightness"
          value={config.brightnessPct}
          min={85}
          max={135}
          unit="%"
          onChange={(v) => onChange('brightnessPct', v)}
          isDark={isDark}
        />

        <div className="flex items-center justify-between gap-3 pt-1">
          <span className={`text-xs ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>Text tone</span>
          <div className={`inline-flex p-0.5 rounded-lg ${segWrap}`}>
            {(['light', 'dark'] as const).map((tone) => (
              <button
                key={tone}
                type="button"
                onClick={() => onChange('textTone', tone)}
                className={`px-3 py-1 text-xs font-medium rounded-md capitalize cursor-pointer transition-colors ${
                  config.textTone === tone ? segActive : segIdle
                }`}
              >
                {tone}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Reflection & Refraction */}
      <div className={`p-4 space-y-3.5 border-b ${dividerClass}`}>
        <h3 className={headingClass}>Reflection and refraction</h3>

        <SliderRow
          id="lgs-inner-rim"
          label="Top specular rim"
          value={config.innerHighlightOpacity}
          min={0}
          max={95}
          unit="%"
          onChange={(v) => onChange('innerHighlightOpacity', v)}
          isDark={isDark}
        />
        <SliderRow
          id="lgs-inner-depth"
          label="Bottom depth shade"
          value={config.innerDepthOpacity}
          min={0}
          max={55}
          unit="%"
          onChange={(v) => onChange('innerDepthOpacity', v)}
          isDark={isDark}
        />
        <SliderRow
          id="lgs-sheen"
          label="Diagonal sheen"
          value={config.sheenOpacity}
          min={0}
          max={70}
          unit="%"
          onChange={(v) => onChange('sheenOpacity', v)}
          isDark={isDark}
        />
        <SliderRow
          id="lgs-sheen-angle"
          label="Light angle"
          value={config.sheenAngle}
          min={0}
          max={360}
          unit="°"
          onChange={(v) => onChange('sheenAngle', v)}
          isDark={isDark}
        />

        <ToggleRow
          id="lgs-pointer-glare"
          label="Pointer glare and tilt"
          checked={config.pointerGlareEnabled}
          onChange={(v) => onChange('pointerGlareEnabled', v)}
          isDark={isDark}
        />
        <ToggleRow
          id="lgs-refraction"
          label="Liquid displacement"
          checked={config.refractionEnabled}
          onChange={(v) => onChange('refractionEnabled', v)}
          isDark={isDark}
        />
        {config.refractionEnabled && (
          <SliderRow
            id="lgs-refraction-scale"
            label="Distortion strength"
            value={config.refractionScale}
            min={1}
            max={28}
            unit=""
            onChange={(v) => onChange('refractionScale', v)}
            isDark={isDark}
          />
        )}
      </div>

      {/* Border, Shadow & Glow */}
      <div className={`p-4 space-y-3.5 border-b ${dividerClass}`}>
        <h3 className={headingClass}>Border, shadow, and glow</h3>

        <SliderRow
          id="lgs-radius"
          label="Corner radius"
          value={config.radiusPx}
          min={0}
          max={48}
          unit="px"
          onChange={(v) => onChange('radiusPx', v)}
          isDark={isDark}
        />
        <SliderRow
          id="lgs-border-width"
          label="Border width"
          value={config.borderWidthPx}
          min={0}
          max={3}
          step={0.5}
          unit="px"
          onChange={(v) => onChange('borderWidthPx', v)}
          isDark={isDark}
        />
        <SliderRow
          id="lgs-border-opacity"
          label="Border opacity"
          value={config.borderOpacity}
          min={0}
          max={100}
          unit="%"
          onChange={(v) => onChange('borderOpacity', v)}
          isDark={isDark}
        />
        <div className="flex items-center justify-between text-xs">
          <label htmlFor="lgs-border-color" className={isDark ? 'text-slate-300' : 'text-slate-700'}>
            Border color
          </label>
          <div className="flex items-center gap-2">
            <span className={`font-mono tabular-nums text-[11px] ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
              {config.borderHex}
            </span>
            <input
              id="lgs-border-color"
              type="color"
              value={config.borderHex}
              onChange={(event) => onChange('borderHex', event.target.value)}
              className="w-6 h-6 rounded border-0 bg-transparent cursor-pointer p-0"
            />
          </div>
        </div>

        <SliderRow
          id="lgs-shadow-y"
          label="Shadow offset"
          value={config.shadowY}
          min={0}
          max={48}
          unit="px"
          onChange={(v) => onChange('shadowY', v)}
          isDark={isDark}
        />
        <SliderRow
          id="lgs-shadow-blur"
          label="Shadow blur"
          value={config.shadowBlur}
          min={0}
          max={96}
          unit="px"
          onChange={(v) => onChange('shadowBlur', v)}
          isDark={isDark}
        />
        <SliderRow
          id="lgs-shadow-opacity"
          label="Shadow opacity"
          value={config.shadowOpacity}
          min={0}
          max={75}
          unit="%"
          onChange={(v) => onChange('shadowOpacity', v)}
          isDark={isDark}
        />

        <ToggleRow
          id="lgs-glow"
          label="Ambient outer glow"
          checked={config.glowEnabled}
          onChange={(v) => onChange('glowEnabled', v)}
          isDark={isDark}
        />
        {config.glowEnabled && (
          <div className="space-y-3 pt-1">
            <div className="flex items-center gap-2">
              {GLOW_SWATCHES.map((swatch) => (
                <button
                  key={swatch.hex}
                  type="button"
                  title={swatch.label}
                  aria-label={`Set glow color to ${swatch.label}`}
                  onClick={() => onChange('glowHex', swatch.hex)}
                  style={{ backgroundColor: swatch.hex }}
                  className={`w-6 h-6 rounded-md border cursor-pointer ${
                    config.glowHex.toLowerCase() === swatch.hex.toLowerCase()
                      ? 'ring-2 ring-sky-500 ring-offset-1 border-white'
                      : 'border-white/25'
                  } ${isDark ? 'ring-offset-[#111622]' : 'ring-offset-white'}`}
                />
              ))}
              <input
                type="color"
                value={config.glowHex}
                onChange={(event) => onChange('glowHex', event.target.value)}
                aria-label="Custom glow color"
                className="ml-auto w-6 h-6 rounded border-0 bg-transparent cursor-pointer p-0"
              />
            </div>
            <SliderRow
              id="lgs-glow-blur"
              label="Glow radius"
              value={config.glowBlurPx}
              min={8}
              max={80}
              unit="px"
              onChange={(v) => onChange('glowBlurPx', v)}
              isDark={isDark}
            />
            <SliderRow
              id="lgs-glow-opacity"
              label="Glow strength"
              value={config.glowOpacity}
              min={0}
              max={70}
              unit="%"
              onChange={(v) => onChange('glowOpacity', v)}
              isDark={isDark}
            />
          </div>
        )}
      </div>

      {/* Preview Copy */}
      <div className="p-4 space-y-3">
        <h3 className={headingClass}>Sample text</h3>
        {showTitle && (
          <div className="space-y-1">
            <label
              htmlFor="lgs-copy-title"
              className={`block text-xs ${isDark ? 'text-slate-400' : 'text-slate-600'}`}
            >
              Heading
            </label>
            <input
              id="lgs-copy-title"
              type="text"
              maxLength={60}
              value={copy.title}
              onChange={(event) => onCopyChange('title', event.target.value)}
              className={inputClass}
            />
          </div>
        )}
        {showSubtitle && (
          <div className="space-y-1">
            <label
              htmlFor="lgs-copy-subtitle"
              className={`block text-xs ${isDark ? 'text-slate-400' : 'text-slate-600'}`}
            >
              Description
            </label>
            <input
              id="lgs-copy-subtitle"
              type="text"
              maxLength={140}
              value={copy.subtitle}
              onChange={(event) => onCopyChange('subtitle', event.target.value)}
              className={inputClass}
            />
          </div>
        )}
        {showPlaceholder && (
          <div className="space-y-1">
            <label
              htmlFor="lgs-copy-placeholder"
              className={`block text-xs ${isDark ? 'text-slate-400' : 'text-slate-600'}`}
            >
              Placeholder
            </label>
            <input
              id="lgs-copy-placeholder"
              type="text"
              maxLength={80}
              value={copy.placeholder}
              onChange={(event) => onCopyChange('placeholder', event.target.value)}
              className={inputClass}
            />
          </div>
        )}
        <div className="space-y-1">
          <label
            htmlFor="lgs-copy-action"
            className={`block text-xs ${isDark ? 'text-slate-400' : 'text-slate-600'}`}
          >
            {component === 'badge' ? 'Detail label' : 'Action label'}
          </label>
          <input
            id="lgs-copy-action"
            type="text"
            maxLength={32}
            value={copy.actionLabel}
            onChange={(event) => onCopyChange('actionLabel', event.target.value)}
            className={inputClass}
          />
        </div>
      </div>
    </div>
  );
};
