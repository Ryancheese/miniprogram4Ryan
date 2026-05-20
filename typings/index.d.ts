/// <reference path="./types/index.d.ts" />

interface IAppOption {
  globalData: {
    userInfo?: WechatMiniprogram.UserInfo,
    h5BaseUrl: string,
    h5HomePath: string,
    /** web-view 上次 H5 路径，避免从子页返回后 onLoad 无 path 时被误切到首页 */
    lastWebviewH5Path?: string,
  }
  userInfoReadyCallback?: WechatMiniprogram.GetUserInfoSuccessCallback,
}