# Kaleido 接口文档

> 适用版本：v0.1　|　协议：HTTP/1.1　|　数据格式：JSON（UTF-8）
> 相关文档：[安装部署文档](./DEPLOYMENT.md) ｜ [需求设计](./REQUIREMENTS.md) ｜ [大模型调用契约](../src/schema/prompt.md)

---

## 1. 概述

Kaleido 是一个服务端图表渲染服务：调用方 POST 一份 JSON（图表/表格的语义化数据），服务端用 ECharts SSR 渲染为 PNG 图片，返回 **base64 图片** 或 **下载地址**，并统一附带成功/失败状态。

- 基础地址：`http://<kaleido-host>:3000`（端口由部署时 `PORT` 决定）
- 字符集：UTF-8
- 请求体上限：默认 5 MB（`MAX_BODY_BYTES`）
- 鉴权：暂无（内网私有部署，鉴权属二期规划）
- 所有响应统一为：`{ "success", "code", "message", "data" }`

---

## 2. 端点一览

| 方法 | 路径 | 说明 |
|---|---|---|
| `POST` | `/api/render` | 渲染图表/表格，返回图片（核心接口） |
| `GET` | `/health` | 健康检查 |
| `GET` | `/images/{filename}` | 下载 URL 模式生成的图片（PNG） |

---

## 3. POST /api/render

### 3.1 请求头

```
Content-Type: application/json
```

请求体为 JSON 对象，顶层字段如下。

### 3.2 顶层参数

| 字段 | 类型 | 必填 | 默认 | 说明 |
|---|---|---|---|---|
| `type` | string | **是** | — | `chart`（图表）或 `table`（表格） |
| `title` | string | **是** | — | 整张图顶部标题，**非空**，最长 200 字符。同时用于 URL 模式的文件名 |
| `data` | object | **是** | — | 图表/表格数据，结构随 `type` 变化 |
| `theme` | string | 否 | `ocean` | 主题：`ocean` / `sky` / `indigo` / `slate` |
| `output` | string | 否 | `base64` | 输出模式：`base64` 或 `url` |
| `watermark` | string \| object | 否 | — | 水印，所有类型通用，见 3.5 |
| `width` | number | 否 | 自适应 | 画布宽度 px，>0 |
| `height` | number | 否 | 自适应 | 画布高度 px，>0 |
| `filename` | string | 否 | 自动生成 | 仅 `output=url` 生效：自定义文件名（不含扩展名；重名时自动追加后缀，不覆盖） |

> `title` 必填：缺失或全空白返回 `HTTP 400 / code 4001`；超过 200 字符返回 `code 4000`。

### 3.3 `data`（type = `chart`）

#### 字段

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `charts` | array | 是 | 子图数组，一项 = 一个子图（直角坐标系为一套 grid） |
| `cols` | number | 否 | 列数 N；省略则自动（1 张→1 列，≤4 张→2 列，更多→3 列） |
| `rows` | number | 否 | 行数 M；`cols`/`rows` 同时给时须满足 `N×M ≥ charts.length`，否则 `code 4000` |
| `option` | object | 否 | **逃生通道**：直接传 ECharts 原生 option（此时忽略 `charts`），见 3.6 |

`charts[]` 单项：

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `kind` | string | 是 | 子图类型，见下方支持列表 |
| `series` | array | 是 | 系列数组，至少 1 项 |
| `title` | string | 否 | 子图标题（显示在子图上方） |
| `categories` | string[] | 否 | X 轴类目；`kind` 为 `line/bar/groupedBar/stackedBar/scatter/bubble` 时必填 |
| `indicators` | array | 否 | 雷达图维度：`["性能","成本"]` 或 `[{name, max}]`（`kind=radar`） |
| `avgLines` | array | 否 | Y 轴均线，见 3.3.2（饼/雷达忽略） |
| `threshold` | array | 否 | 阈值线/目标线，见 3.3.3（饼/雷达忽略） |
| `yMin` / `yMax` | number | 否 | Y 轴范围（如接通率 99.x 设 `yMin:99` 放大差异） |

