/* eslint-disable no-console */

/**
 * ysp-live 分片兜底转发：/engine_proxy?... -> 本机 ysp（127.0.0.1:8767）。
 * Caddy 若已把 /engine_proxy 转给 ysp，本路由不会被命中；未转时由 Moon
 * 同源转发，避免分片地址落到 Moon 404。只转发固定路径到本机固定端口，
 * 不接受任意目标地址。可用环境变量 YSP_LIVE_BASE_URL 覆盖 ysp 地址。
 */

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const base = (process.env.YSP_LIVE_BASE_URL || 'http://127.0.0.1:8767').replace(/\/+$/, '');
  const { search } = new URL(request.url);
  try {
    const upstream = await fetch(`${base}/engine_proxy${search}`, {
      headers: {
        'User-Agent': request.headers.get('user-agent') || 'MoonTVPlus',
        ...(request.headers.get('range')
          ? { Range: request.headers.get('range') as string }
          : {}),
      },
      cache: 'no-store',
      // 切台/关页面时浏览器断开，同步中止上游请求，释放 ysp 设备槽位
      signal: request.signal,
    });
    const headers = new Headers();
    const contentType = upstream.headers.get('content-type');
    if (contentType) headers.set('Content-Type', contentType);
    const contentLength = upstream.headers.get('content-length');
    if (contentLength) headers.set('Content-Length', contentLength);
    headers.set('Cache-Control', 'no-store');
    headers.set('Access-Control-Allow-Origin', '*');
    return new Response(upstream.body, { status: upstream.status, headers });
  } catch (error) {
    if ((error as Error)?.name === 'AbortError') {
      return new Response(null, { status: 499 });
    }
    console.error('engine_proxy 转发失败:', error);
    return new Response('ysp-live unreachable', { status: 502 });
  }
}
