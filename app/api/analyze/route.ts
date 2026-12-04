import { NextResponse } from 'next/server';
import { LlmAnalyzer, type Complete } from '@/lib/analyzer/llm';
import { MAX_LINES, MAX_LYRICS_CHARS } from '@/lib/analyzer/limits';
import { bundled } from '@/lib/content';

/**
 * POST /api/analyze  { lyrics, title?, artist? }  →  { result: AnalysisResult }
 *
 * Environment:
 *   ANTHROPIC_API_KEY      required for AI analysis; without it the route answers 501 and the
 *                          page falls back to saving the lyrics unannotated
 *   ANTHROPIC_MODEL        optional, defaults to claude-sonnet-5-5
 *   ANALYZE_ACCESS_CODE    optional; when set, callers must send it in the x-access-code header,
 *                          so strangers cannot spend the API budget of a public deployment
 */
export const runtime = 'nodejs';
export const maxDuration = 60;

const MODEL = process.env.ANTHROPIC_MODEL || 'claude-sonnet-5-5';

export async function POST(req: Request) {
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) return NextResponse.json({ error: '尚未設定 AI 分析' }, { status: 501 });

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

  const complete: Complete = async (system, prompt) => {
    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': '2023-06-01' },
      body: JSON.stringify({ model: MODEL, max_tokens: 16000, system, messages: [{ role: 'user', content: prompt }] }),
    });
    if (!res.ok) throw new Error(`AI 服務回應 ${res.status}`);
    const data = (await res.json()) as { content?: { type: string; text?: string }[] };
    return (data.content ?? []).map((c) => (c.type === 'text' ? c.text ?? '' : '')).join('');
  };

  try {
    const result = await new LlmAnalyzer(complete, { words: bundled.words, grammar: bundled.grammar }).analyze({ lyrics, title, artist });
    return NextResponse.json({ result });
  } catch (e) {
    console.error('analyze failed', e);
    return NextResponse.json({ error: 'AI 分析失敗，請稍後再試，或選「不用 AI，自己標註」' }, { status: 502 });
  }
}
