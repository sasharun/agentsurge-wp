# Remove Full/Rendered + Phase 1 Quality Improvements

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** 移除 llms-full.txt 和渲染预览功能，同时实现 Phase 1 质量提升（Yoast/RankMath 描述读取、每区块上限配置、自定义 Section）。

**Architecture:** 分两个大阶段：先删除功能（Tasks 1-2），再加新功能（Tasks 3-5）。PHP 后端改动全部在 `includes/` 目录的 4 个 class 文件中，JS 改动覆盖 `src/` 下的 hooks、context、components、utils。每个 Task 完成后单独 `pnpm build` 验证。

**Tech Stack:** PHP 8.0+（WordPress Coding Standards）、React/JSX（@wordpress/element）、@wordpress/scripts（webpack build）、Tailwind CSS（`as-` 前缀）。

---

## Task 1: 移除 llms-full.txt（PHP 端）

**Files:**
- Modify: `includes/class-rewrite.php`
- Modify: `includes/class-generator.php`
- Modify: `includes/class-rest-api.php`

### Step 1: 修改 `class-rewrite.php`

`add_rules()` 中删除 full 规则，`handle_request()` 中删除 full 分支，`append_robots_txt()` 中删除 full 那行：

```php
// add_rules() — 删除这行：
add_rewrite_rule( '^llms-full\.txt$', 'index.php?agentsurge_llms=full', 'top' );

// handle_request() — 删除 if/else，只保留 summary：
echo $this->generator->get_llms_txt(); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped

// append_robots_txt() — 删除这两行：
$output .= 'Llms-Full-Txt: ' . $site_url . "llms-full.txt\n";
```

最终 `append_robots_txt()` 只剩 `Llms-Txt:` 那行。

### Step 2: 修改 `class-generator.php`

删除 `get_llms_full_txt()` 整个方法（第 100-110 行）。

删除 `generate_full()` 整个方法（第 239-310 行）。

简化 `generate_preview()`，移除 `$type` 参数和 full 分支：

```php
public function generate_preview( array $settings ): array {
    $content = $this->generate_summary( $settings );

    $bytes  = strlen( $content );
    $tokens = (int) ( $bytes / 4 );

    $post_count = 0;
    $post_types = $settings['post_types'] ?? array( 'post', 'page' );
    foreach ( $post_types as $pt ) {
        $post_count += count( $this->query_posts( $pt, $settings ) );
    }

    return array(
        'content' => $content,
        'stats'   => array(
            'post_count'       => $post_count,
            'estimated_tokens' => $tokens,
            'file_size_bytes'  => $bytes,
        ),
    );
}
```

### Step 3: 修改 `class-rest-api.php`

在 `/preview` 路由的 `args` 中，删除 `type` 参数整块（已无意义）。

在 `handle_preview()` 中简化：

```php
public function handle_preview( \WP_REST_Request $request ): \WP_REST_Response {
    $raw      = $request->get_param( 'settings' );
    $settings = $this->sanitize_settings_input( (array) $raw );
    $result   = $this->generator->generate_preview( $settings );
    return new \WP_REST_Response( $result, 200 );
}
```

在 `handle_get_settings()` 的 `$response` 数组中删除 `'llms_full_url'` 那行。

---

## Task 2: 移除 llms-full.txt（JS 端）

**Files:**
- Modify: `src/context/AppContext.jsx`
- Modify: `src/hooks/usePreview.js`
- Modify: `src/utils/api.js`
- Modify: `src/components/PreviewPanel.jsx`
- Modify: `src/components/Header.jsx`

### Step 1: 修改 `AppContext.jsx`

从 `initialState.preview` 中删除 `activeTab: 'summary'`。

从 reducer 的 `SET_PREVIEW` case 中无需特殊处理（本来就是扩展合并，删了字段自然不存在）。

### Step 2: 修改 `usePreview.js`

删除 `setTab` 函数（包括 useCallback 块）。

useEffect 的 deps 数组中删除 `state.preview.activeTab`。

`loadPreview` 调用时不传 tab：`loadPreview( state.settings )`。

return 中删除 `setTab`。

### Step 3: 修改 `api.js`

`fetchPreview` 去掉 `type` 参数：

```js
export function fetchPreview( settings ) {
    return apiFetch( {
        url: BASE + 'preview',
        method: 'POST',
        data: { settings },
    } );
}
```

### Step 4: 修改 `PreviewPanel.jsx`

删除整个 Tab bar 的 JSX（`['summary', 'full'].map(...)` 那段，约第 23-38 行）。

