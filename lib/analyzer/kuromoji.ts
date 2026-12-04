'use client';

import type { IpadicToken, Tokenize } from './morph';

/**
 * Loads kuromoji.js and its IPADIC dictionary (about 12 MB, cached by the browser after the
 * first time) from the jsDelivr CDN, only when the learner first analyses lyrics without AI.
 * Nothing is sent to a server: tokenizing runs in the page.
 */
const VERSION = '0.1.2';
const SCRIPT = `https://cdn.jsdelivr.net/npm/kuromoji@${VERSION}/build/kuromoji.js`;
const DICT = `https://cdn.jsdelivr.net/npm/kuromoji@${VERSION}/dict/`;

interface KuromojiGlobal {
  builder(opts: { dicPath: string }): { build(cb: (err: Error | null, t: { tokenize(s: string): IpadicToken[] }) => void): void };
}
declare global {
  interface Window {
    kuromoji?: KuromojiGlobal;
  }
}

let ready: Promise<Tokenize> | null = null;

export function loadTokenizer(): Promise<Tokenize> {
  ready ??= new Promise<Tokenize>((resolve, reject) => {
    const build = () =>
      window.kuromoji!.builder({ dicPath: DICT }).build((err, t) => {
        if (err || !t) {
          ready = null;
          reject(new Error('日文分析工具載入失敗，請確認網路後再試'));
        } else resolve((s) => t.tokenize(s));
      });
    if (window.kuromoji) return build();
    const s = document.createElement('script');
    s.src = SCRIPT;
    s.async = true;
    s.onload = build;
    s.onerror = () => {
      ready = null;
      reject(new Error('日文分析工具載入失敗，請確認網路後再試'));
    };
    document.head.appendChild(s);
  });
  return ready;
}
