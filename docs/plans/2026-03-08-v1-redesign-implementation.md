# AgentSurge v1 Redesign Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Rewrite admin UI from jQuery to React + Tailwind CSS with live preview, searchable excluders, stats panel, and drag-sort post types.

**Architecture:** React SPA mounted on WP admin page, communicating via WP REST API. Tailwind CSS with prefix isolation (`as-`). Generator refactored to accept temporary settings for live preview without saving.

**Tech Stack:** React 18, @wordpress/scripts (webpack), @wordpress/components, Tailwind CSS 3 (prefixed), WP REST API, PHP 8.0+

---

### Task 1: Build Toolchain Setup

**Files:**
- Create: `package.json`
- Create: `tailwind.config.js`
- Create: `postcss.config.js`
- Create: `src/index.js` (minimal placeholder)
- Create: `src/index.css` (Tailwind directives)
- Modify: `.gitignore` — add `node_modules/`, `build/`

**Step 1: Create package.json**

```json
{
  "name": "agentsurge-wp",
  "version": "1.0.0",
  "private": true,
  "scripts": {
    "build": "wp-scripts build",
    "start": "wp-scripts start",
    "lint:js": "wp-scripts lint-js src/",
    "lint:css": "wp-scripts lint-style src/"
  },
  "devDependencies": {
    "@wordpress/scripts": "^30.0.0",
    "tailwindcss": "^3.4.0",
    "autoprefixer": "^10.4.0"
  },
  "dependencies": {
    "@wordpress/api-fetch": "^7.0.0",
    "@wordpress/components": "^28.0.0",
    "@wordpress/element": "^6.0.0",
    "@wordpress/i18n": "^5.0.0",
    "@dnd-kit/core": "^6.1.0",
    "@dnd-kit/sortable": "^8.0.0",
    "@dnd-kit/utilities": "^3.2.0",
    "marked": "^15.0.0"
  }
}
```

**Step 2: Create tailwind.config.js**

```js
module.exports = {
  prefix: 'as-',
  important: '#agentsurge-app',
  content: ['./src/**/*.{js,jsx}'],
  corePlugins: {
    preflight: false,
  },
  theme: {
    extend: {
      colors: {
        wp: {
          blue: '#2271b1',
          'blue-hover': '#135e96',
          green: '#00a32a',
          red: '#d63638',
          gray: {
            50: '#f6f7f7',
            100: '#f0f0f1',
            200: '#dcdcde',
            300: '#c3c4c7',
            400: '#8c8f94',
            500: '#50575e',
            600: '#3c434a',
            700: '#2c3338',
            800: '#1d2327',
            900: '#101517',
          },
        },
      },
    },
  },
  plugins: [],
};
```

**Step 3: Create postcss.config.js**

```js
module.exports = {
  plugins: {
    tailwindcss: {},
    autoprefixer: {},
  },
};
```

**Step 4: Create src/index.js (placeholder)**

```js
import './index.css';

const app = document.getElementById('agentsurge-app');
if (app) {
  app.textContent = 'AgentSurge loading...';
}
```

**Step 5: Create src/index.css**

```css
@tailwind base;
@tailwind components;
@tailwind utilities;
```

**Step 6: Update .gitignore**

Add these lines:
```
node_modules/
build/
```

**Step 7: Install dependencies and verify build**

```bash
cd /root/agentsurge-wp && npm install && npm run build
```

Expected: `build/index.js`, `build/index.css`, `build/index.asset.php` created successfully.

**Step 8: Commit**

```bash
git add package.json tailwind.config.js postcss.config.js src/index.js src/index.css .gitignore
git commit -m "chore: add React + Tailwind build toolchain"
```

---

### Task 2: REST API Backend

**Files:**
- Create: `includes/class-rest-api.php`
- Modify: `includes/class-generator.php` — add `generate_with_settings()` public method
- Modify: `includes/class-plugin.php` — wire up REST_API class

**Step 1: Refactor Generator to accept temporary settings**

In `includes/class-generator.php`, make `generate_summary()` and `generate_full()` accept optional settings parameter. Add two public methods:

```php
/**
 * Generate preview with temporary settings (not from DB).
 *
 * @param array  $settings Temporary settings array.
 * @param string $type     'summary' or 'full'.
 * @return array{content: string, stats: array{post_count: int, estimated_tokens: int, file_size_bytes: int}}
 */
public function generate_preview( array $settings, string $type = 'summary' ): array {
    $content = ( 'full' === $type )
        ? $this->generate_full( $settings )
        : $this->generate_summary( $settings );

    $bytes  = strlen( $content );
    $tokens = (int) ( $bytes / 4 );

    // Count posts across all enabled types.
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

Refactor `generate_summary()` and `generate_full()` to accept an optional `$settings = null` parameter. When null, use `$this->get_settings()` (current behavior). When provided, use the passed-in settings. Same for `query_posts()` — add optional `$settings` param.

Change signatures:
- `private function generate_summary( ?array $settings = null ): string`
- `private function generate_full( ?array $settings = null ): string`
- `private function query_posts( string $post_type, ?array $settings = null ): array`
- `private function get_enabled_post_types( ?array $settings = null ): array`

Inside each method, replace `$settings = $this->get_settings();` with:
```php
$settings = $settings ?? $this->get_settings();
```

**Step 2: Create REST API controller**

Create `includes/class-rest-api.php`:

```php
<?php

namespace AgentSurge;

if ( ! defined( 'ABSPATH' ) ) {
    exit;
}

/**
 * REST API controller for AgentSurge.
 */
class Rest_API {

    private const NAMESPACE = 'agentsurge/v1';

    private Generator $generator;
    private Cache     $cache;

    public function __construct( Generator $generator, Cache $cache ) {
        $this->generator = $generator;
        $this->cache     = $cache;

        add_action( 'rest_api_init', array( $this, 'register_routes' ) );
    }

    public function register_routes(): void {
        register_rest_route( self::NAMESPACE, '/preview', array(
            'methods'             => 'POST',
            'callback'            => array( $this, 'preview' ),
            'permission_callback' => array( $this, 'check_admin' ),
            'args'                => array(
                'type'     => array(
                    'type'              => 'string',
                    'enum'              => array( 'summary', 'full' ),
                    'default'           => 'summary',
                    'sanitize_callback' => 'sanitize_text_field',
                ),
                'settings' => array(
                    'type'     => 'object',
                    'required' => true,
                ),
            ),
        ) );

        register_rest_route( self::NAMESPACE, '/settings', array(
            array(
                'methods'             => 'GET',
                'callback'            => array( $this, 'get_settings' ),
                'permission_callback' => array( $this, 'check_admin' ),
            ),
            array(
                'methods'             => 'POST',
                'callback'            => array( $this, 'save_settings' ),
                'permission_callback' => array( $this, 'check_admin' ),
                'args'                => array(
                    'settings' => array(
                        'type'     => 'object',
                        'required' => true,
                    ),
                ),
            ),
        ) );

        register_rest_route( self::NAMESPACE, '/cache/flush', array(
            'methods'             => 'POST',
            'callback'            => array( $this, 'flush_cache' ),
            'permission_callback' => array( $this, 'check_admin' ),
        ) );

        register_rest_route( self::NAMESPACE, '/search/posts', array(
            'methods'             => 'GET',
            'callback'            => array( $this, 'search_posts' ),
            'permission_callback' => array( $this, 'check_admin' ),
            'args'                => array(
                's'         => array(
                    'type'              => 'string',
                    'default'           => '',
                    'sanitize_callback' => 'sanitize_text_field',
                ),
                'post_type' => array(
                    'type'              => 'string',
                    'default'           => 'any',
                    'sanitize_callback' => 'sanitize_text_field',
                ),
            ),
        ) );

        register_rest_route( self::NAMESPACE, '/search/terms', array(
            'methods'             => 'GET',
            'callback'            => array( $this, 'search_terms' ),
            'permission_callback' => array( $this, 'check_admin' ),
            'args'                => array(
                's'        => array(
                    'type'              => 'string',
                    'default'           => '',
                    'sanitize_callback' => 'sanitize_text_field',
                ),
                'taxonomy' => array(
                    'type'              => 'string',
                    'default'           => 'category',
                    'sanitize_callback' => 'sanitize_text_field',
                ),
            ),
        ) );
    }

