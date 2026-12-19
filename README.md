# my-scripts

个人自用的脚本仓库。按**用途**分文件夹，方便以后放不同类型的脚本、按需拉取不同内容。

## 目录结构

```
my-scripts/
├── jd/                          # 京东相关
│   ├── wskey/                   # WSKey 自动续期
│   │   ├── scripts/             # QX 抓包 + 推送脚本（无密钥）
│   │   └── README.md            # 该脚本详细说明 + 两种填密钥方法
│   └── auto-review/             # 自动评价浏览器扩展（无密钥）
├── qx/                          # Quantumult X 订阅配置
│   ├── jd-wskey.conf            # 重写订阅 → 导入「重写」入口（抓包规则）
│   └── jd-wskey-tasks.json      # 任务订阅 → 导入「任务」入口（定时推送）
└── boxjs/                       # BoxJS 订阅配置
    └── jd-wskey.json            # → 青龙配置面板
```

**为什么要拆成两个 QX 文件**：QX 的「重写」和「任务」是两种不同格式，解析器不通用。如果把三合一的 `.conf` 误导入「任务」入口，会报 `Invalid Line [rewrite_local]`。现在拆开后各进各的入口，不会再报错。

**为什么要分开目录**：QX 订阅只放 `qx/`、BoxJS 订阅只放 `boxjs/`、脚本放 `jd/`。以后加新脚本就按同样规则归位，互不干扰。

## 订阅地址（直连 GitHub，不走 CDN）

| 用途 | 导入入口 | 地址 |
|---|---|---|
| 抓包规则 | QX → 重写 | `https://raw.githubusercontent.com/live8712/my-scripts/main/qx/jd-wskey.conf` |
| 定时推送 | QX → 任务 | `https://raw.githubusercontent.com/live8712/my-scripts/main/qx/jd-wskey-tasks.json` |
| 青龙配置面板 | BoxJS → 添加订阅 | `https://raw.githubusercontent.com/live8712/my-scripts/main/boxjs/jd-wskey.json` |

> 注意两个 QX 地址要分别导入到「重写」和「任务」，不要混。想要 CDN 加速版把 `raw.githubusercontent.com/live8712/my-scripts/main/` 换成 `cdn.jsdelivr.net/gh/live8712/my-scripts@main/` 即可。

## 安全说明

这是**公开仓库**，但里面**没有任何密钥**：

- 青龙地址 / Client ID / Secret 默认从 BoxJS 面板读取，只存在你自己的设备里
- 脚本顶部虽有手动配置区，但默认为空（填了才生效，填了就别公开这个脚本）
- 评价扩展的凭据只存在浏览器 `chrome.storage.local`

## 快速开始

1. QX 导入两个订阅：`jd-wskey.conf` 进「重写」、`jd-wskey-tasks.json` 进「任务」
2. BoxJS 导入 `boxjs/jd-wskey.json` → 填青龙地址/CID/Secret（仅一次）
3. QX 开 MITM + 信任证书 → 打开京东 APP 刷新首页 → 抓到 wskey
4. 手动跑一次「wskey推送青龙」任务验证

详细见 `jd/wskey/README.md` 和 `jd/auto-review/使用教程.md`。
