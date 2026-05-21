function normalizeUrl(baseUrl: string, path: string) {
  const base = baseUrl.replace(/\/+$/, '')
  const p = path.startsWith('/') ? path : `/${path}`
  return `${base}${p}`
}

function appendQuery(url: string, key: string, value: string) {
  const divider = url.includes('?') ? '&' : '?'
  return `${url}${divider}${key}=${encodeURIComponent(value)}`
}

const LAST_H5_PATH_STORAGE_KEY = 'mp_shell_last_h5_path'
const EBL_QRINFO_STORAGE_KEY = 'mp_shell_ebl_qrinfo'
const EBL_QRID_STORAGE_KEY = 'mp_shell_ebl_qrid'
const EBL_LOG = '[EBL跳转-壳]'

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

function rememberH5Path(app: IAppOption, path: string) {
  app.globalData.lastWebviewH5Path = path
  try {
    wx.setStorageSync(LAST_H5_PATH_STORAGE_KEY, path)
  } catch {
    // ignore
  }
}

function storeEblLaunchParams(payload: Record<string, unknown>) {
  const qrid = String(payload.qrid ?? '').trim()
  const qrinfo = String(payload.qrinfo ?? '').trim()
  const h5Path = String(payload.h5Path ?? '').trim()

  if (h5Path) {
    const app = getApp<IAppOption>()
    rememberH5Path(app, h5Path)
  }
  if (qrinfo) {
    try {
      wx.setStorageSync(EBL_QRINFO_STORAGE_KEY, qrinfo)
    } catch {
      // ignore
    }
  }
  if (qrid) {
    try {
      wx.setStorageSync(EBL_QRID_STORAGE_KEY, qrid)
    } catch {
      // ignore
    }
  }
  console.log(EBL_LOG, 'webview 已备份 EBL 参数', {
    qrid: qrid || '(空)',
    qrinfoLength: qrinfo.length,
  })
}

Page({
  data: {
    webviewUrl: '',
  },
  onLoad(options: Record<string, string | undefined>) {
    const app = getApp<IAppOption>()
    const relativePath = resolveWebviewRelativePath(app, options)

    rememberH5Path(app, relativePath)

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
    if (!Array.isArray(list) || !list.length) return

    const app = getApp<IAppOption>()

    for (let i = list.length - 1; i >= 0; i -= 1) {
      const item = list[i]
      if (!item || typeof item !== 'object') continue
      if (item.type === 'storeEblLaunchParams') {
        storeEblLaunchParams(item)
      }
    }

    for (let i = list.length - 1; i >= 0; i -= 1) {
      const item = list[i]
      if (item?.type === 'h5Route' && typeof item.path === 'string') {
        rememberH5Path(app, item.path)
      }
    }
  },
})
