import React, { useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Bug,
  Check,
  Copy,
  Download,
  Loader2,
  Play,
  RotateCcw,
  Sparkles,
  Zap,
} from 'lucide-react';
import { FormattedOutput } from './FormattedOutput';
import { requestLabChat, requestLabExecute } from './labApi';
import { copyTextToClipboard, downloadTextFile } from './types';

type CodeLanguage = 'javascript' | 'python' | 'c' | 'cpp';

interface LanguageConfig {
  id: CodeLanguage;
  label: string;
  extension: string;
  starter: string;
}

const LANGUAGES: LanguageConfig[] = [
  {
    id: 'javascript',
    label: 'JavaScript',
    extension: 'js',
    starter: `function fibonacci(limit) {\n  const seq = [0, 1];\n  for (let i = 2; i < limit; i++) {\n    seq.push(seq[i - 1] + seq[i - 2]);\n  }\n  return seq.slice(0, limit);\n}\n\nconsole.log('Fibonacci (10):', fibonacci(10).join(', '));\n`,
  },
  {
    id: 'python',
    label: 'Python',
    extension: 'py',
    starter: `def summarize(values):\n    total = sum(values)\n    avg = total / len(values)\n    return f"count={len(values)}, sum={total}, avg={avg:.2f}"\n\nprint(summarize([14, 22, 19, 31, 27]))\n`,
  },
  {
    id: 'c',
    label: 'C',
    extension: 'c',
    starter: `#include <stdio.h>\n\nint main(void) {\n    int nums[] = {3, 6, 9, 12, 15};\n    int sum = 0;\n    for (int i = 0; i < 5; i++) {\n        sum += nums[i];\n    }\n    printf("Sum: %d\\n", sum);\n    return 0;\n}\n`,
  },
  {
    id: 'cpp',
    label: 'C++',
    extension: 'cpp',
    starter: `#include <iostream>\n#include <vector>\n\nint main() {\n    std::vector<int> values = {4, 8, 15, 16, 23, 42};\n    int sum = 0;\n    for (int v : values) sum += v;\n    std::cout << "Total: " << sum << std::endl;\n    return 0;\n}\n`,
  },
];