**支持的 `kind`**：

| kind | 说明 | `series[].data` 格式 |
|---|---|---|
| `line` | 折线图（第 1 个系列带渐变面积，关键点气泡标注） | `[120, 200, 150]` |
| `bar` | 柱状图 | `[80, 95, 88]` |
| `groupedBar` | 分组柱（`series` 多项并排） | 同上 |
| `stackedBar` | 堆积柱（自动堆叠，可用 `series[].stack` 指定分组） | 同上 |
| `pie` | 饼图（不需要 `categories`） | `[{name:"A",value:30},{name:"B",value:70}]`，取 `series[0].data` |
| `scatter` | 散点图（`categories` 为 X 类目，data 为 Y 值） | `[10, 25, 18]` |
| `bubble` | 气泡图 | `[[x, y, size], ...]`；`x` 可为类目下标或类目名，`size` 映射气泡大小 |
| `radar` | 雷达图（需 `indicators`，不需要 `categories`） | 每个系列一个数值数组 `[80,60,90,70]` |

`series[]` 单项：

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `name` | string | 否 | 系列名（多系列时作为图例；默认 `系列N`） |
| `data` | array | 是 | 数据数组（格式见上表） |
| `kind` | string | 否 | 覆盖子图主类型，用于**同图混合**（如子图 `kind:"bar"`，某系列 `kind:"line"`） |
| `color` | string | 否 | 该系列颜色（默认取主题配色序列） |
| `stack` | string | 否 | 堆叠分组标识（同标识的系列堆叠） |

**组合形态覆盖**（均用同一份结构表达）：

| 形态 | 写法要点 |
|---|---|
| 单图单指标 | `charts` 1 项，`series` 1 项 |
| 单图多指标同类型 | `charts` 1 项，`series` 多项，`kind` 相同 |
| 单图多指标不同类型（折线+柱） | `charts` 1 项，子图 `kind` 写主类型，`series` 内用 `kind` 覆盖 |
| 多图各单指标同类型 | `charts` N 项，每项 `series` 1 项 |
| 多图各自单/多指标同类型 | `charts` N 项，每项 `series` 1..n 项 |
| 多图各自不同类型/混合 | `charts` N 项，各自 `kind` 与 `series[].kind` 自由组合 |
| N 列 M 行布局 | `cols`/`rows` 指定，如 3×3 用 `cols:3,rows:3`，2 列 3 行用 `cols:2,rows:3`，1 列 3 行用 `cols:1,rows:3` |

**画布默认尺寸**：单图 `900×560`；多图 `宽 = max(900, cols×480)`，`高 = 98 + rows×400`。传了 `width`/`height` 则以传入为准。

#### 3.3.1 多宫格布局

服务端按 `charts.length`、`cols`、`rows` 自动计算每个子图的像素坐标与宽高（标题栏 64 px 不压图），调用方**不要**自己算坐标。

#### 3.3.2 `avgLines`（Y 轴均线）

| 字段 | 类型 | 默认 | 说明 |
|---|---|---|---|
| `type` | string | `average` | `average`：服务端按该系列数据算算术均值（数据变均线自动跟随）；`fixed`：固定值 |
| `value` | number | — | `type:"fixed"` 时必填 |
| `label` | string | 数值 | 线标签文字 |
| `color` | string | `#64748b` | 线色（默认中性灰，与红色阈值线区分） |
| `lineType` | string | `dashed` | `dashed` / `solid` |

```json
"avgLines": [ { "type": "average", "label": "均值" }, { "type": "fixed", "value": 80, "label": "基准" } ]
```

#### 3.3.3 `threshold`（阈值线 / 目标线）

可写数字或对象；可多条，第 1 条默认红 `#dc2626`，第 2 条起默认橙 `#ea580c`。

```json
"threshold": [ { "value": 180, "label": "目标" }, { "value": 150, "label": "下限", "color": "#ea580c" } ]
```

