# 直播台标目录

把台标图片放进本目录，并在后台站点配置填 `LiveLogoBaseUrl=/logos`
（或环境变量 `LIVE_LOGO_BASE_URL=/logos`），直播台标即改走本地文件，
不再依赖直播源里可能已失效的台标域名。

命名规则（与 src/lib/live-logo.ts 一致）：
- 原 tvg-logo 有文件名时按原文件名匹配，如 `cctv1.png`、`cctv5plus.png`；
- 无 tvg-logo 时按归一化频道名匹配：去空格/高清后缀、CCTV-5+ -> cctv5plus、
  卫视中文名 -> 拼音缩写（如湖南卫视 -> hnws.png）。

缺失的台标会显示占位图且不缓存，补文件后刷新即生效，无需清缓存。

2026-12-24: ysp-live 64 台标已打包为 <ysp文件名>.svg（内嵌 PNG，源 fanmingming/live tv 台标库，按频道名映射，如 jsws=江苏卫视、cctv5p=CCTV5+）。live-logo.ts 自动把 */ysp-live-logos/*.png 重映射到 /logos/*.svg。