export const CodeStudio: React.FC = () => {
  const [language, setLanguage] = useState<CodeLanguage>('javascript');
  const [buffers, setBuffers] = useState<Record<CodeLanguage, string>>({
    javascript: LANGUAGES[0].starter,
    python: LANGUAGES[1].starter,
    c: LANGUAGES[2].starter,
    cpp: LANGUAGES[3].starter,
  });

  const [isRunning, setIsRunning] = useState(false);
  const [stdout, setStdout] = useState('');
  const [stderr, setStderr] = useState('');
  const [hasExecuted, setHasExecuted] = useState(false);
  const [copied, setCopied] = useState(false);

  const [reviewQuestion, setReviewQuestion] = useState('');
  const [isReviewing, setIsReviewing] = useState(false);
  const [reviewResult, setReviewResult] = useState<{ label: string; text: string; modelUsed: string; isFallback: boolean } | null>(null);
  const [reviewError, setReviewError] = useState<string | null>(null);

  const gutterRef = useRef<HTMLPreElement | null>(null);
  const currentConfig = LANGUAGES.find((item) => item.id === language) ?? LANGUAGES[0];
  const code = buffers[language];

  const lineNumbers = useMemo(() => {
    const count = Math.max(1, code.split('\n').length);
    return Array.from({ length: count }, (_, idx) => String(idx + 1)).join('\n');
  }, [code]);

  const setCode = (next: string) => {
    setBuffers((prev) => ({ ...prev, [language]: next }));
  };

  const handleRun = async () => {
    if (isRunning || !code.trim()) return;
    setIsRunning(true);
    setHasExecuted(true);
    setStdout('');
    setStderr('');

    try {
      const result = await requestLabExecute(language, code);
      setStdout(result.output);
      setStderr(result.error);
    } catch (error) {
      setStderr(error instanceof Error ? error.message : 'Unable to execute code on the backend.');
    } finally {
      setIsRunning(false);
    }
  };

  const handleEditorKeyDown = (event: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if ((event.metaKey || event.ctrlKey) && event.key === 'Enter') {
      event.preventDefault();
      void handleRun();
      return;
    }
    if (event.key === 'Tab') {
      event.preventDefault();
      const target = event.currentTarget;
      const start = target.selectionStart;
      const end = target.selectionEnd;
      const updated = `${code.slice(0, start)}  ${code.slice(end)}`;
      setCode(updated);
      window.requestAnimationFrame(() => {
        target.selectionStart = start + 2;
        target.selectionEnd = start + 2;
      });
    }
  };

  const handleAiAction = async (label: string, instruction: string) => {
    if (isReviewing || !code.trim()) return;
    setIsReviewing(true);
    setReviewError(null);

    try {
      const response = await requestLabChat({
        message: `${instruction}\n\nLanguage: ${currentConfig.label}\n\`\`\`${language}\n${code}\n\`\`\`${
          stderr ? `\n\nLatest runtime error:\n\`\`\`\n${stderr}\n\`\`\`` : ''
        }`,
        answerMode: 'pro',
        systemInstruction:
          'You are a concise senior software engineer reviewing code in an IDE. Be accurate, point directly to issues or improvements, and return clean code fences when suggesting edits.',
      });
      setReviewResult({
        label,
        text: response.text,
        modelUsed: response.modelUsed,
        isFallback: response.isFallback,
      });
    } catch (error) {
      setReviewError(error instanceof Error ? error.message : 'Unable to reach the AI assistant.');
    } finally {
      setIsReviewing(false);
    }
  };

  const handleCopy = async () => {
    const ok = await copyTextToClipboard(code);
    if (ok) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    }
  };

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1.4fr)_minmax(0,0.9fr)] gap-5 items-stretch">
        {/* Editor panel */}
        <section className="vlab-panel overflow-hidden flex flex-col">
          <div className="flex flex-wrap items-center justify-between gap-2.5 px-4 py-3 vlab-hairline-b">
            <div className="vlab-segment inline-flex flex-wrap gap-1" role="tablist" aria-label="Programming language">
              {LANGUAGES.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={language === item.id}
                  data-active={language === item.id}
                  onClick={() => setLanguage(item.id)}
                  className="vlab-segment-btn px-3 py-1 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {item.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setCode(currentConfig.starter)}
                aria-label="Reset starter code"
                title="Reset starter snippet"
                className="vlab-btn-secondary p-1.5 rounded-lg text-xs cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => void handleCopy()}
                className="vlab-btn-secondary inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs whitespace-nowrap cursor-pointer"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? 'Copied' : 'Copy'}</span>
              </button>
              <button
                type="button"
                onClick={() => downloadTextFile(`main.${currentConfig.extension}`, code)}
                className="vlab-btn-secondary inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs whitespace-nowrap cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Save</span>
              </button>
              <button
                type="button"
                onClick={() => void handleRun()}
                disabled={isRunning || !code.trim()}
                className="vlab-btn-primary inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs whitespace-nowrap cursor-pointer"
              >
                {isRunning ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Play className="w-3.5 h-3.5" />}
                <span>{isRunning ? 'Running...' : 'Run'}</span>
              </button>
            </div>
          </div>

          <div className="flex flex-1 min-h-[380px] max-h-[520px] bg-[#060a12] overflow-hidden">
            <pre
              ref={gutterRef}
              aria-hidden="true"
              className="select-none py-4 px-3 text-right vlab-code-surface text-slate-600 vlab-hairline-r overflow-hidden m-0 min-w-[46px]"
            >
              {lineNumbers}
            </pre>
            <textarea
              value={code}
              onChange={(event) => setCode(event.target.value)}
              onKeyDown={handleEditorKeyDown}
              onScroll={(event) => {
                if (gutterRef.current) {
                  gutterRef.current.scrollTop = event.currentTarget.scrollTop;
                }
              }}
              spellCheck={false}
              aria-label={`${currentConfig.label} source code editor`}
              className="vlab-code-surface flex-1 w-full p-4 resize-none focus:outline-none overflow-auto whitespace-pre"
            />
          </div>

          <div className="px-4 py-2 vlab-hairline-t text-[11px] text-slate-500 flex items-center justify-between gap-2">
            <span>Shortcut: Ctrl/Cmd + Enter to run · Tab inserts two spaces</span>
            <span className="vlab-mono">/api/execute</span>
          </div>
        </section>

        {/* Execution console */}
        <section className="vlab-panel overflow-hidden flex flex-col min-h-[300px]">
          <div className="flex items-center justify-between gap-2 px-4 py-3 vlab-hairline-b">
            <span className="text-xs font-medium text-slate-300">Console Output</span>
            <button
              type="button"
              onClick={() => {
                setStdout('');
                setStderr('');
                setHasExecuted(false);
              }}
              disabled={!hasExecuted && !stdout && !stderr}
              className="vlab-btn-secondary px-2.5 py-1 rounded-lg text-xs whitespace-nowrap cursor-pointer"
            >
              Clear
            </button>
          </div>
          <div className="flex-1 p-4 bg-[#060a12] overflow-auto vlab-mono text-xs leading-6 space-y-3">
            {isRunning ? (
              <div className="text-slate-400">Executing {currentConfig.label} snippet...</div>
            ) : !hasExecuted ? (
              <div className="text-slate-500">Click Run to execute your script through the server runner.</div>
            ) : (
              <>
                {stdout && <pre className="whitespace-pre-wrap break-words text-emerald-200 m-0">{stdout}</pre>}
                {stderr && <pre className="whitespace-pre-wrap break-words text-rose-300 m-0">{stderr}</pre>}
                {!stdout && !stderr && <div className="text-slate-500">Program exited with no console output.</div>}
              </>
            )}
          </div>
        </section>
      </div>

      {/* Real AI assistant actions */}
      <section className="vlab-panel p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="text-sm font-medium text-white">Code Assistant</div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={isReviewing || !code.trim()}
              onClick={() => void handleAiAction('Explanation', 'Explain step by step what this code does and its time complexity.')}
              className="vlab-btn-secondary inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs whitespace-nowrap cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5 text-blue-400" />
              <span>Explain</span>
            </button>
            <button
              type="button"
              disabled={isReviewing || !code.trim()}
              onClick={() => void handleAiAction('Optimization', 'Suggest practical optimizations for readability and performance, keeping behavior identical.')}
              className="vlab-btn-secondary inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs whitespace-nowrap cursor-pointer"
            >
              <Zap className="w-3.5 h-3.5 text-violet-400" />
              <span>Optimize</span>
            </button>
            <button
              type="button"
              disabled={isReviewing || !code.trim()}
              onClick={() => void handleAiAction('Bug Check', 'Inspect this code for bugs, edge cases, or unsafe assumptions and provide a corrected version if needed.')}
              className="vlab-btn-secondary inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs whitespace-nowrap cursor-pointer"
            >
              <Bug className="w-3.5 h-3.5 text-amber-400" />
              <span>Find Bugs</span>
            </button>
          </div>
        </div>

        <form
          onSubmit={(event) => {
            event.preventDefault();
            if (!reviewQuestion.trim()) return;
            void handleAiAction('Custom Review', reviewQuestion.trim());
          }}
          className="flex flex-col sm:flex-row gap-2.5"
        >
          <input
            type="text"
            value={reviewQuestion}
            onChange={(event) => setReviewQuestion(event.target.value)}
            placeholder="Ask a question about the current code buffer..."
            aria-label="Ask AI about current code"
            className="vlab-input flex-1 px-3.5 py-2 text-sm"
          />
          <button
            type="submit"
            disabled={isReviewing || !reviewQuestion.trim() || !code.trim()}
            className="vlab-btn-primary inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg text-xs whitespace-nowrap shrink-0 cursor-pointer"
          >
            {isReviewing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
            <span>{isReviewing ? 'Analyzing...' : 'Ask AI'}</span>
          </button>
        </form>

        {reviewError && (
          <div role="alert" className="flex items-start gap-2 rounded-lg border border-rose-500/35 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">
            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
            <span>{reviewError}</span>
          </div>
        )}

        {reviewResult && (
          <div className="rounded-xl border border-slate-800/90 bg-slate-950/60 p-4 space-y-3">
            <div className="flex items-center justify-between gap-2 text-xs text-slate-400 vlab-hairline-b pb-2">
              <span>
                <span className="text-slate-200 font-medium">{reviewResult.label}</span>
                <span className="mx-1.5" aria-hidden="true">·</span>
                <span className="vlab-mono">{reviewResult.modelUsed}</span>
              </span>
              <button type="button" onClick={() => setReviewResult(null)} className="hover:text-white cursor-pointer">
                Dismiss
              </button>
            </div>
            {reviewResult.isFallback && (
              <div className="flex items-start gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-200">
                <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                <span>Fallback response returned by the backend because live analysis was unavailable.</span>
              </div>
            )}
            <FormattedOutput text={reviewResult.text} />
          </div>
        )}
      </section>
    </div>
  );
};