### 3.4 `data`（type = `table`）

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `columns` | array | 是 | 列定义，至少 1 列 |
| `rows` | array[] | 是 | 二维数组，每行一个数组，与 `columns` 对齐 |
| `fontSizes` | object | 否 | 覆盖四级字号：`{title, header, cell, sub}`，默认 `32/16/14/12`（px） |
| `zebra` | boolean | 否 | 斑马纹，默认 `true`；设 `false` 关闭 |

`columns[]` 单项：

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `title` | string | 是 | 表头文字，支持 `\n` 多行（如 `"数据流量\n(GB/较日常)"`） |
| `width` | number | 否 | 列宽 px；服务端会按表头文字自动撑宽，不足时以计算值为准 |
| `type` | string | 否 | 列语义标记，如 `"delta"` 表示涨跌列（仅文档约定，实际按单元格格式渲染） |
| `upIs` | string | 否 | 涨跌色方向：默认 `"up"`（涨=红）；`"down"` 表示数值下降算"好"（如掉线率）→ 降显红 |

**单元格格式**（按内容自动识别）：

| 形态 | 写法 | 渲染 |
|---|---|---|
| 普通文本/数值 | `"99.61"`、`66.81` | 居中；第 1 列（序号）弱化显示 |
| 两行文本 | `{"text":"26年12月15日","sub":"09时45分","type":"twoLine"}` | 上主下副，副行灰色，不受涨跌色影响 |
| 涨跌双色 | `[当前值, 百分比]`，如 `[66.81, 72.19]`、`[1745, -10.97]` | 主值加粗；副行 `↑ 72.19%`（红）或 `↓ 10.97%`（绿），首列与颜色由 `upIs` 控制 |

说明：

- 涨跌判定：百分比 ≥ 0 显示 `↑`、< 0 显示 `↓`（保留两位小数）；颜色默认涨红 `#dc2626` / 跌绿 `#059669`（`upIs:"down"` 时反转）。
- 行数、列数必须与 `columns` 对齐（缺失单元格按空字符串渲染）。
- 所有文字（大标题/表头/单元格）**一律水平居中**，无需也无法单独设置对齐。
- 表格尺寸自适应：宽度按列宽合计，高度按行数；`width`/`height` 入参对表格不生效。

### 3.5 `watermark`（水印）

顶层字段，所有类型（`chart`/`table`/`option`）通用，用 ECharts `graphic` 旋转文字斜向平铺覆盖整张画布。

```json
"watermark": "内部资料 禁止外传"
```

或完整对象：

| 字段 | 类型 | 默认 | 说明 |
|---|---|---|---|
| `text` | string | — | 水印文字（必填，非空） |
| `opacity` | number | `0.14` | 透明度 0~1 |
| `fontSize` | number | 自适应（短边/24，18~48） | 字号 px |
| `color` | string | `#64748b` | 颜色 |
| `rotate` | number | `-30` | 旋转角度（度，负数逆时针） |
| `gapX` / `gapY` | number | 按字号自适应（约 10× / 6× 字号） | 平铺间距 px，隔行错位 |

### 3.6 逃生通道：`data.option`

需要 ECharts 原生能力时，可传 `data.option`（标准 ECharts option 对象），服务端直接透传渲染（`type` 仍写 `chart`，`title` 仍必填）。

```json
{
  "type": "chart",
  "title": "原生 option 示例",
  "width": 600, "height": 400,
  "data": {
    "option": {
      "xAxis": { "type": "category", "data": ["a", "b"] },
      "yAxis": { "type": "value" },
      "series": [{ "type": "bar", "data": [1, 2] }]
    }
  }
}
```

- `title` 在未提供 `graphic` 时会作为标题栏叠加；`watermark` 依然生效；`theme` 对透传 option 不强制套用。

---

## 4. 响应

### 4.1 统一结构

| 字段 | 类型 | 说明 |
|---|---|---|
| `success` | boolean | 是否成功 |
| `code` | number | 状态码，`0` 成功，非 0 见 4.4 |
| `message` | string | 成功为 `"ok"`，失败为错误说明 |
| `data` | object \| null | 成功时为图片信息，失败为 `null` |

