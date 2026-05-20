/** 由 H5 web-view 内 wx.miniProgram.navigateTo 打开；在用户点击后再 wx.navigateToMiniProgram（onLoad 里直接调起常被微信判定为非用户手势而失败） */
const DEFAULT_EBL_APP_ID = 'wxc5511d8cbae242c0'
const DEFAULT_EBL_PATH = 'pages/mini/sacnLogin/qrlogin'
const LAST_H5_PATH_STORAGE_KEY = 'mp_shell_last_h5_path'
const EBL_QRINFO_STORAGE_KEY = 'mp_shell_ebl_qrinfo'

type MiniProgramEnvVersion = 'develop' | 'trial' | 'release'

const EBL_LOG = '[EBL跳转-壳]'

function maskQrinfo(qrinfo: string, head = 24, tail = 8): string {
  const s = String(qrinfo || '').trim()
  if (!s) return '(空)'
  if (s.length <= head + tail + 3) return s
  return `${s.slice(0, head)}…${s.slice(-tail)} (len=${s.length})`
}

function eblShellLog(step: string, detail?: Record<string, unknown>) {
  if (detail && Object.keys(detail).length > 0) {
    console.log(EBL_LOG, step, detail)
  } else {
    console.log(EBL_LOG, step)
  }
}

function eblShellLogQrinfoFull(step: string, qrinfo: string) {
  const s = String(qrinfo || '')
  console.log(EBL_LOG, step, { length: s.length })
  console.log(`${EBL_LOG} ${step} >>> qrinfo 完整内容开始 >>>`)
  console.log(s)
  console.log(`${EBL_LOG} ${step} <<< qrinfo 完整内容结束 <<<`)
}

function decodeQueryValue(raw: string | undefined): string {
  if (!raw) return ''
  try {
    return decodeURIComponent(raw)
  } catch {
    return raw
  }
}

function parseEnvVersion(raw: string | undefined): MiniProgramEnvVersion {
  if (raw === 'develop' || raw === 'trial' || raw === 'release') return raw
  return 'release'
}

function normalizeEblPath(basePath: string): string {
  return (basePath || DEFAULT_EBL_PATH).split('?')[0]
}

function parseQrinfoObject(qrinfo: string): Record<string, unknown> | null {
  try {
    const parsed = JSON.parse(qrinfo)
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>
    }
    return null
  } catch {
    return null
  }
}

