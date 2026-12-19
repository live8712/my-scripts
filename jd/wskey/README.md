# 京东 WSKey 自动续期（QX + BoxJS + 青龙）

抓一次 wskey，之后青龙里的 `wskey转换` 脚本自动续期，不用再手动抓 pt_key。

## 文件位置

```
jd/wskey/
├── scripts/
│   ├── jd_wskey_qx.js          # 抓包：京东APP → BoxJS（无密钥）
│   └── jd_wskey_to_ql_qx.js    # 推送：BoxJS/手动配置 → 青龙
└── README.md                    # 本文件
```

配套订阅配置在仓库的 `qx/` 和 `boxjs/` 文件夹（按用途分开，便于按需拉取）。

## 订阅地址（直连 GitHub，不走 CDN）

| 用途 | 导入入口 | 地址 |
|---|---|---|
| 抓包规则 | QX → 重写 | `https://raw.githubusercontent.com/live8712/my-scripts/main/qx/jd-wskey.conf` |
| 定时推送 | QX → 任务 | `https://raw.githubusercontent.com/live8712/my-scripts/main/qx/jd-wskey-tasks.json` |
| 青龙配置面板 | BoxJS → 添加订阅 | `https://raw.githubusercontent.com/live8712/my-scripts/main/boxjs/jd-wskey.json` |

> ⚠️ 两个 QX 地址要**分别导入**：`.conf` 进「重写」、`.json` 进「任务」。之前三合一 conf 若被误导入「任务」入口，会报 `Invalid Line [rewrite_local]`——现在已拆开，不会再出这个错。

用订阅后，脚本 URL 已写死在订阅文件里，**不用手动填"你的脚本地址"**。

## 密钥填在哪（两种，选一）

### A. BoxJS 面板（推荐，可放公开仓库）

导入 BoxJS 订阅后，在面板里填青龙地址 / Client ID / Secret。这就是 BeRich、fmz200 那些订阅的做法。改配置不用动脚本。

### B. 脚本顶部手动配置区（传统方式，别公开）

打开 `scripts/jd_wskey_to_ql_qx.js` 顶部：

```js
var MANUAL_URL = '';   // 青龙地址
var MANUAL_CID = '';   // Client ID
var MANUAL_SEC = '';   // Client Secret
```

填进去即可，脚本优先用这里的值。**但填了就别把脚本传公开仓库**——密钥会泄露。留空则自动回到 A。

> ⚠️ 手动区优先级高于 BoxJS：只要填了其中任意一个，BoxJS 里的正确值就会被忽略。所以要么三个全填，要么三个全留空。

### 填错会怎样

绝大多数错误**不会破坏青龙数据**——脚本是"先拿 token 成功 → 才写入"，任何一步失败都会中断并推送失败通知：

| 填错情况 | 结果 |
|---|---|
| 三个值留空一个 | 通知"未配置"，什么都不做 |
| 地址连不上 | 通知"失败"，不写入 |
| CID/Secret 错 | 拿 token 失败，通知"拿 token 失败"，不写入 |

### 定时怎么改

在 `qx/jd-wskey-tasks.json` 改 cron 那行（`0 */6 * * *` = 每 6 小时），或导入后直接在 QX 任务列表里改。定时不含密钥，随便改。

### 为什么仓库必须公开

QX 请求脚本 URL 时不带认证头，`raw.githubusercontent.com` 和 jsDelivr 访问私有仓库都会返回 404/401——私有仓库里的脚本 QX 拉不到。但密钥默认从 BoxJS 面板读取、只存在你自己设备里，仓库里是"空壳"脚本，所以公开也不会泄露（除非你用了填法 B）。

## 完整步骤

1. **QX 导入两个订阅**：设置 → 引用(远程资源) → 「重写」粘贴 `.conf` 地址、「任务」粘贴 `.json` 地址（分开导入）
2. **BoxJS 导入订阅**：应用 → 添加订阅 → 粘贴 BoxJS 订阅地址 → 面板出现后填青龙三项
3. **抓一次**：QX 开 MITM + 装证书并信任 → 打开京东 APP 刷新首页 → 通知"已写入 BoxJS"
4. **推送验证**：QX 任务列表手动跑一次「wskey推送青龙」→ 通知"成功"即闭环
5. 之后青龙的 `wskey转换` 脚本自动把 `JD_WSCK` 转成 `JD_COOKIE` 续期

## 注意

- **青龙地址手机要能访问**：`192.168.68.88` 是局域网 IP，手机需连家里 WiFi；外出要用域名或内网穿透。
- **pin 中文自动转义**：脚本已处理。
- **改了青龙凭据**：只在 BoxJS 面板改那三个值即可，脚本和仓库都不用动。
- **更新脚本**：改完仓库文件后，QX/BoxJS 里对订阅点「更新」即可。
