'use client';

import { useState } from 'react';
import { loadTokenizer } from '@/lib/analyzer/kuromoji';
import { newSongSlug } from '@/lib/analyzer/llm';
import { morphAnalyze } from '@/lib/analyzer/morph';
import { normalizeAnalysis, reconcileWithLibrary } from '@/lib/analyzer/normalize';
import { PlainAnalyzer } from '@/lib/analyzer/plain';
import type { AnalysisResult } from '@/lib/analyzer/types';
import { MAX_LINES, MAX_LYRICS_CHARS } from '@/lib/analyzer/limits';
import { useContent } from '../providers/ContentProvider';
import { SongEditor } from './SongEditor';

type Step = { kind: 'input' } | { kind: 'busy'; label: string } | { kind: 'edit'; result: AnalysisResult; ai: boolean };

/**
 * Paste lyrics (or open a .txt file), let the AI annotate them, review, and save.
 * Without an AI key on the server the lyrics are still saved, unannotated, for manual editing.
 */
export function UploadView() {
  const { catalog, library } = useContent();
  const [title, setTitle] = useState('');
  const [artist, setArtist] = useState('');
  const [lyrics, setLyrics] = useState('');
  const [code, setCode] = useState('');
  const [needCode, setNeedCode] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [step, setStep] = useState<Step>({ kind: 'input' });

  const lineCount = lyrics.split('\n').filter((l) => l.trim()).length;
  const tooLong = lyrics.length > MAX_LYRICS_CHARS || lineCount > MAX_LINES;

  const readFile = async (file: File | undefined) => {
    if (!file) return;
    if (file.size > 200_000) return setError('檔案太大，請只放歌詞');
    const text = await file.text();
    setLyrics(text.trim());
    if (!title) setTitle(file.name.replace(/\.txt$/i, ''));
  };

  const dict = { words: catalog.words, grammar: catalog.grammar };
  const meta = () => ({ slug: newSongSlug(), title: title.trim() || '未命名歌曲', artist: artist.trim() });

  /** Free analysis in the browser: readings, word boundaries, common grammar; no translation. */
  const analyzeInBrowser = async (reason?: string) => {
    setStep({ kind: 'busy', label: '載入日文分析工具（第一次約需 5–20 秒）…' });
    try {
      const tokenize = await loadTokenizer();
      const r = normalizeAnalysis(morphAnalyze(lyrics, tokenize), lyrics, meta(), dict);
      const warnings = [
        ...(reason ? [reason] : []),
        '已自動標上假名、分詞與常見文法。中文翻譯和新單字的意思請自己補上；字典裡已有的單字會帶出意思與 JLPT 等級。',
        '歌詞特有的讀音（例如「運命」唱作「さだめ」）無法自動判斷，請對照歌曲修改。',
      ];
      setStep({ kind: 'edit', result: reconcileWithLibrary({ ...r, warnings }, library.words), ai: false });
    } catch (e) {
      const result = await new PlainAnalyzer(dict).analyze({ lyrics, title, artist });
      setStep({ kind: 'edit', result: { ...result, warnings: [e instanceof Error ? e.message : '分析工具載入失敗', ...result.warnings] }, ai: false });
    }
  };

  const analyze = async () => {
    setError(null);
    setStep({ kind: 'busy', label: 'AI 分析中，約需 20–60 秒…' });
    let res: Response;
    try {
      res = await fetch('/api/analyze', {
        method: 'POST',
        headers: { 'content-type': 'application/json', ...(code ? { 'x-access-code': code } : {}) },
        body: JSON.stringify({ lyrics, title, artist }),
      });
    } catch {
      return analyzeInBrowser('連不上 AI 分析，已改用瀏覽器內的免費分析。');
    }
    const body = (await res.json().catch(() => ({}))) as { result?: AnalysisResult; error?: string };
    if (res.ok && body.result) {
      return setStep({ kind: 'edit', result: reconcileWithLibrary(body.result, library.words), ai: true });
    }
    if (res.status === 401) {
      setNeedCode(true);
      setStep({ kind: 'input' });
      return setError(body.error ?? '請輸入存取碼');
    }
    if (res.status === 501) return analyzeInBrowser();
    if (res.status === 429 || res.status >= 500) {
      return analyzeInBrowser(`${body.error ?? 'AI 分析暫時無法使用'}，已改用瀏覽器內的免費分析。`);
    }
    setStep({ kind: 'input' });
    setError(body.error ?? `分析失敗（${res.status}）`);
  };

  if (step.kind === 'edit') {
    return (
      <>
        <section className="band" style={{ paddingBottom: 0 }}>
          <div className="wrap">
            <button type="button" className="back" onClick={() => setStep({ kind: 'input' })}>
              ← 回到貼上歌詞
            </button>
            <h1 className="page-title">{step.ai ? '檢查 AI 分析結果' : '整理歌詞'}</h1>
            <p className="mute">
              {step.ai
                ? 'AI 標註可能有錯，尤其是歌詞特有的讀音。請看過每一句，有問題就點「編輯」修改。'
                : '已在你的瀏覽器裡自動分析（免費、不經過伺服器）。請補上翻譯，並檢查讀音和單字。'}
            </p>
          </div>
        </section>
        <SongEditor initial={step.result.song} initialWords={step.result.newWords} initialGrammar={step.result.newGrammar} warnings={step.result.warnings} />
      </>
    );
  }

  return (
    <section className="band">
      <div className="wrap upload">
        <h1 className="page-title">上傳歌詞</h1>
        <p className="mute">
          貼上日文歌詞，AI 會分句、標假名、翻譯成繁體中文，並標出 JLPT 單字與文法。沒有設定 AI 時，會改用瀏覽器內的免費分析（自動標假名、分詞與常見文法，翻譯要自己補）。結果只存在你的瀏覽器。
        </p>
        <div className="ed-meta">
          <label>
            歌名
            <input className="search" lang="ja" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="例如：帰り道のメロディー" />
          </label>
          <label>
            歌手
            <input className="search" lang="ja" value={artist} onChange={(e) => setArtist(e.target.value)} />
          </label>
        </div>
        <label className="lyrics-input">
          歌詞（一行一句，空一行代表換段）
          <textarea lang="ja" rows={14} value={lyrics} onChange={(e) => setLyrics(e.target.value)} placeholder={'夕焼けの帰り道で 君の声を思い出す\n「また明日ね」って 笑ってたね'} />
        </label>
        <div className="row">
          <label className="chip file">
            開啟 TXT 檔
            <input type="file" accept=".txt,text/plain" onChange={(e) => void readFile(e.target.files?.[0])} />
          </label>
          <span className={`note${tooLong ? ' err' : ''}`}>
            {lineCount} 句 · {lyrics.length} 字{tooLong ? `（上限 ${MAX_LINES} 句、${MAX_LYRICS_CHARS} 字）` : ''}
          </span>
        </div>
        {needCode && (
          <label>
            存取碼
            <input className="search" value={code} onChange={(e) => setCode(e.target.value)} placeholder="向網站管理者索取" />
          </label>
        )}
        {error && <p className="err">{error}</p>}
        <div className="row">
          <button type="button" className="btn pri" disabled={!lyrics.trim() || tooLong || step.kind === 'busy'} onClick={analyze}>
            {step.kind === 'busy' ? step.label : '開始分析'}
          </button>
          <button type="button" className="btn" disabled={!lyrics.trim() || tooLong || step.kind === 'busy'} onClick={() => void analyzeInBrowser()}>
            不用 AI（免費、只標假名）
          </button>
        </div>
        <p className="note">請只上傳你有權使用的歌詞，例如自己創作的作品，或供個人學習使用的內容。</p>
      </div>
    </section>
  );
}