### 4.2 成功 — base64 模式

```json
{
  "success": true,
  "code": 0,
  "message": "ok",
  "data": {
    "output": "base64",
    "mime": "image/png",
    "image": "data:image/png;base64,iVBORw0KGgo...",
    "width": 900,
    "height": 560
  }
}
```

### 4.3 成功 — url 模式

```json
{
  "success": true,
  "code": 0,
  "message": "ok",
  "data": {
    "output": "url",
    "mime": "image/png",
    "url": "http://127.0.0.1:3000/images/%E9%94%80%E5%94%AE%E9%A2%9D%E8%B6%8B%E5%8A%BF_20261216-110000-256_ab12cd.png",
    "filename": "销售额趋势_20261216-110000-256_ab12cd.png",
    "expiresAt": "2026-12-17T03:01:15.256Z",
    "width": 900,
    "height": 560
  }
}
```

| 字段 | 说明 |
|---|---|
| `output` | `base64` / `url` |
| `mime` | 固定 `image/png` |
| `image` | base64 模式：`data:image/png;base64,...` |
| `url` | url 模式：下载地址（中文文件名已 URL 编码） |
| `filename` | url 模式：落盘文件名 |
| `expiresAt` | url 模式：过期时间（ISO8601），到期后被清理，`IMAGE_TTL_HOURS<=0` 时为 `null` |
| `width` / `height` | 实际画布尺寸（px） |

### 4.4 失败响应与错误码

```json
{ "success": false, "code": 4001, "message": "缺少 title：标题为必填项", "data": null }
```

| code | HTTP | 含义 | 典型 message |
|---|---|---|---|
| `0` | 200 | 成功 | `ok` |
| `4000` | 400 | 通用参数错误 | 请求体不是合法 JSON / output 非法 / title 过长 / watermark 不合法 / cols 非正数 |
| `4001` | 400 | 缺少必填字段 | 缺少 title / 缺少 data / charts 不能为空 / columns 不能为空 |
| `4002` | 400 | `type` 不支持 | `type 必须为 chart 或 table` |
| `4003` | 400 | `kind` 不支持 | `charts[0].kind 不支持: xxx` |
| `4004` | 400 | `theme` 不支持 | `theme 不支持: pink（可选 ocean/sky/indigo/slate）` |
| `4005` | 400 | 数据格式错误 | `charts[1].series 不能为空` / `charts[0].categories 不能为空` |
| `4290` | 429 | 服务繁忙，请重试 | `服务繁忙，请重试` |
| `5000` | 500 | 渲染内部错误 | 渲染异常信息 |
| `5001` | 500 | 文件落盘失败 | 写 `output/` 失败 |
| `4000` | 413 | 请求体过大 | `请求体过大` |

> `4000~4005` 属于**调用方参数问题**：按 `message` 修正后重试；`4290` 属于**限流**：参数不要改，稍后重试；`5xxx` 属于服务端问题：可重试一次并联系运维看日志。

---

## 5. 图片命名规则（URL 模式）

格式：**`{标题片段}_{YYYYMMDD-HHmmss-SSS}_{6位随机}.png`**

示例：`2026年12月经营分析日报_20261216-112622-935_67549a.png`

- **标题片段**：由 `title` 清洗得到——空白与 `\ / : * ? " < > |` 折成 `_`，只保留中英文/数字/下划线/连字符，最长 40 字符；清洗后为空用 `chart`。
- **时间**：服务器本地时间，精确到毫秒。
- **随机**：3 字节随机数的 6 位十六进制。
- **并发防重**：毫秒时间戳 + 随机串 + 落盘 `wx` 独占创建（存在则换名重试，最多 8 次），并发调用不会重名或互相覆盖。
- **自定义 `filename`**：清洗非法字符与路径；若重名自动追加 `_{时间}_{随机}`，不覆盖旧图。
- **有效期**：默认 24 小时（`IMAGE_TTL_HOURS`），后台每 30 分钟清理过期文件。

