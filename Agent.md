# Agent.md — Kaleido 项目长期记忆

> 本文件是项目的事实来源（source of truth）。每个会话开始先读它，靠它延续上下文。
> 改了关键决策，就更新这里，并在当日工作日志留痕。

---

## 项目身份

- **名称**：Kaleido（万花筒）—— 用户 2026-12-16 选定。首选 Prism，因占用/辨识度改选 Kaleido。
- **定位**：ECharts SSR 图表渲染 HTTP 服务，供大模型调用，输出静态图片。
- **目录**：`D:\nodejs_pj\Kaleido`（用户明确要重开新项目，与之前 `chart-demo/` 的验证脚本分开）。
- **状态**：需求确认阶段。文档已写，待用户确认后拆分任务开发。

---

## 用户是谁 / 偏好

- 杭州东信网络，政企软件项目开发 20 年，AI 方向（大模型部署、智能体、RAG）。
- 风格：提问简短、跳跃、直接。要"结论 + 少量依据"，讨厌啰嗦和空话。
- 身份混淆敏感，回答干脆。
- 本项目是在 Dify 类工作流里做「LLM → HTTP 请求节点 → 图片」的链路。

---

## 技术决策（已验证，不要推翻重来）

1. **渲染栈**：ECharts 5.6.0 `renderer:'svg', ssr:true` → `renderToSVGString()` → `@resvg/resvg-js` 转 PNG。
   - 纯 JS 零原生依赖，离线/国产 OS/国产 CPU 通吃，Apache-2.0 许可干净。
   - 之前排除：QuickChart（AGPL + 原生依赖）、mengweijin/echarts-server 镜像（离线拉不了）。
2. **不用第二套渲染引擎**：表格也用 ECharts `graphic` 组件画（rect/line/text），不引入纯 SVG 拼表。
   - 用户明确要求：所有配色必须在 ECharts 能力范围内。
3. **颜色**：十六进制 / rgba / LinearGradient，ECharts 原生支持。
4. **中文字体**：离线系统必须预装（`wqy-microhei` 或思源黑体），`fontFamily` 显式指定，否则方块。
   - 项目内 `assets/fonts/` 携带字体，部署脚本装到系统字体目录。
5. **graphic 文本居中坑**：`left:'center'` 必须配 `style.textAlign:'center'` 才真正居中（已踩坑，趋势图标题栏）。
6. **布局**：不让 LLM 算 grid 坐标。语义化入参 → 服务端按 cols/rows 自动编排 grid。
7. **并发**：Node `cluster` 多进程，worker 数 = CPU 核数，共享 3000 端口；每次请求 init/dispose 无共享状态；单 worker 并发上限 + 429 限流。
8. **SSR 必须显式传 width/height**，不支持响应式。

---

## 视觉规范：4 套主题（图表+表格共用）

| theme | 标题栏 | 强调竖条 | 表头/主色 | 定位 |
|---|---|---|---|---|
| ocean（默认/推荐） | #1e3a8a | #3b82f6 | #e8eefb | 正式报表 |
| sky | #0284c7 | #38bdf8 | #e0f2fe | 明亮 |
| indigo | #312e81 | #6366f1 | #eef2ff | 沉稳 |
| slate | #0f172a | #2563eb | #eef2f7 | 商务强对比 |

- 统一元素：标题栏左侧亮蓝竖条、表头加粗+列分隔线、淡斑马纹。
- 折线图：淡色渐变面积 + 深蓝气泡标注关键点（起/峰/终，值接近去重）+ 红色虚线阈值。
- 涨跌色：红 #dc2626 涨 / 绿 #059669 跌 + ↑↓ 箭头（国内习惯）。
- 图表字号（已按用户两次反馈放大）：顶部标题栏 32px 加粗（标题栏高 64px）、子图标题 19px 加粗、坐标轴 11px、标注 10px。
- **表格字号四级分级 + 全部居中**（用户补充）：大标题32/表头16/正文14/副行12px（默认，可 fontSizes 覆盖）；标题、表头、单元格文字一律水平居中。
- **Y 轴均线 avgLines**（用户补充）：直角坐标系图表支持自定义均线 {type:'average'|'fixed', value, label, color, lineType}，走 ECharts markLine；average 服务端算均值，fixed 用固定值；与 threshold 共存；饼/雷达忽略。

---

## 验证过的 demo（在旧目录，作为参考，非交付）

