'use client';

import { useState } from 'react';
import { JLPT_LEVELS } from '@/lib/jlpt';
import { buildQuiz, type Question, type QuestionKind } from '@/lib/quiz';
import { dueNow } from '@/lib/srs';
import type { JlptLevel } from '@/lib/types';
import { useAppState } from '../providers/AppStateProvider';
import { useCatalog } from '../providers/ContentProvider';
import { Segmented } from '../ui';
import { PracticeTabs } from './ReviewView';

type Phase = { kind: 'setup' } | { kind: 'run'; qs: Question[]; i: number; picked: number | null; wrong: string[] } | { kind: 'end'; qs: Question[]; wrong: string[] };

/** Ten-question multiple choice on the songs' words: meaning or reading. Misses go to the review queue. */
export function QuizView() {
  const catalog = useCatalog();
  const { updateProgress, toast } = useAppState();
  const [song, setSong] = useState('');
  const [levels, setLevels] = useState<JlptLevel[]>([]);
  const [kind, setKind] = useState<QuestionKind | 'mixed'>('mixed');
  const [phase, setPhase] = useState<Phase>({ kind: 'setup' });

  const start = () => {
    const qs = buildQuiz(catalog, { songSlug: song || undefined, levels, kind, count: 10, seed: Date.now() });
    if (!qs.length) return toast('符合條件的單字不夠出題，換個範圍試試');
    setPhase({ kind: 'run', qs, i: 0, picked: null, wrong: [] });
  };

  return (
    <section className="band">
      <div className="wrap review">
        <PracticeTabs current="quiz" />
        {phase.kind === 'setup' && (
          <div className="quiz-setup">
            <label>
              範圍
              <select value={song} onChange={(e) => setSong(e.target.value)}>
                <option value="">全部歌曲</option>
                {catalog.songs.map((s) => (
                  <option key={s.slug} value={s.slug}>
                    {s.title}
                  </option>
                ))}
              </select>
            </label>
            <div className="tg">
              <span>等級</span>
              <div className="fl">
                {JLPT_LEVELS.map((l) => (
                  <button
                    key={l}
                    type="button"
                    className="chip"
                    aria-pressed={levels.includes(l)}
                    onClick={() => setLevels((v) => (v.includes(l) ? v.filter((x) => x !== l) : [...v, l]))}
                  >
                    {l}
                  </button>
                ))}
              </div>
            </div>
            <Segmented
              label="題型"
              value={kind}
              onChange={setKind}
              options={[
                { value: 'mixed', label: '混合' },
                { value: 'meaning', label: '選意思' },
                { value: 'reading', label: '選讀音' },
              ]}
            />
            <button type="button" className="btn pri" onClick={start}>
              開始測驗（10 題）
            </button>
          </div>
        )}

        {phase.kind === 'run' && (() => {
          const q = phase.qs[phase.i];
          const answered = phase.picked !== null;
          const next = () => {
            if (phase.i + 1 >= phase.qs.length) setPhase({ kind: 'end', qs: phase.qs, wrong: phase.wrong });
            else setPhase({ ...phase, i: phase.i + 1, picked: null });
          };
          return (
            <div className="quiz">
              <p className="note">
                第 {phase.i + 1} / {phase.qs.length} 題
              </p>
              <p className="qprompt" lang="ja">
                {q.prompt}
              </p>
              {q.context && <p className="mute">出自歌詞：{q.context}</p>}
              <div className="qopts">
                {q.options.map((o, j) => {
                  const state = !answered ? '' : j === q.answer ? ' right' : j === phase.picked ? ' wrong' : '';
                  return (
                    <button
                      key={o}
                      type="button"
                      className={`qopt${state}`}
                      lang={q.kind === 'reading' ? 'ja' : undefined}
                      disabled={answered}
                      onClick={() => {
                        const wrong = j === q.answer ? phase.wrong : [...phase.wrong, q.wordId];
                        if (j !== q.answer) updateProgress((s) => dueNow(s, `w:${q.wordId}`));
                        setPhase({ ...phase, picked: j, wrong });
                      }}
                    >
                      {o}
                    </button>
                  );
                })}
              </div>
              {answered && (
                <div className="row">
                  <span className={phase.picked === q.answer ? 'ok-text' : 'err'}>{phase.picked === q.answer ? '答對了！' : `正確答案：${q.options[q.answer]}`}</span>
                  <button type="button" className="btn pri" onClick={next}>
                    {phase.i + 1 >= phase.qs.length ? '看結果' : '下一題'}
                  </button>
                </div>
              )}
            </div>
          );
        })()}

        {phase.kind === 'end' && (
          <div className="done-box">
            <h2>
              答對 {phase.qs.length - phase.wrong.length} / {phase.qs.length} 題
            </h2>
            {phase.wrong.length > 0 && (
              <>
                <p>答錯的單字已排進複習：</p>
                <ul className="wrong-list" lang="ja">
                  {phase.wrong.map((id) => (
                    <li key={id}>
                      <b>{catalog.words[id].lemma}</b>（{catalog.words[id].reading}）{catalog.words[id].meaning}
                    </li>
                  ))}
                </ul>
              </>
            )}
            <div className="row">
              <button type="button" className="btn pri" onClick={start}>
                再測一次
              </button>
              <button type="button" className="btn" onClick={() => setPhase({ kind: 'setup' })}>
                換範圍
              </button>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
