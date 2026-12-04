/** Extracts the 11-character video id from any common YouTube link, or a bare id. */
export function parseYouTubeId(input: string): string | null {
  const s = input.trim();
  if (/^[A-Za-z0-9_-]{11}$/.test(s)) return s;
  let url: URL;
  try {
    url = new URL(s.startsWith('http') ? s : `https://${s}`);
  } catch {
    return null;
  }
  const host = url.hostname.replace(/^www\.|^m\.|^music\./, '');
  let id: string | null = null;
  if (host === 'youtu.be') id = url.pathname.slice(1).split('/')[0];
  else if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
    if (url.pathname === '/watch') id = url.searchParams.get('v');
    else {
      const m = url.pathname.match(/^\/(?:embed|shorts|live|v)\/([^/?]+)/);
      id = m ? m[1] : null;
    }
  }
  return id && /^[A-Za-z0-9_-]{11}$/.test(id) ? id : null;
}

/** Index of the line being sung at `timeMs`, or -1 before the first synced line. */
export function currentLine(starts: (number | null)[], offsetMs: number, timeMs: number): number {
  let found = -1;
  for (let i = 0; i < starts.length; i++) {
    const s = starts[i];
    if (s === null) continue;
    if (s + offsetMs <= timeMs) found = i;
    else break;
  }
  return found;
}

/** Where line `i` ends: the next synced start, or undefined for the last line. */
export function lineEnd(starts: (number | null)[], i: number): number | undefined {
  for (let j = i + 1; j < starts.length; j++) if (starts[j] !== null) return starts[j] as number;
  return undefined;
}

export const formatTime = (ms: number | null) => {
  if (ms === null) return '--:--.-';
  const t = Math.max(0, ms) / 1000;
  const m = Math.floor(t / 60);
  const s = t - m * 60;
  return `${String(m).padStart(2, '0')}:${s.toFixed(1).padStart(4, '0')}`;
};
