/**
 * 外部播放器跳转。
 *
 * Android 上不能拼 `vlc://https://...`：VLC 会把后面的 https 当成主机名，
 * 打开后报「多个媒体无法播放」。Android 必须用 intent URI，把真实协议
 * 写进 scheme=，把目标包名写进 package=。MX Player 同理，旧写法
 * `intent://https://...` 一样是坏的。
 * 桌面 / iOS 保持原来的 vlc:// 协议写法。
 */
export function openExternalPlayer(
  player: 'vlc' | 'mxplayer',
  rawUrl: string,
  title?: string
) {
  if (!rawUrl) return;

  let url = rawUrl;
  if (url.startsWith('/')) {
    url = `${window.location.origin}${url}`;
  }

  const isAndroid = /Android/i.test(navigator.userAgent);

  if (isAndroid) {
    try {
      const u = new URL(url, window.location.origin);
      const pkg =
        player === 'vlc'
          ? 'org.videolan.vlc'
          : 'com.mxtech.videoplayer.ad';
      const isHls =
        u.pathname.toLowerCase().includes('.m3u8') ||
        u.pathname.toLowerCase().includes('proxy-m3u8');
      const type = isHls ? 'application/x-mpegURL' : 'video/*';
      const titlePart = title
        ? `S.title=${encodeURIComponent(title)};`
        : '';
      const intent =
        `intent://${u.host}${u.pathname}${u.search}` +
        `#Intent;scheme=${u.protocol.replace(':', '')};` +
        `package=${pkg};type=${type};${titlePart}end`;
      window.location.href = intent;
      return;
    } catch {
      // URL 解析失败时落回旧写法
    }
  }

  if (player === 'mxplayer') {
    // 非 Android 没有 MX Player，按 Android intent 格式兜底
    try {
      const u = new URL(url, window.location.origin);
      window.location.href =
        `intent://${u.host}${u.pathname}${u.search}` +
        `#Intent;scheme=${u.protocol.replace(':', '')};` +
        `package=com.mxtech.videoplayer.ad;type=video/*;` +
        (title ? `S.title=${encodeURIComponent(title)};` : '') +
        'end';
      return;
    } catch {
      return;
    }
  }

  window.open(`vlc://${url}`, '_blank');
}
