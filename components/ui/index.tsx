'use client';

import type { CSSProperties, ReactNode } from 'react';
import { DIFFICULTY_LABELS, LEVEL_KEYS, levelClass, levelLabel } from '@/lib/jlpt';
import { parseRuby } from '@/lib/ruby';
import type { Difficulty, LevelKey, Song, SongStats } from '@/lib/types';

export function Ruby({ text }: { text: string }) {
  return (
    <>
      {parseRuby(text).map((seg, i) =>
        seg.rt ? (
          <ruby key={i}>
            {seg.base}
            <rt>{seg.rt}</rt>
          </ruby>
        ) : (
          <span key={i}>{seg.base}</span>
        ),
      )}
    </>
  );
}

export function LevelBadge({ level, label }: { level: LevelKey; label?: string }) {
  return <span className={`badge ${levelClass(level)}`}>{label ?? levelLabel(level)}</span>;
}

export function DifficultyBadge({ value }: { value: Difficulty }) {
  return <span className="diff">{DIFFICULTY_LABELS[value]}</span>;
}

export function SongCover({ song, small }: { song: Song; small?: boolean }) {
  const style = { '--from': song.cover.from, '--to': song.cover.to } as CSSProperties;
  return (
    <div className={`cover${small ? ' small' : ''}`} style={style} aria-hidden="true">
      <span>{song.cover.glyph}</span>
    </div>
  );
}

/** Stacked bar of unique words per JLPT level. */
export function DistributionBar({ stats }: { stats: SongStats }) {
  const total = LEVEL_KEYS.reduce((a, k) => a + stats.distribution[k], 0) || 1;
  const summary = LEVEL_KEYS.filter((k) => stats.distribution[k])
    .map((k) => `${levelLabel(k)} ${Math.round((stats.distribution[k] / total) * 100)}%`)
    .join('、');
  return (
    <div className="dist" role="img" aria-label={`單字等級分布：${summary}`} title={summary}>
      {LEVEL_KEYS.map((k) =>
        stats.distribution[k] ? (
          <i key={k} className={levelClass(k)} style={{ width: `${(stats.distribution[k] / total) * 100}%` }} />
        ) : null,
      )}
    </div>
  );
}

export function DistributionLabels({ stats }: { stats: SongStats }) {
  const total = LEVEL_KEYS.reduce((a, k) => a + stats.distribution[k], 0) || 1;
  return (
    <div className="dlab">
      {LEVEL_KEYS.filter((k) => stats.distribution[k]).map((k) => (
        <span key={k} className={levelClass(k)}>
          <b>{levelLabel(k)}</b> {stats.distribution[k]}（{Math.round((stats.distribution[k] / total) * 100)}%）
        </span>
      ))}
    </div>
  );
}

export function Legend() {
  return (
    <div className="legend">
      {LEVEL_KEYS.map((k) => (
        <span key={k} className={levelClass(k)}>
          <i />
          {levelLabel(k)}
        </span>
      ))}
      <span>
        <i className="gram" />
        文法
      </span>
    </div>
  );
}

export function Segmented<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label?: string;
  value: T;
  options: { value: T; label: ReactNode }[];
  onChange: (v: T) => void;
}) {
  return (
    <div className="tg">
      {label && <span>{label}</span>}
      <div className="seg" role="group" aria-label={label}>
        {options.map((o) => (
          <button key={o.value} type="button" aria-pressed={value === o.value} onClick={() => onChange(o.value)}>
            {o.label}
          </button>
        ))}
      </div>
    </div>
  );
}

const HEART = 'M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z';
const STAR = 'M12 3l2.7 5.6 6.1.8-4.5 4.2 1.1 6.1L12 16.8 6.6 19.7l1.1-6.1L3.2 9.4l6.1-.8z';

export function FavIcon({ shape }: { shape: 'heart' | 'star' }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d={shape === 'heart' ? HEART : STAR} />
    </svg>
  );
}