---

## 6. 健康检查与图片下载

### GET /health

```json
{ "success": true, "code": 0, "message": "ok", "data": { "status": "ok", "pid": 12345 } }
```

### GET /images/{filename}

- 返回 `Content-Type: image/png` 的二进制。
- 文件不存在、已过期或非 `.png`：`HTTP 404`，JSON `{"success":false,"code":4000,"message":"图片不存在或已过期","data":null}`。

---

## 7. 并发与限流

- 服务采用多进程（cluster），并发容量 ≈ `WORKERS × MAX_CONCURRENT`。
- 每个 worker 同时渲染超过 `MAX_CONCURRENT`（默认 2）时返 `HTTP 429` + `code 4290`。
- 调用方建议：超时 30 s；遇到 `429 / 4290` 退避重试 1~2 次；不要因 429 修改请求参数。
- 每次请求相互独立（无共享状态），同一时刻并发多个请求可安全混用不同主题/类型/水印。

---

## 8. 主题

四套主题，图表与表格共用同名主题，视觉统一：

| theme | 标题栏底色 | 强调色 | 定位 |
|---|---|---|---|
| `ocean`（默认，推荐） | 深蓝 `#1e3a8a` | 亮蓝 `#3b82f6` | 正式报表，最百搭 |
| `sky` | 天蓝 `#0284c7` | `#38bdf8` | 明亮轻快 |
| `indigo` | 靛蓝 `#312e81` | `#6366f1` | 沉稳 |
| `slate` | 深墨蓝近黑 `#0f172a` | `#2563eb` | 对比最强，偏商务 |

图表统一视觉：顶部深蓝标题栏（32px 加粗居中）+ 左侧强调竖条、折线渐变面积 + 关键点气泡标注（起/峰/谷/终，数值接近去重）、阈值线红色虚线、均线灰色虚线、淡色网格。
表格统一视觉：大标题 32px / 表头 16px / 正文 14px / 副行 12px，全部居中，表头加粗 + 列分隔线，淡色斑马纹，涨跌红 `#dc2626` / 绿 `#059669`。

---

## 9. 调用示例

> 所有示例均为可直接执行的 curl；`title` 必填。

### 9.1 单图折线（含均值线、阈值线）

```bash
curl -s -X POST http://127.0.0.1:3000/api/render \
  -H 'Content-Type: application/json' \
  -d '{
    "type":"chart","theme":"ocean","title":"销售额趋势",
    "data":{"charts":[{
      "kind":"line","title":"月度销售额",
      "categories":["1月","2月","3月","4月","5月","6月"],
      "series":[{"name":"销售额","data":[120,200,150,180,230,210]}],
      "avgLines":[{"type":"average","label":"均值"}],
      "threshold":[{"value":200,"label":"目标"}]
    }]}
  }'
```

### 9.2 3×3 九宫格混合图表

```bash
curl -s -X POST http://127.0.0.1:3000/api/render \
  -H 'Content-Type: application/json' \
  -d '{
    "type":"chart","theme":"ocean","title":"核心指标总览（3×3）",
    "data":{"cols":3,"rows":3,"charts":[
      {"kind":"line","title":"销售额","categories":["1月","2月","3月"],"series":[{"name":"销售额","data":[120,200,150]}],"avgLines":[{"type":"average"}]},
      {"kind":"bar","title":"完成率","categories":["Q1","Q2","Q3"],"series":[{"name":"完成率","data":[80,95,88]}]},
      {"kind":"pie","title":"占比","series":[{"name":"占比","data":[{"name":"A","value":30},{"name":"B","value":70}]}]},
      {"kind":"groupedBar","title":"季度对比","categories":["Q1","Q2"],"series":[{"name":"实际","data":[10,20]},{"name":"计划","data":[15,18]}]},
      {"kind":"stackedBar","title":"构成","categories":["Q1","Q2"],"series":[{"name":"A","data":[10,20]},{"name":"B","data":[5,8]}]},
      {"kind":"scatter","title":"分布","categories":["a","b","c"],"series":[{"name":"样本","data":[10,25,18]}]},
      {"kind":"radar","title":"画像","indicators":["性能","成本","质量","速度"],"series":[{"name":"方案A","data":[80,60,90,70]}]},
      {"kind":"line","title":"量价混合","categories":["1月","2月"],"series":[{"name":"销量","data":[1,2]},{"name":"价格","kind":"bar","data":[3,4]}]},
      {"kind":"bar","title":"分组","categories":["x","y"],"series":[{"name":"v","data":[5,9]}]}
    ]}
  }'
```

