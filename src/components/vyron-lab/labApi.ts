export interface LabChatMessage {
  role: 'user' | 'model';
  text: string;
}

export interface LabChatRequest {
  message: string;
  history?: LabChatMessage[];
  answerMode?: 'flash' | 'lite' | 'pro';
  enableHighThinking?: boolean;
  systemInstruction?: string;
}

export interface LabChatResponse {
  text: string;
  modelUsed: string;
  isFallback: boolean;
}

export interface LabExecuteResponse {
  output: string;
  error: string;
}

export interface LabImageRequest {
  prompt: string;
  aspectRatio: '1:1' | '16:9' | '4:3' | '3:4' | '9:16';
  quality: 'standard' | 'pro';
}

export interface LabImageResponse {
  imageUrl: string;
  text: string;
  modelUsed: string;
}

/**
 * Connects strictly to the existing POST /api/ai/chat endpoint without modifying server routes.
 */
export async function requestLabChat(payload: LabChatRequest): Promise<LabChatResponse> {
  const res = await fetch('/api/ai/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      message: payload.message,
      history: payload.history ?? [],
      answerMode: payload.answerMode ?? 'lite',
      enableHighThinking: Boolean(payload.enableHighThinking),
      systemInstruction: payload.systemInstruction,
    }),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data?.error || `Request failed with status ${res.status}`);
  }

  const text = typeof data?.result === 'string' ? data.result : '';
  if (!text.trim()) {
    throw new Error('The AI service returned an empty response.');
  }

  const modelUsed = typeof data?.modelUsed === 'string' ? data.modelUsed : 'unknown';
  return {
    text,
    modelUsed,
    isFallback: modelUsed === 'fallback-knowledge-engine' || modelUsed === 'security-gate',
  };
}

/**
 * Connects strictly to the existing POST /api/execute code runner endpoint.
 */
export async function requestLabExecute(language: string, code: string): Promise<LabExecuteResponse> {
  const res = await fetch('/api/execute', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ language, code }),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data?.error || `Execution failed with status ${res.status}`);
  }

  return {
    output: typeof data?.output === 'string' ? data.output : '',
    error: typeof data?.error === 'string' ? data.error : '',
  };
}

/**
 * Connects strictly to the existing POST /api/ai/image generation endpoint.
 */
export async function requestLabImage(payload: LabImageRequest): Promise<LabImageResponse> {
  const res = await fetch('/api/ai/image', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data?.error || `Image generation failed with status ${res.status}`);
  }

  if (typeof data?.imageUrl !== 'string' || !data.imageUrl) {
    throw new Error('Image service did not return an image.');
  }

  return {
    imageUrl: data.imageUrl,
    text: typeof data?.text === 'string' ? data.text : '',
    modelUsed: typeof data?.modelUsed === 'string' ? data.modelUsed : 'image-model',
  };
}

/**
 * Extracts fenced code block(s) from a markdown AI response.
 */
export function extractCodeBlocks(markdown: string): Array<{ language: string; code: string }> {
  const blocks: Array<{ language: string; code: string }> = [];
  const regex = /```([a-zA-Z0-9_-]*)\r?\n([\s\S]*?)```/g;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(markdown)) !== null) {
    blocks.push({
      language: (match[1] || '').toLowerCase().trim(),
      code: match[2].trim(),
    });
  }
  return blocks;
}

export function extractHtmlDocumentFromReply(reply: string): {
  html: string;
  css: string;
  js: string;
} | null {
  const blocks = extractCodeBlocks(reply);
  if (blocks.length === 0) {
    const trimmed = reply.trim();
    if (trimmed.startsWith('<!DOCTYPE') || trimmed.startsWith('<html') || trimmed.startsWith('<section') || trimmed.startsWith('<div')) {
      return { html: trimmed, css: '', js: '' };
    }
    return null;
  }

  const htmlBlock = blocks.find((b) => b.language === 'html' || b.language === 'htm' || b.language === '');
  const cssBlock = blocks.find((b) => b.language === 'css');
  const jsBlock = blocks.find((b) => b.language === 'js' || b.language === 'javascript');

  if (!htmlBlock && !cssBlock && !jsBlock) return null;

  let html = htmlBlock?.code ?? '';
  let css = cssBlock?.code ?? '';
  let js = jsBlock?.code ?? '';

  if (html && !css) {
    const styleMatch = html.match(/<style[^>]*>([\s\S]*?)<\/style>/i);
    if (styleMatch) {
      css = styleMatch[1].trim();
      html = html.replace(styleMatch[0], '').trim();
    }
  }
  if (html && !js) {
    const scriptMatch = html.match(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/i);
    if (scriptMatch && !/src=/i.test(scriptMatch[0])) {
      js = scriptMatch[1].trim();
      html = html.replace(scriptMatch[0], '').trim();
    }
  }
  const bodyMatch = html.match(/<body[^>]*>([\s\S]*?)<\/body>/i);
  if (bodyMatch) {
    html = bodyMatch[1].trim();
  }

  return { html, css, js };
}