    public function check_admin(): bool {
        return current_user_can( 'manage_options' );
    }

    /**
     * POST /preview — Generate preview with temporary settings.
     */
    public function preview( \WP_REST_Request $request ): \WP_REST_Response {
        $type     = $request->get_param( 'type' );
        $raw      = $request->get_param( 'settings' );
        $settings = $this->sanitize_settings_input( $raw );
        $result   = $this->generator->generate_preview( $settings, $type );

        return new \WP_REST_Response( $result, 200 );
    }

    /**
     * GET /settings — Return current saved settings + available post types + taxonomies.
     */
    public function get_settings(): \WP_REST_Response {
        $settings   = get_option( 'agentsurge_settings', array() );
        $defaults   = array(
            'site_description' => get_bloginfo( 'description' ),
            'post_types'       => array( 'post', 'page' ),
            'excluded_ids'     => array(),
            'excluded_terms'   => array(),
        );
        $settings = wp_parse_args( $settings, $defaults );

        // Include available post types for the UI.
        $available_types = array();
        $all_types       = get_post_types( array( 'public' => true ), 'objects' );
        foreach ( $all_types as $type_obj ) {
            if ( 'attachment' === $type_obj->name ) {
                continue;
            }
            $available_types[] = array(
                'name'  => $type_obj->name,
                'label' => $type_obj->labels->name,
            );
        }

        // Include available taxonomies.
        $available_taxonomies = array();
        $all_taxes            = get_taxonomies( array( 'public' => true ), 'objects' );
        foreach ( $all_taxes as $tax_obj ) {
            $available_taxonomies[] = array(
                'name'  => $tax_obj->name,
                'label' => $tax_obj->labels->name,
            );
        }

        // Resolve excluded post IDs to include title for display.
        $excluded_posts = array();
        if ( ! empty( $settings['excluded_ids'] ) ) {
            foreach ( $settings['excluded_ids'] as $id ) {
                $post = get_post( $id );
                if ( $post ) {
                    $excluded_posts[] = array(
                        'id'    => $post->ID,
                        'title' => get_the_title( $post ),
                        'type'  => $post->post_type,
                    );
                }
            }
        }

        // Resolve excluded terms to include name for display.
        $excluded_terms_resolved = array();
        if ( ! empty( $settings['excluded_terms'] ) ) {
            foreach ( $settings['excluded_terms'] as $taxonomy => $term_ids ) {
                foreach ( $term_ids as $tid ) {
                    $term = get_term( $tid, $taxonomy );
                    if ( $term && ! is_wp_error( $term ) ) {
                        $excluded_terms_resolved[] = array(
                            'id'       => $term->term_id,
                            'name'     => $term->name,
                            'taxonomy' => $taxonomy,
                        );
                    }
                }
            }
        }

        return new \WP_REST_Response( array(
            'settings'              => $settings,
            'excluded_posts'        => $excluded_posts,
            'excluded_terms'        => $excluded_terms_resolved,
            'available_post_types'  => $available_types,
            'available_taxonomies'  => $available_taxonomies,
            'llms_url'              => home_url( '/llms.txt' ),
            'llms_full_url'         => home_url( '/llms-full.txt' ),
        ), 200 );
    }

    /**
     * POST /settings — Save settings.
     */
    public function save_settings( \WP_REST_Request $request ): \WP_REST_Response {
        $raw      = $request->get_param( 'settings' );
        $settings = $this->sanitize_settings_input( $raw );

        update_option( 'agentsurge_settings', $settings );

        return new \WP_REST_Response( array( 'saved' => true ), 200 );
    }

    /**
     * POST /cache/flush
     */
    public function flush_cache(): \WP_REST_Response {
        $this->cache->invalidate_all();

        return new \WP_REST_Response( array( 'flushed' => true ), 200 );
    }

    /**
     * GET /search/posts — Search for posts by keyword.
     */
    public function search_posts( \WP_REST_Request $request ): \WP_REST_Response {
        $search    = $request->get_param( 's' );
        $post_type = $request->get_param( 'post_type' );

        $args = array(
            'post_type'      => 'any' === $post_type ? get_post_types( array( 'public' => true ) ) : $post_type,
            'post_status'    => 'publish',
            's'              => $search,
            'posts_per_page' => 20,
            'no_found_rows'  => true,
        );

        $query   = new \WP_Query( $args );
        $results = array();

        foreach ( $query->posts as $post ) {
            $results[] = array(
                'id'    => $post->ID,
                'title' => get_the_title( $post ),
                'type'  => $post->post_type,
            );
        }

        return new \WP_REST_Response( $results, 200 );
    }

    /**
     * GET /search/terms — Search taxonomy terms.
     */
    public function search_terms( \WP_REST_Request $request ): \WP_REST_Response {
        $search   = $request->get_param( 's' );
        $taxonomy = $request->get_param( 'taxonomy' );

        $terms   = get_terms( array(
            'taxonomy'   => $taxonomy,
            'search'     => $search,
            'number'     => 20,
            'hide_empty' => false,
        ) );
        $results = array();

        if ( ! is_wp_error( $terms ) ) {
            foreach ( $terms as $term ) {
                $results[] = array(
                    'id'       => $term->term_id,
                    'name'     => $term->name,
                    'taxonomy' => $term->taxonomy,
                    'count'    => $term->count,
                );
            }
        }

        return new \WP_REST_Response( $results, 200 );
    }

