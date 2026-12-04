'use client';

import type { RefObject } from 'react';
import type { PlayerControls } from './useYouTubePlayer';

/** The 16:9 frame the YouTube player mounts into, with its loading and error states. */
export function VideoFrame({
  mount,
  controls,
  videoId,
  className = '',
}: {
  mount: RefObject<HTMLDivElement | null>;
  controls: PlayerControls;
  videoId: string;
  className?: string;
}) {
  return (
    <div className={`video ${className}`}>
      <div className="video-frame" ref={mount} />
      {controls.status === 'loading' && <div className="video-note">載入影片中…</div>}
      {controls.status === 'error' && (
        <div className="video-note">
          {controls.error}
          <a href={`https://www.youtube.com/watch?v=${videoId}`} target="_blank" rel="noreferrer">
            到 YouTube 觀看
          </a>
        </div>
      )}
    </div>
  );
}
