/* eslint-disable no-console,no-case-declarations */

import { NextRequest, NextResponse } from 'next/server';

import { getAuthInfoFromCookie } from '@/lib/auth';
import { getConfig } from '@/lib/config';
import { db } from '@/lib/db';
import { deleteCachedLiveChannels, refreshLiveChannels } from '@/lib/live';
import { getTVBoxBridgeEndpoint } from '@/lib/tvbox-bridge.server';
import { syncTVBoxLiveSources } from '@/lib/tvbox-live.server';

export const runtime = 'nodejs';

/** 保存前校验直播源地址，返回警告列表（不阻断保存的提示）。 */
function liveUrlWarnings(rawUrl: string): string[] {
  const warnings: string[] = [];
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return ['直播源地址不是合法 URL'];
  }
  if (!['http:', 'https:'].includes(parsed.protocol)) {
    warnings.push('直播源地址协议应为 http/https');
  }
  if (['127.0.0.1', 'localhost', '::1'].includes(parsed.hostname)) {
    warnings.push(
      '直播源地址是 127.0.0.1/localhost：只有服务器本机能访问，手机/电视等其他设备打开会失败，建议改成局域网 IP（如 192.168.x.x）'
    );
  }
  return warnings;
}

export async function POST(request: NextRequest) {
  try {
    // 权限检查 - 使用v2用户系统
    const authInfo = getAuthInfoFromCookie(request);
    const username = authInfo?.username;
    const config = await getConfig();
    if (username !== process.env.USERNAME) {
      const userInfo = await db.getUserInfoV2(username || '');
      if (!userInfo || userInfo.role !== 'admin' || userInfo.banned) {
        return NextResponse.json({ error: '权限不足' }, { status: 401 });
      }
    }

    const body = await request.json();
    const { action, key, name, url, ua, epg, proxyMode } = body;
    let warnings: string[] = [];

    if (!config) {
      return NextResponse.json({ error: '配置不存在' }, { status: 404 });
    }

    // 确保 LiveConfig 存在
    if (!config.LiveConfig) {
      config.LiveConfig = [];
    }

    switch (action) {
      case 'sync-tvbox': {
        if (!(await getTVBoxBridgeEndpoint())) {
          return NextResponse.json(
            { error: '请先启用 TVBox 桥接并配置服务地址' },
            { status: 400 }
          );
        }
        const count = await syncTVBoxLiveSources(true);
        return NextResponse.json({ success: true, count });
      }
      case 'add':
        // 检查是否已存在相同的 key
        if (config.LiveConfig.some((l) => l.key === key)) {
          return NextResponse.json(
            { error: '直播源 key 已存在' },
            { status: 400 }
          );
        }

        const liveInfo = {
          key: key as string,
          name: name as string,
          url: url as string,
          ua: ua || '',
          epg: epg || '',
          from: 'custom' as 'custom' | 'config',
          channelNumber: 0,
          disabled: false,
        };

        warnings = liveUrlWarnings(liveInfo.url);
        try {
          const nums = await refreshLiveChannels(liveInfo);
          if (!nums) {
            return NextResponse.json(
              { error: '直播源校验失败：拉取成功但没有解析到频道，未保存', warnings },
              { status: 400 }
            );
          }
          liveInfo.channelNumber = nums;
        } catch (error) {
          return NextResponse.json(
            {
              error: `直播源校验失败：${error instanceof Error ? error.message : '拉取失败'}，未保存`,
              warnings,
            },
            { status: 400 }
          );
        }

        // 添加新的直播源
        config.LiveConfig.push(liveInfo);
        break;

      case 'delete':
        // 删除直播源
        const deleteIndex = config.LiveConfig.findIndex((l) => l.key === key);
        if (deleteIndex === -1) {
          return NextResponse.json({ error: '直播源不存在' }, { status: 404 });
        }

        const liveSource = config.LiveConfig[deleteIndex];
        if (liveSource.tvbox || liveSource.from === 'config') {
          return NextResponse.json(
            { error: '不能删除配置文件中的直播源' },
            { status: 400 }
          );
        }

        deleteCachedLiveChannels(key);

        config.LiveConfig.splice(deleteIndex, 1);
        break;

      case 'enable':
        // 启用直播源
        const enableSource = config.LiveConfig.find((l) => l.key === key);
        if (!enableSource) {
          return NextResponse.json({ error: '直播源不存在' }, { status: 404 });
        }
        enableSource.disabled = false;
        break;

      case 'disable':
        // 禁用直播源
        const disableSource = config.LiveConfig.find((l) => l.key === key);
        if (!disableSource) {
          return NextResponse.json({ error: '直播源不存在' }, { status: 404 });
        }
        disableSource.disabled = true;
        break;

      case 'edit':
        // 编辑直播源
        const editSource = config.LiveConfig.find((l) => l.key === key);
        if (!editSource) {
          return NextResponse.json({ error: '直播源不存在' }, { status: 404 });
        }

        // 配置文件中的直播源不允许编辑
        if (editSource.tvbox || editSource.from === 'config') {
          return NextResponse.json(
            { error: '不能编辑配置文件中的直播源' },
            { status: 400 }
          );
        }

        warnings = liveUrlWarnings(url as string);
        const previous = { ...editSource };
        // 更新字段（除了 key 和 from）
        editSource.name = name as string;
        editSource.url = url as string;
        editSource.ua = ua || '';
        editSource.epg = epg || '';

        // 保存前实拉校验：失败或 0 频道则不保存、恢复原配置
        try {
          const nums = await refreshLiveChannels(editSource);
          if (!nums) {
            Object.assign(editSource, previous);
            return NextResponse.json(
              { error: '直播源校验失败：拉取成功但没有解析到频道，未保存', warnings },
              { status: 400 }
            );
          }
          editSource.channelNumber = nums;
        } catch (error) {
          Object.assign(editSource, previous);
          return NextResponse.json(
            {
              error: `直播源校验失败：${error instanceof Error ? error.message : '拉取失败'}，未保存`,
              warnings,
            },
            { status: 400 }
          );
        }
        break;

      case 'sort':
        // 排序直播源
        const { order } = body;
        if (!Array.isArray(order)) {
          return NextResponse.json(
            { error: '排序数据格式错误' },
            { status: 400 }
          );
        }

        // 创建新的排序后的数组
        const sortedLiveConfig: typeof config.LiveConfig = [];
        order.forEach((key) => {
          const source = config.LiveConfig?.find((l) => l.key === key);
          if (source) {
            sortedLiveConfig.push(source);
          }
        });

        // 添加未在排序列表中的直播源（保持原有顺序）
        config.LiveConfig.forEach((source) => {
          if (!order.includes(source.key)) {
            sortedLiveConfig.push(source);
          }
        });

        config.LiveConfig = sortedLiveConfig;
        break;

      case 'set_proxy_mode':
        // 设置代理模式
        const setProxySource = config.LiveConfig.find((l) => l.key === key);
        if (!setProxySource) {
          return NextResponse.json({ error: '直播源不存在' }, { status: 404 });
        }
        if (
          !proxyMode ||
          !['full', 'm3u8-only', 'direct'].includes(proxyMode)
        ) {
          return NextResponse.json(
            { error: '无效的代理模式' },
            { status: 400 }
          );
        }
        setProxySource.proxyMode = proxyMode as 'full' | 'm3u8-only' | 'direct';
        break;

      default:
        return NextResponse.json({ error: '未知操作' }, { status: 400 });
    }

    // 保存配置
    await db.saveAdminConfig(config);

    return NextResponse.json({ success: true, warnings });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : '操作失败' },
      { status: 500 }
    );
  }
}