### 9.3 2 列 3 行 多指标折线

```bash
curl -s -X POST http://127.0.0.1:3000/api/render \
  -H 'Content-Type: application/json' \
  -d '{
    "type":"chart","title":"六指标趋势（2列3行）",
    "data":{"cols":2,"rows":3,"charts":[
      {"kind":"line","title":"指标1","categories":["1日","2日","3日"],"series":[{"name":"值","data":[1,2,3]}]},
      {"kind":"line","title":"指标2","categories":["1日","2日","3日"],"series":[{"name":"值","data":[2,3,4]}]},
      {"kind":"line","title":"指标3","categories":["1日","2日","3日"],"series":[{"name":"值","data":[3,2,1]}]},
      {"kind":"line","title":"指标4","categories":["1日","2日","3日"],"series":[{"name":"值","data":[4,3,2]}]},
      {"kind":"line","title":"指标5","categories":["1日","2日","3日"],"series":[{"name":"值","data":[5,4,3]}]},
      {"kind":"line","title":"指标6","categories":["1日","2日","3日"],"series":[{"name":"值","data":[6,5,4]}]}
    ]}
  }'
```

### 9.4 饼图 / 气泡图 / 雷达图

```bash
# 饼图
curl -s -X POST http://127.0.0.1:3000/api/render -H 'Content-Type: application/json' \
  -d '{"type":"chart","title":"渠道占比","data":{"charts":[{"kind":"pie","title":"渠道","series":[{"name":"占比","data":[{"name":"线上","value":62},{"name":"线下","value":38}]}]}]}}'

# 气泡图
curl -s -X POST http://127.0.0.1:3000/api/render -H 'Content-Type: application/json' \
  -d '{"type":"chart","title":"规模分布","data":{"charts":[{"kind":"bubble","title":"气泡","categories":["A","B","C"],"series":[{"name":"规模","data":[[0,20,30],[1,35,50],[2,15,20]]}]}]}}'

# 雷达图
curl -s -X POST http://127.0.0.1:3000/api/render -H 'Content-Type: application/json' \
  -d '{"type":"chart","title":"方案画像","data":{"charts":[{"kind":"radar","title":"画像","indicators":["性能","成本","质量","速度"],"series":[{"name":"方案A","data":[80,60,90,70]},{"name":"方案B","data":[70,85,75,60]}]}]}}'
```

### 9.5 表格（含涨跌双色列）

```bash
curl -s -X POST http://127.0.0.1:3000/api/render \
  -H 'Content-Type: application/json' \
  -d '{
    "type":"table","theme":"ocean","title":"【应急保障】杭州滨康龙湖天街开业（NR）",
    "data":{
      "columns":[
        {"title":"序号","width":50},
        {"title":"时间","width":140},
        {"title":"场景","width":130},
        {"title":"小区数","width":70},
        {"title":"数据流量\n(GB/较日常)","width":150,"type":"delta"},
        {"title":"RRC连接最大\n用户数\n(个/较日常)","width":165,"type":"delta"},
        {"title":"无线接通率\n(%)","width":110},
        {"title":"无线掉线率\n(%)","width":110,"upIs":"down"}
      ],
      "rows":[
        ["0",{"text":"26年12月15日","sub":"09时45分","type":"twoLine"},"滨康天街外围",70,[66.81,72.19],[1745,-10.97],"99.61",[0.01,-12.5]],
        ["1",{"text":"26年12月15日","sub":"09时45分","type":"twoLine"},"地铁",14,[10.77,-5.11],[426,-9.94],"99.62",[0.00,0.0]],
        ["2",{"text":"26年12月15日","sub":"09时45分","type":"twoLine"},"滨康天街室内",24,[7.54,-10.56],[317,2.26],"99.49",[0.06,20.0]]
      ]
    }
  }'
```

