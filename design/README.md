# 龚思凯笔记 · 交互设计原型

双击 `index.html` 浏览方案总览。`concepts/` 下的十个 HTML 均包含所需的 CSS、JavaScript 和图形，可以单独拷贝、离线打开，不需要 npm、后端或 CDN。

| # | 界面 | 布局 |
| --- | --- | --- |
| 01 | 纸页档案 Folio | 头条与分栏索引 |
| 02 | 黑曜工作台 Terminal | 导航 / 列表 / 阅读三栏 |
| 03 | 山野手记 Field Notes | 日期时间线 |
| 04 | 灵感画室 Atelier | 多色卡片墙 |
| 05 | 街头索引 Metro | 新粗野主义海报网格 |
| 06 | 潮汐清单 Tide | 横向轻量清单 |
| 07 | 轨道知识库 Orbit | 暗色统计面板和笔记卡 |
| 08 | 极简账簿 Ledger | 高密度对齐列表 |
| 09 | 静室墨笺 Dune | 主文优先的双栏阅读 |
| 10 | 棱镜便签 Prism | 半透明多栏卡片 |

每套可体验笔记创建、阅读、编辑、删除、搜索、排序、标签、星标、基础 Markdown 预览和演示身份切换。`Ctrl/⌘+K` 聚焦搜索，`Ctrl/⌘+S` 在编辑时保存。数据优先写入浏览器的 `localStorage`，各方案独立；若浏览器限制 `file:` 页面的存储，可以通过本地 HTTP 访问：

```sh
python3 -m http.server 43817 --bind 127.0.0.1 --directory design
```

访问 `http://127.0.0.1:43817/`。原型使用演示数据，不连接现有 API，也没有真实登录。当前 Vue 和 Koa 应用未被替换。

## 重新生成

编辑 `src/themes.mjs`、`src/ui.css`、`src/gallery.css`、`src/art.mjs` 和 `src/app.js`，然后从仓库根目录运行 `node design/build.mjs`。输出是 `index.html` 和 `concepts/*.html`。
