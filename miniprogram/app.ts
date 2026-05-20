// app.ts
App<IAppOption>({
  globalData: {
    /**
     * H5 基地址（建议使用已在微信后台配置业务域名的 https 地址）
     * 例如：https://h5.example.com
     *
     * 真机预览勿用 localhost。当前为本机 en0 局域网 IP（换 WiFi 后需重查并修改）。
     */
    h5BaseUrl: 'http://172.20.10.9:5174/',
    h5HomePath: '/app/home',
    lastWebviewH5Path: '',
  },
  onLaunch() {
    // 展示本地存储能力
    const logs = wx.getStorageSync('logs') || []
    logs.unshift(Date.now())
    wx.setStorageSync('logs', logs)

    // 登录（失败多为网络/模拟器环境，与 web-view 加载 H5 无关；可在控制台搜 [app] wx.login）
    wx.login({
      success: (res) => {
        console.log('[app] wx.login ok', res.code ? `${String(res.code).slice(0, 8)}…` : 'no code')
      },
      fail: (err) => {
        console.warn('[app] wx.login fail', err)
      },
    })
  },
})