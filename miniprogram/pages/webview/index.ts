function normalizeUrl(baseUrl: string, path: string) {
  const base = baseUrl.replace(/\/+$/, '')
  const p = path.startsWith('/') ? path : `/${path}`
  return `${base}${p}`
}

function appendQuery(url: string, key: string, value: string) {
  const divider = url.includes('?') ? '&' : '?'
  return `${url}${divider}${key}=${encodeURIComponent(value)}`
}

/** 与 web-view 内 H5 路由同步，避免从 launch-ebl 等子页返回后 onLoad 无 path 被误设为首页（进而用过期 token 打首页接口、提示登录失效） */
const LAST_H5_PATH_STORAGE_KEY = 'mp_shell_last_h5_path'

function resolveWebviewRelativePath(
  app: IAppOption,
  options: Record<string, string | undefined>,
): string {
  const fromQuery = options.path ? decodeURIComponent(options.path) : ''
  if (fromQuery) {
    return fromQuery
  }
  const fromMemory = app.globalData.lastWebviewH5Path
  if (fromMemory) {
    return fromMemory
  }
  const stored = wx.getStorageSync(LAST_H5_PATH_STORAGE_KEY)
  if (typeof stored === 'string' && stored) {
    return stored
  }
  return app.globalData.h5HomePath
}

Page({
  data: {
    webviewUrl: '',
  },
  onLoad(options: Record<string, string | undefined>) {
    const app = getApp<IAppOption>()
    const relativePath = resolveWebviewRelativePath(app, options)

    app.globalData.lastWebviewH5Path = relativePath
    try {
      wx.setStorageSync(LAST_H5_PATH_STORAGE_KEY, relativePath)
    } catch {
      // ignore
    }

    const rawUrl = /^https?:\/\//.test(relativePath)
      ? relativePath
      : normalizeUrl(app.globalData.h5BaseUrl, relativePath)

    const withSource = appendQuery(rawUrl, 'from', 'wx-mini-program')
    const withScene = appendQuery(withSource, 'scene', 'mp-shell')

    this.setData({
      webviewUrl: withScene,
    })
  },
  onWebViewMessage(e: WechatMiniprogram.WebViewMessage) {
    const list = e.detail.data as Array<Record<string, unknown>>
    const last = list[list.length - 1]
    if (!last || last.type !== 'h5Route' || typeof last.path !== 'string') return
    const app = getApp<IAppOption>()
    app.globalData.lastWebviewH5Path = last.path
    try {
      wx.setStorageSync(LAST_H5_PATH_STORAGE_KEY, last.path)
    } catch {
      // ignore
    }
  },
})