从 `usePreview()` 的解构中删除 `setTab`。

### Step 5: 修改 `Header.jsx`

删除 `<FileLink url={ meta.llms_full_url } label="llms-full.txt" />` 这行。

### Step 6: 构建验证

```bash
pnpm build
```

期望：0 errors。

---

## Task 3: 移除渲染预览（JS 端）

**Files:**
- Modify: `src/context/AppContext.jsx`
- Modify: `src/hooks/usePreview.js`
- Modify: `src/components/PreviewPanel.jsx`
- Modify: `src/components/PreviewContent.jsx`
- Delete: `src/utils/markdown.js`
- Modify: `package.json`

### Step 1: 修改 `AppContext.jsx`

从 `initialState.preview` 中删除 `viewMode: 'source'`。

### Step 2: 修改 `usePreview.js`

删除 `setViewMode` 函数（useCallback 块）。

return 中删除 `setViewMode`。

### Step 3: 修改 `PreviewPanel.jsx`

删除 source/rendered toggle 的 JSX（约第 41-63 行，`['source', 'rendered'].map(...)` 那段）。

从 `usePreview()` 的解构中删除 `setViewMode`。

`<PreviewContent>` 不再传 `viewMode` prop：

```jsx
<PreviewContent content={ preview.content } loading={ preview.loading } />
```

### Step 4: 修改 `PreviewContent.jsx`

删除 `viewMode` prop。删除 `import { renderMarkdown }` 那行。删除 `if ( viewMode === 'rendered' )` 整个分支。

最终文件只保留 loading skeleton 和 `<pre>` source view：

```jsx
import { __ } from '@wordpress/i18n';

export default function PreviewContent( { content, loading } ) {
    if ( loading ) {
        return (
            <div className="as-flex as-flex-col as-gap-2 as-p-5 as-bg-neutral-950 as-min-h-[200px]">
                { [ '60%', '80%', '45%', '70%', '55%' ].map( ( w, i ) => (
                    <div
                        key={ i }
                        style={ { width: w } }
                        className="as-h-3 as-bg-neutral-800 as-rounded as-animate-pulse"
                    />
                ) ) }
            </div>
        );
    }

    return (
        <pre className="as-p-5 as-max-h-[520px] as-overflow-auto as-text-[12px] as-leading-[1.7] as-font-mono as-text-neutral-200 as-bg-neutral-950 as-whitespace-pre-wrap as-break-words as-m-0">
            { content || __( 'No content generated yet.', 'agentsurge-wp' ) }
        </pre>
    );
}
```

### Step 5: 删除 `src/utils/markdown.js`

```bash
rm src/utils/markdown.js
```

### Step 6: 移除 `marked` 依赖

`package.json` 中从 `dependencies` 删除 `"marked": "^15.0.0"`，然后：

```bash
pnpm install
```

### Step 7: 构建验证

```bash
pnpm build
```

期望：0 errors。

---

## Task 4: Yoast/RankMath meta description 支持

**Files:**
- Modify: `includes/class-generator.php`（`get_clean_excerpt()` 方法）

这是纯 PHP 改动，无 JS 修改。

### Step 1: 修改 `get_clean_excerpt()`

在方法第一步（当前"1. Use manually-written excerpt"）**之前**插入 SEO 插件描述检测：

```php
/**
 * Get a cleaned-up excerpt for a post.
 */
private function get_clean_excerpt( \WP_Post $post ): string {
    // 0. SEO plugin meta descriptions (Yoast SEO / RankMath) — highest priority.
    $seo_desc = get_post_meta( $post->ID, '_yoast_wpseo_metadesc', true );
    if ( empty( $seo_desc ) ) {
        $seo_desc = get_post_meta( $post->ID, 'rank_math_description', true );
    }
    if ( ! empty( $seo_desc ) ) {
        return sanitize_text_field( $seo_desc );
    }

    // 1. Use manually-written excerpt when available.
    // ... (rest of existing code unchanged)
```

### Step 2: 构建验证（仅 PHP，无需 pnpm build）

确认文件语法正确：

```bash
php -l includes/class-generator.php
```

期望：`No syntax errors detected`

---

## Task 5: 每区块文章数量上限（max_posts_per_type）

**Files:**
- Modify: `includes/class-generator.php`
- Modify: `includes/class-rest-api.php`
- Modify: `src/context/AppContext.jsx`
- Modify: `src/components/PostTypeSelector.jsx`（添加数字输入）