Page({
  data: {
    targetAppId: DEFAULT_EBL_APP_ID,
    targetPath: DEFAULT_EBL_PATH,
    qrinfo: '',
    envVersion: 'release' as MiniProgramEnvVersion,
    opening: false,
  },
  onLoad(query: Record<string, string | undefined>) {
    const targetAppId = query.appId ? decodeQueryValue(query.appId) : DEFAULT_EBL_APP_ID
    const targetPath = normalizeEblPath(query.path ? decodeQueryValue(query.path) : DEFAULT_EBL_PATH)
    const h5Path = query.h5Path ? decodeQueryValue(query.h5Path) : ''
    const qrinfoRawInQuery = query.qrinfo ?? ''
    let qrinfo = qrinfoRawInQuery ? decodeQueryValue(qrinfoRawInQuery) : ''
    if (qrinfoRawInQuery) {
      eblShellLog('A0 query.qrinfo 原始', {
        rawLength: qrinfoRawInQuery.length,
        decodedLength: qrinfo.length,
      })
      eblShellLogQrinfoFull('A0 壳收到的 qrinfo（来自 URL）', qrinfo)
    }
    if (!qrinfo) {
      try {
        const stored = wx.getStorageSync(EBL_QRINFO_STORAGE_KEY)
        if (typeof stored === 'string' && stored) {
          qrinfo = stored
        }
      } catch {
        // ignore
      }
    } else {
      try {
        wx.setStorageSync(EBL_QRINFO_STORAGE_KEY, qrinfo)
      } catch {
        // ignore
      }
    }
    const envVersion = parseEnvVersion(query.envVersion ? decodeQueryValue(query.envVersion) : undefined)

    if (h5Path) {
      const app = getApp<IAppOption>()
      app.globalData.lastWebviewH5Path = h5Path
      try {
        wx.setStorageSync(LAST_H5_PATH_STORAGE_KEY, h5Path)
      } catch {
        // ignore
      }
    }

    eblShellLog('A 中转页 onLoad 收到 H5 参数', {
      targetAppId,
      targetPath,
      envVersion,
      h5Path: h5Path || '(空)',
      qrinfoFromQuery: query.qrinfo ? '有' : '无',
      qrinfo: maskQrinfo(qrinfo),
    })

    this.setData({ targetAppId, targetPath, qrinfo, envVersion })
    this.confirmAndOpen()
  },
  openTargetMiniProgram() {
    const { targetAppId, targetPath, qrinfo, envVersion, opening } = this.data as {
      targetAppId: string
      targetPath: string
      qrinfo: string
      envVersion: MiniProgramEnvVersion
      opening: boolean
    }
    if (opening) return
    if (!qrinfo) {
      wx.showModal({
        title: '参数缺失',
        content: '未收到电子营业执照认证参数（qrinfo），请返回登录页重新发起认证',
        showCancel: false,
        success: () => {
          wx.navigateBack({ delta: 1 })
        },
      })
      return
    }
    const launchPath = normalizeEblPath(targetPath)
    const parsedQrinfoObject = parseQrinfoObject(qrinfo)
    if (!parsedQrinfoObject) {
      wx.showModal({
        title: '参数格式错误',
        content: 'qrinfo 不是合法 JSON 对象，无法发起电子营业执照认证',
        showCancel: false,
      })
      return
    }
    const launchPayload = {
      appId: targetAppId,
      path: launchPath,
      extraData: parsedQrinfoObject,
      envVersion,
    }
    eblShellLogQrinfoFull('B0 qrinfo 原文（用于核对）', qrinfo)
    eblShellLog('B 用户确认，即将 navigateToMiniProgram', {
      appId: targetAppId,
      path: launchPath,
      envVersion,
      extraDataKeys: Object.keys(parsedQrinfoObject),
      extraDataPreview: parsedQrinfoObject,
    })

    this.setData({ opening: true })
    wx.navigateToMiniProgram({
      ...launchPayload,
      success: () => {
        eblShellLog('C navigateToMiniProgram 成功（已打开电照小程序）')
      },
      fail: (err) => {
        console.error(EBL_LOG, 'C navigateToMiniProgram 失败', err)
        wx.showModal({
          title: '无法打开',
          content: String(
            (err as { errMsg?: string })?.errMsg ||
              '请确认小程序已关联该 AppId，或检查体验版/正式版 envVersion 配置',
          ),
          showCancel: false,
          success: () => {
            wx.navigateBack({ delta: 1 })
          },
        })
      },
      complete: () => {
        this.setData({ opening: false })
      },
    })
  },
  confirmAndOpen() {
    wx.showModal({
      title: '提示',
      content: '即将打开电子营业执照小程序',
      cancelText: '取消',
      confirmText: '允许',
      success: (res) => {
        if (res.confirm) {
          this.openTargetMiniProgram()
          return
        }
        wx.navigateBack({ delta: 1 })
      },
    })
  },
  onShow() {
    const enter = wx.getEnterOptionsSync?.()
    if (!enter) return
    const ref = enter.referrerInfo
    if (ref?.appId && ref.appId !== wx.getAccountInfoSync?.().miniProgram?.appId) {
      eblShellLog('D 从其他小程序返回 launch-ebl', {
        fromAppId: ref.appId,
        extraDataKeys: ref.extraData ? Object.keys(ref.extraData as object) : [],
      })
    }
  },
  onTapBack() {
    wx.navigateBack({ delta: 1 })
  },
})
