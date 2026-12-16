# Kaleido — ECharts SSR 图表渲染服务

把结构化数据渲染成静态图片（PNG）的 HTTP 服务，供大模型调用。
纯 JS（ECharts 5.6 SSR + resvg），零原生依赖，支持 **离线私有化部署**（主流Linux,创信欧拉 / 龙蜥等国产 Linux，x86_64）。

- 安装部署文档：`docs/DEPLOYMENT.md`
- 接口文档：`docs/API.md`
- 需求设计：`docs/REQUIREMENTS.md`
- 大模型契约：`src/schema/prompt.md`

---

## 1. 功能清单（当前支持）

### 1.1 接口与输出
- **接口**：`POST /api/render`（JSON 入参），配套 `GET /health` 健康检查、`GET /images/{filename}` 图片下载。
- **输出模式**：`base64`（内联 `data:image/png;base64,...`）与 `url`（落盘 + 下载地址）二选一。
- **统一响应体**：`{success, code, message, data}`，带明确错误码，机器易解析。
- **标题必填**：`title` 为 chart / table 通用必填项（≤200 字符），URL 模式同时用于生成图片文件名。

### 1.2 图表（type: chart）
- **8 种基础类型**：折线 `line`、柱状 `bar`、分组柱 `groupedBar`、堆积柱 `stackedBar`、饼图 `pie`、散点 `scatter`、气泡 `bubble`、雷达 `radar`。
- **混合类型**：单图内每条 series 可独立指定 `kind`，折线 + 柱等自由组合。
- **多宫格**：`cols` × `rows` 像素级布局，一次请求生成 N 列 M 行组合大图。
- **分析增强**：Y 轴均线 `avgLines`（自动均值 `type:'average'` / 固定值 `type:'fixed'`）+ 阈值线 `threshold`。
- **逃生通道**：`data.option` 可原样透传 ECharts option，满足高级定制。

### 1.3 表格（type: table）
- **ECharts graphic 绘制**：与图表同一渲染引擎，风格天然统一。
- **四级字号分级**：标题 32 / 表头 16 / 单元格 14 / 副文本 12，层次分明。
- **全部居中**：标题、表头、单元格均居中，视觉规整。
- **涨跌双色**：`[值, 百分比]` 单元格，红涨↑绿跌↓ + 箭头，符合国内阅读习惯。
- **两行文本单元格**：`{text, sub, type:'twoLine'}` 支持主副两行。
- **多行表头**：表头 `title` 用 `\n` 换行，自动撑高列宽与画布。
- **普通表格**：无百分比的纯文本表格同样支持。

### 1.4 主题与水印
- **4 套主题**：`ocean`（默认深蓝）/ `sky` / `indigo` / `slate`，统一蓝色主基调。
- **水印**：图表 / 表格通用，斜向平铺；可传字符串简写，或对象精细控制 `text / opacity / fontSize / color / rotate / gapX / gapY`。

### 1.5 并发与安全
- **并发**：Node cluster 多进程，worker 数按 CPU 核数；单 worker 并发上限 + 429 限流；worker 崩溃自动拉起。
- **安全命名**：URL 图片按 `{标题}_{时间戳}_{6位随机}.png` 命名，独占创建 + 冲突重试，并发不重名、不覆盖。
- **TTL 清理**：URL 图片按 `IMAGE_TTL_HOURS` 自动过期清理，磁盘不膨胀。
- **请求防护**：请求体大小上限（默认 5MB）+ 全字段参数校验。

---

## 2. 目录结构

```
Kaleido/
├── Agent.md               项目长期记忆
├── docs/REQUIREMENTS.md   详细需求设计
├── src/
│   ├── server.js          cluster 入口
│   ├── router.js          路由 / 校验 / 响应
│   ├── config.js          配置（环境变量）
│   ├── themes.js          4 套主题
│   ├── util.js            日志 / 工具
│   ├── render/index.js    渲染调度（SSR → SVG → PNG）
│   ├── render/chart.js    图表 option 构建
│   ├── render/table.js    表格 graphic 构建
│   ├── render/layout.js   像素级 grid 布局
│   ├── output/index.js    base64 / 落盘 / 清理
│   └── schema/
│       ├── validate.js    参数校验 + 错误码
│       └── prompt.md      给大模型的契约提示词
├── output/                URL 模式图片输出目录
├── logs/                  日志
├── assets/fonts/          随项目携带的中文字体（部署用）
├── start.sh
└── package.json
```

---

## 3. 离线部署（openEuler / Anolis，x86_64）

### 3.1 准备离线包（在联网的 x86_64 机器上）

1. 目录整体打包（含 `node_modules`）：

```bash
# 若 node_modules 未带上，先在联网机安装（需与服务端 Node 大版本一致）
npm install --production
tar czf kaleido-offline.tar.gz Kaleido
```

2. Node.js：从 nodejs.org 下载 `node-v20.x-linux-x64.tar.xz`（或 22.x LTS）。
3. 中文字体：准备 `wqy-microhei.ttc`（或思源黑体 `NotoSansCJKsc-Regular.otf`）。

把以上三样拷进内网机器。

### 3.2 目标机安装

