'use client';

import { useRouter } from 'next/navigation';
import { useMemo, useState } from 'react';
import { songHref } from '@/lib/catalog';
import { validateSong } from '@/lib/content';
import { JLPT_LEVELS, levelClass, levelKey } from '@/lib/jlpt';
import { grammarToText, textToGrammar, textToTokens, tokensToText } from '@/lib/lineSyntax';
import { isText } from '@/lib/ruby';
import type { GrammarPoint, JlptLevel, Song, Word } from '@/lib/types';
import { useAppState } from '../providers/AppStateProvider';
import { useContent } from '../providers/ContentProvider';
import { Ruby } from '../ui';

/**
 * Review and fix an analysed song before saving it to the learner's library:
 * title and artist, each line (text with readings, translation, grammar),
 * and the dictionary entries the song added. Problems are listed live.
 */
export function SongEditor({
  initial,
  initialWords,
  initialGrammar,
  warnings = [],
}: {
  initial: Song;
  initialWords?: Record<string, Word>;
  initialGrammar?: Record<string, GrammarPoint>;
  warnings?: string[];
}) {
  const { catalog, library, saveSong } = useContent();
  const { toast } = useAppState();
  const router = useRouter();
  const [song, setSong] = useState<Song>(initial);
  // Words this song owns: the analyzer's new ones, or (when editing) the learner's entries it uses.
  const [words, setWords] = useState<Record<string, Word>>(
    () => initialWords ?? pick(library.words, usedWordIds(initial)),
  );
  const [grammar] = useState<Record<string, GrammarPoint>>(() => initialGrammar ?? pick(library.grammar, usedGrammarIds(initial)));
  const [editing, setEditing] = useState<number | null>(null);

  const dictWords = useMemo(() => ({ ...catalog.words, ...words }), [catalog.words, words]);
  const dictGrammar = useMemo(() => ({ ...catalog.grammar, ...grammar }), [catalog.grammar, grammar]);
  const errors = validateSong(song, dictWords, dictGrammar);
  const missing = [...new Set(song.lines.flatMap((l) => l.tokens.flatMap((t) => (isText(t) && t.w && !dictWords[t.w] ? [t.w] : []))))];

  const setLine = (i: number, patch: Partial<Song['lines'][number]>) =>
    setSong((s) => ({ ...s, lines: s.lines.map((l, j) => (j === i ? { ...l, ...patch } : l)) }));
  const setWord = (id: string, patch: Partial<Word>) => setWords((w) => ({ ...w, [id]: { ...w[id], ...patch } }));
  const addWord = (id: string) =>
    setWords((w) => ({ ...w, [id]: { id, lemma: '', reading: '', meaning: '', pos: '', jlpt: null, usage: '', examples: [] } }));

  const save = () => {
    const used = usedWordIds(song);
    saveSong(song, pick(words, used), pick(grammar, usedGrammarIds(song)));
    toast('已存到我的歌曲');
    router.push(songHref(song));
  };

  return (
    <section className="band" style={{ paddingTop: 12 }}>
      <div className="wrap editor">
        <div className="ed-meta">
          <label>
            歌名
            <input className="search" value={song.title} onChange={(e) => setSong({ ...song, title: e.target.value })} />
          </label>
          <label>
            歌手
            <input className="search" value={song.artist} onChange={(e) => setSong({ ...song, artist: e.target.value })} />
          </label>
        </div>

        {warnings.length > 0 && (
          <div className="alert">
            <b>分析提醒</b>
            <ul>
              {warnings.map((w) => (
                <li key={w}>{w}</li>
              ))}
            </ul>
          </div>
        )}

        <h2 className="ed-h">歌詞（{song.lines.length} 句）</h2>
        <p className="note">
          點「編輯」修改一句。格式：詞與詞用空格分開，<code>{'{漢字|かな}'}</code> 標假名，<code>:id</code> 連到單字，
          <code>_</code> 是歌詞中的空格；文法寫成 <code>id@起-迄</code>（詞的位置從 0 算）。
        </p>
        <ol className="ed-lines">
          {song.lines.map((l, i) => (
            <li key={i} className={editing === i ? 'on' : undefined}>
              <div className="ed-preview">
                <p className="ja" lang="ja">
                  {l.tokens.map((t, j) =>
                    isText(t) ? (
                      t.w && dictWords[t.w] ? (
                        <span key={j} className={`tk static ${levelClass(levelKey(dictWords[t.w].jlpt))}`}>
                          <Ruby text={t.r} />
                        </span>
                      ) : (
                        <span key={j} className="pl">
                          <Ruby text={t.r} />
                        </span>
                      )
                    ) : (
                      <span key={j} className="sp" />
                    ),
                  )}
                </p>
                <p className="zh">{l.zh || <span className="err">（缺少翻譯）</span>}</p>
              </div>
              <button type="button" className="chip" onClick={() => setEditing(editing === i ? null : i)}>
                {editing === i ? '完成' : '編輯'}
              </button>
              {editing === i && <LineFields line={l} onChange={(patch) => setLine(i, patch)} />}
            </li>
          ))}
        </ol>

        <h2 className="ed-h">這首歌新增的單字（{Object.keys(words).length}）</h2>
        {missing.length > 0 && (
          <p className="note">
            字典裡還沒有：
            {missing.map((id) => (
              <button key={id} type="button" className="chip" onClick={() => addWord(id)}>
                ＋ 新增 {id}
              </button>
            ))}
          </p>
        )}
        {Object.keys(words).length === 0 ? (
          <p className="note">沒有新單字，這首歌用到的都是字典裡已有的字。</p>
        ) : (
          <div className="ed-words">
            {Object.values(words).map((w) => (
              <div key={w.id} className="ed-word">
                <code>{w.id}</code>
                <input aria-label="原形" placeholder="原形" lang="ja" value={w.lemma} onChange={(e) => setWord(w.id, { lemma: e.target.value })} />
                <input aria-label="讀音" placeholder="讀音" lang="ja" value={w.reading} onChange={(e) => setWord(w.id, { reading: e.target.value })} />
                <input aria-label="意思" placeholder="中文意思" value={w.meaning} onChange={(e) => setWord(w.id, { meaning: e.target.value })} />
                <input aria-label="詞性" placeholder="詞性" value={w.pos} onChange={(e) => setWord(w.id, { pos: e.target.value })} />
                <select
                  aria-label="JLPT 等級"
                  value={w.jlpt ?? ''}
                  onChange={(e) => setWord(w.id, { jlpt: (e.target.value || null) as JlptLevel | null })}
                >
                  <option value="">未分級</option>
                  {JLPT_LEVELS.map((l) => (
                    <option key={l} value={l}>
                      {l}
                    </option>
                  ))}
                </select>
              </div>
            ))}
          </div>
        )}

        {errors.length > 0 && (
          <div className="alert err-box">
            <b>還有 {errors.length} 個問題，修正後才能儲存</b>
            <ul>
              {errors.slice(0, 8).map((e) => (
                <li key={e}>{e}</li>
              ))}
            </ul>
          </div>
        )}
        <div className="ed-actions">
          <button type="button" className="btn pri" disabled={errors.length > 0 || !song.title.trim()} onClick={save}>
            存到我的歌曲
          </button>
          <p className="note">只存在這個瀏覽器，其他人看不到。</p>
        </div>
      </div>
    </section>
  );
}

