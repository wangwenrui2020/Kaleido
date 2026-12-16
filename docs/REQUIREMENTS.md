# Kaleido — 详细需求设计

> ECharts SSR 图表渲染服务：把结构化数据/option 转成静态图片，供大模型通过 HTTP API 调用。
> 目标环境：企业内网、离线、私有化部署，欧拉 / 龙蜥等国产 Linux。
> 版本：v0.1（需求确认稿）　日期：2026-12-16

---

## 1. 项目定位

### 1.1 一句话定义

一个跑在本地的 HTTP 服务：大模型（或任意客户端）POST 一段 JSON 进来，服务用 **ECharts 服务端渲染（SSR）** 把它画成静态图片，返回**图片下载地址**或**base64**，并附带成功/失败状态。

### 1.2 为什么是 ECharts SSR

- **纯 JS、零原生依赖**：ECharts 5.3+ 的 `renderer:'svg', ssr:true` 不需要浏览器、不需要 node-canvas，只要有 Node 就能跑。离线、国产 CPU、国产 OS 都通吃。
- **许可干净**：Apache-2.0，政企闭源交付无 AGPL 类风险。
- **图表能力全覆盖**：折线/饼/柱/散点/气泡/雷达等 ECharts 原生支持的类型都在范围内。
- **LLM 友好**：ECharts option 的中文语料极大，模型生成成功率高。

### 1.3 输出链路

```
JSON 入参 → 参数校验 → 主题注入 → 构建 ECharts option → echarts.init(ssr) → renderToSVGString() → Resvg 转 PNG → base64 或 落盘返回 URL
```

- SVG 作为中间态（矢量、无损），PNG 为最终交付格式。
- 全程服务端完成，不依赖任何客户端渲染。

### 1.4 关键约束（来自前期验证）

1. **所有视觉必须在 ECharts 能力范围内**：表格也用 `graphic` 组件画，不引入第二套渲染引擎。
2. **颜色值**：十六进制 / rgba / `LinearGradient` 渐变，ECharts 全部原生支持。
3. **中文字体**：离线系统必须预装中文字体（如 `wqy-microhei` / 思源黑体），`fontFamily` 显式指定，否则出方块。
4. **graphic 文本居中**：必须同时设 `left:'center'` + `style.textAlign:'center'` 才真正居中（已踩坑验证）。
5. **SSR 必须显式传 width/height**，不支持响应式。
6. **涨红跌绿**：沿用 A 股/国内习惯，上升红、下降绿，带 ↑↓ 箭头。

---

## 2. 总体架构

```
                      ┌──────────────────────────────────────┐
  大模型 / 客户端  ──►  │  HTTP 服务 (Node 原生 http)            │
  POST /api/render     │  ├─ 路由 & 参数校验                    │
                      │  ├─ 渲染调度 (chart / table)           │
                      │  ├─ 主题注入 (4 套)                     │
                      │  ├─ ECharts SSR → SVG                  │
                      │  └─ Resvg → PNG → base64 / 落盘        │
                      └──────────────┬───────────────────────────┘
                                     │
                    ┌────────────────┴────────────────┐
                    ▼                                 ▼
          ┌──────────────────┐              ┌──────────────────┐
          │ base64 模式       │              │ URL 模式          │
          │ 直接返回 data URI │              │ 落盘 output/ +    │
          │                  │              │ GET /images/ 下载 │
          └──────────────────┘              └──────────────────┘
```

### 2.1 并发架构（cluster 多进程）

- 采用 Node 内置 `cluster`，master 按 CPU 核数 fork worker，共享 3000 端口。
- 每个 worker 独立持有 ECharts/Resvg 实例，**无共享状态**（每次请求 `init` → `dispose`），线程安全。
- worker 崩溃自动拉起；单 worker 设并发上限（如 2），超限返回 429 让调用方重试。
- worker 数、单 worker 并发上限均做环境变量可配。

### 2.2 模块划分（目录结构，供后续开发）

