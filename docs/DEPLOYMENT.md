# Kaleido 安装部署文档

> 适用版本：v0.1　|　适用系统：openEuler（欧拉）、Anolis（龙蜥）等国产 Linux，x86_64
> 部署形态：**离线、私有化、内网**，无外网依赖，零原生编译（纯 JS）
> 相关文档：[接口文档](./API.md) ｜ [需求设计](./REQUIREMENTS.md) ｜ [大模型调用契约](../src/schema/prompt.md)

---

## 1. 环境要求

| 项目 | 要求 | 说明 |
|---|---|---|
| 操作系统 | openEuler 20.03 / 22.03 LTS、Anolis 8.x | 其他 x86_64 Linux（CentOS 7+、麒麟、统信）同样适用 |
| CPU 架构 | x86_64 | `uname -m` 输出 `x86_64` |
| Node.js | **18 LTS 及以上**（推荐 20 / 22 LTS） | 必须是 Linux x64 版；不依赖 npm 联网，只要 `node` 可执行文件 |
| 内存 | 最低 2 GB，建议 4 GB+ | 单张图渲染峰值约 30~80 MB；多 worker 并发时按 `WORKERS × MAX_CONCURRENT` 估算 |
| 磁盘 | 项目约 60 MB（含 node_modules）+ 输出目录 | URL 模式图片会落盘，按 `IMAGE_TTL_HOURS` 定期清理 |
| 中文字体 | **必须**：`wqy-microhei.ttc` 或思源黑体 `NotoSansCJKsc-Regular.otf` | 不装中文字体，图里所有中文会变成方块 |
| 端口 | 默认 `3000`（可改） | 需对调用方（大模型平台 / Dify 等）放通 |

> 本项目 **无任何原生依赖**：ECharts SSR 纯 JS 渲染 + `@resvg/resvg-js` 预编译二进制，不需要 gcc、cairo、chrome 等，离线部署只需拷文件。

---

## 2. 部署包组成

```
Kaleido/
├── src/                    源码（server/router/config/themes/render/output/schema）
├── node_modules/           依赖（echarts 5.6.0、@resvg/resvg-js 等，随包携带）
├── assets/fonts/           预留放置中文字体的位置
├── docs/                   需求设计、接口文档、部署文档
├── scripts/gen-samples.js  示例图生成脚本（可选，验收用）
├── output/                 URL 模式图片输出目录（运行时可写）
├── logs/                   运行日志目录（运行时可写）
├── start.sh                启动脚本
└── package.json
```

---

## 3. 离线部署步骤

### 3.1 在联网机器上准备离线包（x86_64）

需要准备三样东西，拷进内网机器：

**① 项目包**（含 `node_modules`）

> **平台提示**：下面的打包命令是 **Linux / macOS 的 bash 写法**，用 `\` 续行。
> 在 **Windows PowerShell** 中不能直接粘贴：`\` 不是续行符，会被当成参数传给 tar；
> `--exclude=...` 行首的 `--` 会被 PowerShell 当成一元运算符而报 `MissingExpressionAfterOperator`。
> 在 Windows 上请用下方的 PowerShell 版本（写成一行，或用反引号 `` ` `` 续行）。

**Linux / macOS（bash）**：

```bash
# 如果项目目录还没有 node_modules，先在联网机安装（Node 大版本需与目标机一致）
cd Kaleido
npm install --production --no-audit --no-fund

# 打包（排除运行时产物）
cd ..
tar czf kaleido-offline.tar.gz \
  --exclude='Kaleido/output/*.png' \
  --exclude='Kaleido/logs/*' \
  --exclude='Kaleido/node_modules/.cache' \
  Kaleido
```

**Windows（PowerShell）**，`\` 换成反引号续行，或直接写成一行：

```powershell
cd D:\nodejs_pj\Kaleido
npm install --production --no-audit --no-fund
cd ..
tar czf kaleido-offline.tar.gz `
  --exclude="Kaleido/output/*.png" `
  --exclude="Kaleido/logs/*" `
  --exclude="Kaleido/node_modules/.cache" `
  Kaleido
