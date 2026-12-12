export type LabStudioId =
  | 'ui'
  | 'code'
  | 'website'
  | 'playground'
  | 'project'
  | 'design';

export interface LabStudioDefinition {
  id: LabStudioId;
  index: string;
  label: string;
  title: string;
  summary: string;
  path: string;
}

export const LAB_BASE_PATH = '/vyron-ai-lab';

export const LAB_STUDIOS: LabStudioDefinition[] = [
  {
    id: 'ui',
    index: '01',
    label: 'UI Studio',
    title: 'UI Studio',
    summary: 'Customize glass interface patterns, preview responsive frames, export clean markup, or draft new UI via AI.',
    path: `${LAB_BASE_PATH}/ui`,
  },
  {
    id: 'code',
    index: '02',
    label: 'Code Studio',
    title: 'Code Studio',
    summary: 'Write and run scripts across supported server languages, then inspect, optimize, or debug with Vyron AI.',
    path: `${LAB_BASE_PATH}/code`,
  },
  {
    id: 'website',
    index: '03',
    label: 'Website Studio',
    title: 'Website Studio',
    summary: 'Edit HTML, CSS, and JavaScript side by side in a sandboxed responsive preview and export a ready page.',
    path: `${LAB_BASE_PATH}/website`,
  },
  {
    id: 'playground',
    index: '04',
    label: 'AI Playground',
    title: 'AI Playground',
    summary: 'Test multi-turn prompts against the existing Vyron AI backend with custom system instructions and reasoning modes.',
    path: `${LAB_BASE_PATH}/playground`,
  },
  {
    id: 'project',
    index: '05',
    label: 'Project Studio',
    title: 'Project Studio',
    summary: 'Organize software blueprints, tasks, and technical notes locally, or draft architecture plans with AI.',
    path: `${LAB_BASE_PATH}/project`,
  },
  {
    id: 'design',
    index: '06',
    label: 'Design Studio',
    title: 'Design Studio',
    summary: 'Build accessible color and type token systems with real WCAG contrast math, or generate visual concepts.',
    path: `${LAB_BASE_PATH}/design`,
  },
];

export function resolveStudioFromPath(pathname: string): LabStudioId {
  const normalized = pathname.replace(/\/+$/, '');
  if (!normalized.startsWith(LAB_BASE_PATH)) return 'ui';
  const suffix = normalized.slice(LAB_BASE_PATH.length).replace(/^\/+/, '');
  const match = LAB_STUDIOS.find((studio) => studio.id === suffix);
  return match ? match.id : 'ui';
}

export async function copyTextToClipboard(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.focus();
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

export function downloadTextFile(filename: string, content: string, mimeType = 'text/plain;charset=utf-8'): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
