import React, { useMemo } from 'react';
import { Check, ChevronDown, ChevronUp, Copy, Download } from 'lucide-react';
import { tokenizeCodeLine } from './codeGenerator';
import { CodeLanguage, StudioShellTheme } from './types';

interface StudioCodeDockProps {
  activeTab: CodeLanguage;
  onTabChange: (tab: CodeLanguage) => void;
  code: string;
  fileName: string;
  copied: boolean;
  copyError: string | null;
  onCopy: () => void;
  onDownload: () => void;
  expanded: boolean;
  onToggleExpanded?: () => void;
  shellTheme: StudioShellTheme;
  isMobileView?: boolean;
}

const CODE_TABS: { id: CodeLanguage; label: string }[] = [
  { id: 'html', label: 'HTML' },
  { id: 'css', label: 'CSS' },
  { id: 'js', label: 'JavaScript' },
  { id: 'react', label: 'React' },
];

export const StudioCodeDock: React.FC<StudioCodeDockProps> = ({
  activeTab,
  onTabChange,
  code,
  fileName,
  copied,
  copyError,
  onCopy,
  onDownload,
  expanded,
  onToggleExpanded,
  shellTheme,
  isMobileView = false,
}) => {
  const isDark = shellTheme === 'dark';

  const tokenizedLines = useMemo(
    () => code.split('\n').map((line) => tokenizeCodeLine(line, activeTab)),
    [code, activeTab]
  );

  const barClass = isDark
    ? 'bg-[#111622] border-white/[0.09] text-slate-300'
    : 'bg-white border-slate-900/[0.08] text-slate-700';

  const segWrap = isDark ? 'bg-white/[0.05]' : 'bg-slate-100';
  const segActive = isDark
    ? 'bg-slate-800 text-white shadow-xs'
    : 'bg-white text-slate-900 shadow-xs';
  const segIdle = isDark
    ? 'text-slate-400 hover:text-slate-100'
    : 'text-slate-600 hover:text-slate-900';

  return (
    <section
      aria-label="Generated code output"
      className={`flex flex-col min-w-0 ${
        isMobileView ? 'flex-1' : `border-t shrink-0 ${isDark ? 'border-white/[0.09]' : 'border-slate-900/[0.08]'}`
      }`}
    >
      <div
        className={`flex items-center justify-between gap-3 px-4 py-2 border-b overflow-x-auto no-scrollbar ${barClass}`}
      >
        <div className="flex items-center gap-3 min-w-0 shrink-0">
          <div
            role="tablist"
            aria-label="Code export format"
            className={`inline-flex items-center gap-0.5 p-0.5 rounded-lg ${segWrap}`}
          >
            {CODE_TABS.map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={activeTab === tab.id}
                onClick={() => onTabChange(tab.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer min-h-[32px] ${
                  activeTab === tab.id ? segActive : segIdle
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
          <span
            className={`hidden md:inline text-xs font-mono tabular-nums truncate ${
              isDark ? 'text-slate-500' : 'text-slate-500'
            }`}
          >
            {fileName} · {tokenizedLines.length} lines
          </span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {copyError && (
            <span className={`text-xs mr-1 ${isDark ? 'text-amber-300' : 'text-amber-700'}`}>
              {copyError}
            </span>
          )}
          <button
            type="button"
            onClick={onDownload}
            aria-label={`Download ${fileName}`}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 cursor-pointer min-h-[32px] ${
              isDark
                ? 'border-white/[0.1] text-slate-300 hover:text-white hover:bg-white/[0.06]'
                : 'border-slate-900/[0.1] text-slate-700 hover:text-slate-900 hover:bg-slate-100'
            }`}
          >
            <Download className="w-3.5 h-3.5 shrink-0" />
            <span className="hidden sm:inline">Download</span>
          </button>

          <button
            type="button"
            onClick={onCopy}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 cursor-pointer min-h-[32px] ${
              copied
                ? isDark
                  ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-200'
                  : 'border-emerald-600/30 bg-emerald-50 text-emerald-800'
                : isDark
                  ? 'border-white/[0.1] text-slate-200 hover:text-white hover:bg-white/[0.06]'
                  : 'border-slate-900/[0.1] text-slate-800 hover:text-slate-900 hover:bg-slate-100'
            }`}
          >
            {copied ? (
              <Check className="w-3.5 h-3.5 shrink-0" />
            ) : (
              <Copy className="w-3.5 h-3.5 shrink-0" />
            )}
            <span>{copied ? 'Copied' : 'Copy'}</span>
          </button>

          {!isMobileView && onToggleExpanded && (
            <button
              type="button"
              onClick={onToggleExpanded}
              aria-label={expanded ? 'Collapse code panel' : 'Expand code panel'}
              className={`inline-flex items-center justify-center w-8 h-8 rounded-md transition-colors cursor-pointer ${
                isDark
                  ? 'text-slate-400 hover:text-white hover:bg-white/[0.06]'
                  : 'text-slate-500 hover:text-slate-900 hover:bg-slate-100'
              }`}
            >
              {expanded ? (
                <ChevronDown className="w-4 h-4" />
              ) : (
                <ChevronUp className="w-4 h-4" />
              )}
            </button>
          )}
        </div>
      </div>

      {(expanded || isMobileView) && (
        <div
          className={`overflow-auto font-mono text-xs leading-relaxed ${
            isMobileView ? 'max-h-[420px]' : 'h-[240px] xl:h-[260px]'
          } ${isDark ? 'bg-[#0b0f17]' : 'bg-[#f8fafc]'}`}
        >
          <pre className="p-4 m-0 min-w-max">
            <code>
              {tokenizedLines.map((lineTokens, lineIdx) => (
                <div key={lineIdx} className="flex">
                  <span
                    aria-hidden="true"
                    className={`select-none w-9 pr-4 text-right tabular-nums shrink-0 ${
                      isDark ? 'text-slate-600' : 'text-slate-400'
                    }`}
                  >
                    {lineIdx + 1}
                  </span>
                  <span className="whitespace-pre">
                    {lineTokens.map((tok, tokIdx) => (
                      <span key={tokIdx} className={`lgs-tok-${tok.type}`}>
                        {tok.text}
                      </span>
                    ))}
                  </span>
                </div>
              ))}
            </code>
          </pre>
        </div>
      )}
    </section>
  );
};