    /**
     * Sanitize raw settings input from REST request.
     */
    private function sanitize_settings_input( array $raw ): array {
        $sanitized = array();

        $sanitized['site_description'] = sanitize_textarea_field( $raw['site_description'] ?? '' );

        $valid_types             = array_keys( get_post_types( array( 'public' => true ) ) );
        $sanitized['post_types'] = array();
        if ( ! empty( $raw['post_types'] ) && is_array( $raw['post_types'] ) ) {
            $sanitized['post_types'] = array_values( array_intersect( $raw['post_types'], $valid_types ) );
        }

        $sanitized['excluded_ids'] = array();
        if ( ! empty( $raw['excluded_ids'] ) && is_array( $raw['excluded_ids'] ) ) {
            $sanitized['excluded_ids'] = array_values( array_filter( array_map( 'absint', $raw['excluded_ids'] ) ) );
        }

        $sanitized['excluded_terms'] = array();
        if ( ! empty( $raw['excluded_terms'] ) && is_array( $raw['excluded_terms'] ) ) {
            foreach ( $raw['excluded_terms'] as $taxonomy => $term_ids ) {
                $tax = sanitize_key( $taxonomy );
                if ( taxonomy_exists( $tax ) && is_array( $term_ids ) ) {
                    $sanitized['excluded_terms'][ $tax ] = array_values( array_filter( array_map( 'absint', $term_ids ) ) );
                }
            }
        }

        return $sanitized;
    }
}
```

**Step 3: Wire up REST_API in Plugin class**

In `includes/class-plugin.php`, add:

```php
private Rest_API $rest_api;
```

In constructor, after `$this->settings = ...` line:

```php
$this->rest_api = new Rest_API( $this->generator, $this->cache );
```

**Step 4: Run existing tests to verify no regressions**

```bash
cd /root/agentsurge-wp && wp-env run cli --env-cwd=/var/www/html/wp-content/plugins/agentsurge-wp -- composer install --no-interaction 2>/dev/null; wp-env run cli --env-cwd=/var/www/html/wp-content/plugins/agentsurge-wp -- vendor/bin/phpunit --allow-root 2>&1
```

Expected: All 7 existing tests pass.

**Step 5: Commit**

```bash
git add includes/class-rest-api.php includes/class-generator.php includes/class-plugin.php
git commit -m "feat: add REST API and refactor Generator for live preview"
```

---

### Task 3: Update Settings & Template for React

**Files:**
- Modify: `includes/class-settings.php` — simplify to only register page + enqueue React assets
- Modify: `templates/settings-page.php` — replace with React mount point
- Delete: `assets/admin.js`
- Delete: `assets/admin.css`

**Step 1: Rewrite class-settings.php**

Keep: `add_menu_page()`, `register_settings()` (for sanitize on REST save), `sanitize_settings()`.
Remove: all `render_field_*()` methods, `ajax_flush_cache()`, `ajax_preview()`, old AJAX hooks.
Update: `enqueue_assets()` to load React build assets.

New `enqueue_assets()`:

```php
public function enqueue_assets( string $hook ): void {
    if ( 'settings_page_agentsurge' !== $hook ) {
        return;
    }

    $asset_file = AGENTSURGE_PLUGIN_DIR . 'build/index.asset.php';
    $asset      = file_exists( $asset_file ) ? require $asset_file : array(
        'dependencies' => array(),
        'version'      => AGENTSURGE_VERSION,
    );

    wp_enqueue_style(
        'agentsurge-admin',
        AGENTSURGE_PLUGIN_URL . 'build/index.css',
        array( 'wp-components' ),
        $asset['version']
    );

    wp_enqueue_script(
        'agentsurge-admin',
        AGENTSURGE_PLUGIN_URL . 'build/index.js',
        $asset['dependencies'],
        $asset['version'],
        true
    );

    wp_localize_script( 'agentsurge-admin', 'agentsurgeData', array(
        'restUrl' => rest_url( 'agentsurge/v1/' ),
        'nonce'   => wp_create_nonce( 'wp_rest' ),
    ) );
}
```

Remove these hooks from `register_hooks()`:
```php
// DELETE these lines:
add_action( 'wp_ajax_agentsurge_flush_cache', ... );
add_action( 'wp_ajax_agentsurge_preview', ... );
```

Remove these methods entirely: `render_field_description()`, `render_field_post_types()`, `render_field_excluded_ids()`, `ajax_flush_cache()`, `ajax_preview()`.

Also remove `register_settings()` and `add_action( 'admin_init', ... )` — settings are now saved via REST API, not the WordPress Settings API form.

**Step 2: Simplify settings-page.php**

Replace entire template content with:

```php
<?php
if ( ! defined( 'ABSPATH' ) ) {
    exit;
}
?>
<div class="wrap">
    <div id="agentsurge-app"></div>
</div>
```

**Step 3: Delete old assets**

```bash
rm assets/admin.js assets/admin.css
rmdir assets  # if empty
```

**Step 4: Build and verify page loads**

```bash
cd /root/agentsurge-wp && npm run build
```

Then visit http://localhost:8080/wp-admin/options-general.php?page=agentsurge — should show "AgentSurge loading..." placeholder.

**Step 5: Commit**

```bash
git add -A
git commit -m "refactor: simplify Settings for React, remove old jQuery UI"
```

---

### Task 4: React App Core — Context, API, Layout

**Files:**
- Create: `src/utils/api.js`
- Create: `src/context/AppContext.jsx`
- Create: `src/hooks/useSettings.js`
- Create: `src/hooks/usePreview.js`
- Create: `src/components/Layout.jsx`
- Create: `src/components/Header.jsx`
- Modify: `src/index.js` — mount React app

**Step 1: Create src/utils/api.js**

```js
import apiFetch from '@wordpress/api-fetch';

const config = window.agentsurgeData || {};

apiFetch.use( apiFetch.createNonceMiddleware( config.nonce ) );

const BASE = config.restUrl || '/wp-json/agentsurge/v1/';

export function fetchSettings() {
    return apiFetch( { path: BASE + 'settings' } );
}

export function saveSettings( settings ) {
    return apiFetch( {
        path: BASE + 'settings',
        method: 'POST',
        data: { settings },
    } );
}

export function fetchPreview( settings, type = 'summary' ) {
    return apiFetch( {
        path: BASE + 'preview',
        method: 'POST',
        data: { settings, type },
    } );
}

export function flushCache() {
    return apiFetch( {
        path: BASE + 'cache/flush',
        method: 'POST',
    } );
}

export function searchPosts( s, postType = 'any' ) {
    const params = new URLSearchParams( { s, post_type: postType } );
    return apiFetch( { path: BASE + 'search/posts?' + params } );
}

export function searchTerms( s, taxonomy = 'category' ) {
    const params = new URLSearchParams( { s, taxonomy } );
    return apiFetch( { path: BASE + 'search/terms?' + params } );
}
```

**Step 2: Create src/context/AppContext.jsx**

```jsx
import { createContext, useContext, useReducer, useEffect } from '@wordpress/element';
import { fetchSettings } from '../utils/api';

const AppContext = createContext();

const initialState = {
    settings: {
        site_description: '',
        post_types: [ 'post', 'page' ],
        excluded_ids: [],
        excluded_terms: {},
    },
    meta: {
        available_post_types: [],
        available_taxonomies: [],
        excluded_posts: [],
        excluded_terms_resolved: [],
        llms_url: '',
        llms_full_url: '',
    },
    preview: {
        content: '',
        activeTab: 'summary',
        viewMode: 'source',
        loading: false,
        stats: { post_count: 0, estimated_tokens: 0, file_size_bytes: 0 },
    },
    ui: {
        saving: false,
        dirty: false,
        loaded: false,
        error: null,
    },
};

