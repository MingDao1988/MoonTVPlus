/**
 * ysp-live 本地直播源适配。
 *
 * ysp 按请求 Host 生成频道地址（http://<host>:8443/jsws.m3u8 或
 * http://127.0.0.1:8767/jsws.m3u8），分片是 /engine_proxy?...。
 * https 页面里这些 http/回环地址会被浏览器按混合内容拦截或根本连不上，
 * 表现为央视慢、卫视转圈。识别到这类地址时统一改写为当前页面同源
 * （Caddy 8443 已把 *.m3u8 与 /engine_proxy 转给 ysp；若 Caddy 未转
 * engine_proxy，Moon 自带 /engine_proxy 路由兜底转发到本机 ysp）。
 */

const YSP_CHANNEL_PATH = /^\/[A-Za-z0-9_-]+\.m3u8$/;
const YSP_SEGMENT_PATHS = new Set(['/engine_proxy', '/proxy.ts']);

function parseUrl(url: string): URL | null {
  try {
    return new URL(url);
  } catch {
    return null;
  }
}

function isLoopback(hostname: string): boolean {
  return (
    hostname === '127.0.0.1' ||
    hostname === 'localhost' ||
    hostname === '::1' ||
    hostname === '[::1]'
  );
}

/** 是否为 ysp 生成的频道地址（回环/8767/8443 + 单段 .m3u8 路径）。 */
export function isYspChannelUrl(url: string): boolean {
  const u = parseUrl(url);
  if (!u || !YSP_CHANNEL_PATH.test(u.pathname)) return false;
  return isLoopback(u.hostname) || u.port === '8767' || u.port === '8443';
}

/** 是否为 ysp 分片地址（/engine_proxy 或 /proxy.ts，任意 host/协议）。 */
export function isYspSegmentUrl(url: string): boolean {
  const u = parseUrl(url);
  return !!u && YSP_SEGMENT_PATHS.has(u.pathname);
}

/** 改写为当前页面同源地址；非 ysp 地址原样返回。仅浏览器端调用。 */
export function toSameOriginYspUrl(url: string): string {
  if (typeof window === 'undefined') return url;
  if (!isYspChannelUrl(url) && !isYspSegmentUrl(url)) return url;
  const u = parseUrl(url);
  if (!u) return url;
  return `${window.location.origin}${u.pathname}${u.search}`;
}