function LineFields({ line, onChange }: { line: Song['lines'][number]; onChange: (p: Partial<Song['lines'][number]>) => void }) {
  const [tokens, setTokens] = useState(() => tokensToText(line.tokens));
  const [gram, setGram] = useState(() => grammarToText(line.grammar));
  return (
    <div className="ed-fields">
      <label>
        歌詞與假名
        <textarea
          lang="ja"
          rows={2}
          value={tokens}
          onChange={(e) => {
            setTokens(e.target.value);
            onChange({ tokens: textToTokens(e.target.value) });
          }}
        />
      </label>
      <label>
        中文翻譯
        <input className="search" value={line.zh} onChange={(e) => onChange({ zh: e.target.value })} />
      </label>
      <label>
        文法
        <input
          className="search"
          value={gram}
          placeholder="例如 noni@1 mae_ni@3-4"
          onChange={(e) => {
            setGram(e.target.value);
            onChange({ grammar: textToGrammar(e.target.value) });
          }}
        />
      </label>
    </div>
  );
}

const usedWordIds = (song: Song) => new Set(song.lines.flatMap((l) => l.tokens.flatMap((t) => (isText(t) && t.w ? [t.w] : []))));
const usedGrammarIds = (song: Song) => new Set(song.lines.flatMap((l) => l.grammar.map((g) => g.id)));
function pick<T>(src: Record<string, T>, ids: Set<string>): Record<string, T> {
  return Object.fromEntries(Object.entries(src).filter(([id]) => ids.has(id)));
}
