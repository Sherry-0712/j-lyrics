import { NextResponse } from 'next/server';
import { LlmAnalyzer, type Complete } from '@/lib/analyzer/llm';
import { MAX_LINES, MAX_LYRICS_CHARS } from '@/lib/analyzer/limits';
import { bundled } from '@/lib/content';

/**
 * POST /api/analyze  { lyrics, title?, artist? }  →  { result: AnalysisResult, provider }
 *
 * Uses the first AI provider that has a key:
 *   ANTHROPIC_API_KEY (+ ANTHROPIC_MODEL, default claude-sonnet-5-5)
 *   GEMINI_API_KEY    (+ GEMINI_MODEL, default gemini-flash-latest) — Google AI Studio has a free tier
 * With neither, it answers 501 and the page analyses the lyrics in the browser instead
 * (readings and word boundaries, no translation).
 * ANALYZE_ACCESS_CODE, when set, must be sent in the x-access-code header.
 * Errors the page should recover from by analysing in the browser: 501, 429 (quota), 502.
 */
export const runtime = 'nodejs';
export const maxDuration = 60;

class ProviderError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

function anthropic(key: string): Complete {
  const model = process.env.ANTHROPIC_MODEL || 'claude-sonnet-5-5';
  return async (system, prompt) => {
    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': '2023-06-01' },
      body: JSON.stringify({ model, max_tokens: 16000, system, messages: [{ role: 'user', content: prompt }] }),
    });
    if (!res.ok) throw new ProviderError(`Anthropic ${res.status}`, res.status);
    const data = (await res.json()) as { content?: { type: string; text?: string }[] };
    return (data.content ?? []).map((c) => (c.type === 'text' ? c.text ?? '' : '')).join('');
  };
}

function gemini(key: string): Complete {
  const model = process.env.GEMINI_MODEL || 'gemini-flash-latest';
  return async (system, prompt) => {
    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-goog-api-key': key },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: system }] },
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        generationConfig: { responseMimeType: 'application/json', temperature: 0.2 },
      }),
    });
    if (!res.ok) throw new ProviderError(`Gemini ${res.status}`, res.status);
    const data = (await res.json()) as { candidates?: { content?: { parts?: { text?: string }[] } }[] };
    return (data.candidates?.[0]?.content?.parts ?? []).map((p) => p.text ?? '').join('');
  };
}

export async function POST(req: Request) {
  const provider = process.env.ANTHROPIC_API_KEY
    ? { name: 'anthropic', complete: anthropic(process.env.ANTHROPIC_API_KEY) }
    : process.env.GEMINI_API_KEY
      ? { name: 'gemini', complete: gemini(process.env.GEMINI_API_KEY) }
      : null;
  if (!provider) return NextResponse.json({ error: '尚未設定 AI 分析' }, { status: 501 });

  const required = process.env.ANALYZE_ACCESS_CODE;
  if (required && req.headers.get('x-access-code') !== required) {
    return NextResponse.json({ error: '存取碼不正確' }, { status: 401 });
  }

  let body: { lyrics?: unknown; title?: unknown; artist?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: '格式錯誤' }, { status: 400 });
  }
  const lyrics = typeof body.lyrics === 'string' ? body.lyrics.trim() : '';
  const title = typeof body.title === 'string' ? body.title.slice(0, 100) : '';
  const artist = typeof body.artist === 'string' ? body.artist.slice(0, 100) : '';
  const lines = lyrics.split('\n').filter((l) => l.trim()).length;
  if (!lyrics) return NextResponse.json({ error: '請貼上歌詞' }, { status: 400 });
  if (lyrics.length > MAX_LYRICS_CHARS || lines > MAX_LINES) {
    return NextResponse.json({ error: `歌詞太長（上限 ${MAX_LINES} 句、${MAX_LYRICS_CHARS} 字）` }, { status: 413 });
  }

  try {
    const analyzer = new LlmAnalyzer(provider.complete, { words: bundled.words, grammar: bundled.grammar });
    const result = await analyzer.analyze({ lyrics, title, artist });
    return NextResponse.json({ result, provider: provider.name });
  } catch (e) {
    console.error('analyze failed', e);
    if (e instanceof ProviderError && e.status === 429) {
      return NextResponse.json({ error: 'AI 免費額度暫時用完了' }, { status: 429 });
    }
    return NextResponse.json({ error: 'AI 分析失敗' }, { status: 502 });
  }
}
