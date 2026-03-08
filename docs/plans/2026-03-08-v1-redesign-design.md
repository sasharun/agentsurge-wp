# AgentSurge v1 Redesign - Design Document

Date: 2026-03-08

## Goal

将 AgentSurge 从一个功能可用但界面简陋的 llms.txt 生成器，升级为 WordPress 插件中 UI 第一梯队的专业工具。核心精做 + 架构可扩展。

## Tech Stack

| Layer | Current | Target |
|-------|---------|--------|
| Frontend JS | jQuery + admin-ajax | React + @wordpress/components |
| CSS | 手写 100 行 CSS | Tailwind CSS + @wordpress/components 样式 |
| API | admin-ajax.php | WP REST API (`/wp-json/agentsurge/v1/`) |
| Build | 无 | @wordpress/scripts (webpack + PostCSS + Tailwind) |
| Admin Page | settings-page.php 模板 | React SPA 挂载到 admin div |

### Tailwind CSS 隔离策略

```js
// tailwind.config.js
module.exports = {
  prefix: 'as-',                          // 所有 class 加前缀: as-flex, as-p-4
  important: '#agentsurge-app',           // 只在插件容器内生效
  content: ['./src/**/*.{js,jsx}'],       // PurgeCSS 扫描范围
  corePlugins: { preflight: false },      // 禁用 reset，不干扰 WP 全局样式
}
```

## Architecture

### Component Tree

```
<AgentSurgeApp>                          // 根组件，Provider
  <Header />                             // 标题 + 文件状态链接
  <Layout>                               // 两列布局
    <MainPanel>                          // 左侧主面板
      <SettingsSection>                  // 设置区
        <SiteDescription />             // 网站描述 textarea
        <PostTypeSelector />            // 文章类型多选（带拖拽排序）
        <PostExcluder />                // 文章排除器（可搜索选择）
        <TermExcluder />                // 分类/标签排除器
        <SectionTitleEditor />          // 自定义 section 标题（P1）
      </SettingsSection>
      <ToolsSection>                     // 工具区
        <RegenerateButton />            // 重新生成按钮
        <StatusDashboard />             // 缓存状态/上次生成时间（P1）
      </ToolsSection>
    </MainPanel>
    <Sidebar>                            // 右侧边栏（sticky）
      <PreviewPanel>                     // 预览面板
        <PreviewTabs />                 // llms.txt / llms-full.txt 切换
        <PreviewModeToggle />           // 源码 / 渲染 切换
        <PreviewContent />              // 预览内容区
        <StatsBar />                    // 统计栏（文章数、token、大小）
      </PreviewPanel>
    </Sidebar>
  </Layout>
</AgentSurgeApp>
```

### State Management

使用 React Context + useReducer，不引入 Redux：

```
AppState {
  settings: {
    siteDescription: string,
    postTypes: string[],              // 选中的文章类型
    postTypeOrder: string[],          // 文章类型排列顺序
    excludedIds: number[],            // 排除的文章 ID
    excludedTerms: { [taxonomy]: number[] },  // 排除的分类项
    sectionTitles: { [postType]: string },    // 自定义 section 标题（P1）
  },
  preview: {
    content: string,                  // 预览文本
    activeTab: 'summary' | 'full',    // 当前预览类型
    viewMode: 'source' | 'rendered',  // 源码/渲染模式
    loading: boolean,
    stats: { posts: number, tokens: number, bytes: number },
  },
  ui: {
    saving: boolean,
    dirty: boolean,                   // 未保存的修改
    lastSaved: Date | null,
  }
}
```

### Preview 联动机制

```
用户修改任意表单 → setState → dirty=true
                          → debounce 500ms
                          → POST /wp-json/agentsurge/v1/preview
                            body: { ...unsavedSettings, type: 'summary'|'full' }
                          → 后端用临时设置生成内容（不存库）
                          → 返回 { content, stats }
                          → 更新预览区
```

关键点：后端 preview endpoint 接受完整设置参数，用这些参数**临时**生成预览，不影响已保存的设置。这样用户改了任何选项都能立即看到效果。

## REST API Endpoints

### `POST /wp-json/agentsurge/v1/preview`

请求体：
```json
{
  "type": "summary",
  "settings": {
    "site_description": "...",
    "post_types": ["post", "page"],
    "excluded_ids": [42],
    "excluded_terms": { "category": [1] }
  }
}
```

响应：
```json
{
  "content": "# Site Title\n> ...",
  "stats": {
    "post_count": 25,
    "estimated_tokens": 3200,
    "file_size_bytes": 8500
  }
}
```