### Step 1: 修改 `class-generator.php` 中 `query_posts()`

将 `apply_filters( 'agentsurge_posts_per_type', 500, $post_type )` 改为使用 settings：

```php
'posts_per_page' => (int) apply_filters(
    'agentsurge_posts_per_type',
    max( 1, (int) ( $settings['max_posts_per_type'] ?? 50 ) ),
    $post_type
),
```

同时在 `get_settings()` 的 `$defaults` 数组中加入：

```php
'max_posts_per_type' => 50,
```

### Step 2: 修改 `class-rest-api.php` 中 `sanitize_settings_input()`

在现有字段处理之后添加：

```php
// max_posts_per_type: positive integer, min 1, max 500.
if ( isset( $raw['max_posts_per_type'] ) ) {
    $sanitized['max_posts_per_type'] = min( 500, max( 1, absint( $raw['max_posts_per_type'] ) ) );
}
```

### Step 3: 修改 `AppContext.jsx`

在 `initialState.settings` 中加入：

```js
max_posts_per_type: 50,
```

### Step 4: 修改 `PostTypeSelector.jsx`

在 `DndContext` 之后（DndContext 结束标签后）添加数字输入：

```jsx
import { TextControl } from '@wordpress/components';  // 已有

// 在组件 return 的末尾（DndContext 之后）添加：
<div className="as-mt-3 as-flex as-items-center as-gap-2">
    <span className="as-text-[12px] as-text-neutral-500">
        { __( 'Max posts per section:', 'agentsurge-wp' ) }
    </span>
    <input
        type="number"
        min="1"
        max="500"
        value={ settings.max_posts_per_type ?? 50 }
        onChange={ ( e ) =>
            updateSettings( { max_posts_per_type: Math.max( 1, parseInt( e.target.value, 10 ) || 1 ) } )
        }
        className="as-w-16 as-text-[12px] as-text-center as-border as-border-neutral-200 as-rounded as-px-2 as-py-1 as-text-neutral-700 focus:as-outline-none focus:as-border-neutral-400"
    />
</div>
```

### Step 5: 构建验证

```bash
pnpm build
```

期望：0 errors。

---

## Task 6: 自定义 Section（PHP 后端）

**Files:**
- Modify: `includes/class-rest-api.php`（sanitize）
- Modify: `includes/class-generator.php`（渲染）

### Step 1: 修改 `class-rest-api.php`，`sanitize_settings_input()` 末尾加入：

```php
// custom_sections: array of { title: string, items: [{ title, url, description }] }
if ( isset( $raw['custom_sections'] ) && is_array( $raw['custom_sections'] ) ) {
    $sanitized['custom_sections'] = array();
    foreach ( $raw['custom_sections'] as $section ) {
        if ( ! is_array( $section ) ) {
            continue;
        }
        $clean_title = sanitize_text_field( $section['title'] ?? '' );
        if ( empty( $clean_title ) ) {
            continue;
        }
        $clean_items = array();
        foreach ( (array) ( $section['items'] ?? array() ) as $item ) {
            if ( ! is_array( $item ) ) {
                continue;
            }
            $item_title = sanitize_text_field( $item['title'] ?? '' );
            $item_url   = esc_url_raw( $item['url'] ?? '' );
            if ( empty( $item_title ) || empty( $item_url ) ) {
                continue;
            }
            $clean_items[] = array(
                'title'       => $item_title,
                'url'         => $item_url,
                'description' => sanitize_text_field( $item['description'] ?? '' ),
            );
        }
        $sanitized['custom_sections'][] = array(
            'title' => $clean_title,
            'items' => $clean_items,
        );
    }
}
```

### Step 2: 修改 `class-generator.php`，在 `generate_summary()` 中插入自定义 section 渲染

位置：在所有 post type 的 foreach 循环结束之后、Optional section 生成之前：

```php
// Custom sections (user-defined, appear after auto-generated post type sections).
$custom_sections = $settings['custom_sections'] ?? array();
foreach ( $custom_sections as $section ) {
    $section_title = $section['title'] ?? '';
    $section_items = $section['items'] ?? array();

    if ( empty( $section_title ) || empty( $section_items ) ) {
        continue;
    }

    $lines[] = '## ' . $section_title;
    $lines[] = '';

    foreach ( $section_items as $item ) {
        $item_title = $item['title'] ?? '';
        $item_url   = $item['url'] ?? '';
        $item_desc  = $item['description'] ?? '';

        if ( empty( $item_title ) || empty( $item_url ) ) {
            continue;
        }

        $lines[] = ! empty( $item_desc )
            ? sprintf( '- [%s](%s): %s', $item_title, $item_url, $item_desc )
            : sprintf( '- [%s](%s)', $item_title, $item_url );
    }

    $lines[] = '';
}
```