```bash
# 1) 安装 Node
tar xJf node-v20.x-linux-x64.tar.xz -C /opt/
ln -sf /opt/node-v20.x-linux-x64/bin/node /usr/local/bin/node
ln -sf /opt/node-v20.x-linux-x64/bin/npm  /usr/local/bin/npm
node -v

# 2) 解压项目
tar xzf kaleido-offline.tar.gz -C /opt/
cd /opt/Kaleido

# 3) 安装中文字体（关键：不装图表中文全是方块）
mkdir -p /usr/share/fonts/kaleido
cp assets/fonts/*.ttc /usr/share/fonts/kaleido/ 2>/dev/null || cp wqy-microhei.ttc /usr/share/fonts/kaleido/
fc-cache -fv
fc-list | grep -iE "wenquanyi|noto.*cjk|microhei"   # 确认已识别

# 4) 启动
chmod +x start.sh
./start.sh
# 或前台调试：./start.sh foreground
```

### 3.3 systemd 服务（可选）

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
ExecStart=/usr/local/bin/node src/server.js
Restart=always
RestartSec=3

[Install]
WantedBy=multi-user.target
```

```bash
systemctl daemon-reload
systemctl enable --now kaleido
systemctl status kaleido
```

---

## 4. 环境变量配置

| 变量 | 默认 | 说明 |
|---|---|---|
| `PORT` | 3000 | 服务端口 |
| `HOST` | 0.0.0.0 | 监听地址 |
| `WORKERS` | CPU 核数 | cluster worker 数 |
| `MAX_CONCURRENT` | 2 | 单 worker 同时渲染上限，超了返回 429 |
| `MAX_BODY_BYTES` | 5MB | 请求体上限 |
| `IMAGE_TTL_HOURS` | 24 | URL 图片保留小时数，<=0 不清理 |
| `DEFAULT_OUTPUT` | base64 | 默认输出模式，可设 url |
| `BASE_URL` | 空 | URL 模式拼下载地址用；空则取请求 Host |
| `RENDER_TIMEOUT` | 30000 | 渲染超时(ms) |

---

## 5. 快速验证

```bash
# 健康检查
curl http://127.0.0.1:3000/health

# 单图折线（base64）
curl -s -X POST http://127.0.0.1:3000/api/render \
  -H 'Content-Type: application/json' \
  -d '{
    "type":"chart","theme":"ocean","title":"销售额趋势",
    "data":{"charts":[{
      "kind":"line","title":"月度销售额",
      "categories":["1月","2月","3月"],
      "series":[{"name":"销售额","data":[120,200,150]}],
      "avgLines":[{"type":"average","label":"均值"}],
      "threshold":[{"value":180,"label":"目标"}]
    }]}
  }'

# url 模式
curl -s -X POST http://127.0.0.1:3000/api/render \
  -H 'Content-Type: application/json' \
  -d '{"type":"chart","output":"url","data":{"charts":[{"kind":"bar","categories":["A","B"],"series":[{"name":"v","data":[3,5]}]}]}}'

# 加水印（所有图表/表格通用）：watermark 传水印文字，或对象自定义
curl -s -X POST http://127.0.0.1:3000/api/render \
  -H 'Content-Type: application/json' \
  -d '{
    "type":"chart","theme":"ocean","title":"销售额趋势",
    "watermark":"内部资料 禁止外传",
    "data":{"charts":[{"kind":"line","categories":["1月","2月","3月"],"series":[{"name":"销售额","data":[120,200,150]}]}]}
  }'

# 水印精细控制（字号/透明度/颜色/角度/间距）
# "watermark":{"text":"内部资料","opacity":0.14,"fontSize":24,"color":"#64748b","rotate":-30,"gapX":240,"gapY":150}
```

返回示例：

```json
{"success":true,"code":0,"message":"ok","data":{"output":"base64","mime":"image/png","image":"data:image/png;base64,...","width":900,"height":560}}
```

```json
{"success":true,"code":0,"message":"ok","data":{"output":"url","mime":"image/png","url":"http://127.0.0.1:3000/images/%E9%94%80%E5%94%AE%E9%A2%9D%E8%B6%8B%E5%8A%BF_20261216-110000-256_ab12cd.png","filename":"销售额趋势_20261216-110000-256_ab12cd.png","expiresAt":"2026-12-17T03:01:15.256Z","width":900,"height":560}}
```

完整入参说明见 `docs/REQUIREMENTS.md` 第 3 节。

> `title` 为必填项。URL 模式图片按 `{标题}_{YYYYMMDD-HHmmss-SSS}_{6位随机}.png` 命名（如 `销售额趋势_20261216-110000-256_ab12cd.png`），落盘用独占创建 + 冲突重试，并发调用不会重名或互相覆盖。

---

## 6. 并发说明

- cluster 模式：master fork `WORKERS` 个 worker 共享同一端口，请求自动分发，真正跑满多核。
- 每个请求独立 `echarts.init` → 渲染 → `dispose`，无共享状态，线程安全。
- 单 worker 并发超过 `MAX_CONCURRENT` 返回 `HTTP 429 / code 4290`，调用方重试即可。
- worker 异常退出自动拉起；内存较小的机器可把 `WORKERS` 调低。

---

## 7. 错误码

| code | 含义 |
|---|---|
| 0 | 成功 |
| 4000 | 参数错误（JSON/字段格式） |
| 4001 | 缺少必填字段 |
| 4002 | type 不支持 |
| 4003 | 图表 kind 不支持 |
| 4004 | theme 不支持 |
| 4005 | 数据格式错误 |
| 4290 | 服务繁忙（限流） |
| 5000 | 渲染内部错误 |
| 5001 | 文件落盘失败 |
