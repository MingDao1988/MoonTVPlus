/**
 * 直播台标重映射与频道名归一化。
 *
 * 背景：部分直播源（如 ysp-live）生成的 tvg-logo 指向已失效的域名，
 * 台标全部破图。配置 SiteConfig.LiveLogoBaseUrl（或环境变量
 * LIVE_LOGO_BASE_URL）后，台标改走本地基址：
 * - 原 logo 有路径时：保留文件名，基址 + 文件名；
 * - 原 logo 为空时：基址 + 归一化频道名 + .png。
 * 基址可为站内路径（如 /logos，文件放 public/logos/）或完整 URL。
 * 未配置基址时不做任何改写，保持原行为。
 */

// 常见卫视/频道中文名 -> 台标文件常用拼音缩写
const CHANNEL_PINYIN: Record<string, string> = {
  湖南卫视: 'hnws', 浙江卫视: 'zjws', 江苏卫视: 'jsws', 北京卫视: 'bjws',
  东方卫视: 'dfws', 安徽卫视: 'ahws', 山东卫视: 'sdws', 广东卫视: 'gdws',
  深圳卫视: 'szws', 湖北卫视: 'hbws', 四川卫视: 'scws', 河南卫视: 'henanws',
  河北卫视: 'hebws', 江西卫视: 'jxws', 辽宁卫视: 'lnws', 黑龙江卫视: 'hljws',
  吉林卫视: 'jlws', 天津卫视: 'tjws', 重庆卫视: 'cqws', 贵州卫视: 'gzws',
  云南卫视: 'ynws', 广西卫视: 'gxws', 陕西卫视: 'sxws', 山西卫视: 'shanxiws',
  甘肃卫视: 'gsws', 内蒙古卫视: 'nmgws', 新疆卫视: 'xjws', 西藏卫视: 'xzws',
  青海卫视: 'qhws', 宁夏卫视: 'nxws', 海南卫视: 'hainanws', 东南卫视: 'dnws',
  厦门卫视: 'xmws', 兵团卫视: 'btws', 三沙卫视: 'ssws', 延边卫视: 'ybws',
  康巴卫视: 'kbws', 安多卫视: 'adws',
};

/** 频道名归一化：去空格/画质后缀，CCTV-5+ -> cctv5plus，卫视中文名 -> 拼音缩写。 */
export function normalizeChannelName(name: string): string {
  let n = (name || '').trim().replace(/\s+/g, '');
  n = n.replace(/(高清|超清|标清|HD|FHD|4K|1080P|720P)$/i, '');
  if (CHANNEL_PINYIN[n]) return CHANNEL_PINYIN[n];
  n = n.replace(/[-_]/g, '').replace(/\+/g, 'plus');
  return n.toLowerCase();
}

export function getLiveLogoBaseUrl(configBaseUrl?: string): string {
  const base = (configBaseUrl || process.env.LIVE_LOGO_BASE_URL || '').trim();
  return base.replace(/\/+$/, '');
}

/** 把单个频道的 logo 重映射到本地基址；未配置基址时原样返回。 */
export function remapLiveLogo(
  logo: string,
  channelName: string,
  baseUrl: string
): string {
  // ysp-live 台标域名已失效，64 个台标已打包进 public/logos/<name>.svg，
  // 无论后台基址填没填都走本地（填了基址则用基址）。
  if (logo && logo.includes('/ysp-live-logos/')) {
    const file = logo.split('/').filter(Boolean).pop() || '';
    const name = file.replace(/\.png$/i, '');
    if (name) return `${baseUrl || '/logos'}/${name}.svg`;
  }
  if (!baseUrl) return logo;
  if (logo) {
    try {
      const file = new URL(logo).pathname.split('/').filter(Boolean).pop();
      if (file) return `${baseUrl}/${file}`;
    } catch {
      // logo 非完整 URL 时按文件名处理
      const file = logo.split('/').filter(Boolean).pop();
      if (file) return `${baseUrl}/${file}`;
    }
  }
  const key = normalizeChannelName(channelName);
  return key ? `${baseUrl}/${key}.png` : logo;
}

/** 台标占位图（SVG），失败时返回且不缓存，避免破图结果被长缓存。 */
export const LIVE_LOGO_PLACEHOLDER_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="96" height="54" viewBox="0 0 96 54"><rect width="96" height="54" rx="6" fill="#1f2937"/><text x="48" y="31" font-size="11" fill="#9ca3af" text-anchor="middle" font-family="sans-serif">TV</text></svg>`;

export function liveLogoPlaceholderResponse(): Response {
  return new Response(LIVE_LOGO_PLACEHOLDER_SVG, {
    status: 200,
    headers: {
      'Content-Type': 'image/svg+xml',
      // 失败结果不缓存：台标补齐/上游恢复后下次请求即生效
      'Cache-Control': 'no-store',
    },
  });
}
