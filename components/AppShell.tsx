'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';
import { JLPT_LEVELS } from '@/lib/jlpt';
import { useAppState } from './providers/AppStateProvider';

const ICONS = {
  home: 'M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z',
  songs: 'M9 18V5l11-2v13M6 21a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM17 19a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
  review: 'M4 6h12v14H4zM8 2h12v14',
  library: 'M6 3h12v18l-6-4-6 4z',
  me: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0',
};

/** Header links (tablet, desktop) and bottom-bar links (phone, five at most). */
const NAV = [
  { href: '/', label: '首頁', icon: ICONS.home, bottom: true },
  { href: '/songs', label: '歌曲', icon: ICONS.songs, bottom: true },
  { href: '/vocab', label: '單字本', icon: '', bottom: false },
  { href: '/review', label: '複習', icon: ICONS.review, bottom: true, also: ['/quiz'] },
  { href: '/library', label: '收藏', icon: ICONS.library, bottom: true },
  { href: '/me', label: '我的', icon: ICONS.me, bottom: true, also: ['/upload', '/my'] },
];

const under = (path: string, href: string) => path === href || path.startsWith(`${href}/`);
const isActive = (path: string, n: (typeof NAV)[number]) =>
  n.href === '/' ? path === '/' : under(path, n.href) || (n.also ?? []).some((h) => under(path, h));

/** Header navigation on tablet and desktop; a bottom bar on phones, hidden inside a song where the reading toolbar takes its place. */
export function AppShell({ children }: { children: ReactNode }) {
  const path = usePathname();
  const inSong = /^\/songs\/[^/]+/.test(path) || path.startsWith('/my/song');
  const { settings, updateSettings, toast } = useAppState();
  const cycleLevel = () => {
    const next = JLPT_LEVELS[(JLPT_LEVELS.indexOf(settings.level) + 1) % JLPT_LEVELS.length];
    updateSettings({ level: next });
    toast(`我的程度：${next}`);
  };

  return (
    <div className={`shell${inSong ? ' in-song' : ''}`}>
      <header className="top">
        <div className="wrap">
          <Link className="logo" href="/">
            <i>歌</i>J-Lyrics
          </Link>
          <nav className="nav" aria-label="主選單">
            {NAV.map((n) => (
              <Link key={n.href} href={n.href} aria-current={isActive(path, n) ? 'page' : undefined}>
                {n.label}
              </Link>
            ))}
          </nav>
          <button type="button" className="chip lvbtn" onClick={cycleLevel} title="點擊切換程度">
            我的程度 {settings.level}
          </button>
        </div>
      </header>
      <main>{children}</main>
      <footer className="footer">
        <div className="wrap">
          J-Lyrics · 示範歌曲：《春が来た》《ふるさと》為公有領域唱歌（高野辰之 作詞、岡野貞一 作曲）；《帰り道のメロディー》為原創示範歌詞。收藏、學習進度與上傳的歌詞只存在這個瀏覽器。影片透過 YouTube 官方播放器嵌入。
        </div>
      </footer>
      <nav className="bnav" aria-label="主選單">
        {NAV.filter((n) => n.bottom).map((n) => (
          <Link key={n.href} href={n.href} aria-current={isActive(path, n) ? 'page' : undefined}>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d={n.icon} />
            </svg>
            {n.label}
          </Link>
        ))}
      </nav>
    </div>
  );
}