function reducer( state, action ) {
    switch ( action.type ) {
        case 'INIT_LOADED':
            return {
                ...state,
                settings: action.settings,
                meta: action.meta,
                ui: { ...state.ui, loaded: true },
            };
        case 'SET_SETTINGS':
            return {
                ...state,
                settings: { ...state.settings, ...action.settings },
                ui: { ...state.ui, dirty: true },
            };
        case 'SET_PREVIEW':
            return {
                ...state,
                preview: { ...state.preview, ...action.preview },
            };
        case 'SET_UI':
            return {
                ...state,
                ui: { ...state.ui, ...action.ui },
            };
        case 'SAVED':
            return {
                ...state,
                ui: { ...state.ui, saving: false, dirty: false },
            };
        default:
            return state;
    }
}

export function AppProvider( { children } ) {
    const [ state, dispatch ] = useReducer( reducer, initialState );

    useEffect( () => {
        fetchSettings().then( ( data ) => {
            dispatch( {
                type: 'INIT_LOADED',
                settings: data.settings,
                meta: {
                    available_post_types: data.available_post_types,
                    available_taxonomies: data.available_taxonomies,
                    excluded_posts: data.excluded_posts,
                    excluded_terms_resolved: data.excluded_terms,
                    llms_url: data.llms_url,
                    llms_full_url: data.llms_full_url,
                },
            } );
        } );
    }, [] );

    return (
        <AppContext.Provider value={ { state, dispatch } }>
            { children }
        </AppContext.Provider>
    );
}

export function useAppState() {
    return useContext( AppContext );
}
```

**Step 3: Create src/hooks/usePreview.js**

```js
import { useEffect, useRef, useCallback } from '@wordpress/element';
import { useAppState } from '../context/AppContext';
import { fetchPreview } from '../utils/api';

export function usePreview() {
    const { state, dispatch } = useAppState();
    const timerRef = useRef( null );

    const loadPreview = useCallback(
        ( settings, tab ) => {
            dispatch( { type: 'SET_PREVIEW', preview: { loading: true } } );

            fetchPreview( settings, tab )
                .then( ( data ) => {
                    dispatch( {
                        type: 'SET_PREVIEW',
                        preview: {
                            content: data.content,
                            stats: data.stats,
                            loading: false,
                        },
                    } );
                } )
                .catch( () => {
                    dispatch( {
                        type: 'SET_PREVIEW',
                        preview: { loading: false },
                    } );
                } );
        },
        [ dispatch ]
    );

    // Debounced preview on settings change.
    useEffect( () => {
        if ( ! state.ui.loaded ) {
            return;
        }

        if ( timerRef.current ) {
            clearTimeout( timerRef.current );
        }

        timerRef.current = setTimeout( () => {
            loadPreview( state.settings, state.preview.activeTab );
        }, 500 );

        return () => {
            if ( timerRef.current ) {
                clearTimeout( timerRef.current );
            }
        };
    }, [ state.settings, state.preview.activeTab, state.ui.loaded, loadPreview ] );

    const setTab = useCallback(
        ( tab ) => {
            dispatch( { type: 'SET_PREVIEW', preview: { activeTab: tab } } );
        },
        [ dispatch ]
    );

    const setViewMode = useCallback(
        ( mode ) => {
            dispatch( { type: 'SET_PREVIEW', preview: { viewMode: mode } } );
        },
        [ dispatch ]
    );

    return { preview: state.preview, setTab, setViewMode, loadPreview };
}
```

**Step 4: Create src/hooks/useSettings.js**

```js
import { useCallback } from '@wordpress/element';
import { useAppState } from '../context/AppContext';
import { saveSettings as apiSave, flushCache } from '../utils/api';

export function useSettings() {
    const { state, dispatch } = useAppState();

    const updateSettings = useCallback(
        ( partial ) => {
            dispatch( { type: 'SET_SETTINGS', settings: partial } );
        },
        [ dispatch ]
    );

    const save = useCallback( async () => {
        dispatch( { type: 'SET_UI', ui: { saving: true } } );
        try {
            await apiSave( state.settings );
            dispatch( { type: 'SAVED' } );
        } catch {
            dispatch( { type: 'SET_UI', ui: { saving: false, error: 'Save failed' } } );
        }
    }, [ state.settings, dispatch ] );

    const regenerate = useCallback( async () => {
        await flushCache();
    }, [] );

    return {
        settings: state.settings,
        meta: state.meta,
        ui: state.ui,
        updateSettings,
        save,
        regenerate,
    };
}
```

**Step 5: Create src/components/Header.jsx**

```jsx
import { __ } from '@wordpress/i18n';
import { useSettings } from '../hooks/useSettings';

export default function Header() {
    const { meta } = useSettings();

    return (
        <div className="as-mb-6">
            <h1 className="as-text-2xl as-font-bold as-text-wp-gray-800 as-mb-2">
                { __( 'AgentSurge', 'agentsurge-wp' ) }
                <span className="as-text-base as-font-normal as-text-wp-gray-400 as-ml-2">
                    LLMs.txt Generator
                </span>
            </h1>
            { meta.llms_url && (
                <div className="as-flex as-items-center as-gap-3 as-text-sm as-text-wp-gray-500">
                    <span>{ __( 'Live at:', 'agentsurge-wp' ) }</span>
                    <a
                        href={ meta.llms_url }
                        target="_blank"
                        rel="noopener noreferrer"
                        className="as-text-wp-blue hover:as-text-wp-blue-hover as-underline"
                    >
                        llms.txt
                    </a>
                    <span className="as-text-wp-gray-300">|</span>
                    <a
                        href={ meta.llms_full_url }
                        target="_blank"
                        rel="noopener noreferrer"
                        className="as-text-wp-blue hover:as-text-wp-blue-hover as-underline"
                    >
                        llms-full.txt
                    </a>
                </div>
            ) }
        </div>
    );
}
```

**Step 6: Create src/components/Layout.jsx**

```jsx
export default function Layout( { main, sidebar } ) {
    return (
        <div className="as-flex as-gap-6 as-items-start">
            <div className="as-flex-1 as-min-w-0">{ main }</div>
            <div className="as-w-[420px] as-flex-shrink-0 as-sticky as-top-[46px]">
                { sidebar }
            </div>
        </div>
    );
}
```

**Step 7: Update src/index.js**

```js
import { createRoot } from '@wordpress/element';
import { AppProvider } from './context/AppContext';
import Header from './components/Header';
import Layout from './components/Layout';
import './index.css';

function App() {
    return (
        <AppProvider>
            <Header />
            <Layout
                main={ <div className="as-text-wp-gray-500">Settings loading...</div> }
                sidebar={ <div className="as-text-wp-gray-500">Preview loading...</div> }
            />
        </AppProvider>
    );
}

const container = document.getElementById( 'agentsurge-app' );
if ( container ) {
    const root = createRoot( container );
    root.render( <App /> );
}
```

**Step 8: Build and verify**

```bash
npm run build
```

Visit admin page — should show header with live links and skeleton layout.

**Step 9: Commit**

```bash
git add src/ build/
git commit -m "feat: React app core — context, API, hooks, layout"
```

---

### Task 5: Settings Panel Components

**Files:**
- Create: `src/components/SettingsPanel.jsx`
- Create: `src/components/SiteDescription.jsx`
- Create: `src/components/PostTypeSelector.jsx`
- Create: `src/components/ToolsSection.jsx`
- Modify: `src/index.js` — wire in SettingsPanel

**Step 1: Create src/components/SiteDescription.jsx**

```jsx
import { TextareaControl } from '@wordpress/components';
import { __ } from '@wordpress/i18n';
import { useSettings } from '../hooks/useSettings';

