'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

/* Minimal typing of the YouTube IFrame Player API we use. */
interface YTPlayer {
  getCurrentTime(): number;
  getDuration(): number;
  seekTo(seconds: number, allowSeekAhead: boolean): void;
  playVideo(): void;
  pauseVideo(): void;
  destroy(): void;
}
interface YTNamespace {
  Player: new (
    el: HTMLElement,
    opts: {
      videoId: string;
      width?: string | number;
      height?: string | number;
      playerVars?: Record<string, number | string>;
      events?: {
        onReady?: () => void;
        onStateChange?: (e: { data: number }) => void;
        onError?: (e: { data: number }) => void;
      };
    },
  ) => YTPlayer;
}
declare global {
  interface Window {
    YT?: YTNamespace;
    onYouTubeIframeAPIReady?: () => void;
  }
}

let api: Promise<YTNamespace> | null = null;

/** Loads https://www.youtube.com/iframe_api once per page. */
function loadApi(): Promise<YTNamespace> {
  if (window.YT?.Player) return Promise.resolve(window.YT);
  api ??= new Promise((resolve, reject) => {
    const prev = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      prev?.();
      if (window.YT) resolve(window.YT);
    };
    const s = document.createElement('script');
    s.src = 'https://www.youtube.com/iframe_api';
    s.async = true;
    s.onerror = () => {
      api = null;
      reject(new Error('YouTube 播放器載入失敗'));
    };
    document.head.appendChild(s);
  });
  return api;
}

export type PlayerStatus = 'loading' | 'ready' | 'error';

export interface PlayerControls {
  status: PlayerStatus;
  /** Message for the learner when the video cannot play here. */
  error: string | null;
  playing: boolean;
  /** Playback position in ms, refreshed about five times a second while playing. */
  timeMs: number;
  /** Reads the position right now (for stamping a line start). */
  now: () => number;
  seek: (ms: number, play?: boolean) => void;
  play: () => void;
  pause: () => void;
}

const ERRORS: Record<number, string> = {
  2: '影片網址不正確',
  5: '這部影片無法在瀏覽器中播放',
  100: '影片不存在或已被設為私人',
  101: '影片擁有者不允許在其他網站播放',
  150: '影片擁有者不允許在其他網站播放',
};

/**
 * Embeds a YouTube video with the official IFrame player (never downloads it)
 * and reports the playback time so lyrics can follow along.
 * `playsinline` keeps the video in the page on phones so the lyrics stay visible.
 */
export function useYouTubePlayer(videoId: string | null) {
  const mount = useRef<HTMLDivElement | null>(null);
  const player = useRef<YTPlayer | null>(null);
  const [status, setStatus] = useState<PlayerStatus>('loading');
  const [error, setError] = useState<string | null>(null);
  const [playing, setPlaying] = useState(false);
  const [timeMs, setTimeMs] = useState(0);

  useEffect(() => {
    const host = mount.current;
    if (!videoId || !host) return;
    let alive = true;
    setStatus('loading');
    setError(null);
    const el = document.createElement('div');
    host.appendChild(el);
    loadApi()
      .then((YT) => {
        if (!alive) return;
        player.current = new YT.Player(el, {
          videoId,
          width: '100%',
          height: '100%',
          playerVars: { playsinline: 1, rel: 0, enablejsapi: 1, origin: window.location.origin },
          events: {
            onReady: () => alive && setStatus('ready'),
            onStateChange: (e) => alive && setPlaying(e.data === 1),
            onError: (e) => {
              if (!alive) return;
              setStatus('error');
              setError(ERRORS[e.data] ?? '影片無法播放');
            },
          },
        });
      })
      .catch((e: Error) => {
        if (!alive) return;
        setStatus('error');
        setError(e.message);
      });
    return () => {
      alive = false;
      try {
        player.current?.destroy();
      } catch {
        /* already gone */
      }
      player.current = null;
      host.innerHTML = '';
      setPlaying(false);
      setTimeMs(0);
    };
  }, [videoId]);

  useEffect(() => {
    if (!playing) return;
    const id = window.setInterval(() => {
      const t = player.current?.getCurrentTime();
      if (typeof t === 'number') setTimeMs(Math.round(t * 1000));
    }, 200);
    return () => window.clearInterval(id);
  }, [playing]);

  const now = useCallback(() => Math.round((player.current?.getCurrentTime() ?? 0) * 1000), []);
  const seek = useCallback((ms: number, play = true) => {
    const p = player.current;
    if (!p) return;
    p.seekTo(Math.max(0, ms) / 1000, true);
    setTimeMs(Math.max(0, ms));
    if (play) p.playVideo();
  }, []);
  const play = useCallback(() => player.current?.playVideo(), []);
  const pause = useCallback(() => player.current?.pauseVideo(), []);

  const controls: PlayerControls = { status, error, playing, timeMs, now, seek, play, pause };
  return { mount, controls };
}
