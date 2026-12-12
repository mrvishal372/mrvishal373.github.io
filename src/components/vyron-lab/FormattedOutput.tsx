import React, { useMemo, useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { copyTextToClipboard } from './types';

interface FormattedOutputProps {
  text: string;
  className?: string;
}

type Segment =
  | { kind: 'text'; value: string }
  | { kind: 'code'; language: string; value: string };

function parseSegments(input: string): Segment[] {
  const segments: Segment[] = [];
  const regex = /```([a-zA-Z0-9_-]*)\r?\n([\s\S]*?)```/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(input)) !== null) {
    if (match.index > lastIndex) {
      segments.push({ kind: 'text', value: input.slice(lastIndex, match.index) });
    }
    segments.push({
      kind: 'code',
      language: match[1] || 'code',
      value: match[2].replace(/\n$/, ''),
    });
    lastIndex = regex.lastIndex;
  }

  if (lastIndex < input.length) {
    segments.push({ kind: 'text', value: input.slice(lastIndex) });
  }

  return segments;
}

export const FormattedOutput: React.FC<FormattedOutputProps> = ({ text, className = '' }) => {
  const [copiedIndex, setCopiedIndex] = useState<number | null>(null);
  const segments = useMemo(() => parseSegments(text), [text]);

  const handleCopy = async (code: string, index: number) => {
    const ok = await copyTextToClipboard(code);
    if (ok) {
      setCopiedIndex(index);
      window.setTimeout(() => {
        setCopiedIndex((prev) => (prev === index ? null : prev));
      }, 1600);
    }
  };

  return (
    <div className={`space-y-3 text-sm leading-relaxed text-slate-200 ${className}`}>
      {segments.map((segment, index) => {
        if (segment.kind === 'code') {
          const isCopied = copiedIndex === index;
          return (
            <div
              key={`code-${index}`}
              className="rounded-xl overflow-hidden border border-slate-700/60 bg-[#060a12]"
            >
              <div className="flex items-center justify-between px-3.5 py-2 vlab-hairline-b bg-slate-900/70">
                <span className="vlab-mono text-xs text-slate-400">{segment.language}</span>
                <button
                  type="button"
                  onClick={() => void handleCopy(segment.value, index)}
                  className="inline-flex items-center gap-1.5 text-xs text-slate-300 hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {isCopied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{isCopied ? 'Copied' : 'Copy'}</span>
                </button>
              </div>
              <pre className="p-3.5 overflow-x-auto vlab-mono text-xs leading-6 text-slate-200 m-0">
                <code>{segment.value}</code>
              </pre>
            </div>
          );
        }

        const trimmed = segment.value.trim();
        if (!trimmed) return null;

        return (
          <div key={`text-${index}`} className="whitespace-pre-wrap break-words text-slate-200">
            {trimmed}
          </div>
        );
      })}
    </div>
  );
};
