'use client';

import type { IpadicToken } from './morph';

/**
 * kuromoji.js in a Web Worker. Building its dictionary (about 12 MB, unzipped in JavaScript)
 * takes several seconds of solid work; on the page's own thread that froze the tab and made
 * the browser offer to close it. In a worker the page stays responsive.
 * The script and dictionary load from jsDelivr once and are then cached by the browser.
 */
const VERSION = '0.1.2';
const BASE = `https://cdn.jsdelivr.net/npm/kuromoji@${VERSION}`;

const WORKER_SOURCE = `
self.window = self;
let tokenizer = null;
let building = null;
function build() {
  if (!building) building = new Promise((resolve, reject) => {
    try { importScripts('${BASE}/build/kuromoji.js'); } catch (e) { reject(e); return; }
    self.kuromoji.builder({ dicPath: '${BASE}/dict/' }).build((err, t) => err ? reject(err) : resolve(t));
  });
  return building;
}
self.onmessage = async (e) => {
  const { id, texts } = e.data;
  try {
    tokenizer = tokenizer || await build();
    const result = texts.map((s) => tokenizer.tokenize(s).map((t) => ({
      surface_form: t.surface_form, pos: t.pos, pos_detail_1: t.pos_detail_1, basic_form: t.basic_form, reading: t.reading,
    })));
    self.postMessage({ id, result });
  } catch (err) {
    self.postMessage({ id, error: String(err && err.message || err) });
  }
};`;

export type TokenizeMany = (texts: string[]) => Promise<IpadicToken[][]>;

let worker: Worker | null = null;
let nextId = 0;
const pending = new Map<number, { resolve: (r: IpadicToken[][]) => void; reject: (e: Error) => void }>();
const FAIL = '日文分析工具載入失敗，請確認網路後再試';

function getWorker(): Worker {
  if (worker) return worker;
  const url = URL.createObjectURL(new Blob([WORKER_SOURCE], { type: 'text/javascript' }));
  const w = new Worker(url);
  w.onmessage = (e: MessageEvent<{ id: number; result?: IpadicToken[][]; error?: string }>) => {
    const p = pending.get(e.data.id);
    if (!p) return;
    pending.delete(e.data.id);
    if (e.data.result) p.resolve(e.data.result);
    else p.reject(new Error(FAIL));
  };
  w.onerror = () => {
    for (const p of pending.values()) p.reject(new Error(FAIL));
    pending.clear();
    w.terminate();
    worker = null;
  };
  worker = w;
  return w;
}

/** Tokenizes many strings in one round trip. Rejects after `timeoutMs` so the page can fall back. */
export const tokenizeMany: TokenizeMany = (texts, timeoutMs = 90_000) =>
  new Promise((resolve, reject) => {
    if (!texts.length) return resolve([]);
    const id = ++nextId;
    const timer = setTimeout(() => {
      pending.delete(id);
      reject(new Error('日文分析工具載入逾時，請稍後再試'));
    }, timeoutMs);
    pending.set(id, {
      resolve: (r) => {
        clearTimeout(timer);
        resolve(r);
      },
      reject: (e) => {
        clearTimeout(timer);
        reject(e);
      },
    });
    getWorker().postMessage({ id, texts });
  });