- 旧验证目录：`C:\Users\Administrator\WorkBuddy\2026-12-16-08-47-20\chart-demo\`
- 已跑通：3×3 九宫格、2 列 6 行折线组合、折线/柱/饼、表格、四套主题、字号放大+标题居中、标注去重。
- 生成脚本：`generate-*.js`（generate2/generate-table-echarts/generate-trend-themes/generate-bar-themes/generate-grid2x6 等）。
- 用户给的两张业务参考图：①【应急保障】杭州滨康龙湖天街开业表格；②能耗趋势三图（阈值虚线）。
- 注意：趋势图中间数据点是按曲线形态估读，非真实数组；如要精确需原始数据。

---

## API 契约（设计稿，见 docs/REQUIREMENTS.md）

- `POST /api/render`，JSON body。
- 顶层：`type`(chart/table)、`output`(base64/url)、`theme`、`width`/`height`、`title`、`data`。
- chart 的 `data`：`cols`/`rows` + `charts[]`（每项 kind/title/categories/series/threshold）；保留 `option` 逃生通道。
- table 的 `data`：`columns[]`（title/width/align/type/upIs）+ `rows[][]`，delta 列单元格为 `[值, 百分比]`。
- 响应统一：`{success, code, message, data}`，始终带状态。
  - base64 模式 `data.image` 为 data URI；url 模式 `data.url` + `expiresAt`。
- 错误码 4000 系列参数、4290 繁忙、5000 系列内部错误。
- 辅助：`GET /health`、`GET /images/{filename}`。

---

## 开发状态（2026-12-16 完成 v0.1 M1）

需求已确认（用户 10:51 "按这份文档开始开发"），8 个模块全部实现并跑通：

- [x] 脚手架 + package.json + config.js（均环境变量可配）+ start.sh
- [x] themes.js（4 套主题，图/表共用）、util.js（日志/文件名/响应）
- [x] render/chart.js（8 种 kind、N 列 M 行、avgLines、threshold、标注去重、option 逃生通道）
- [x] render/table.js（graphic 画表：四级字号 32/16/14/12、全部居中、涨跌双色、多行表头、twoLine 单元格）
- [x] render/layout.js（像素级 grid 布局，解决 56px 标题栏压图问题）
- [x] render/index.js（SSR→SVG→resvg→PNG）+ output/index.js（base64 / url 落盘 / 过期清理）
- [x] schema/validate.js（校验 + 错误码 4000~5001）+ router.js（/api/render、/health、/images/{file}）
- [x] server.js（cluster 多进程 + 429 限流 + worker 崩溃拉起）
- [x] README.md（欧拉/龙蜥离线部署、字体、systemd）、src/schema/prompt.md（给 LLM 的契约）

已实测：单图/九宫格混合/2×3/1×3、均线(avg)、阈值、url+base64、表格涨跌色列、错误码、6 并发全 200、cluster 双 worker 稳定。

### 实现要点 / 踩坑记录
- 直角坐标系图表用独立计数器 `opt.grid.length` 做 gridIndex，饼/雷达不占 grid 否则索引错位。
- mix 图（折线+柱）必须 `boundaryGap:true`（只要含 bar 系列）。
- graphic text 居中：`left:'center'` + `style.textAlign:'center'`；用像素值定位反而不准。
- 标题栏 56px 固定高度，layout 用像素计算（不是百分比）避免单图 grid 被压。
- 多 master 抢同一端口会导致 worker 绑端口失败（exit code 5）无限重启——测试时先清残留 node 进程。
- 测试启动用 `run_in_background`，别用 `&`（会被清理/残留抢端口）。

### 后续可做（未做，待用户提）
- 认证/API Key（预留）
- 超时强制中断（RENDER_TIMEOUT 目前仅配置未硬中断）
- README 里 assets/fonts 需部署时拷贝真实字体文件（当前只有说明）

---

## 2026-12-16 示例图库 + 渲染观感修正

新增 `scripts/gen-samples.js`（`node scripts/gen-samples.js` 一次生成 19 张示例图到 `output/`，覆盖 8 种图表、3×3 / 2列3行 / 1列3行、4 套主题、表格 4 套主题）。

本轮对 `src/render/chart.js`、`layout.js` 的修正（均为观感/正确性优化，已回归验证）：
- **bubble 修复**：ECharts 没有 `bubble` 系列类型，映射为 `scatter` + `symbolSize`（按第三维开方缩放），数据 `[x,y,size]` 的 x 支持类目下标或类目名。否则会 `Unknown series bubble` 出空白图。
- **标注气泡收敛**：只对 line、以及单系列 bar 加 markPoint；分组柱/堆积柱/多系列柱不再逐柱加气泡（避免刷屏）。markPoint 尺寸 30→26、字号 10；气泡仍做值接近去重。
- **Y 轴上界**：未指定 `yMax` 时用回调加 14% 余量并 `niceCeil` 取整（避免峰值气泡压到子图标题，也避免 231.8 这类零碎刻度，如 0.03 的纵轴封顶 0.035）。
- **阈值线/均线区分**：阈值线红色、标签 `insideStartTop`；均线默认中性灰 `#64748b`、标签 `insideEndTop`，两者不再都红且不打架。
- **图例位置**：单图多系列时 legend 放在标题栏下方（`top: 62`），不再被深蓝标题栏盖住。
- **柱宽**：`barMaxWidth` 单系列 56 / 多系列 42，柱不再过宽。
- **散点/气泡**：category 轴 `boundaryGap: true`，首尾点不被边界裁掉。
- **边距**：`layout.js` `padX` 16→24，给首尾 markPoint 气泡留空间。

