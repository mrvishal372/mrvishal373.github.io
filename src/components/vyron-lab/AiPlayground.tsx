import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Check,
  Copy,
  RotateCcw,
  Send,
  SlidersHorizontal,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { FormattedOutput } from './FormattedOutput';
import { LabChatMessage, requestLabChat } from './labApi';
import { copyTextToClipboard } from './types';

type AnswerMode = 'flash' | 'lite' | 'pro';

interface PlaygroundEntry {
  id: string;
  role: 'user' | 'model';
  text: string;
  modelUsed?: string;
  isFallback?: boolean;
  mode?: AnswerMode;
}

const MODE_OPTIONS: Array<{ id: AnswerMode; label: string; hint: string }> = [
  { id: 'flash', label: 'Concise', hint: 'Faster, compact answers' },
  { id: 'lite', label: 'Balanced', hint: 'Default everyday depth' },
  { id: 'pro', label: 'Deep', hint: 'Detailed technical output' },
];

const SYSTEM_PRESETS: Array<{ id: string; label: string; prompt: string }> = [
  {
    id: 'general',
    label: 'General Assistant',
    prompt: 'You are a clear, accurate technical assistant inside Vyron AI Lab. Answer directly without filler.',
  },
  {
    id: 'frontend',
    label: 'Frontend Architect',
    prompt:
      'You are a senior frontend engineer specializing in React, TypeScript, CSS architecture, and web accessibility. Provide concise, production-ready code with brief rationale.',
  },
  {
    id: 'algorithms',
    label: 'Algorithm Tutor',
    prompt:
      'You are a patient computer science tutor. Explain the intuition first, provide clean reference code, and state exact time and space complexity.',
  },
  {
    id: 'writer',
    label: 'Technical Writer',
    prompt:
      'You write crisp developer documentation, release notes, and API specs. Prefer short sentences, accurate terminology, and minimal concrete examples.',
  },
];

const STARTER_PROMPTS = [
  'Compare CSS Grid subgrid and Flexbox for building aligned card rows with an example.',
  'Write a TypeScript debounce helper that preserves parameter types and exposes a cancel method.',
  'Explain SQL indexing trade-offs between read speed, write amplification, and storage.',
  'Draft a concise README template for a full-stack React and Express web app.',
];