```

一行式（最省事，避免反引号后带空格的坑）：

```powershell
tar czf kaleido-offline.tar.gz "--exclude=Kaleido/output/*.png" "--exclude=Kaleido/logs/*" "--exclude=Kaleido/node_modules/.cache" Kaleido
```

> 注意：`tar.exe` 必须是能处理该 exclude 语法的版本（Windows 10/11 自带 bsdtar 或 Git Bash 的 GNU tar 均可）。
> 若 exclude 不生效导致把 `output/*.png` 也打进去，不影响部署，只是包略大。

**② Node.js 运行时**：从 nodejs.org 下载 `node-v20.x-linux-x64.tar.xz`（或 22.x LTS）。

**③ 中文字体**：`wqy-microhei.ttc`（文泉驿微米黑，约 4 MB，最常用）或 `NotoSansCJKsc-Regular.otf`（思源黑体）。

### 3.2 目标机安装

以下以安装到 `/opt/Kaleido` 为例（可用 `root` 或有 sudo 权限的账号）。

```bash
# 1) 安装 Node.js（免安装，解压即用）
tar xJf node-v20.x-linux-x64.tar.xz -C /opt/
ln -sf /opt/node-v20-linux-x64/bin/node /usr/local/bin/node
node -v          # 期望输出 v20.x.x

# 2) 解压项目
tar xzf kaleido-offline.tar.gz -C /opt/
cd /opt/Kaleido

# 3) 安装中文字体（关键步骤，不可省略）
mkdir -p /usr/share/fonts/kaleido
cp /path/to/wqy-microhei.ttc /usr/share/fonts/kaleido/
# 也可顺手放进项目 assets/fonts/ 作为备份留存
cp /path/to/wqy-microhei.ttc assets/fonts/ 2>/dev/null || true
fc-cache -fv
fc-list | grep -iE "wenquanyi|microhei|noto.*cjk"   # 能列出字体即成功
# 若系统没有 fc-cache（fontconfig 缺失），可用系统离线源安装 fontconfig，或直接跳到第 4 步验证中文是否正常

# 4) 目录与权限
chmod +x start.sh
mkdir -p output logs
# 若用非 root 账号运行，请确保该账号对 output/ logs/ 有写权限：
# chown -R kaleido:kaleido /opt/Kaleido/output /opt/Kaleido/logs

# 5) 启动
./start.sh                # 后台运行
# 或前台调试（排障用）：
# ./start.sh foreground
```

### 3.3 启动方式

**方式 A：start.sh（推荐快速验证）**

```bash
cd /opt/Kaleido
./start.sh
# 输出：Kaleido started pid=xxxx port=3000 workers=N
# 日志：logs/kaleido.out 与 logs/kaleido-YYYY-MM-DD.log
```

停止服务：`sudo pkill -9 -f "src/server.js"`，再用 `ss -lntp | grep 3000` 确认端口已释放。

> 为什么用这条命令：`start.sh` 后台启动的是 cluster 多进程——1 个 master + N 个 worker，二者命令行分别是 `node src/server.js`（相对路径，不含 "Kaleido" 字样）和 `node /opt/Kaleido/src/server.js`（绝对路径）。用 `src/server.js` 作为匹配串能同时命中 master 和所有 worker，一次杀干净；如果只杀 worker（如 `pkill -f Kaleido`），master 还活着会立刻把 worker 重新 fork 回来，端口一直被占用。进程通常以 root 运行，普通用户需加 `sudo`；`-9` 确保强制退出。

**方式 B：systemd 托管（生产推荐）**

`/etc/systemd/system/kaleido.service`：

```ini
[Unit]
Description=Kaleido chart render service
After=network.target

[Service]
Type=simple
WorkingDirectory=/opt/Kaleido
Environment=PORT=3000
Environment=WORKERS=4
Environment=MAX_CONCURRENT=2
Environment=IMAGE_TTL_HOURS=24
ExecStart=/usr/local/bin/node src/server.js
Restart=always
RestartSec=3
# 如需非 root 运行，取消注释并改为已授权账号：
# User=kaleido
# Group=kaleido

[Install]
WantedBy=multi-user.target
```

```bash
systemctl daemon-reload
systemctl enable --now kaleido
systemctl status kaleido
journalctl -u kaleido -f          # 查看实时日志
```

**方式 C：开机自启脚本（无 systemd 的极简环境）**

在 `/etc/rc.local` 末尾追加：

```bash
su - root -c 'cd /opt/Kaleido && ./start.sh'
```

### 3.4 防火墙 / 安全组

```bash
# firewalld（欧拉/龙蜥默认）
firewall-cmd --permanent --add-port=3000/tcp
firewall-cmd --reload
```

如经 Nginx 反向代理，可只放通 80/443，见第 7 节。

---

## 4. 环境变量配置

全部通过环境变量配置，无需改代码（定义见 `src/config.js`）：

| 变量 | 默认值 | 说明 |
|---|---|---|
| `PORT` | `3000` | 服务监听端口 |
| `HOST` | `0.0.0.0` | 监听地址；仅本机反代时可设 `127.0.0.1` |
| `WORKERS` | CPU 核数（`os.cpus().length`） | cluster 多进程数量，见第 5 节调优 |
| `MAX_CONCURRENT` | `2` | 单 worker 同时渲染上限，超出返回 `HTTP 429 / code 4290` |
| `MAX_BODY_BYTES` | `5242880`（5 MB） | 单个请求体上限，超出返回 413 |
| `IMAGE_TTL_HOURS` | `24` | URL 模式图片保留时长（小时），`<=0` 表示不自动清理 |
| `DEFAULT_OUTPUT` | `base64` | 请求未传 `output` 时的默认输出模式，可设 `url` |
| `BASE_URL` | 空 | URL 模式拼下载地址用（如 `http://10.0.0.5:3000`）；留空则取请求的 `Host` 头 |
| `RENDER_TIMEOUT` | `30000` | 渲染超时配置项（ms，预留） |
| `KALEIDO_CLEANER` | 未设置 | 设为 `0` 时关闭过期图片定时清理（默认每 30 分钟清理一次） |

systemd 中直接写 `Environment=KEY=VALUE`；`start.sh` 方式可 `export` 或前置变量：

```bash
PORT=8080 WORKERS=4 MAX_CONCURRENT=3 ./start.sh
```

---

## 5. 并发与性能调优

服务采用 **Node cluster 多进程**，master 只负责 fork 与拉起，worker 各自监听同一端口、处理请求；渲染无共享状态（每次请求独立 `echarts.init` → 渲染 → `dispose`），可安全并发。

**并发容量 ≈ `WORKERS × MAX_CONCURRENT`**（超出的请求被限流返回 429，调用方重试即可）。

调优建议：

| 机器配置 | 建议 `WORKERS` | 建议 `MAX_CONCURRENT` | 说明 |
|---|---|---|---|
| 2 核 2 GB | 2 | 1~2 | 内存紧张，宁少勿多 |
| 4 核 4 GB | 4 | 2 | 默认推荐 |
| 8 核 8 GB+ | 6~8 | 2~3 | 留 1~2 核给系统和日志 |
| 16 核 16 GB+ | 12~16 | 2~3 | 大图（1600×1200、3×3 九宫格）渲染更吃 CPU |

注意点：

- `WORKERS` 不宜直接拉到核数上限：每张图渲染会占用几十 MB 内存，峰值内存 ≈ `WORKERS × MAX_CONCURRENT × 单图峰值`。
- 单次渲染是同步 CPU 计算（ECharts SSR + resvg），**多进程才是真并行**，单 worker 调大 `MAX_CONCURRENT` 不会变快，只是允许多排队，建议保持 2~3。
- 典型耗时参考（x86_64 4 核，测试环境）：单图约 0.5~1.5 s，3×3 九宫格约 1.5~3 s。
- 调用方（Dify HTTP 节点 / 大模型工具）建议超时设 30 s，收到 `429/4290` 退避重试 1~2 次。

---

## 6. 部署后验证

```bash
# 1) 健康检查
curl -s http://127.0.0.1:3000/health
# {"success":true,"code":0,"message":"ok","data":{"status":"ok","pid":12345}}

# 2) 图表渲染（base64 模式）
curl -s -X POST http://127.0.0.1:3000/api/render \
  -H 'Content-Type: application/json' \
  -d '{
    "type":"chart","theme":"ocean","title":"部署验收",
    "data":{"charts":[{
      "kind":"line","title":"月度销售额",
      "categories":["1月","2月","3月"],
      "series":[{"name":"销售额","data":[120,200,150]}],
      "avgLines":[{"type":"average","label":"均值"}]
    }]}
  }' | head -c 200
# {"success":true,"code":0,"message":"ok","data":{"output":"base64",...,"image":"data:image/png;base64,..."}}

# 3) URL 模式（验证落盘与下载）
curl -s -X POST http://127.0.0.1:3000/api/render \
  -H 'Content-Type: application/json' \
  -d '{
    "type":"table","output":"url","theme":"ocean","title":"部署验收表",
    "data":{"columns":[{"title":"指标","width":120},{"title":"数值","width":120,"type":"delta"}],
            "rows":[["数据流量",[66.81,72.19]],["用户数",[1745,-10.97]]]}
  }'
# 取返回的 data.url 下载图片，确认能正常打开、中文不是方块

# 4) 生成整套示例图做目检（可选）
cd /opt/Kaleido && node scripts/gen-samples.js     # 21 张样例输出到 output/
```

验收标准：

- `/health` 返回 `success:true`；
- 渲染返回 `code:0`，下载的图片中文标题、图例、坐标轴正常显示（不是方块）；
- 表格涨跌列呈现红色↑ / 绿色↓；
- 多个并发请求均返回 200（无 500 / 无文件名冲突）。

---

## 7. 反向代理（可选）

如需统一域名/HTTPS/鉴权，可在 Nginx 前置：

```nginx
server {
    listen 80;
    server_name kaleido.example.local;

    client_max_body_size 6m;          # 略大于 MAX_BODY_BYTES

    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_read_timeout 60s;       # 大图/高并发时留足
    }
}
```

> URL 模式返回的下载地址基于请求的 `Host` 头（或 `BASE_URL`），经反代时会自动带上对外域名，无需额外配置。

---

## 8. 运行时文件、日志与清理

| 路径 | 内容 | 说明 |
|---|---|---|
| `output/` | URL 模式生成的 PNG | 文件名 `{标题}_{YYYYMMDD-HHmmss-SSS}_{6位随机}.png`，见接口文档；默认保留 24 小时，后台每 30 分钟清理过期文件 |
| `logs/kaleido-YYYY-MM-DD.log` | 按天日志 | 含 `render ok/fail`、worker 启动/重启、清理记录 |
| `logs/kaleido.out` | start.sh 方式的标准输出 | systemd 方式则进 journald |

- 日志无自动轮转，长期运行建议配 `logrotate` 或定期清理旧日志文件；
- `output/` 若短期内图片量大，注意磁盘容量；可将 `IMAGE_TTL_HOURS` 调小（如 6）；
- 时间戳取服务器**本地时区**，请确认系统时区正确（`timedatectl`）。

---

## 9. 升级 / 回滚 / 卸载

```bash
# 升级：停服务 → 备份旧目录 → 解压新包 → 启动 → 验收
systemctl stop kaleido
mv /opt/Kaleido /opt/Kaleido.bak.$(date +%Y%m%d)
tar xzf kaleido-new.tar.gz -C /opt/
cd /opt/Kaleido && chmod +x start.sh && mkdir -p output logs
systemctl start kaleido
curl -s http://127.0.0.1:3000/health

# 回滚
systemctl stop kaleido
rm -rf /opt/Kaleido && mv /opt/Kaleido.bak.xxxx /opt/Kaleido
systemctl start kaleido

# 卸载
systemctl disable --now kaleido
rm -f /etc/systemd/system/kaleido.service && systemctl daemon-reload
rm -rf /opt/Kaleido /usr/share/fonts/kaleido
```

---

## 10. 常见问题排查

| 现象 | 原因 | 处理 |
|---|---|---|
| 图里中文全是方块 | 系统没装中文字体，或字体缓存未刷新 | 拷入 `wqy-microhei.ttc` 到 `/usr/share/fonts/` → `fc-cache -fv` → `fc-list` 确认 → 重启服务 |
| 启动报 `EADDRINUSE` | 端口被占用（常见：残留旧进程或重复执行 start.sh） | `sudo pkill -9 -f "src/server.js"` 杀掉 master + 全部 worker，`ss -lntp \| grep 3000` 确认释放；或换 `PORT` |
| 日志反复 `worker exited (code=5) restarting` | 多个残留 master 抢同一端口，或端口无权限 | 清掉所有 `node src/server.js` 进程后单实例启动；确认端口未被占用 |
| 请求返回 429 / code 4290 | 并发超过 `WORKERS × MAX_CONCURRENT` | 调用方重试即可；或调大 `WORKERS`（并确认内存充足） |
| 请求返回 413 / 4000 请求体过大 | 请求体超 `MAX_BODY_BYTES`（默认 5MB） | 精简数据或调大该变量 |
| `Cannot find module 'echarts'` | `node_modules` 没随包拷过去 | 重新打包（含 node_modules） |
| `Permission denied` 写 `output/` 或 `logs/` | 运行账号无写权限 | `chown -R <账号> /opt/Kaleido/output /opt/Kaleido/logs` |
| `node: command not found` | Node 软链未建或 PATH 不含 | 建软链到 `/usr/local/bin/node`，或 systemd 里写绝对路径 |
| URL 模式返回的图片打不开 | 下载地址的 Host 不对（多网卡/反代）或图片已过期 | 设 `BASE_URL=http://对外地址:端口`；确认 `IMAGE_TTL_HOURS` 未过期 |
| 渲染超时 / 大图很慢 | worker 数太少或机器内存不足 | 见第 5 节调优；适当减少单次指标数或画布尺寸 |
| 日志里 worker 频繁 `exited (code=1) restarting` / 日志暴涨 | 端口被占或残留 master 抢端口，worker 反复重启 | `sudo pkill -9 -f "src/server.js"` 杀干净后用 `ss -lntp \| grep 3000` 确认；再 `./start.sh` 重启 |
| 日志里 worker 频繁重启（OOM） | 进程被系统杀掉 | 查看 `dmesg -T \| grep -i oom`；下调 `WORKERS`/`MAX_CONCURRENT` |

**验证 Node 与字体是否就绪的快速命令：**

```bash
node -v
fc-list | grep -iE "wenquanyi|microhei|noto.*cjk"
curl -s http://127.0.0.1:3000/health
```

---

## 11. 安全建议

- 服务本身**未内置鉴权**（按需求属二期），内网部署时建议：仅对调用方网段开放 3000 端口（`firewall-cmd` rich rule 或主机防火墙），或在 Nginx 层加 IP 白名单 / Token 校验。
- 上传/请求仅接受 JSON，输出图片固定为 PNG，`/images/{filename}` 已做路径穿越防护（只取 basename 且仅允许 `.png`）。
- 建议用非 root 账号运行；`output/`、`logs/` 独立授权。
- 大模型调用契约见 `src/schema/prompt.md`，可按需同步到你们的平台提示词中。
