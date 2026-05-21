# miniprogram-cy

上海市融资信用服务平台微信小程序 —— 基于 H5 混合架构的小程序壳工程。

## 项目概述

本项目是一个轻量级的微信小程序「壳」，核心功能是通过 `<web-view>` 组件加载 H5 应用，并利用小程序的 `navigateToMiniProgram` 能力桥接**电子营业执照小程序**完成企业实名认证流程。

### 技术栈

| 技术 | 说明 |
|------|------|
| 语言 | TypeScript |
| 组件框架 | glass-easel |
| 渲染引擎 | Skyline |
| 基础库版本 | 3.15.2 |
| 模板 | `miniprogram-ts-quickstart`（微信官方 TS 启动模板） |

## 项目结构

```
miniprogram-cy/
├── miniprogram/                  # 小程序源码目录
│   ├── app.ts                    # 应用入口逻辑
│   ├── app.json                  # 全局配置（页面路由、窗口样式等）
│   ├── app.wxss                  # 全局样式
│   ├── pages/
│   │   ├── webview/              # 核心页面：WebView 壳，加载 H5 应用
│   │   │   ├── index.ts          # 页面逻辑
│   │   │   ├── index.wxml        # 页面结构（web-view 组件）
│   │   │   ├── index.wxss        # 页面样式
│   │   │   └── index.json        # 页面配置
│   │   ├── launch-ebl/           # 核心页面：电子营业执照跳转中转页
│   │   │   ├── index.ts          # 页面逻辑（参数解析、二次确认、跳转）
│   │   │   ├── index.wxml        # 页面结构
│   │   │   ├── index.wxss        # 页面样式
│   │   │   └── index.json        # 页面配置
│   │   ├── index/                # 首页（模板默认页，可删除）
│   │   └── logs/                 # 日志页（模板默认页，可删除）
│   └── utils/
│       └── util.ts               # 工具函数（formatTime 等）
├── typings/                      # TypeScript 类型声明
│   ├── index.d.ts                # IAppOption 全局类型定义
│   └── types/                    # 微信 API 及 wx 命名空间类型声明
│       ├── index.d.ts
│       └── wx/
├── package.json                  # 依赖管理
├── tsconfig.json                 # TypeScript 编译配置
├── project.config.json           # 小程序项目配置
└── project.private.config.json   # 私有配置（覆盖 project.config.json）
```

## 核心功能

### 1. WebView 壳页面 (`pages/webview`)

小程序的主要入口，内嵌 `<web-view>` 组件加载 H5 应用。

**工作流程：**

```
用户打开小程序
    │
    ▼
webview 页面加载
    │
    ├── 读取上次记录的 H5 路径（优先级：URL Query > 内存缓存 > 本地存储 > 默认首页）
    ├── 拼接 H5 基地址 + 相对路径
    ├── 自动注入参数：?from=wx-mini-program&scene=mp-shell
    └── 加载 H5 页面
```

**H5 通信机制：**

小程序通过 `bindmessage` 监听 H5 端通过 `wx.miniProgram.postMessage` 发来的消息：

| 消息类型 | 说明 | 数据 |
|----------|------|------|
| `h5Route` | H5 路由变化通知 | `{ type: "h5Route", path: "/xxx" }` → 本地持久化记录路径 |
| `storeEblLaunchParams` | 电子营业执照认证参数备份 | `{ type: "storeEblLaunchParams", qrid, qrinfo, h5Path }` → 存储到本地缓存 |

**路径记忆功能：**

- 多层优先级恢复策略（Query → 内存 → Storage → 默认路径）
- 避免从 H5 子页返回小程序后路径丢失

**页面配置：**

- 页面标题：**上海市融资信用服务平台**

---

### 2. 电子营业执照跳转页 (`pages/launch-ebl`)

用于 H5 应用触发电子营业执照认证时的中转处理。

**工作流程：**

```
H5 触发电子营业执照认证
    │
    ▼
跳转到 launch-ebl 页面
    │
    ├── 解析 URL 参数（appId、path、qrinfo、qrid、envVersion、h5Path）
    ├── 二次确认弹窗：「即将打开电子营业执照小程序」
    │
    ├── 用户确认
    │   ├── 校验 qrinfo 参数完整性
    │   ├── 调用 wx.navigateToMiniProgram 跳转电子营业执照小程序
    │   │   ├── 成功 → 返回 WebView 页面
    │   │   └── 失败 → 提示错误信息
    │   │
    │   └── 目标小程序：wxc5511d8cbae242c0
    │       路径：pages/mini/sacnLogin/qrlogin
    │
    └── 用户取消 → 返回 WebView 页面
```

**参数说明：**

| 参数 | 必填 | 说明 |
|------|------|------|
| `qrinfo` | 是 | 电子营业执照扫码认证信息（JSON 字符串） |
| `qrid` | 否 | 扫码 ID |
| `appId` | 否 | 目标小程序 AppID，默认 `wxc5511d8cbae242c0` |
| `path` | 否 | 目标小程序路径，默认 `pages/mini/sacnLogin/qrlogin` |
| `envVersion` | 否 | 目标小程序版本：`develop` / `trial` / `release`，默认 `release` |
| `h5Path` | 否 | 认证完成后的回跳 H5 路径（会持久化存储） |