```
Kaleido/
├── Agent.md                 # 项目长期记忆（本文件同级）
├── docs/
│   └── REQUIREMENTS.md      # 本文档
├── src/
│   ├── server.js            # cluster 主进程 + worker HTTP 服务入口
│   ├── router.js            # 请求路由
│   ├── config.js            # 配置读取（端口、worker 数、输出目录等）
│   ├── themes.js            # 4 套主题定义
│   ├── render/
│   │   ├── index.js         # 渲染总调度：按 type 分派
│   │   ├── chart.js         # 图表：语义/option → option → SSR
│   │   ├── table.js         # 表格：graphic 组件画表
│   │   └── layout.js        # 多图表 grid 编排（N 列 M 行）
│   ├── schema/
│   │   ├── validate.js      # 入参校验 + 错误码
│   │   └── prompt.md        # 给大模型的输出契约/schema 提示词
│   ├── output/
│   │   ├── base64.js        # base64 输出
│   │   └── file.js          # 落盘 + 文件名 + 过期清理
│   └── util.js              # 日志、ID 生成等
├── output/                  # URL 模式图片存放目录（运行时生成）
├── assets/fonts/            # 随项目携带的中文字体（离线部署用）
├── package.json
├── start.sh                 # 启动脚本
└── README.md                # 部署说明（后续开发产出）
```

---

## 3. API 接口设计

### 3.1 总览

| 项 | 说明 |
|---|---|
| 协议 | HTTP/1.1 |
| 方法 | POST |
| 路径 | `/api/render` |
| Content-Type | `application/json; charset=utf-8` |
| 认证 | 内网私有部署，默认无认证；预留 `token` 头可选（阶段二） |
| 端口 | 默认 3000，可配 |

辅助接口：
- `GET /health` — 健康检查，返回 `{"status":"ok","workers":N}`。
- `GET /images/{filename}` — 下载 URL 模式生成的图片（静态服务）。

### 3.2 入参（Request Body）

#### 3.2.1 顶层字段

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `type` | string | 是 | `chart` / `table` |
| `output` | string | 否 | `base64` / `url`，默认 `base64` |
| `theme` | string | 否 | `ocean` / `sky` / `indigo` / `slate`，默认 `ocean` |
| `width` | number | 否 | 图片宽度(px)，默认按内容自适应（单图 900、多宫格按列数） |
| `height` | number | 否 | 图片高度(px)，默认按内容自适应 |
| `filename` | string | 否 | URL 模式自定义文件名（不含扩展名），缺省则按「标题_时间_随机」自动生成；重名时自动追加时间+随机避免覆盖 |
| `title` | string | **是** | 图片顶部标题栏文字，**必填**（非空，≤200 字符）；URL 模式同时用于生成图片文件名 |
| `watermark` | string \| object | 否 | 水印。字符串=水印文字；或对象 `{text, opacity, fontSize, color, rotate, gapX, gapY}`。所有输出类型（chart/table）通用 |
| `data` | object | 是 | 图表或表格的具体数据，结构随 `type` 变化 |

**`watermark` 字段说明**（ECharts `graphic` 旋转文字斜向平铺，纯 ECharts SSR 实现）：

| 字段 | 类型 | 默认 | 说明 |
|---|---|---|---|
| `text` | string | — | 水印关键字（必填），如 `"内部资料 禁止外传"` |
| `opacity` | number | 0.14 | 透明度 0~1 |
| `fontSize` | number | 自适应（≈短边/24，18~48） | 字号 px |
| `color` | string | `#64748b` | 水印文字颜色 |
| `rotate` | number | -30 | 旋转角度（度，负数=逆时针倾斜） |
| `gapX` / `gapY` | number | 按字号自适应 | 横向 / 纵向平铺间距 px（隔行错位） |

#### 3.2.2 type = `chart` 时的 `data`

采用**语义化**描述（不让大模型算 grid 坐标，这是前期定下的核心设计）。布局由服务端根据指标数自动编排。

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `cols` | number | 否 | 列数 N；不传则按图表数自动算 |
| `rows` | number | 否 | 行数 M；不传则按图表数自动算。传了则以 cols/rows 为准，单元格数 = N×M |
| `charts` | array | 是 | 图表数组，每项见下 |

