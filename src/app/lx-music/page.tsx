'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
export default function LxMusicPage() {
  const [src, setSrc] = useState('');
  useEffect(() => {
    setSrc(`${window.location.protocol}//${window.location.hostname}:8444/#view=discover`);
  }, []);
  return (
    <div style={{ position: 'relative' }}>
      <Link href='/' style={{
        position: 'fixed', left: 12, bottom: 256, zIndex: 9999,
        background: '#16a34a', color: '#fff', padding: '8px 14px',
        borderRadius: 999, fontSize: 14, boxShadow: '0 4px 14px rgba(0,0,0,.25)',
      }}>← MoonTV首页</Link>
      {src ? (
        <iframe src={src} title='LX Music' allow='autoplay; encrypted-media'
          style={{ width: '100%', height: 'calc(100dvh - 4rem)', border: 0, display: 'block' }} />
      ) : null}
    </div>
  );
}