export default function SiteDescription() {
    const { settings, updateSettings } = useSettings();

    return (
        <div className="as-mb-6">
            <TextareaControl
                label={ __( 'Site Description', 'agentsurge-wp' ) }
                help={ __( 'Appears as the blockquote under your site title in llms.txt.', 'agentsurge-wp' ) }
                value={ settings.site_description }
                rows={ 3 }
                onChange={ ( value ) => updateSettings( { site_description: value } ) }
            />
        </div>
    );
}
```

**Step 2: Create src/components/PostTypeSelector.jsx**

Uses @dnd-kit for drag-sort:

```jsx
import { CheckboxControl } from '@wordpress/components';
import { __ } from '@wordpress/i18n';
import { useState, useEffect } from '@wordpress/element';
import { DndContext, closestCenter } from '@dnd-kit/core';
import {
    SortableContext,
    verticalListSortingStrategy,
    useSortable,
    arrayMove,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { useSettings } from '../hooks/useSettings';

function SortableItem( { id, label, checked, onToggle } ) {
    const { attributes, listeners, setNodeRef, transform, transition } =
        useSortable( { id } );

    const style = {
        transform: CSS.Transform.toString( transform ),
        transition,
    };

    return (
        <div
            ref={ setNodeRef }
            style={ style }
            className="as-flex as-items-center as-gap-3 as-p-3 as-bg-white as-border as-border-wp-gray-200 as-rounded as-mb-2 as-cursor-default"
        >
            <span
                { ...attributes }
                { ...listeners }
                className="as-cursor-grab as-text-wp-gray-400 as-select-none"
                title={ __( 'Drag to reorder', 'agentsurge-wp' ) }
            >
                &#x2630;
            </span>
            <CheckboxControl
                label={
                    <>
                        { label }{ ' ' }
                        <code className="as-text-xs as-text-wp-gray-400">
                            ({ id })
                        </code>
                    </>
                }
                checked={ checked }
                onChange={ () => onToggle( id ) }
                __nextHasNoMarginBottom
            />
        </div>
    );
}

export default function PostTypeSelector() {
    const { settings, meta, updateSettings } = useSettings();

    // Order: settings.post_types first (preserving order), then unchecked types.
    const [ orderedTypes, setOrderedTypes ] = useState( [] );

    useEffect( () => {
        const enabled = settings.post_types || [];
        const all = meta.available_post_types.map( ( t ) => t.name );
        const ordered = [
            ...enabled.filter( ( n ) => all.includes( n ) ),
            ...all.filter( ( n ) => ! enabled.includes( n ) ),
        ];
        setOrderedTypes( ordered );
    }, [ meta.available_post_types ] ); // Only on initial load

    const labelMap = {};
    meta.available_post_types.forEach( ( t ) => {
        labelMap[ t.name ] = t.label;
    } );

    function handleToggle( name ) {
        const current = settings.post_types || [];
        const next = current.includes( name )
            ? current.filter( ( n ) => n !== name )
            : [ ...current, name ];
        updateSettings( { post_types: next } );
    }

    function handleDragEnd( event ) {
        const { active, over } = event;
        if ( ! over || active.id === over.id ) return;

        const oldIndex = orderedTypes.indexOf( active.id );
        const newIndex = orderedTypes.indexOf( over.id );
        const newOrder = arrayMove( orderedTypes, oldIndex, newIndex );
        setOrderedTypes( newOrder );

        // Update post_types to match new order (only checked ones).
        const checked = settings.post_types || [];
        const reordered = newOrder.filter( ( n ) => checked.includes( n ) );
        updateSettings( { post_types: reordered } );
    }

    return (
        <div className="as-mb-6">
            <label className="as-block as-text-sm as-font-semibold as-text-wp-gray-700 as-mb-2">
                { __( 'Include Post Types', 'agentsurge-wp' ) }
            </label>
            <p className="as-text-xs as-text-wp-gray-400 as-mb-3">
                { __( 'Drag to reorder sections in llms.txt output.', 'agentsurge-wp' ) }
            </p>
            <DndContext
                collisionDetection={ closestCenter }
                onDragEnd={ handleDragEnd }
            >
                <SortableContext
                    items={ orderedTypes }
                    strategy={ verticalListSortingStrategy }
                >
                    { orderedTypes.map( ( name ) => (
                        <SortableItem
                            key={ name }
                            id={ name }
                            label={ labelMap[ name ] || name }
                            checked={ ( settings.post_types || [] ).includes( name ) }
                            onToggle={ handleToggle }
                        />
                    ) ) }
                </SortableContext>
            </DndContext>
        </div>
    );
}
```

**Step 3: Create src/components/ToolsSection.jsx**

```jsx
import { Button, Notice } from '@wordpress/components';
import { __ } from '@wordpress/i18n';
import { useState } from '@wordpress/element';
import { useSettings } from '../hooks/useSettings';

export default function ToolsSection() {
    const { ui, save, regenerate } = useSettings();
    const [ flushed, setFlushed ] = useState( false );

    async function handleRegenerate() {
        setFlushed( false );
        await regenerate();
        setFlushed( true );
        setTimeout( () => setFlushed( false ), 3000 );
    }

    return (
        <div className="as-border-t as-border-wp-gray-200 as-pt-6 as-mt-6">
            <div className="as-flex as-items-center as-gap-3">
                <Button
                    variant="primary"
                    onClick={ save }
                    isBusy={ ui.saving }
                    disabled={ ui.saving || ! ui.dirty }
                >
                    { ui.saving
                        ? __( 'Saving...', 'agentsurge-wp' )
                        : __( 'Save Settings', 'agentsurge-wp' ) }
                </Button>
                <Button variant="secondary" onClick={ handleRegenerate }>
                    { __( 'Regenerate', 'agentsurge-wp' ) }
                </Button>
                { ui.dirty && (
                    <span className="as-text-xs as-text-wp-gray-400 as-italic">
                        { __( 'Unsaved changes', 'agentsurge-wp' ) }
                    </span>
                ) }
            </div>
            { flushed && (
                <Notice
                    status="success"
                    isDismissible={ false }
                    className="as-mt-3"
                >
                    { __( 'Cache cleared! LLMs.txt regenerated.', 'agentsurge-wp' ) }
                </Notice>
            ) }
        </div>
    );
}
```

**Step 4: Create src/components/SettingsPanel.jsx**

```jsx
import SiteDescription from './SiteDescription';
import PostTypeSelector from './PostTypeSelector';
import ToolsSection from './ToolsSection';

export default function SettingsPanel() {
    return (
        <div className="as-bg-white as-border as-border-wp-gray-300 as-rounded as-p-6">
            <SiteDescription />
            <PostTypeSelector />
            <ToolsSection />
        </div>
    );
}
```

**Step 5: Update src/index.js**

Replace the placeholder `main` content:

```jsx
import SettingsPanel from './components/SettingsPanel';
import PreviewPanel from './components/PreviewPanel'; // placeholder import

// In App component, replace Layout props:
<Layout
    main={ <SettingsPanel /> }
    sidebar={ <div className="as-text-wp-gray-500">Preview coming...</div> }
/>
```

(PreviewPanel will be created in Task 6.)

**Step 6: Build and verify**

```bash
npm run build
```

Visit admin page — should show settings form with description textarea, post type checkboxes with drag handles, save/regenerate buttons.

**Step 7: Commit**

```bash
git add src/
git commit -m "feat: settings panel — description, post types, save/regenerate"
```

---

### Task 6: Preview Panel

**Files:**
- Create: `src/components/PreviewPanel.jsx`
- Create: `src/components/PreviewContent.jsx`
- Create: `src/components/StatsBar.jsx`
- Create: `src/utils/markdown.js`
- Modify: `src/index.js` — wire in PreviewPanel

**Step 1: Create src/utils/markdown.js**

```js
import { marked } from 'marked';

// Configure marked for safe rendering.
marked.setOptions( {
    breaks: true,
    gfm: true,
} );

export function renderMarkdown( source ) {
    return marked.parse( source || '' );
}
```

**Step 2: Create src/components/StatsBar.jsx**

```jsx
import { __ } from '@wordpress/i18n';

function formatBytes( bytes ) {
    if ( bytes < 1024 ) return bytes + ' B';
    return ( bytes / 1024 ).toFixed( 1 ) + ' KB';
}

export default function StatsBar( { stats } ) {
    if ( ! stats ) return null;

    return (
        <div className="as-flex as-gap-4 as-text-xs as-text-wp-gray-400 as-px-4 as-py-2 as-bg-wp-gray-50 as-border-t as-border-wp-gray-200">
            <span>
                { stats.post_count }{ ' ' }
                { __( 'posts', 'agentsurge-wp' ) }
            </span>
            <span>~{ stats.estimated_tokens.toLocaleString() } tokens</span>
            <span>{ formatBytes( stats.file_size_bytes ) }</span>
        </div>
    );
}
```

**Step 3: Create src/components/PreviewContent.jsx**

```jsx
import { Spinner } from '@wordpress/components';
import { renderMarkdown } from '../utils/markdown';

export default function PreviewContent( { content, loading, viewMode } ) {
    if ( loading ) {
        return (
            <div className="as-flex as-items-center as-justify-center as-h-64">
                <Spinner />
            </div>
        );
    }

    if ( viewMode === 'rendered' ) {
        return (
            <div
                className="as-prose as-p-4 as-max-h-[500px] as-overflow-auto as-text-sm as-leading-relaxed"
                dangerouslySetInnerHTML={ { __html: renderMarkdown( content ) } }
            />
        );
    }

    // Source mode.
    return (
        <pre className="as-p-4 as-max-h-[500px] as-overflow-auto as-text-xs as-leading-6 as-font-mono as-text-wp-gray-700 as-bg-wp-gray-800 as-text-green-400 as-rounded-b as-whitespace-pre-wrap as-break-words">
            { content || 'No content generated yet.' }
        </pre>
    );
}
```

**Step 4: Create src/components/PreviewPanel.jsx**

```jsx
import { Button, ButtonGroup } from '@wordpress/components';
import { __ } from '@wordpress/i18n';
import { usePreview } from '../hooks/usePreview';
import PreviewContent from './PreviewContent';
import StatsBar from './StatsBar';

export default function PreviewPanel() {
    const { preview, setTab, setViewMode } = usePreview();

    return (
        <div className="as-bg-white as-border as-border-wp-gray-300 as-rounded as-overflow-hidden">
            { /* Header */ }
            <div className="as-flex as-items-center as-justify-between as-px-4 as-py-3 as-border-b as-border-wp-gray-200">
                <span className="as-font-semibold as-text-sm as-text-wp-gray-700">
                    { __( 'Preview', 'agentsurge-wp' ) }
                </span>
                <div className="as-flex as-gap-2">
                    <ButtonGroup>
                        <Button
                            variant={
                                preview.activeTab === 'summary'
                                    ? 'primary'
                                    : 'secondary'
                            }
                            size="small"
                            onClick={ () => setTab( 'summary' ) }
                        >
                            llms.txt
                        </Button>
                        <Button
                            variant={
                                preview.activeTab === 'full'
                                    ? 'primary'
                                    : 'secondary'
                            }
                            size="small"
                            onClick={ () => setTab( 'full' ) }
                        >
                            llms-full.txt
                        </Button>
                    </ButtonGroup>
                </div>
            </div>

            { /* View mode toggle */ }
            <div className="as-flex as-gap-1 as-px-4 as-pt-2">
                <button
                    type="button"
                    onClick={ () => setViewMode( 'source' ) }
                    className={ `as-text-xs as-px-2 as-py-1 as-rounded ${
                        preview.viewMode === 'source'
                            ? 'as-bg-wp-gray-700 as-text-white'
                            : 'as-text-wp-gray-400 hover:as-text-wp-gray-600'
                    }` }
                >
                    { __( 'Source', 'agentsurge-wp' ) }
                </button>
                <button
                    type="button"
                    onClick={ () => setViewMode( 'rendered' ) }
                    className={ `as-text-xs as-px-2 as-py-1 as-rounded ${
                        preview.viewMode === 'rendered'
                            ? 'as-bg-wp-gray-700 as-text-white'
                            : 'as-text-wp-gray-400 hover:as-text-wp-gray-600'
                    }` }
                >
                    { __( 'Rendered', 'agentsurge-wp' ) }
                </button>
            </div>

            { /* Content */ }
            <PreviewContent
                content={ preview.content }
                loading={ preview.loading }
                viewMode={ preview.viewMode }
            />

            { /* Stats */ }
            <StatsBar stats={ preview.stats } />
        </div>
    );
}
```

**Step 5: Update src/index.js to use PreviewPanel**

Replace the sidebar placeholder:

```jsx
import PreviewPanel from './components/PreviewPanel';

// In <Layout>:
sidebar={ <PreviewPanel /> }
```

**Step 6: Build and verify**

```bash
npm run build
```

Visit admin page — should show live preview panel with tab switching, source/rendered toggle, and stats bar. Changing the site description should trigger a preview update after 500ms.

**Step 7: Commit**

```bash
git add src/
git commit -m "feat: preview panel with live update, dual view mode, stats"
```

---

### Task 7: Searchable Excluders

**Files:**
- Create: `src/hooks/useSearch.js`
- Create: `src/components/PostExcluder.jsx`
- Create: `src/components/TermExcluder.jsx`
- Modify: `src/components/SettingsPanel.jsx` — add excluder components

**Step 1: Create src/hooks/useSearch.js**

```js
import { useState, useCallback, useRef } from '@wordpress/element';
import { searchPosts, searchTerms } from '../utils/api';

export function useSearch( type = 'posts' ) {
    const [ results, setResults ] = useState( [] );
    const [ loading, setLoading ] = useState( false );
    const timerRef = useRef( null );

    const search = useCallback(
        ( query, extra = {} ) => {
            if ( timerRef.current ) clearTimeout( timerRef.current );

            if ( ! query || query.length < 2 ) {
                setResults( [] );
                return;
            }

            timerRef.current = setTimeout( async () => {
                setLoading( true );
                try {
                    const data =
                        type === 'posts'
                            ? await searchPosts( query, extra.postType )
                            : await searchTerms( query, extra.taxonomy );
                    setResults( data );
                } catch {
                    setResults( [] );
                } finally {
                    setLoading( false );
                }
            }, 300 );
        },
        [ type ]
    );

    const clear = useCallback( () => {
        setResults( [] );
    }, [] );

    return { results, loading, search, clear };
}
```

**Step 2: Create src/components/PostExcluder.jsx**

```jsx
import { TextControl } from '@wordpress/components';
import { __ } from '@wordpress/i18n';
import { useState } from '@wordpress/element';
import { useSettings } from '../hooks/useSettings';
import { useSearch } from '../hooks/useSearch';

export default function PostExcluder() {
    const { settings, meta, updateSettings } = useSettings();
    const { results, loading, search, clear } = useSearch( 'posts' );
    const [ query, setQuery ] = useState( '' );

    // Currently excluded posts with titles.
    const excludedPosts = meta.excluded_posts || [];

    function handleSelect( post ) {
        const current = settings.excluded_ids || [];
        if ( ! current.includes( post.id ) ) {
            updateSettings( { excluded_ids: [ ...current, post.id ] } );
            // Update meta for display.
            meta.excluded_posts = [
                ...excludedPosts,
                { id: post.id, title: post.title, type: post.type },
            ];
        }
        setQuery( '' );
        clear();
    }

    function handleRemove( id ) {
        const current = settings.excluded_ids || [];
        updateSettings( { excluded_ids: current.filter( ( i ) => i !== id ) } );
        meta.excluded_posts = excludedPosts.filter( ( p ) => p.id !== id );
    }

    function handleInputChange( value ) {
        setQuery( value );
        search( value );
    }

    return (
        <div className="as-mb-6">
            <label className="as-block as-text-sm as-font-semibold as-text-wp-gray-700 as-mb-2">
                { __( 'Exclude Posts/Pages', 'agentsurge-wp' ) }
            </label>

            { /* Selected chips */ }
            { excludedPosts.length > 0 && (
                <div className="as-flex as-flex-wrap as-gap-2 as-mb-3">
                    { excludedPosts.map( ( post ) => (
                        <span
                            key={ post.id }
                            className="as-inline-flex as-items-center as-gap-1 as-px-2 as-py-1 as-bg-wp-gray-100 as-border as-border-wp-gray-200 as-rounded as-text-xs as-text-wp-gray-600"
                        >
                            { post.title }
                            <code className="as-text-wp-gray-400">
                                #{ post.id }
                            </code>
                            <button
                                type="button"
                                onClick={ () => handleRemove( post.id ) }
                                className="as-ml-1 as-text-wp-red hover:as-text-red-700 as-font-bold as-cursor-pointer"
                                aria-label={ __( 'Remove', 'agentsurge-wp' ) }
                            >
                                &times;
                            </button>
                        </span>
                    ) ) }
                </div>
            ) }

            { /* Search input */ }
            <div className="as-relative">
                <TextControl
                    placeholder={ __(
                        'Search posts to exclude...',
                        'agentsurge-wp'
                    ) }
                    value={ query }
                    onChange={ handleInputChange }
                    __nextHasNoMarginBottom
                />
                { loading && (
                    <span className="as-absolute as-right-3 as-top-2 as-text-xs as-text-wp-gray-400">
                        ...
                    </span>
                ) }

                { /* Dropdown results */ }
                { results.length > 0 && (
                    <ul className="as-absolute as-z-10 as-w-full as-bg-white as-border as-border-wp-gray-300 as-rounded as-shadow-lg as-max-h-48 as-overflow-auto as-mt-1">
                        { results.map( ( post ) => (
                            <li key={ post.id }>
                                <button
                                    type="button"
                                    onClick={ () => handleSelect( post ) }
                                    className="as-w-full as-text-left as-px-3 as-py-2 as-text-sm hover:as-bg-wp-gray-50 as-cursor-pointer"
                                >
                                    { post.title }
                                    <code className="as-text-xs as-text-wp-gray-400 as-ml-2">
                                        { post.type } #{ post.id }
                                    </code>
                                </button>
                            </li>
                        ) ) }
                    </ul>
                ) }
            </div>
        </div>
    );
}
```

**Step 3: Create src/components/TermExcluder.jsx**

```jsx
import { TextControl, SelectControl } from '@wordpress/components';
import { __ } from '@wordpress/i18n';
import { useState } from '@wordpress/element';
import { useSettings } from '../hooks/useSettings';
import { useSearch } from '../hooks/useSearch';

export default function TermExcluder() {
    const { settings, meta, updateSettings } = useSettings();
    const { results, loading, search, clear } = useSearch( 'terms' );
    const [ query, setQuery ] = useState( '' );
    const [ taxonomy, setTaxonomy ] = useState( 'category' );

    const excludedTerms = meta.excluded_terms_resolved || [];

    function handleSelect( term ) {
        const current = { ...( settings.excluded_terms || {} ) };
        const taxTerms = current[ term.taxonomy ] || [];
        if ( ! taxTerms.includes( term.id ) ) {
            current[ term.taxonomy ] = [ ...taxTerms, term.id ];
            updateSettings( { excluded_terms: current } );
            meta.excluded_terms_resolved = [
                ...excludedTerms,
                {
                    id: term.id,
                    name: term.name,
                    taxonomy: term.taxonomy,
                },
            ];
        }
        setQuery( '' );
        clear();
    }

    function handleRemove( termId, tax ) {
        const current = { ...( settings.excluded_terms || {} ) };
        current[ tax ] = ( current[ tax ] || [] ).filter(
            ( id ) => id !== termId
        );
        if ( current[ tax ].length === 0 ) {
            delete current[ tax ];
        }
        updateSettings( { excluded_terms: current } );
        meta.excluded_terms_resolved = excludedTerms.filter(
            ( t ) => ! ( t.id === termId && t.taxonomy === tax )
        );
    }

    function handleInputChange( value ) {
        setQuery( value );
        search( value, { taxonomy } );
    }

    const taxonomyOptions = ( meta.available_taxonomies || [] ).map( ( t ) => ( {
        label: t.label,
        value: t.name,
    } ) );

    return (
        <div className="as-mb-6">
            <label className="as-block as-text-sm as-font-semibold as-text-wp-gray-700 as-mb-2">
                { __( 'Exclude by Category/Tag', 'agentsurge-wp' ) }
            </label>

            { excludedTerms.length > 0 && (
                <div className="as-flex as-flex-wrap as-gap-2 as-mb-3">
                    { excludedTerms.map( ( term ) => (
                        <span
                            key={ `${ term.taxonomy }-${ term.id }` }
                            className="as-inline-flex as-items-center as-gap-1 as-px-2 as-py-1 as-bg-blue-50 as-border as-border-blue-200 as-rounded as-text-xs as-text-blue-700"
                        >
                            { term.name }
                            <code className="as-text-blue-400">
                                { term.taxonomy }
                            </code>
                            <button
                                type="button"
                                onClick={ () =>
                                    handleRemove( term.id, term.taxonomy )
                                }
                                className="as-ml-1 as-text-wp-red hover:as-text-red-700 as-font-bold as-cursor-pointer"
                                aria-label={ __( 'Remove', 'agentsurge-wp' ) }
                            >
                                &times;
                            </button>
                        </span>
                    ) ) }
                </div>
            ) }

            <div className="as-flex as-gap-2">
                { taxonomyOptions.length > 1 && (
                    <div className="as-w-36">
                        <SelectControl
                            value={ taxonomy }
                            options={ taxonomyOptions }
                            onChange={ setTaxonomy }
                            __nextHasNoMarginBottom
                        />
                    </div>
                ) }
                <div className="as-flex-1 as-relative">
                    <TextControl
                        placeholder={ __(
                            'Search categories/tags...',
                            'agentsurge-wp'
                        ) }
                        value={ query }
                        onChange={ handleInputChange }
                        __nextHasNoMarginBottom
                    />
                    { loading && (
                        <span className="as-absolute as-right-3 as-top-2 as-text-xs as-text-wp-gray-400">
                            ...
                        </span>
                    ) }
                    { results.length > 0 && (
                        <ul className="as-absolute as-z-10 as-w-full as-bg-white as-border as-border-wp-gray-300 as-rounded as-shadow-lg as-max-h-48 as-overflow-auto as-mt-1">
                            { results.map( ( term ) => (
                                <li key={ term.id }>
                                    <button
                                        type="button"
                                        onClick={ () =>
                                            handleSelect( term )
                                        }
                                        className="as-w-full as-text-left as-px-3 as-py-2 as-text-sm hover:as-bg-wp-gray-50 as-cursor-pointer"
                                    >
                                        { term.name }
                                        <span className="as-text-xs as-text-wp-gray-400 as-ml-2">
                                            ({ term.count }{ ' ' }
                                            { __( 'posts', 'agentsurge-wp' ) })
                                        </span>
                                    </button>
                                </li>
                            ) ) }
                        </ul>
                    ) }
                </div>
            </div>
        </div>
    );
}
```

**Step 4: Update SettingsPanel.jsx**

Add the excluder imports and render them between PostTypeSelector and ToolsSection:

```jsx
import PostExcluder from './PostExcluder';
import TermExcluder from './TermExcluder';

// In render, between PostTypeSelector and ToolsSection:
<PostExcluder />
<TermExcluder />
```

**Step 5: Build and verify**

```bash
npm run build
```

Visit admin page — search for posts/terms to exclude, see chip/tag UI, remove items.

**Step 6: Commit**

```bash
git add src/
git commit -m "feat: searchable post and term excluders with chip UI"
```

---

### Task 8: Final Assembly & Polish

**Files:**
- Modify: `src/index.js` — final App component
- Modify: `src/index.css` — add prose styles for rendered markdown
- Modify: `src/components/Layout.jsx` — responsive breakpoint

**Step 1: Add responsive and prose styles to src/index.css**

Append after Tailwind directives:

```css
/* Rendered Markdown prose styles scoped to preview */
#agentsurge-app .as-prose h1 { font-size: 1.5em; font-weight: bold; margin: 0.5em 0; }
#agentsurge-app .as-prose h2 { font-size: 1.25em; font-weight: bold; margin: 0.5em 0; border-bottom: 1px solid #dcdcde; padding-bottom: 0.3em; }
#agentsurge-app .as-prose h3 { font-size: 1.1em; font-weight: bold; margin: 0.4em 0; }
#agentsurge-app .as-prose blockquote { border-left: 3px solid #2271b1; padding-left: 1em; color: #50575e; margin: 0.5em 0; }
#agentsurge-app .as-prose ul { list-style: disc; padding-left: 1.5em; }
#agentsurge-app .as-prose li { margin: 0.25em 0; }
#agentsurge-app .as-prose a { color: #2271b1; text-decoration: underline; }
#agentsurge-app .as-prose hr { border-top: 1px solid #dcdcde; margin: 1em 0; }
#agentsurge-app .as-prose code { background: #f0f0f1; padding: 0.1em 0.3em; border-radius: 3px; font-size: 0.9em; }

/* Loading skeleton animation */
@keyframes agentsurge-pulse {
    0%, 100% { opacity: 1; }
    50% { opacity: 0.5; }
}
#agentsurge-app .as-animate-pulse {
    animation: agentsurge-pulse 2s ease-in-out infinite;
}