### 2026-12-16 用户二次反馈：标题字再大一档 + 加粗
- 顶部标题栏 26→32px（加粗，栏高 56→64px，layout titleBarH 同步 64、canvas 基准 90→98）；子图标题 15→19px；表格大标题 26→32px（titleH 58→68）、表头 15→16px；legend top 62→72；子图标题上边距 26→34。
- **重要踩坑（表格居中）**：ECharts graphic.text 用 `left: 数值` + `textAlign:'center'` **不是居中**——ECharts 把 left 当包围盒左边界，文字整体右移半个字宽，表头/单元格全偏右、最后一列还被画布裁掉。正确姿势：`x: 中心像素, y: 中心像素` + `style.textAlign:'center', textVerticalAlign:'middle'`，SVG 里才是 `translate(中心x 中心y)` + `text-anchor="middle"`。`left:'center'` 关键字可居中（标题栏/单行标题用的就是它）。
- 表格新增保护：按表头文字估算宽度（CJK 1em / 西文 0.56em）自动撑宽列宽（+28px）和画布（标题过宽也撑开），防止长表头压线/裁切。
- markPoint 气泡大小按数值文字长度自适应（`max(26, 16 + len*4)`），66.81 这类 5 位数不再被圆圈裁掉。

---

## 2026-12-16 新增：全类型水印（watermark）

- 新模块 `src/render/watermark.js`：`applyWatermark(option, size, wm)` 用 ECharts `graphic` 旋转文字（`x/y` 中心点 + `rotation` 弧度 + `textAlign:'center'` + `style.opacity`）斜向平铺、隔行错位覆盖整张画布，挂在 `option.graphic` 末尾（`silent:true, z:100`）。纯 ECharts SSR，无额外依赖，图表/表格/option 透传三条路径统一生效。
- 入参：顶层 `watermark`，字符串（水印关键字）或对象 `{text, opacity=0.14, fontSize=短边/24(18~48), color=#64748b, rotate=-30(度), gapX, gapY}`。校验在 `validate.js`（空串/超100字/opacity 越界/fontSize≤0/rotate 非数字 → 4000）。
- 文档同步：docs/REQUIREMENTS.md 3.2.1 顶层字段表 + watermark 字段表；src/schema/prompt.md 顶层结构；README 快速验证加 curl 示例。
- scripts/gen-samples.js 增加 20-watermark-chart-ocean.png / 21-watermark-table-ocean.png 两张样例（现共 21 张）。
- 注意：graphic 元素旋转绕自身 x/y 锚点，文字用 textAlign/textVerticalAlign:center 才会以锚点为中心旋转。

---

## 2026-12-16 标题必填 + URL 图片命名规则

- **title 必填**：`validate.js` 顶层校验，`title` 必须为非空字符串（trim 后非空，≤200 字符），缺失/空白返回 `code 4001 缺少 title：标题为必填项`，过长返回 4000。chart 与 table 通用，option 透传同样要求。`render/index.js` 中对 title 做 trim。
- **URL 模式文件名**：`{标题片段}_{YYYYMMDD-HHmmss-SSS}_{6位随机}.png`，如 `2026年12月经营分析日报_20261216-112622-935_67549a.png`。
  - `titleSlug()`（util.js）：空白及 `\ / : * ? " < > |` 折成 `_`，只保留中英文/数字/下划线/连字符，限长 40 字符，空则 `chart`。
  - 时间精确到毫秒（本地时间）+ 3 字节随机 hex，兼顾可读/排序/防撞。
  - 落盘 `fs.writeFileSync(path, buf, { flag: 'wx' })` 独占创建（EEXIST 则换名重试最多 8 次），跨 cluster worker 也原子安全，绝不覆盖。
  - 自定义 `filename` 清洗非法字符/去目录；同名已存在则自动追加 `_{time}_{rand}`。
- 文档同步：docs/REQUIREMENTS.md 3.2.1 字段表改为 title 必填 + 新增 3.3.1 命名规则小节；prompt.md 标题必填；README 示例更新。
- 实测：12 个并发同标题 URL 请求 → 12 个不同文件名且可下载；缺 title → 400/4001；自定义名重复 → 自动追加后缀。

---

## 2026-12-16 文档补齐：安装部署 + 接口文档

- 新增 `docs/DEPLOYMENT.md`（安装部署文档）：环境要求、离线包准备、Node/字体/权限安装步骤、start.sh/systemd 两种启动方式、环境变量表（含 RENDER_TIMEOUT/KALEIDO_CLEANER）、并发容量公式 WORKERS×MAX_CONCURRENT 与调优表、部署后验证 curl、Nginx 反代、日志/图片清理、升级回滚卸载、常见问题排查表、安全建议。
- 新增 `docs/API.md`（接口文档）：端点一览、/api/render 顶层参数（title 必填）、chart（8 种 kind + 组合形态 + avgLines/threshold/多宫格 + data.option 逃生通道）、table（columns/rows/单元格三种格式/upIs/fontSizes/zebra）、watermark、响应字段表、错误码表（含 HTTP 状态）、URL 命名规则与有效期、并发限流、4 主题、curl 示例集、大模型接入建议、已知限制。
- README 顶部增加两份文档链接；原 docs/REQUIREMENTS.md 保留为需求设计。
