# 京东 WSKey 自动续期（QX + BoxJS + 青龙）

抓一次 `wskey`，定时推送到青龙 `JD_WSCK` 并自动启用，再由青龙的 `wskey转换` 脚本自动续期 `JD_COOKIE`，不用反复手动抓 `pt_key`。

## 文件位置

```text
jd/wskey/
├── scripts/
│   ├── jd_wskey_qx.js          # 抓包：京东 APP → BoxJS（无密钥）
│   └── jd_wskey_to_ql_qx.js    # 推送：BoxJS → 青龙 OpenAPI（写入并自动启用）
└── README.md                    # 本说明
```

配套订阅配置在仓库的 `qx/` 和 `boxjs/` 目录（按用途拆分，避免混用报错）。

## 订阅地址（直连 GitHub `main` 分支）

| 用途 | 导入入口 | 地址 |
|---|---|---|
| 抓包重写 | QX → 重写 → 引用 | `https://raw.githubusercontent.com/live8712/my-scripts/main/qx/jd-wskey.conf` |
| 定时推送 | QX → 任务 → 引用 | `https://raw.githubusercontent.com/live8712/my-scripts/main/qx/jd-wskey-tasks.json` |
| 配置面板 | BoxJS → 订阅 → 添加 | `https://raw.githubusercontent.com/live8712/my-scripts/main/boxjs/jd-wskey.json` |

> ⚠️ **导入注意**：
> 1. `.conf` 进「重写」、`.json` 进「任务」，**不要混在一起导入**；
> 2. `jd-wskey.conf` 为纯标准 QX 原生格式，导入时**关闭「资源解析器」**（`opt-parser=false`）即可；
> 3. 请始终使用 `main` 分支链接，不要用带 commit 哈希的历史链接，否则后续更新不会同步。

## 完整使用步骤

1. **QX 导入订阅**
   - 设置 → 重写 → 引用 → 添加 `jd-wskey.conf`（关闭资源解析器）；
   - 设置 → 任务 → 引用 → 添加 `jd-wskey-tasks.json`。
2. **BoxJS 配置青龙凭据**
   - 打开 BoxJS → 订阅 → 添加 `boxjs/jd-wskey.json`；
   - 进入「京东WSKey → 青龙」面板，填入：
     - **青龙地址**：如 `http://192.168.68.88:5700`（末尾不要带 `/`）；
     - **Client ID / Client Secret**：在青龙「系统设置 → 应用设置」新建应用获取，权限勾选 **环境变量**。
   - 点底部「保存」。
3. **抓一次 `wskey`**
   - 确保 QX 已开启 **MitM**、**重写** 且已安装信任证书；
   - 打开京东 APP，刷新「首页」或「我的」；
   - 弹出通知 **「京东 wskey · 已写入 BoxJS」** 即抓取成功（脚本覆盖 `api.m.jd.com` / `im-x.jd.com` / `mars.jd.com`，会自动兼容 `pin` / `pt_pin` 并跨请求补齐）；
   - **抓到后建议立即关闭 `jd-wskey` 重写开关**（QX → 风车 → 重写 → 引用 → 关掉开关，不用删除），等以后 `wskey` 过期时再打开重抓即可。
4. **推送到青龙**
   - 在 QX 任务列表手动运行一次「wskey推送青龙」；
   - 弹出 **「wskey→青龙 · 成功：JD_WSCK 已写入且已启用」** 即完成（之后每 6 小时自动同步一次）。
5. **青龙端自动转换 `JD_COOKIE`**
   - 在青龙定时任务中启用 **`6dylan6_jdpro/jd_wskey.py`**（仅启用这一个即可，其他旧转换任务保持禁用）；
   - 建议将定时规则改为 **`45 2,10,18 * * *`**（每天早中晚检测一次，有效则跳过，过期自动续期）。

## 密钥安全说明

- 仓库为公开仓库（QX 拉取脚本不带认证头，私有仓库无法拉取），**脚本本身不含任何密钥**；
- 青龙地址、Client ID、Secret 以及抓到的 `JD_WSCK` 仅保存在你本机 BoxJS 的 `$prefs` 中；
- 如改用脚本顶部 `MANUAL_*` 手动填写，切勿再上传至公开仓库。

## 常见问题

| 现象 | 排查方式 |
|---|---|
| 提示「未配置」 | 检查 BoxJS 面板三项是否都已填写并点击「保存」 |
| 提示「请求失败 / 超时」 | 确认手机当前网络能访问青龙地址（外出需开启回家代理/中转） |
| 提示「拿 token 失败」 | 检查青龙 Client ID / Secret 是否正确、应用是否已勾选「环境变量」权限 |
| `JD_WSCK` 已启用但 `JD_COOKIE` 还是禁用 | 手动运行一次青龙的 `6dylan6_jdpro/jd_wskey.py` 即可立即转换续期 |
