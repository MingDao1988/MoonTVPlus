'use client';
import { useEffect, useState } from 'react';
export default function LxMusicPage() {
  const [src, setSrc] = useState('');
  useEffect(() => {
    setSrc(`${window.location.protocol}//${window.location.hostname}:8444/#view=discover`);
  }, []);
  return src ? (
    <iframe src={src} title='LX Music' allow='autoplay; encrypted-media'
      style={{ width: '100%', height: 'calc(100dvh - 4rem)', border: 0, display: 'block' }} />
  ) : null;
}