同时在 `get_settings()` 的 `$defaults` 数组中加入：

```php
'custom_sections' => array(),
```

### Step 3: PHP 语法验证

```bash
php -l includes/class-rest-api.php && php -l includes/class-generator.php
```

期望：两个文件都 `No syntax errors detected`。

---

## Task 7: 自定义 Section（JS 前端）

**Files:**
- Modify: `src/context/AppContext.jsx`
- Create: `src/components/CustomSections.jsx`
- Modify: `src/components/SettingsPanel.jsx`

### Step 1: 修改 `AppContext.jsx`

在 `initialState.settings` 中加入：

```js
custom_sections: [],
```

### Step 2: 创建 `src/components/CustomSections.jsx`

```jsx
import { __ } from '@wordpress/i18n';
import { useSettings } from '../hooks/useSettings';

function SectionItem( { item, onUpdate, onRemove } ) {
    return (
        <div className="as-flex as-gap-1.5 as-items-start as-mb-1.5">
            <input
                type="text"
                placeholder={ __( 'Title', 'agentsurge-wp' ) }
                value={ item.title }
                onChange={ ( e ) => onUpdate( { ...item, title: e.target.value } ) }
                className="as-flex-1 as-text-[12px] as-border as-border-neutral-200 as-rounded as-px-2 as-py-1.5 as-text-neutral-700 focus:as-outline-none focus:as-border-neutral-400"
            />
            <input
                type="url"
                placeholder="URL"
                value={ item.url }
                onChange={ ( e ) => onUpdate( { ...item, url: e.target.value } ) }
                className="as-flex-1 as-text-[12px] as-border as-border-neutral-200 as-rounded as-px-2 as-py-1.5 as-text-neutral-700 focus:as-outline-none focus:as-border-neutral-400"
            />
            <input
                type="text"
                placeholder={ __( 'Description (optional)', 'agentsurge-wp' ) }
                value={ item.description }
                onChange={ ( e ) => onUpdate( { ...item, description: e.target.value } ) }
                className="as-flex-[1.5] as-text-[12px] as-border as-border-neutral-200 as-rounded as-px-2 as-py-1.5 as-text-neutral-700 focus:as-outline-none focus:as-border-neutral-400"
            />
            <button
                type="button"
                onClick={ onRemove }
                className="as-text-neutral-400 hover:as-text-neutral-900 as-cursor-pointer as-bg-transparent as-border-0 as-p-0 as-text-lg as-leading-none as-flex-shrink-0 as-mt-1"
                aria-label={ __( 'Remove link', 'agentsurge-wp' ) }
            >
                ×
            </button>
        </div>
    );
}

function CustomSection( { section, onUpdate, onRemove } ) {
    function updateItem( index, updated ) {
        const items = section.items.map( ( item, i ) => ( i === index ? updated : item ) );
        onUpdate( { ...section, items } );
    }

    function removeItem( index ) {
        onUpdate( { ...section, items: section.items.filter( ( _, i ) => i !== index ) } );
    }

    function addItem() {
        onUpdate( {
            ...section,
            items: [ ...section.items, { title: '', url: '', description: '' } ],
        } );
    }

    return (
        <div className="as-border as-border-neutral-200 as-rounded-md as-p-3 as-mb-3 as-bg-neutral-50">
            <div className="as-flex as-items-center as-gap-2 as-mb-3">
                <input
                    type="text"
                    placeholder={ __( 'Section title (e.g. Documentation)', 'agentsurge-wp' ) }
                    value={ section.title }
                    onChange={ ( e ) => onUpdate( { ...section, title: e.target.value } ) }
                    className="as-flex-1 as-text-[13px] as-font-medium as-border as-border-neutral-200 as-rounded as-px-2.5 as-py-1.5 as-text-neutral-900 focus:as-outline-none focus:as-border-neutral-400 as-bg-neutral-0"
                />
                <button
                    type="button"
                    onClick={ onRemove }
                    className="as-text-[12px] as-text-neutral-400 hover:as-text-neutral-700 as-cursor-pointer as-bg-transparent as-border-0 as-p-0"
                >
                    { __( 'Remove section', 'agentsurge-wp' ) }
                </button>
            </div>

            { section.items.length > 0 && (
                <div className="as-mb-2">
                    <div className="as-flex as-gap-1.5 as-mb-1 as-px-0.5">
                        <span className="as-flex-1 as-text-[11px] as-text-neutral-400 as-uppercase as-tracking-wider">
                            { __( 'Title', 'agentsurge-wp' ) }
                        </span>
                        <span className="as-flex-1 as-text-[11px] as-text-neutral-400 as-uppercase as-tracking-wider">
                            URL
                        </span>
                        <span className="as-flex-[1.5] as-text-[11px] as-text-neutral-400 as-uppercase as-tracking-wider">
                            { __( 'Description', 'agentsurge-wp' ) }
                        </span>
                        <span className="as-w-4" />
                    </div>
                    { section.items.map( ( item, i ) => (
                        <SectionItem
                            key={ i }
                            item={ item }
                            onUpdate={ ( updated ) => updateItem( i, updated ) }
                            onRemove={ () => removeItem( i ) }
                        />
                    ) ) }
                </div>
            ) }

            <button
                type="button"
                onClick={ addItem }
                className="as-text-[12px] as-text-neutral-500 hover:as-text-neutral-900 as-cursor-pointer as-bg-transparent as-border-0 as-p-0 as-transition-colors"
            >
                + { __( 'Add link', 'agentsurge-wp' ) }
            </button>
        </div>
    );
}

export default function CustomSections() {
    const { settings, updateSettings } = useSettings();
    const sections = settings.custom_sections || [];

    function updateSection( index, updated ) {
        updateSettings( {
            custom_sections: sections.map( ( s, i ) => ( i === index ? updated : s ) ),
        } );
    }

    function removeSection( index ) {
        updateSettings( {
            custom_sections: sections.filter( ( _, i ) => i !== index ),
        } );
    }

    function addSection() {
        updateSettings( {
            custom_sections: [ ...sections, { title: '', items: [] } ],
        } );
    }

    return (
        <div>
            <p className="as-text-2xs as-font-semibold as-uppercase as-tracking-widest as-text-neutral-400 as-mb-3">
                { __( 'Custom Sections', 'agentsurge-wp' ) }
            </p>
            <p className="as-text-[12px] as-text-neutral-400 as-mb-3 as--mt-1">
                { __( 'Add curated links that appear after auto-generated sections.', 'agentsurge-wp' ) }
            </p>

            { sections.map( ( section, i ) => (
                <CustomSection
                    key={ i }
                    section={ section }
                    onUpdate={ ( updated ) => updateSection( i, updated ) }
                    onRemove={ () => removeSection( i ) }
                />
            ) ) }

            <button
                type="button"
                onClick={ addSection }
                className="as-text-[13px] as-text-neutral-500 hover:as-text-neutral-900 as-cursor-pointer as-bg-transparent as-border as-border-dashed as-border-neutral-200 hover:as-border-neutral-400 as-rounded-md as-px-3 as-py-2 as-w-full as-transition-colors"
            >
                + { __( 'Add section', 'agentsurge-wp' ) }
            </button>
        </div>
    );
}
```

