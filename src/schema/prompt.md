# Kaleido 出图接口 — 给大模型的调用契约

你是图表生成工具的使用者。需要把数据变成图片时，调用 Kaleido 的 HTTP 接口：

```
POST http://<kaleido-host>:3000/api/render
Content-Type: application/json
```

只返回一个 JSON。**不要自己算 grid 坐标、不要写 ECharts 原生 option**，按下面的语义结构填数据即可，布局由服务端自动编排。

---

## 1. 顶层结构

```json
{
  "type": "chart | table",
  "output": "base64 | url",
  "theme": "ocean | sky | indigo | slate",
  "width": 1200,
  "height": 900,
  "title": "整张图的顶部标题（必填）",
  "watermark": "水印文字（可选，字符串或 {text, opacity, fontSize, color, rotate, gapX, gapY}）",
  "data": { ... }
}
```

- `type`：`chart` 图表 / `table` 表格。
- `title`：**必填**，整张图的标题（不能为空，最长 200 字符）。用 URL 模式时还会作为图片文件名的一部分（如 `销售额趋势_20261216-113012-482_3f9a2c.png`）。
- `output`：`base64` 直接拿图（默认）/ `url` 拿下载地址（适合大图或需分享）。
- `theme`：`ocean`（默认，深蓝）/ `sky`（天蓝）/ `indigo`（靛蓝）/ `slate`（近黑）。图表和表格共用。
- `width`/`height`：可省略，服务端按图表数自动定尺寸。
- `watermark`：用户要求加水印/打水印时传。最简单就是字符串（传用户给的水印关键字，如 `"内部资料 禁止外传"`），服务端斜向平铺覆盖整张图；如要调节可传对象 `{ "text": "内部资料", "opacity": 0.14, "fontSize": 24, "color": "#64748b", "rotate": -30 }`。图表和表格都支持。

---

## 2. type = chart

```json
{
  "type": "chart",
  "theme": "ocean",
  "title": "核心指标总览",
  "data": {
    "cols": 3,
    "rows": 3,
    "charts": [ 每个子图一项 ]
  }
}
```

- `cols`/`rows`：可选，指定 N 列 M 行布局；省略则按图表数量自动排（1张→1列，≤4张→2列，更多→3列）。
- 每个 `charts[]` 子图：

```json
{
  "kind": "line | bar | groupedBar | stackedBar | pie | scatter | bubble | radar",
  "title": "子图标题",
  "categories": ["1月","2月","3月"],
  "series": [ { "name": "销售额", "data": [120,200,150] } ],
  "threshold": [ { "value": 180, "label": "目标" } ],
  "avgLines": [ { "type": "average", "label": "均值" } ],
  "yMin": 0,
  "yMax": 100
}
```

### 常用写法

| 想要的效果 | 怎么填 |
|---|---|
| 单折线 | `kind:"line"`，`series` 1 项 |
| 多指标折线 | `series` 多项，`kind` 相同 |
| 折线+柱状混搭 | `series` 各项用 `kind` 单独指定类型（子图 `kind` 写主类型，如 `"bar"`，折线那项写 `"kind":"line"`） |
| 分组柱 | `kind:"groupedBar"`，`series` 多项 |
| 堆积柱 | `kind:"stackedBar"`，`series` 多项 |
| 饼图 | `kind:"pie"`，`series[0].data` 为 `[{name:"A",value:30},{name:"B",value:70}]`，不需要 categories |
| 散点 | `kind:"scatter"`，`categories` 为 X 值，`series.data` 为 Y 值 |
| 气泡 | `kind:"bubble"`，`series.data` 为 `[[x,y,size],...]` |
| 雷达 | `kind:"radar"`，另给 `indicators`（如 `["性能","成本","质量"]` 或 `[{name,max}]`），`series.data` 为数值数组 |
| 加均值线 | `avgLines:[{"type":"average","label":"均值"}]`（自动算均值） |
| 加目标/阈值线 | `threshold:[{"value":180,"label":"目标"}]`（可多条） |
| 固定值均线 | `avgLines:[{"type":"fixed","value":80,"label":"基准"}]` |
| 放大细微差异 | `yMin`/`yMax` 收紧 Y 轴（如接通率 99.x，设 yMin:99） |

> `avgLines`/`threshold` 只对直角坐标系图表（line/bar/scatter 等）有效，饼图/雷达图忽略。

### 多宫格

想 2 列 3 行就传 `cols:2, rows:3`；想 1 列 3 行就 `cols:1, rows:3`。9 个指标想 3×3 就 `cols:3, rows:3` + `charts` 给 9 项。

---

## 3. type = table

```json
{
  "type": "table",
  "theme": "ocean",
  "title": "【应急保障】杭州滨康龙湖天街开业（NR）",
  "data": {
    "columns": [
      { "title": "序号", "width": 50 },
      { "title": "时间", "width": 140 },
      { "title": "场景", "width": 130 },
      { "title": "数据流量\n(GB/较日常)", "width": 150, "type": "delta" },
      { "title": "RRC连接最大\n用户数", "width": 160, "type": "delta" }
    ],
    "rows": [
      ["0", {"text":"26年12月15日","sub":"09时45分","type":"twoLine"}, "滨康天街外围", [66.81,72.19], [1745,-10.97]]
    ],
    "fontSizes": { "title": 32, "header": 16, "cell": 14, "sub": 12 }
  }
}
```

### 单元格规则

- 普通值：直接写字符串或数字。
- 两行文本（如时间）：`{"text":"26年12月15日","sub":"09时45分","type":"twoLine"}`。
- **涨跌双色**：列 `type` 设 `"delta"`，单元格传 `[当前值, 百分比]`，如 `[66.81, 72.19]` / `[10.77, -5.11]`。
  - 正 → 红 + ↑；负 → 绿 + ↓（默认"涨红跌绿"）。
  - 若指标是"越低越好"（如掉线率），列加 `"upIs":"down"` 反转颜色方向。
- 表头文字支持 `\n` 换行（多行表头）。
- 字号：默认大标题 32 / 表头 16 / 正文 14 / 副行 12，可用 `fontSizes` 整体调。
- 所有文字一律居中对齐，服务端保证，不用指定。

---

## 4. 返回值判断

成功：

```json
{ "success": true, "code": 0, "message": "ok",
  "data": { "output":"base64", "mime":"image/png", "image":"data:image/png;base64,...", "width":900, "height":560 } }
```
url 模式 `data.url` 为下载地址。

失败：

```json
{ "success": false, "code": 4001, "message": "参数错误：charts 不能为空", "data": null }
```

- `success:false` 时读 `message` 修正参数重试一次。
- `code:4290`（HTTP 429）表示繁忙，**稍后重试**，不要改参数。
- `4003` 表示图表 `kind` 不支持，换支持的类型（line/bar/groupedBar/stackedBar/pie/scatter/bubble/radar）。

---

## 5. 支持的类型速查

图表 kind：`line` `bar` `groupedBar` `stackedBar` `pie` `scatter` `bubble` `radar`
主题 theme：`ocean` `sky` `indigo` `slate`
输出 output：`base64` `url`
类型 type：`chart` `table`