function createEntryId(): string {
  return `pg-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export const AiPlayground: React.FC = () => {
  const [answerMode, setAnswerMode] = useState<AnswerMode>('lite');
  const [enableHighThinking, setEnableHighThinking] = useState(false);
  const [systemInstruction, setSystemInstruction] = useState(SYSTEM_PRESETS[0].prompt);
  const [activePresetId, setActivePresetId] = useState(SYSTEM_PRESETS[0].id);
  const [showConfigOnMobile, setShowConfigOnMobile] = useState(false);
  const [messages, setMessages] = useState<PlaygroundEntry[]>([]);
  const [draft, setDraft] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const threadEndRef = useRef<HTMLDivElement | null>(null);
  const activeRequestRef = useRef(0);

  useEffect(() => {
    threadEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages, isLoading]);

  const toHistory = (entries: PlaygroundEntry[]): LabChatMessage[] =>
    entries.map((entry) => ({ role: entry.role, text: entry.text }));

  const dispatchPrompt = async (promptText: string, baseMessages: PlaygroundEntry[]) => {
    const trimmed = promptText.trim();
    if (!trimmed || isLoading) return;

    const userEntry: PlaygroundEntry = {
      id: createEntryId(),
      role: 'user',
      text: trimmed,
    };

    const nextMessages = [...baseMessages, userEntry];
    const requestId = activeRequestRef.current + 1;
    activeRequestRef.current = requestId;

    setMessages(nextMessages);
    setDraft('');
    setErrorMessage(null);
    setIsLoading(true);

    try {
      const response = await requestLabChat({
        message: trimmed,
        history: toHistory(baseMessages),
        answerMode,
        enableHighThinking: answerMode === 'pro' && enableHighThinking,
        systemInstruction: systemInstruction.trim() || undefined,
      });

      if (activeRequestRef.current !== requestId) return;

      setMessages((prev) => [
        ...prev,
        {
          id: createEntryId(),
          role: 'model',
          text: response.text,
          modelUsed: response.modelUsed,
          isFallback: response.isFallback,
          mode: answerMode,
        },
      ]);
    } catch (error) {
      if (activeRequestRef.current !== requestId) return;
      const message = error instanceof Error ? error.message : 'Unable to reach the AI chat service.';
      setErrorMessage(message);
    } finally {
      if (activeRequestRef.current === requestId) {
        setIsLoading(false);
      }
    }
  };

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    void dispatchPrompt(draft, messages);
  };

  const handleComposerKeyDown = (event: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      void dispatchPrompt(draft, messages);
    }
  };

  const handleRegenerate = () => {
    if (isLoading || messages.length === 0) return;
    let lastUserIndex = -1;
    for (let i = messages.length - 1; i >= 0; i -= 1) {
      if (messages[i].role === 'user') {
        lastUserIndex = i;
        break;
      }
    }
    if (lastUserIndex === -1) return;
    const lastPrompt = messages[lastUserIndex].text;
    const historyBefore = messages.slice(0, lastUserIndex);
    void dispatchPrompt(lastPrompt, historyBefore);
  };

  const handleClear = () => {
    activeRequestRef.current += 1;
    setIsLoading(false);
    setMessages([]);
    setErrorMessage(null);
  };

  const handleToggleHighThinking = () => {
    setEnableHighThinking((prev) => {
      const next = !prev;
      if (next && answerMode !== 'pro') {
        setAnswerMode('pro');
      }
      return next;
    });
  };

  const handleModeChange = (mode: AnswerMode) => {
    setAnswerMode(mode);
    if (mode !== 'pro') {
      setEnableHighThinking(false);
    }
  };

  const handlePresetSelect = (preset: (typeof SYSTEM_PRESETS)[number]) => {
    setActivePresetId(preset.id);
    setSystemInstruction(preset.prompt);
  };

  const handleCopyEntry = async (entry: PlaygroundEntry) => {
    const ok = await copyTextToClipboard(entry.text);
    if (ok) {
      setCopiedId(entry.id);
      window.setTimeout(() => {
        setCopiedId((prev) => (prev === entry.id ? null : prev));
      }, 1600);
    }
  };

  const canRegenerate = !isLoading && messages.some((entry) => entry.role === 'user');
  const currentModeMeta = MODE_OPTIONS.find((item) => item.id === answerMode) ?? MODE_OPTIONS[1];

  return (
    <div className="grid grid-cols-1 xl:grid-cols-[310px_minmax(0,1fr)] gap-5 items-start">
      <aside className="vlab-panel overflow-hidden">
        <div className="flex items-center justify-between px-4 py-3.5 vlab-hairline-b">
          <div className="flex items-center gap-2 text-sm font-medium text-white">
            <SlidersHorizontal className="w-4 h-4 text-blue-400" />
            <span>Model Controls</span>
          </div>
          <button
            type="button"
            onClick={() => setShowConfigOnMobile((prev) => !prev)}
            className="xl:hidden text-xs text-slate-300 hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {showConfigOnMobile ? 'Hide' : 'Configure'}
          </button>
        </div>

        <div className={`${showConfigOnMobile ? 'block' : 'hidden'} xl:block p-4 space-y-5`}>
          <div className="space-y-2">
            <label className="block text-xs font-medium text-slate-300">Response Mode</label>
            <div className="vlab-segment grid grid-cols-3 gap-1" role="group" aria-label="Response mode">
              {MODE_OPTIONS.map((option) => (
                <button
                  key={option.id}
                  type="button"
                  data-active={answerMode === option.id}
                  onClick={() => handleModeChange(option.id)}
                  className="vlab-segment-btn px-2.5 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {option.label}
                </button>
              ))}
            </div>
            <p className="text-xs text-slate-400">{currentModeMeta.hint}</p>
          </div>

          <div className="vlab-hairline-t pt-4 flex items-start justify-between gap-3">
            <div>
              <div className="text-xs font-medium text-slate-200">High Reasoning</div>
              <p className="text-xs text-slate-400 mt-0.5 leading-relaxed">
                Enables extended reasoning in Deep mode for multi-step questions.
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={answerMode === 'pro' && enableHighThinking}
              aria-label="Toggle high reasoning"
              onClick={handleToggleHighThinking}
              className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors cursor-pointer ${
                answerMode === 'pro' && enableHighThinking
                  ? 'bg-indigo-500/80 border-indigo-400/70'
                  : 'bg-slate-900/80 border-slate-700/80'
              }`}
            >
              <span
                className={`inline-block h-4 w-4 rounded-full bg-white transition-transform ${
                  answerMode === 'pro' && enableHighThinking ? 'translate-x-5.5' : 'translate-x-1'
                }`}
              />
            </button>
          </div>

          <div className="vlab-hairline-t pt-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <label htmlFor="vlab-system-instruction" className="text-xs font-medium text-slate-300">
                System Instruction
              </label>
              <span className="vlab-mono text-[11px] text-slate-500">{systemInstruction.length} chars</span>
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {SYSTEM_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => handlePresetSelect(preset)}
                  className={`text-left px-2.5 py-1.5 rounded-lg text-xs border transition-colors truncate cursor-pointer ${
                    activePresetId === preset.id
                      ? 'border-indigo-400/50 bg-indigo-500/15 text-white'
                      : 'border-slate-800 bg-slate-950/50 text-slate-400 hover:text-slate-200 hover:border-slate-700'
                  }`}
                >
                  {preset.label}
                </button>
              ))}
            </div>
            <textarea
              id="vlab-system-instruction"
              value={systemInstruction}
              onChange={(event) => {
                setSystemInstruction(event.target.value);
                setActivePresetId('custom');
              }}
              rows={5}
              placeholder="Guide tone, constraints, or response format..."
              className="vlab-input w-full px-3 py-2.5 text-xs leading-relaxed resize-y"
            />
          </div>

          <div className="vlab-hairline-t pt-3.5 text-xs text-slate-500 leading-relaxed">
            Connected to the existing <span className="vlab-mono text-slate-400">/api/ai/chat</span> service.
            Conversation stays in memory for this session only.
          </div>
        </div>
      </aside>

      <section className="vlab-panel flex flex-col min-h-[580px] lg:h-[calc(100dvh-196px)] overflow-hidden">
        <div className="flex items-center justify-between gap-3 px-4 sm:px-5 py-3.5 vlab-hairline-b shrink-0">
          <div className="flex items-center gap-2 text-xs text-slate-400 min-w-0">
            <span className="text-sm font-medium text-white truncate">Session Thread</span>
            <span aria-hidden="true">·</span>
            <span className="vlab-tabular whitespace-nowrap shrink-0">
              {messages.length} {messages.length === 1 ? 'message' : 'messages'}
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleRegenerate}
              disabled={!canRegenerate}
              className="vlab-btn-secondary inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Regenerate</span>
            </button>
            <button
              type="button"
              onClick={handleClear}
              disabled={messages.length === 0 && !errorMessage}
              className="vlab-btn-secondary inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Clear</span>
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-5 space-y-5">
          {messages.length === 0 && !isLoading ? (
            <div className="h-full flex flex-col items-center justify-center text-center max-w-2xl mx-auto py-8">
              <div className="w-10 h-10 rounded-xl vlab-brand-mark flex items-center justify-center mb-4">
                <Sparkles className="w-5 h-5 text-white" />
              </div>
              <h2 className="text-lg font-semibold text-white">Start a prompt test</h2>
              <p className="text-sm text-slate-400 mt-1.5 max-w-md leading-relaxed">
                Send a question below or pick a starter prompt to evaluate output format, reasoning depth, and system instructions.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 w-full mt-6">
                {STARTER_PROMPTS.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => void dispatchPrompt(prompt, [])}
                    className="text-left p-3.5 rounded-xl border border-slate-800/90 bg-slate-950/55 hover:bg-slate-900/70 hover:border-indigo-400/40 transition-colors text-xs leading-relaxed text-slate-300 hover:text-white cursor-pointer"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((entry) => {
              const isUser = entry.role === 'user';
              const isCopied = copiedId === entry.id;
              return (
                <article
                  key={entry.id}
                  className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
                >
                  <div
                    className={`w-full max-w-3xl rounded-2xl border px-4 py-3.5 ${
                      isUser
                        ? 'bg-gradient-to-br from-blue-500/18 to-violet-600/18 border-indigo-400/30 text-slate-100 sm:w-fit sm:max-w-[82%]'
                        : 'bg-slate-950/60 border-slate-800/90 text-slate-200'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-4 mb-2">
                      <div className="flex items-center gap-2 text-[11px] text-slate-400 min-w-0">
                        <span className="font-medium text-slate-200">{isUser ? 'You' : 'Vyron AI'}</span>
                        {!isUser && entry.modelUsed && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="vlab-mono truncate">{entry.modelUsed}</span>
                          </>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => void handleCopyEntry(entry)}
                        className="inline-flex items-center gap-1 text-[11px] text-slate-400 hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                        aria-label="Copy message"
                      >
                        {isCopied ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                        <span>{isCopied ? 'Copied' : 'Copy'}</span>
                      </button>
                    </div>

                    {!isUser && entry.isFallback && (
                      <div className="mb-3 flex items-start gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-200">
                        <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                        <span>
                          The backend returned a fallback response instead of a live model generation for this turn.
                        </span>
                      </div>
                    )}

                    {isUser ? (
                      <p className="text-sm leading-relaxed whitespace-pre-wrap break-words text-slate-100">
                        {entry.text}
                      </p>
                    ) : (
                      <FormattedOutput text={entry.text} />
                    )}
                  </div>
                </article>
              );
            })
          )}

          {isLoading && (
            <div className="max-w-3xl rounded-2xl border border-slate-800/90 bg-slate-950/60 px-4 py-4 space-y-2.5">
              <div className="text-[11px] text-slate-400">Vyron AI · Generating response</div>
              <div className="vlab-skeleton h-3 w-4/5" />
              <div className="vlab-skeleton h-3 w-full" />
              <div className="vlab-skeleton h-3 w-2/3" />
            </div>
          )}

          {errorMessage && (
            <div
              role="alert"
              className="max-w-3xl flex items-start justify-between gap-3 rounded-xl border border-rose-500/35 bg-rose-500/10 px-4 py-3 text-xs text-rose-200"
            >
              <div className="flex items-start gap-2.5">
                <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                <span>{errorMessage}</span>
              </div>
              <button
                type="button"
                onClick={() => setErrorMessage(null)}
                className="text-rose-300 hover:text-white whitespace-nowrap shrink-0 cursor-pointer"
              >
                Dismiss
              </button>
            </div>
          )}

          <div ref={threadEndRef} />
        </div>

        <form onSubmit={handleSubmit} className="p-3.5 sm:p-4 vlab-hairline-t bg-slate-950/45 shrink-0">
          <div className="flex flex-col sm:flex-row gap-2.5 items-stretch sm:items-end">
            <textarea
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              onKeyDown={handleComposerKeyDown}
              rows={2}
              placeholder="Write a prompt (Enter to send, Shift+Enter for new line)..."
              aria-label="Prompt message"
              className="vlab-input flex-1 px-3.5 py-2.5 text-sm leading-relaxed resize-none max-h-40"
            />
            <button
              type="submit"
              disabled={isLoading || !draft.trim()}
              className="vlab-btn-primary inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-sm whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Send className="w-4 h-4" />
              <span>{isLoading ? 'Sending...' : 'Send'}</span>
            </button>
          </div>
        </form>
      </section>
    </div>
  );
};