### `POST /wp-json/agentsurge/v1/settings`

保存设置。请求体同 preview 的 settings 字段。

### `GET /wp-json/agentsurge/v1/settings`

获取当前已保存的设置。

### `POST /wp-json/agentsurge/v1/cache/flush`

清除缓存并重新生成。

### `GET /wp-json/agentsurge/v1/search/posts`

搜索文章（用于排除选择器），参数 `?s=keyword&post_type=post`。

### `GET /wp-json/agentsurge/v1/search/terms`

搜索分类项（用于排除选择器），参数 `?s=keyword&taxonomy=category`。

## P0 Features (Initial Release)

### 1. 表单联动预览

- 修改任意设置项后右侧预览自动更新（debounce 500ms）
- 无需保存即可预览效果
- 加载态：skeleton / 淡出效果

### 2. 双模式预览

- **源码模式：** 显示 Markdown 源码，带语法高亮
- **渲染模式：** Markdown → HTML 渲染展示
- Tab 切换 llms.txt / llms-full.txt

### 3. 可搜索的文章/分类排除器

- 替代当前的"逗号分隔 ID"输入框
- 输入关键词搜索，显示下拉候选
- 已选项以 tag/chip 形式展示，可单独移除
- 支持文章排除和分类/标签排除

### 4. 内容统计面板

- 包含文章数量
- 预计 token 数（粗略估算：字符数 / 4）
- 文件大小
- 随预览实时更新

### 5. Post Type 拖拽排序

- 拖拽调整文章类型在 llms.txt 中的 section 顺序
- 使用 @wordpress/components 或 @dnd-kit

## File Structure (Target)

```
agentsurge-wp/
├── src/                              # React 源码（新增）
│   ├── index.js                      # 入口，挂载 React app
│   ├── App.jsx                       # 根组件
│   ├── context/
│   │   └── AppContext.jsx            # 状态管理
│   ├── hooks/
│   │   ├── useSettings.js            # 设置 CRUD
│   │   ├── usePreview.js             # 预览逻辑 + debounce
│   │   └── useSearch.js              # 搜索文章/分类
│   ├── components/
│   │   ├── Header.jsx
│   │   ├── Layout.jsx
│   │   ├── SettingsSection.jsx
│   │   ├── SiteDescription.jsx
│   │   ├── PostTypeSelector.jsx
│   │   ├── PostExcluder.jsx
│   │   ├── TermExcluder.jsx
│   │   ├── ToolsSection.jsx
│   │   ├── PreviewPanel.jsx
│   │   ├── PreviewContent.jsx
│   │   ├── StatsBar.jsx
│   │   └── MarkdownRenderer.jsx
│   └── utils/
│       ├── api.js                    # REST API 调用
│       └── markdown.js               # Markdown → HTML（前端渲染）
├── build/                            # 构建输出（gitignore）
├── includes/
│   ├── class-plugin.php              # 更新：加载 React 资源
│   ├── class-generator.php           # 更新：支持临时设置参数
│   ├── class-rest-api.php            # 新增：REST API controller
│   ├── class-settings.php            # 简化：移除旧的 AJAX/模板逻辑
│   ├── class-rewrite.php             # 不变
│   └── class-cache.php               # 不变
├── templates/
│   └── settings-page.php             # 简化为仅 <div id="agentsurge-app">
├── tailwind.config.js                # 新增
├── postcss.config.js                 # 新增
├── package.json                      # 新增
└── ...existing files
```

## UI Design Direction

- 使用 @wordpress/components 作为基础组件（Panel, Card, ToggleControl, TextareaControl, Button, Notice, Spinner）
- Tailwind CSS 提供布局、间距、颜色、动效等精细控制
- 整体风格：干净、专业、信息密度适中
- 配色：基于 WordPress admin 色调，但更精致
- 预览区域：深色背景 + 代码等宽字体（源码模式）或白色卡片（渲染模式）
- 动效：状态切换有过渡动画（Tailwind transition utilities）
- 响应式：大屏双列，小屏单列

## Migration Plan

- 旧的 admin.js、admin.css 删除
- 旧的 AJAX endpoints 保留 1 个版本做向后兼容，然后移除
- settings-page.php 简化为挂载点
- class-settings.php 保留设置注册和 sanitize 逻辑，移除 UI 渲染
- 新增 class-rest-api.php 处理所有 API

## Out of Scope (Future P2)

- AI 爬虫管理
- 结构化数据 / Schema.org
- AI 搜索引擎提交
- 多站点支持
- 自定义模板编辑器
