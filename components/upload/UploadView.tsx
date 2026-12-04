'use client';

import { useState } from 'react';
import { reconcileWithLibrary } from '@/lib/analyzer/normalize';
import { PlainAnalyzer } from '@/lib/analyzer/plain';
import type { AnalysisResult } from '@/lib/analyzer/types';
import { MAX_LINES, MAX_LYRICS_CHARS } from '@/lib/analyzer/limits';
import { useContent } from '../providers/ContentProvider';
import { SongEditor } from './SongEditor';

type Step = { kind: 'input' } | { kind: 'busy' } | { kind: 'edit'; result: AnalysisResult; ai: boolean };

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

  const analyze = async () => {
    setError(null);
    setStep({ kind: 'busy' });
    try {
      const res = await fetch('/api/analyze', {
        method: 'POST',
        headers: { 'content-type': 'application/json', ...(code ? { 'x-access-code': code } : {}) },
        body: JSON.stringify({ lyrics, title, artist }),
      });
      if (res.status === 501) {
        const result = await new PlainAnalyzer({ words: catalog.words, grammar: catalog.grammar }).analyze({ lyrics, title, artist });
        return setStep({ kind: 'edit', result, ai: false });
      }
      const body = (await res.json().catch(() => ({}))) as { result?: AnalysisResult; error?: string };
      if (res.status === 401) {
        setNeedCode(true);
        setStep({ kind: 'input' });
        return setError(body.error ?? '請輸入存取碼');
      }
      if (!res.ok || !body.result) throw new Error(body.error ?? `分析失敗（${res.status}）`);
      setStep({ kind: 'edit', result: reconcileWithLibrary(body.result, library.words), ai: true });
    } catch (e) {
      setStep({ kind: 'input' });
      setError(e instanceof Error ? e.message : '分析失敗，請稍後再試');
    }
  };

  const skipAi = async () => {
    const result = await new PlainAnalyzer({ words: catalog.words, grammar: catalog.grammar }).analyze({ lyrics, title, artist });
    setStep({ kind: 'edit', result, ai: false });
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
                : '這個網站還沒設定 AI 分析，歌詞先以原文保存；你可以逐句加上假名、單字和翻譯。'}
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
        <p className="mute">貼上日文歌詞，AI 會分句、標假名、翻譯成繁體中文，並標出 JLPT 單字與文法。結果只存在你的瀏覽器。</p>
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
            {step.kind === 'busy' ? 'AI 分析中，約需 20–60 秒…' : '開始分析'}
          </button>
          <button type="button" className="btn" disabled={!lyrics.trim() || tooLong || step.kind === 'busy'} onClick={skipAi}>
            不用 AI，自己標註
          </button>
        </div>
        <p className="note">請只上傳你有權使用的歌詞，例如自己創作的作品，或供個人學習使用的內容。</p>
      </div>
    </section>
  );
}
