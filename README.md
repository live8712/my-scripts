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
│   └── jd-wskey.conf            # → 引用 jd/wskey/scripts/ 下的脚本
└── boxjs/                       # BoxJS 订阅配置
    └── jd-wskey.json            # → 青龙配置面板
```

**为什么要分开**：QX 订阅只放 `qx/`、BoxJS 订阅只放 `boxjs/`、脚本放 `jd/`。以后加新脚本就按同样规则归位，互不干扰。

## 订阅地址

| 用途 | 地址 |
|---|---|
| QX 订阅 | `https://cdn.jsdelivr.net/gh/live8712/my-scripts@main/qx/jd-wskey.conf` |
| BoxJS 订阅 | `https://cdn.jsdelivr.net/gh/live8712/my-scripts@main/boxjs/jd-wskey.json` |

jsDelivr 国内访问快，仓库更新后会自动拉新版。刚上传有 CDN 缓存时可改用：
`https://raw.githubusercontent.com/live8712/my-scripts/main/...`

## 安全说明

这是**公开仓库**，但里面**没有任何密钥**：

- 青龙地址 / Client ID / Secret 默认从 BoxJS 面板读取，只存在你自己的设备里
- 脚本顶部虽有手动配置区，但默认为空（填了才生效，填了就别公开这个脚本）
- 评价扩展的凭据只存在浏览器 `chrome.storage.local`

## 快速开始

1. QX 导入 `qx/jd-wskey.conf` → 抓包/定时任务规则自动到位
2. BoxJS 导入 `boxjs/jd-wskey.json` → 填青龙地址/CID/Secret（仅一次）
3. QX 开 MITM + 信任证书 → 打开京东 APP 刷新首页 → 抓到 wskey
4. 手动跑一次推送任务验证

详细见 `jd/wskey/README.md` 和 `jd/auto-review/使用教程.md`。