`charts[]` 单项（一个子图 = 一个 grid）：

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `kind` | string | 是 | `line` / `bar` / `groupedBar` / `stackedBar` / `pie` / `scatter` / `bubble` / `radar` |
| `title` | string | 否 | 子图标题 |
| `categories` | string[] | 否 | X 轴类目（饼图/雷达用 name 代替） |
| `series` | array | 是 | 系列数组，见下 |
| `threshold` | object[] | 否 | 固定值参考线 `{value, label, color?}`，画 markLine 虚线 |
| `avgLines` | object[] | 否 | Y 轴均线 `{type, value?, seriesIndex?, label?, color?, lineType?}`，见 3.2.2.1 |
| `yMin` / `yMax` | number | 否 | Y 轴范围，用于放大细微差异（如接通率 99.x） |

`series[]` 单项：

| 字段 | 类型 | 说明 |
|---|---|---|
| `name` | string | 系列名（图例用） |
| `kind` | string | 单图混搭时指定该系列类型（如整体 bar、某系列 line）；不传则跟随子图 `kind` |
| `data` | array | 数值数组；散点/气泡为 `[[x,y],...]` / `[[x,y,size],...]`；饼图为 `[{name,value},...]` |
| `stack` | string | 堆积组的标识，同标识的系列堆叠（配合 `stackedBar`） |

#### 3.2.2.1 Y 轴均线（avgLines）

折线/柱状/散点/气泡等**直角坐标系**图表，支持在 Y 轴方向画一条或多条均线/参考线，走 ECharts `markLine` 原生能力。`charts[]` 每项的 `avgLines` 数组定义：

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `type` | string | 是 | `average`（自动取本图首条 series 数据的算术平均）/ `fixed`（固定值，需给 `value`） |
| `value` | number | 否 | `type=fixed` 时必填 |
| `label` | string | 否 | 线上标注文字，缺省显示计算/设定值 |
| `color` | string | 否 | 线色，缺省用主题阈值色 |
| `lineType` | string | 否 | `solid` / `dashed`，默认 `dashed` |

- `average` 由服务端按数据算均值后画水平线；数据更新均线自动跟着变。
- 与 `threshold`（多条固定阈值线）可同时存在，都归入 markLine.data。
- 饼图/雷达图无直角坐标系，此配置忽略。

**支持的组合形态**（细化 2 全部覆盖）：

| 场景 | 表达方式 |
|---|---|
| 单图单指标 | `charts:[1项]`，该项 `series:[1项]` |
| 单图多指标同类型 | `charts:[1项]`，`series:[多项]`，kind 相同 |
| 单图多指标不同类型（折线+柱） | `charts:[1项]`，`series` 各项用 `kind` 覆盖类型 |
| 多图各单指标同类型 | `charts:[多项]`，每项 `series:[1项]` |
| 多图各多指标同类型 | `charts:[多项]`，每项 `series:[多项]` 同 kind |
| 多图各多指标不同类型 | `charts:[多项]`，每项 `series` 用 `kind` 混搭 |
| N 列 M 行 | 传 `cols`/`rows`，服务端按 N×M 编排 grid |

> 说明：保留一条**逃生通道** `data.option`（原生 ECharts option 对象）。当语义化描述覆盖不了的高级配置时，可直接传原生 option，服务端原样 `setOption`。此路径不保证主题/布局自动注入，作为兜底。

#### 3.2.3 type = `table` 时的 `data`

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `columns` | array | 是 | 列定义，见下 |
| `rows` | array[] | 是 | 二维数据，每行一个数组，与 columns 对齐 |
| `zebra` | boolean | 否 | 斑马纹，默认 true |
| `fontSizes` | object | 否 | 字号分级覆盖，见 3.2.3.1；缺省用默认分级 |

#### 3.2.3.1 表格字号分级（标题 / 表头 / 正文）

表格内文字分三级，**各级字号必须有明显区分**，且标题、表头、单元格文字**全部居中对齐**（对齐由渲染层保证，入参无需指定）：