/* Responsive override */
@media screen and (max-width: 960px) {
    #agentsurge-app .as-flex.as-gap-6.as-items-start {
        flex-direction: column;
    }
    #agentsurge-app .as-w-\[420px\] {
        width: 100%;
        position: static;
    }
}
```

**Step 2: Finalize src/index.js**

```js
import { createRoot } from '@wordpress/element';
import { Spinner } from '@wordpress/components';
import { AppProvider, useAppState } from './context/AppContext';
import Header from './components/Header';
import Layout from './components/Layout';
import SettingsPanel from './components/SettingsPanel';
import PreviewPanel from './components/PreviewPanel';
import './index.css';

function AppContent() {
    const { state } = useAppState();

    if ( ! state.ui.loaded ) {
        return (
            <div className="as-flex as-items-center as-justify-center as-py-20">
                <Spinner />
            </div>
        );
    }

    return (
        <>
            <Header />
            <Layout
                main={ <SettingsPanel /> }
                sidebar={ <PreviewPanel /> }
            />
        </>
    );
}

function App() {
    return (
        <AppProvider>
            <AppContent />
        </AppProvider>
    );
}

const container = document.getElementById( 'agentsurge-app' );
if ( container ) {
    const root = createRoot( container );
    root.render( <App /> );
}
```

**Step 3: Production build**

```bash
npm run build
```

**Step 4: Full end-to-end verification**

1. Visit http://localhost:8080/wp-admin/options-general.php?page=agentsurge
2. Verify: Header with live links
3. Verify: Settings load from DB
4. Verify: Change site description → preview updates after 500ms
5. Verify: Toggle post types → preview updates
6. Verify: Drag reorder post types → preview reflects new order
7. Verify: Search and exclude a post → preview removes it
8. Verify: Search and exclude a category → preview removes posts in that category
9. Verify: Switch between llms.txt and llms-full.txt tabs
10. Verify: Toggle source/rendered view mode
11. Verify: Stats bar shows post count, tokens, file size
12. Verify: Save button saves settings (dirty flag clears)
13. Verify: Regenerate button flushes cache
14. Verify: Responsive layout at < 960px
15. Verify: /llms.txt and /llms-full.txt still work via browser

**Step 5: Run existing PHP tests**

```bash
wp-env run cli --env-cwd=/var/www/html/wp-content/plugins/agentsurge-wp -- vendor/bin/phpunit --allow-root
```

Expected: All tests pass (Generator signature changes are backward compatible via default null params).

**Step 6: Commit**

```bash
git add -A
git commit -m "feat: complete v1 redesign — React + Tailwind admin UI"
```

---

### Task Summary

| Task | Description | Depends On |
|------|-------------|------------|
| 1 | Build toolchain (npm, Tailwind, webpack) | — |
| 2 | REST API + Generator refactor | 1 |
| 3 | Settings & template simplification | 2 |
| 4 | React core (context, hooks, layout) | 3 |
| 5 | Settings panel components | 4 |
| 6 | Preview panel | 4 |
| 7 | Searchable excluders | 5 |
| 8 | Final assembly & polish | 5, 6, 7 |