### Step 3: 修改 `SettingsPanel.jsx`

导入并添加 `CustomSections`，位置在 TermExcluder 和 ToolsSection 之间：

```jsx
import CustomSections from './CustomSections';

// 在 <TermExcluder /> 之后加：
<Divider />
<CustomSections />
```

### Step 4: 构建验证

```bash
pnpm build
```

期望：0 errors。

---

## Task 8: Commit

所有 Tasks 通过后统一 commit：

```bash
git add includes/class-generator.php includes/class-rewrite.php includes/class-rest-api.php
git add src/context/AppContext.jsx src/hooks/usePreview.js src/utils/api.js
git add src/components/PreviewPanel.jsx src/components/PreviewContent.jsx
git add src/components/Header.jsx src/components/PostTypeSelector.jsx
git add src/components/SettingsPanel.jsx src/components/CustomSections.jsx
git add package.json
git rm src/utils/markdown.js
git commit -m "feat: remove llms-full/rendered, add Phase 1 quality improvements

- Remove llms-full.txt (served file, preview tab, robots.txt entry)
- Remove rendered markdown preview (simpler, source-only)
- Remove 'marked' dependency
- Read Yoast SEO / RankMath meta descriptions as excerpt (highest priority)
- Configurable max posts per section (default 50, was 500)
- Custom Sections: user-defined H2 sections with curated links

Co-Authored-By: Claude Sonnet 4.6 <noreply@anthropic.com>"
```
