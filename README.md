# grid type

**参数化双轨网格字体 / 字标生成器**（Parametric dual-track grid wordmark & display-font generator）。

灵感源自 Nikolaj Sokolowski（`@Threeaio`）的 `grid type` 演示与 **The Designers Republic / WipEout 2097** 工业平面美学，纯前端运行，实时变形并导出干净的矢量 SVG。

## 核心特性

- **双轨非均匀网格**：每一列与每一行可独立切换为 `■ 单元轨（Cell）` 与 `□ 字怀轨（Counter）`，支持 `水平偏移 / 垂直偏移`、`基线下行数` 以及字对独立字距 `/` 切分线。
- **19 种图元与桥接笔画**：内置实心块、四角直角三角、斜杠/反斜杠、半格、梯形斜切、1/4 圆弧及跨单元格斜腿桥接（`CellBridge`）。
- **布尔合并与拓扑圆角管线**：基于 `polygon-clipping` 合并连通轮廓并简化共线点，按绕向自动区分**外凸角（`外圆角` / `倒角宽·高`）**与**内凹角（`内圆角`）**生成三次贝塞尔曲线，叠加可逆仿射斜切（`纵向 / 横向倾斜`）。
- **字标 ↔ 单字双向联动**：既可在宽网格画完词标后按 `/` 切开并一键 **`关联单字 (N)`** 拆为 `∞` 实时联动单字，也可从左侧 **`02 单字`** 拖入画布替换或按住 `Alt` 复制。
- **5 套内置预设字体**：`Robo One`、`Roundy`、`Atlas`、`Entwurf Block`、`Segmented`。
- **实时排版预览与 SVG 导出**：按 `02 单字` 实时拼排任意测试词并统计缺字数，一键 **`保存 SVG` / `复制 SVG`**（单形单路径、`fill="currentColor"`、自动 `viewBox`）。
- **双语与主题**：默认中文操作界面，顶部支持 **`中 / EN`** 实时切换，提供 **信号红 / 信号黄 × 浅色 / 深色** 主题，数据自动保存至本地 `localStorage`（支持工程 JSON 导入导出与 60 步撤销/重做）。

## 快速开始

```bash
pnpm install
pnpm dev
```

常用命令：

```bash
pnpm test    # 运行几何引擎与联动单元测试 (Vitest)
pnpm build   # TypeScript 检查并构建生产产物
pnpm preview # 预览生产构建
```

## 快捷键

| 按键 | 功能 |
| :--- | :--- |
| `V` | 选择 / 框选（`Shift` 多选） |
| `F` | 填充 / 擦除单元格 |
| `S` | 连接 / 拖拽绘制斜腿桥接 |
| `T` | 切分三角形（`Shift` 切换斜杠） |
| `O` | 放置 1/4 圆弧 |
| `K` | 放置梯形斜切 / 半格 |
| `⌘Z` / `⇧⌘Z` | 撤销 / 重做 |
| `Delete` / `Backspace` | 清除选中单元格 |
| `Space + 拖拽` | 平移画布 |
| 滚轮 | 缩放画布 |

## 技术栈

- **React 19** + **TypeScript** + **Vite 6**
- **polygon-clipping**（多边形布尔运算）
- **Vitest**（单元测试）