| 级别 | 字段 | 默认字号 | 说明 |
|---|---|---|---|
| 大标题 | `fontSizes.title` | 32px 加粗 | 顶部深蓝标题栏文字，居中 |
| 表头 | `fontSizes.header` | 16px 加粗 | 列标题，支持 `\n` 多行，居中 |
| 正文 | `fontSizes.cell` | 14px | 单元格主值，居中 |
| 副行 | `fontSizes.sub` | 12px | 单元格副行（百分比 / 两行文本 sub），居中 |

- `fontSizes` 传入时按字段覆盖对应级别，未传的级别用默认值。
- 例如 `{"title":28,"header":16,"cell":15,"sub":13}` 整体放大一档。
- 居中写法沿用已验证方案：`graphic.text` 同时设 `left:'center'` + `style.textAlign:'center'`。

`columns[]` 单项：

| 字段 | 类型 | 说明 |
|---|---|---|
| `title` | string | 表头文字，支持 `\n` 换行（如 `数据流量\n(GB/日日常)`） |
| `width` | number | 列宽(px) |
| `align` | string | `left` / `center` / `right`，默认 center |
| `type` | string | `text` / `number` / `delta` / `twoLine` |
| `upIs` | string | 仅 `delta` 列：`up` 表示数值增大算"升"(红)，`down` 表示数值减小算"升"；默认 `up` |
| `deltaIdx` | number | 仅 `delta` 列：涨跌幅在单元格数据中的索引位置，默认 1 |

**单元格数据格式**（`rows[][]` 里的元素）：

- 普通：`string | number`
- 两行纯文本（时间列）：`{ text:"26年12月15日", sub:"09时45分", type:"twoLine" }`
- 涨跌双色（`delta` 列，对应案例图的数据流量/RRC 列）：
  `[当前值, 百分比]`，如 `[66.81, 72.19]` 或 `[10.77, -5.11]`
  - 正值 → 红色 + ↑；负值 → 绿色 + ↓（默认 `upIs:'up'`）
  - 百分比保留 2 位小数 + `%`

> 案例图映射：`数据流量` = `[66.81, 72.19]` / `[10.77, -5.11]` / `[7.54, -10.56]`；`RRC连接最大用户数` = `[1745, -10.97]` / `[426, -9.94]` / `[317, 2.26]`。

#### 3.2.4 请求示例

**示例 A：3×3 混合九宫格**

```json
POST /api/render
{
  "type": "chart",
  "output": "base64",
  "theme": "ocean",
  "title": "核心指标监控总览",
  "width": 1600,
  "height": 1200,
  "data": {
    "cols": 3,
    "rows": 3,
    "charts": [
      {"kind":"line","title":"销售额趋势","categories":["1月","2月","3月"],"series":[{"name":"销售额","data":[120,200,150]}]},
      {"kind":"bar","title":"完成率","categories":["Q1","Q2","Q3"],"series":[{"name":"完成率","data":[80,95,88]}]},
      {"kind":"pie","title":"占比","series":[{"name":"占比","data":[{"name":"A","value":30},{"name":"B","value":70}]}]}
    ]
  }
}
```

**示例 B：单图多指标不同类型（折线+柱混搭）**

```json
{
  "type": "chart",
  "theme": "sky",
  "data": {
    "charts": [{
      "kind": "bar",
      "title": "量价关系",
      "categories": ["1月","2月","3月"],
      "series": [
        {"name":"销量","data":[120,200,150]},
        {"name":"单价","kind":"line","data":[10,12,11]}
      ]
    }]
  }
}
```

**示例 C：表格（带涨跌双色列）**

