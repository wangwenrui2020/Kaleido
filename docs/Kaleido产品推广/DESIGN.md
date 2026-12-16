# Kaleido 产品推广 PPT — 设计说明

## 全局视觉约定

### ① 画布与安全区
- 画布 1280×720；padding 上下左右各 60px；内容区 1160×600（y 60–660）
- 四区纵向：页眉 60–84 ｜ 标题 108–165 ｜ 正文 189–646 ｜ 页脚 670–700
- 封面 / 结尾页可全出血，不受四区约束；正文页元素不越过安全区

### ② 配色方案（科技互联网行业 · 呼应 Kaleido 蓝色品牌）
| 槽位 | 色值 | 用途 |
|---|---|---|
| 主色 accent | #175EEC | 顶条 / 编号 / 焦点强调 / 结论条底 |
| 辅色 | #8FBDF5 | 图表第二系列 / 辅助色块 |
| 强调色 | #0036D8 | 差异标记 / 核心标注（一页 ≤1 处） |
| 底色 bg | #FFFFFF | 主背景 |
| 正文色 | #12377F | 标题 / 正文 |
| muted | #6B7FA8 | 辅助字 / 页眉页脚 |
| 浅色 | #E0ECFA | 卡片底 |
| 分隔色 | #C9DCF5 | 分隔线 |
| deep_bg | #0C265A | 深底（封面/结尾/定位/高潮页） |
| on_deep | #FFFFFF | 深底上的文字 |
- 色彩面积：Hero 页主色 15–20%，其余页主色 ≤5%、辅色 ≤20%，强调色 ≤1 处/页
- 深底仅用于封面、定位、结尾等 hero 页；正文页一律浅底

### ③ 字体系统
- 中文：`Microsoft YaHei`（标题 Bold，正文 Regular）— 可用字体中最接近规范推荐思源黑体的黑体
- 西文/数字：`Arial`（tnum 对齐）
- 字号阶梯：封面主标 96 ｜ 页面主标 36 ｜ 卡片小标 24–26 ｜ 正文 18/20 ｜ 标签 16 ｜ 页脚 14 ｜ 巨型锚点 72

### ④ 视觉母题（全篇贯穿）
- 内容页：页眉章节眉题（14px muted）下接 1px 贯通细线（#C9DCF5）
- 页脚：左下 "KALEIDO · ECharts SSR 图表渲染服务"，右下页码 "NN / 14"（14px muted）
- 编号统一用主色圆角方块承载；结论条统一 accent 满底白字、无描边

### ⑤ 配图清单（真实产出图，evidence 角色，无 AI 生图）
| 文件 | 用途 | 使用页 |
|---|---|---|
| grid-3x3.png | 图表能力主视觉证据 | P6 |
| table-demo.png | 表格渲染证据 | P7 |
| watermark-demo.png | 水印能力证据 | P10 |
| line-demo.png | 折线/均线/阈值证据 | P6 辅 |
| theme-*.png | 多主题证据 | P6 辅 |

## 逐页设计

| 页 | title | type | role | rhythm | layout | visual | anti_pattern |
|---|---|---|---|---|---|---|---|
| 1 | Kaleido 封面 | cover | hero | peak | 深底大字报 | 深蓝满底+渐变光晕氛围+大字排版 | 禁卡片拼贴、禁页脚 |
| 2 | 为什么需要 Kaleido | content | supporting | valley | 编号清单+结论条 | 5 条痛点编号块 | 禁等宽卡片横排 |
| 3 | 一句话说清 Kaleido | content | hero | peak | 大字+核心链路 | "JSON → PNG" 巨型流程视觉 | 禁三段卡片、禁页脚装饰 |
| 4 | 六大核心亮点 | content | supporting | valley | 编号卡片网格 2×3 | 6 张编号卡 | 禁长段落、禁不等高 |
| 5 | 亮点一 离线私有化 | content | supporting | valley | 左标题色块+右内容 C5 | 左侧主题色块+右列表 | 禁 50:50 等分 |
| 6 | 亮点二 图表能力全面 | content | hero | peak | 单图主图+洞察 D2 | grid-3x3.png 占右 60% | 禁把主图塞进小卡角落 |
| 7 | 亮点三 专业表格渲染 | content | supporting | valley | 左图右文 a | table-demo.png 占左 58% | 禁对半分、禁图压字 |
| 8 | 亮点四 大模型友好接口 | content | supporting | valley | CodeBlock+详述面板 C8 | 代码块+右侧要点 | 禁把代码缩到不可读 |
| 9 | 亮点五 高并发与可靠性 | content | supporting | valley | 分层架构 S1 | 4 层能力堆叠 | 禁等宽卡片横排 |
| 10 | 亮点六 安全与可追溯 | content | supporting | valley | 编号块+证据图 | 4 条编号+水印图 | 禁堆砌图标 |
| 11 | 技术架构 | content | supporting | valley | 横向流程链 F1 | 5 步渲染链路 | 禁并列卡片冒充流程 |
| 12 | 应用场景 | content | supporting | valley | 卡片组 2×3 | 6 个场景卡 | 禁均分等高 |
| 13 | 快速上手 | content | supporting | valley | 三步编号+CodeBlock | 3 步+验证命令 | 禁大段文字 |
| 14 | 结尾 · 行动号召 | ending | hero | peak | 深底金句+落款 | 深蓝满底+宣言 | 禁只写"谢谢"、禁卡片 |

## 完成检查要点
- Hero 页 4/14 ≈ 28%，落在 20–30%；相邻页不同版式；无连续 3 页同构
- 正文页页眉/标题/页脚位置全篇固定；封面与结尾无页脚
- 每页有锚点（大字/大图/大色块）；正文 ≥18px、页脚 14px
- 结论/判断落到具体能力，不用 AI 味套话；无 emoji