> 其中 `无线掉线率` 列设置 `"upIs":"down"`：掉线率下降反而显示红色（视为向好）。

### 9.6 表格（无百分比普通表格）

```bash
curl -s -X POST http://127.0.0.1:3000/api/render \
  -H 'Content-Type: application/json' \
  -d '{
    "type":"table","title":"核心指标日报",
    "data":{
      "columns":[
        {"title":"序号","width":56},{"title":"地市","width":110},
        {"title":"数据流量(GB)","width":130},{"title":"无线接通率(%)","width":130}
      ],
      "rows":[["0","杭州","66.81","99.61"],["1","宁波","48.20","99.52"]]
    }
  }'
```

### 9.7 URL 模式 + 水印

```bash
curl -s -X POST http://127.0.0.1:3000/api/render \
  -H 'Content-Type: application/json' \
  -d '{
    "type":"chart","output":"url","theme":"ocean","title":"2026年12月经营分析（日报）",
    "watermark":"内部资料 禁止外传",
    "data":{"charts":[{"kind":"line","title":"销售额","categories":["1月","2月","3月"],"series":[{"name":"销售额","data":[120,200,150]}]}]}
  }'
# 返回 data.url 为下载地址，data.filename 形如 2026年12月经营分析日报_20261216-112622-935_67549a.png
```

水印精细控制示例：

```json
"watermark": { "text": "内部资料", "opacity": 0.18, "fontSize": 26, "color": "#64748b", "rotate": -25, "gapX": 260, "gapY": 160 }
```

### 9.8 原生 option 透传

```bash
curl -s -X POST http://127.0.0.1:3000/api/render \
  -H 'Content-Type: application/json' \
  -d '{
    "type":"chart","title":"原生 option","width":600,"height":400,
    "data":{"option":{"xAxis":{"type":"category","data":["a","b"]},"yAxis":{"type":"value"},"series":[{"type":"bar","data":[1,2]}]}}
  }'
```

---

## 10. 大模型接入建议

- 把 [`src/schema/prompt.md`](../src/schema/prompt.md) 的内容作为 system prompt / 工具说明提供给模型；该契约已写明字段、示例、错误处理策略。
- 建议把 `POST /api/render` 注册为 HTTP 工具（或 Dify 的 HTTP 请求节点），入参用 JSON Schema / structured output 约束，避免模型自由发挥字段名。
- 模型侧约定：
  - 只输出**语义结构**（`kind` + `categories` + `series`），**不要**输出 grid 坐标或原生 option（除非明确走逃生通道）；
  - `title` 必须给（用户没给时让模型根据指标概括一个，如「核心指标趋势总览」）；
  - 用户提起「加水印 / 打水印 / 防截图」→ 顶层加 `watermark`，值用用户给的关键字；
  - 需要下载链接/分享 → `"output":"url"`；否则默认 base64；
  - 收到 `success:false` 时读 `message` 修正重试一次；收到 `code:4290` 稍后重试且不改参数。

---

## 11. 已知限制（v0.1）

- 无鉴权、无限流令牌桶（仅单 worker 并发上限 + 429）。
- `RENDER_TIMEOUT` 为预留配置，未做强制中断。
- `width`/`height` 对 `table` 不生效（表格尺寸由列宽/行数自适应决定）。
- `data.option` 逃生通道不套用 `theme` 配色（由调用方自行指定颜色）。
- 导出格式固定为 PNG；如需 SVG/JPEG 可二期扩展。
- 文件名含中文（URL 已编码），若下游对非 ASCII 路径兼容性差，可在请求里传 `filename`（建议 ASCII）或等二期加纯 ASCII 命名开关。