```json
{
  "type": "table",
  "output": "url",
  "theme": "ocean",
  "title": "【应急保障】杭州滨康龙湖天街开业（NR）",
  "data": {
    "columns": [
      {"title":"序号","width":46,"type":"text"},
      {"title":"时间","width":130,"type":"text"},
      {"title":"小区数","width":80,"type":"number"},
      {"title":"数据流量\n(GB/日日常)","width":150,"type":"delta"},
      {"title":"RRC连接最\n大用户数\n(个/日日常)","width":160,"type":"delta"}
    ],
    "rows": [
      ["0", {"text":"26年12月15日","sub":"09时45分","type":"twoLine"}, 70, [66.81,72.19], [1745,-10.97]],
      ["1", {"text":"26年12月15日","sub":"09时45分","type":"twoLine"}, 14, [10.77,-5.11], [426,-9.94]],
      ["2", {"text":"26年12月15日","sub":"09时45分","type":"twoLine"}, 24, [7.54,-10.56], [317,2.26]]
    ]
  }
}
```

### 3.3 出参（Response）

统一包裹结构，**始终带状态信息**。

#### 成功 — base64 模式

```json
{
  "success": true,
  "code": 0,
  "message": "ok",
  "data": {
    "output": "base64",
    "mime": "image/png",
    "image": "data:image/png;base64,iVBORw0KGgo...",
    "width": 1600,
    "height": 1200
  }
}
```

#### 成功 — url 模式

```json
{
  "success": true,
  "code": 0,
  "message": "ok",
  "data": {
    "output": "url",
    "mime": "image/png",
    "url": "http://<host>:3000/images/应急保障_杭州滨康龙湖天街开业_NR_20261216-103000-482_3f9a2c.png",
    "filename": "应急保障_杭州滨康龙湖天街开业_NR_20261216-103000-482_3f9a2c.png",
    "width": 1600,
    "height": 1200,
    "expiresAt": "2026-12-17T10:30:00+08:00"
  }
}
```

#### 失败

```json
{
  "success": false,
  "code": 4001,
  "message": "参数错误：charts 不能为空",
  "data": null
}
```

#### 3.3.1 URL 模式图片命名规则（并发防重）

格式：`{标题片段}_{YYYYMMDD-HHmmss-SSS}_{6位随机}.png`

示例：`应急保障_杭州滨康龙湖天街开业_NR_20261216-113012-482_3f9a2c.png`

- **标题片段**：对 `title` 清洗——空白与非法字符（`\ / : * ? " < > |`）折成 `_`，只保留中英文/数字/下划线/连字符，限长 40 字符；清洗后为空则用 `chart`。
- **时间**：本地时间，精确到毫秒（`YYYYMMDD-HHmmss-SSS`），可读且天然按时间排序。
- **随机**：3 字节随机数转 6 位十六进制，进一步打散同毫秒并发。
- **并发防重三保险**：
  1. 毫秒时间戳 + 6 位随机 → 同毫秒碰撞概率极低；
  2. 落盘用 `fs.writeFileSync(..., { flag: 'wx' })` **独占创建**，文件已存在即 `EEXIST`（绝不覆盖，跨 cluster worker 同样原子生效）；
  3. 命中 `EEXIST` 自动换名重试（最多 8 次）。
- **自定义 `filename`**：同样做非法字符清洗与去目录（防目录穿越）；若同名已存在，自动追加 `_时间_随机` 后落盘，不覆盖旧图。

### 3.4 状态码 / 错误码

**HTTP 状态**：成功 `200`；参数错误 `400`；繁忙限流 `429`；服务内部错误 `500`。

**业务码 `code`**：

| code | 含义 |
|---|---|
| 0 | 成功 |
| 4000 | 通用参数错误 |
| 4001 | 缺少必填字段 |
| 4002 | `type` 不支持 |
| 4003 | `kind` 图表类型不支持 |
| 4004 | `theme` 不支持 |
| 4005 | 数据格式错误（series/columns/rows 结构非法） |
| 4290 | 服务繁忙，请重试 |
| 5000 | 渲染内部错误 |
| 5001 | 文件落盘失败（url 模式） |

---

## 4. 主题规范（4 套）

通过入参 `theme` 选择，图表与表格**共用同名主题**，保证一套视觉。

