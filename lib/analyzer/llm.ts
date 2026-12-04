import { JLPT_LEVELS } from '../jlpt';
import { normalizeAnalysis, splitLyrics, type Dictionary, type RawAnalysis } from './normalize';
import type { AnalysisResult, AnalyzeInput, LyricsAnalyzer } from './types';

/** Sends one prompt to a language model and returns its text reply. */
export type Complete = (system: string, prompt: string) => Promise<string>;

export const SYSTEM_PROMPT = `你是日語教師，為以繁體中文為母語、程度 JLPT N5～N3 的學習者標註日文歌詞。
只回傳一個 JSON 物件，不要有其他文字或 Markdown。`;

/** Builds the analysis prompt. Existing grammar ids are listed so the model reuses them. */
export function buildPrompt(input: AnalyzeInput, dict: Dictionary): string {
  const lines = splitLyrics(input.lyrics);
  const grammarList = Object.values(dict.grammar)
    .map((g) => `${g.id}: ${g.name}`)
    .join('\n');
  return `請分析下列歌詞${input.title ? `《${input.title}》` : ''}${input.artist ? `（${input.artist}）` : ''}，逐句回傳。

輸出格式：
{
  "lines": [
    {
      "tokens": [ { "r": "{帰|かえ}り{道|みち}", "w": "kaerimichi" }, { "r": "で" }, { "sp": true } ],
      "zh": "繁體中文意譯",
      "grammar": [ { "id": "de_place", "from": 1, "to": 1 } ]
    }
  ],
  "words": { "kaerimichi": { "lemma": "帰り道", "reading": "かえりみち", "meaning": "回家的路", "pos": "名詞", "jlpt": "N3", "usage": "常見搭配", "examples": [ { "ja": "例句", "zh": "翻譯" } ], "note": "" } },
  "grammar": { "新文法id": { "name": "〜のに", "jlpt": "N4", "structure": "普通形＋のに", "explanation": "中文解釋", "usage": "使用情境", "examples": [ { "ja": "", "zh": "" } ], "similar": "相似文法比較", "classical": false, "colloquial": false } }
}

規則：
1. lines 與原文逐句一一對應，共 ${lines.length} 句，順序不變。
2. tokens 依序串起來（去掉 {…|…} 標記與空格）必須和原文那一句完全相同。不可改寫任何平假名、片假名或漢字，不可補字或刪字。
3. 原文中的空格用 { "sp": true } 表示。
4. 假名只標在漢字上，格式 {漢字|かな}，例如 {思|おも}い{出|だ}す。讀音以「歌詞實際唱法」為準；若與字典讀音不同（當て字），在 token 加 "ateji": true，並在單字 note 說明兩種讀音。
5. 名詞、動詞、形容詞、副詞等實詞加 "w" 指向 words 的 id（英文小寫、底線）。助詞、助動詞、標點不加 "w"。words 的 lemma 用辭書形，reading 用字典讀音。
6. jlpt 只能是 ${JLPT_LEVELS.join('、')} 或 null（不在 JLPT 範圍）。
7. 文法的 from/to 是該句 tokens 的索引（從 0 開始，含頭含尾），同一句的範圍不可重疊。下列文法已存在，符合時直接使用這些 id，不要在 grammar 重複定義：
${grammarList}
   其他文法才在 grammar 中新增。文語文法 "classical": true；口語縮約（〜てる、〜ちゃう）"colloquial": true。
8. zh 是自然的繁體中文意譯，不要逐字直譯。meaning、explanation 等說明也用繁體中文。

歌詞：
${lines.map((l, i) => `${i + 1}. ${l.text}`).join('\n')}`;
}

/** Pulls the JSON object out of a model reply, tolerating code fences or stray text around it. */
export function extractJson(text: string): RawAnalysis {
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/);
  const body = fenced ? fenced[1] : text;
  const start = body.indexOf('{');
  const end = body.lastIndexOf('}');
  if (start < 0 || end < start) throw new Error('模型沒有回傳 JSON');
  return JSON.parse(body.slice(start, end + 1)) as RawAnalysis;
}

/** Tokenizes, reads, translates and levels lyrics with a language model, then checks every field. */
export class LlmAnalyzer implements LyricsAnalyzer {
  readonly name = 'llm';
  constructor(
    private readonly complete: Complete,
    private readonly dict: Dictionary,
  ) {}

  async analyze(input: AnalyzeInput): Promise<AnalysisResult> {
    const reply = await this.complete(SYSTEM_PROMPT, buildPrompt(input, this.dict));
    const raw = extractJson(reply);
    return normalizeAnalysis(
      raw,
      input.lyrics,
      { slug: newSongSlug(), title: input.title?.trim() || '未命名歌曲', artist: input.artist?.trim() ?? '' },
      this.dict,
    );
  }
}

export const newSongSlug = () => `my-${Date.now().toString(36)}${Math.floor(Math.random() * 1296).toString(36)}`;