**安全措施：**

- 双重确认弹窗，防止误操作
- `qrinfo` 完整性校验，缺失时提示用户返回登录页重新发起
- 使用 `opening` 状态锁防止重复调用 `navigateToMiniProgram`

---

### 3. 其他页面（模板默认）

- **首页 (`pages/index`)**：官方模板的 Hello World 页面，包含用户头像昵称获取，业务中未使用
- **日志页 (`pages/logs`)**：展示小程序启动日志时间线，业务中未使用

> 💡 这两个页面可考虑在后续版本中清理。

## 业务流程架构

```
┌─────────────────────────────────────────────────┐
│                  微信小程序壳                      │
│                                                  │
│  ┌──────────────┐      ┌──────────────────────┐ │
│  │   webview    │─────▶│    launch-ebl        │ │
│  │  (H5 容器)    │◀─────│  (电子营业执照中转)    │ │
│  └──────┬───────┘      └─────────┬────────────┘ │
│         │                        │               │
│         │ H5 交互                 │ 跳转           │
└─────────┼────────────────────────┼───────────────┘
          │                        │
          ▼                        ▼
   ┌──────────────┐    ┌─────────────────────┐
   │   H5 应用     │    │  电子营业执照小程序    │
   │ (Vite/其他)  │    │  (wxc5511d8cbae242c0)│
   └──────────────┘    └─────────────────────┘
```

## 开发环境配置

### 前置要求

- [微信开发者工具](https://developers.weixin.qq.com/miniprogram/dev/devtools/download.html)（最新稳定版）
- Node.js（用于类型检查，非运行时必需）
- 微信小程序 AppID（用于真机调试及发布）

### 安装依赖

```bash
# 安装 TypeScript 类型声明
npm install
```

### 配置 H5 地址

编辑 `miniprogram/app.ts`，修改 H5 基地址：

```typescript
globalData: {
  h5BaseUrl: 'http://你的IP:端口',  // ⚠️ 真机调试不要使用 localhost
  h5HomePath: '/app/home',
}
```

> **注意：** 切换 WiFi 后局域网 IP 会变化，需重新获取本机 IP 并修改。真机预览请使用已在微信后台配置业务域名的 HTTPS 地址。

### 启动调试

1. 打开微信开发者工具
2. 导入项目，选择 `miniprogram-cy` 目录
3. 填写 AppID（或使用测试号）
4. 点击「编译」开始调试

### 启动 H5 开发服务

在 H5 项目目录中启动开发服务器（默认端口 5174）：

```bash
# 示例（Vite 项目）
npm run dev -- --host 0.0.0.0 --port 5174
```

## 项目配置说明

### TypeScript 严格模式

项目启用了完整的 TypeScript 严格检查：

```json
{
  "strict": true,
  "strictNullChecks": true,
  "noImplicitAny": true,
  "noImplicitReturns": true,
  "noUnusedLocals": true,
  "noUnusedParameters": true,
  "strictPropertyInitialization": true
}
```

### Skyline 渲染引擎

- 已启用 Skyline 渲染引擎（`skylineRenderEnable: true`）
- Skyline 是微信新一代渲染引擎，相比 WebView 渲染性能更优
- 若遇到兼容性问题，可在 `project.config.json` 中将 `skylineRenderEnable` 设为 `false` 回退到 WebView 渲染

### 跳转白名单

仅允许跳转到电子营业执照小程序：

```json
"navigateToMiniProgramAppIdList": ["wxc5511d8cbae242c0"]
```

如需跳转其他小程序，需在 `app.json` 中添加相应 AppID。

### 上传优化

项目配置了多项上传优化：

- 压缩 WXML / WXSS
- 忽略未使用文件
- 上传 SourceMap 便于线上调试

## 部署发布

1. 在微信开发者工具中点击「上传」
2. 登录 [微信公众平台](https://mp.weixin.qq.com/)
3. 进入版本管理页面，提交审核
4. 审核通过后发布上线

## 注意事项

1. **H5 域名配置**：H5 应用的真实域名需在微信公众平台后台配置为业务域名，否则 web-view 无法正常加载。
2. **局域网开发**：开发阶段使用局域网 IP 时，需在开发者工具中关闭「不校验合法域名」选项。
3. **环境切换**：可通过 `launch-ebl` 页面的 `envVersion` 参数切换电子营业执照小程序的环境版本（开发版/体验版/正式版）。
4. **路径持久化**：H5 页面路由会持久化到本地存储，确保从 H5 深链返回后正确恢复路径。
5. **WebView 通信限制**：小程序 `<web-view>` 的 `bindmessage` 仅在页面后退、组件销毁、分享时触发，非实时通信。实时通信需使用其他方案。

## License

私有项目，未指定开源许可证。