| 主题 | 标题栏底色 | 强调竖条 | 表头/主色 | 定位 |
|---|---|---|---|---|
| `ocean`（推荐） | 深蓝 `#1e3a8a` | 亮蓝 `#3b82f6` | 浅蓝 `#e8eefb` | 正式报表，最百搭 |
| `sky` | 天蓝 `#0284c7` | `#38bdf8` | `#e0f2fe` | 明亮轻快 |
| `indigo` | 靛蓝 `#312e81` | `#6366f1` | `#eef2ff` | 沉稳 |
| `slate` | 深墨蓝近黑 `#0f172a` | `#2563eb` | `#eef2f7` | 对比最强，商务 |

统一设计元素：
- 标题栏左侧亮蓝强调竖条
- 表头加粗 + 列分隔线
- 淡色斑马纹
- 折线图：淡色渐变面积 + 深蓝气泡标注关键点（起/峰/终，值接近时去重）
- 阈值线：红色虚线（+ 可选第二条橙线）
- Y 轴均线：直角坐标系图表支持自定义均线（自动均值 / 固定值），见 3.2.2.1
- 表格文字四级字号分级 + 全部居中，见 3.2.3.1
- 涨跌色统一：红 `#dc2626` / 绿 `#059669`（克制不刺眼）

> 主题色值集中定义在 `themes.js`，渲染时按 `theme` 注入。颜色值均为 ECharts 原生支持格式。

---

## 5. 表格渲染要点（细化 3）

- 表格走 ECharts `graphic` 组件：`rect`（底色/斑马纹/竖条）、`line`（分隔线）、`text`（文字）三种图元。
- 表头 `\n` 换行实现多行表头（案例图为 1~3 行表头）。
- **字号分级**：大标题 / 表头 / 正文 / 副行四级字号明显区分（详见 3.2.3.1），可通过 `fontSizes` 覆盖。
- **全部居中**：大标题、表头、所有单元格文字一律水平居中（渲染层用 `textAlign:'center'` 保证，不受 `align` 入参影响）。
- **涨跌双色单元格**：主值加粗居中，副行显示带箭头百分比；`upIs` 支持反向指标（如掉线率下降才算"好"，可配置为下降显红）。
- 两行纯文本单元格（时间列）：`text` + `sub`，双色逻辑不作用于此类。
- 列宽数组与 `columns` 一一对应，场景类文本列要留够宽度避免粘连。

---

## 6. 非功能需求

| 项 | 要求 |
|---|---|
| 并发 | cluster 多核并行；单 worker 并发上限可配，超限 429 |
| 可靠性 | worker 崩溃自动拉起；请求异常不影响其他请求 |
| 超时 | 渲染超时保护（如 30s），避免异常 option 卡死 worker |
| 输入保护 | body 大小上限；数组长度上限，防超大请求打爆内存 |
| 图片清理 | URL 模式图片定期清理（如保留 24h），可配 |
| 日志 | 请求日志（时间/耗时/状态/code）、错误日志落文件 |
| 字体 | 项目携带中文字体，部署脚本自动安装到系统字体目录 |
| 部署 | 提供 x86_64 离线部署说明；欧拉/龙蜥通用 |

---

## 7. 范围外（本期不做）

- 用户认证 / API Key（预留，阶段二）
- 图片历史管理界面
- 原生 option 的完整主题自动注入（逃生通道仅原样渲染）
- 响应式/自适应尺寸（SSR 不支持）

---

## 8. 待用户确认的开放问题

1. **输出模式默认值**：默认 `base64` 还是 `url`？（当前设计为 `base64`）
2. **URL 模式访问形式**：`GET /images/{filename}` 同端口下载，是否需要独立静态端口？
3. **图片有效期**：URL 模式默认保留多久？（当前设计 24h）
4. **认证**：本期是否需要 token 鉴权？（当前设计无）
5. **默认画布尺寸**：单图/多宫格的默认宽高是否按当前设计（单图 900 宽，多宫格按列数放大）？
6. **逃生通道 option**：是否保留直接传原生 ECharts option 的能力？（建议保留）
7. **涨跌色方向**：默认"数值上升=红"，掉线率类可通过 `upIs:'down'` 反向，是否满足？

> 请逐条确认或提出修改。确认后即开始拆分开发任务。
