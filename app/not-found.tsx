import Link from 'next/link';

export default function NotFound() {
  return (
    <section className="band">
      <div className="wrap empty">
        <h1 style={{ fontSize: 24, marginBottom: 8 }}>找不到這個頁面</h1>
        <p>
          可能是歌曲還沒上架。<Link href="/songs">回到歌曲列表</Link>
        </p>
      </div>
    </section>
  );
}
