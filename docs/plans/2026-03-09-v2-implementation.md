# AgentSurge v2 — Content Quality & UI Redesign Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Track A upgrades the PHP generator to produce high-quality llms.txt out-of-the-box; Track B replaces the WP-default visual style with a Vercel + Linear aesthetic.

**Architecture:** Track A touches only `includes/` PHP files. Track B touches only `src/` React/CSS files and `tailwind.config.js`. The two tracks are completely independent — no shared files. Execute Track A first (content), Track B second (UI).

**Tech Stack:** PHP 8.0+, WP_UnitTestCase (PHPUnit 9), React 18, Tailwind CSS 3 (as- prefix), @wordpress/components (kept for inputs, visually overridden)

---

## TRACK A — Generator Content Quality

### Task A1: Smart Description + Auto-detect Post Types

**Files:**
- Modify: `includes/class-generator.php`
- Modify: `includes/class-rest-api.php`

**Step 1: Add `get_smart_description()` public method to Generator**

In `includes/class-generator.php`, add this **public** method after the constructor and before `get_llms_txt()`:

```php
/**
 * Get a smart site description via multi-source fallback.
 * Used by the REST API when no description is saved.
 */
public function get_smart_description(): string {
    // 1. WP Tagline (Settings > General > Tagline).
    $tagline = get_bloginfo( 'description' );
    if ( ! empty( trim( $tagline ) ) ) {
        return $tagline;
    }

    // 2. First complete sentence from About/About-Us page.
    foreach ( array( 'about', 'about-us', 'about-me', 'our-story' ) as $slug ) {
        $page = get_page_by_path( $slug );
        if ( $page && 'publish' === $page->post_status ) {
            $content = wp_strip_all_tags( do_shortcode( $page->post_content ) );
            $content = preg_replace( '/\s+/', ' ', trim( $content ) );
            if ( preg_match( '/^(.{40,300}[.!?])/', $content, $m ) ) {
                return trim( $m[1] );
            }
        }
    }

    // 3. Site name + top 3 categories.
    $site_name  = get_bloginfo( 'name' );
    $categories = get_categories( array(
        'number'     => 3,
        'orderby'    => 'count',
        'order'      => 'DESC',
        'hide_empty' => true,
    ) );
    if ( ! empty( $categories ) ) {
        $names = implode( ', ', wp_list_pluck( $categories, 'name' ) );
        return sprintf( '%s — covering %s.', $site_name, strtolower( $names ) );
    }

    // 4. Just the site name.
    return $site_name . '.';
}
```

**Step 2: Add `detect_post_types_with_content()` private method to Rest_API**

In `includes/class-rest-api.php`, add this private method at the end of the class (before the closing `}`):

```php
/**
 * Detect public post types that have at least one published post.
 *
 * @return string[]
 */
private function detect_post_types_with_content(): array {
    $public_types = array_keys( get_post_types( array( 'public' => true ) ) );
    $public_types = array_diff( $public_types, array( 'attachment' ) );

    $types_with_content = array();
    foreach ( $public_types as $type ) {
        $count = wp_count_posts( $type );
        if ( ! empty( $count->publish ) && (int) $count->publish > 0 ) {
            $types_with_content[] = $type;
        }
    }

    return ! empty( $types_with_content ) ? array_values( $types_with_content ) : array( 'post', 'page' );
}
```

**Step 3: Update `handle_get_settings()` to use smart defaults**

In `includes/class-rest-api.php`, replace the entire `handle_get_settings()` method body with:

```php
public function handle_get_settings( \WP_REST_Request $request ): \WP_REST_Response {
    $saved        = get_option( 'agentsurge_settings' );
    $is_first_run = ( false === $saved );

    // Smart defaults: auto-detect content when plugin has never been configured.
    $defaults = array(
        'site_description' => '',
        'post_types'       => $is_first_run ? $this->detect_post_types_with_content() : array( 'post', 'page' ),
        'excluded_ids'     => array(),
        'excluded_terms'   => array(),
    );

    $settings = wp_parse_args( $saved ?: array(), $defaults );

    // Always ensure description has a value (smart fallback even for existing installs).
    if ( empty( $settings['site_description'] ) ) {
        $settings['site_description'] = $this->generator->get_smart_description();
    }

    // Available post types (excluding attachment).
    $raw_post_types       = get_post_types( array( 'public' => true ), 'objects' );
    $available_post_types = array();
    foreach ( $raw_post_types as $pt ) {
        if ( 'attachment' === $pt->name ) {
            continue;
        }
        $available_post_types[] = array(
            'name'  => $pt->name,
            'label' => $pt->labels->name,
        );
    }

    // Available taxonomies (public).
    $raw_taxonomies       = get_taxonomies( array( 'public' => true ), 'objects' );
    $available_taxonomies = array();
    foreach ( $raw_taxonomies as $tax ) {
        $available_taxonomies[] = array(
            'name'  => $tax->name,
            'label' => $tax->labels->name,
        );
    }

    // Resolve excluded post IDs to display objects.
    $excluded_posts = array();
    if ( ! empty( $settings['excluded_ids'] ) ) {
        foreach ( $settings['excluded_ids'] as $post_id ) {
            $post = get_post( (int) $post_id );
            if ( $post ) {
                $excluded_posts[] = array(
                    'id'    => $post->ID,
                    'title' => get_the_title( $post ),
                    'type'  => $post->post_type,
                );
            }
        }
    }

    // Resolve excluded terms.
    $excluded_terms = array();
    if ( ! empty( $settings['excluded_terms'] ) ) {
        foreach ( $settings['excluded_terms'] as $taxonomy => $term_ids ) {
            foreach ( (array) $term_ids as $term_id ) {
                $term = get_term( (int) $term_id, $taxonomy );
                if ( $term && ! is_wp_error( $term ) ) {
                    $excluded_terms[] = array(
                        'id'       => $term->term_id,
                        'name'     => $term->name,
                        'taxonomy' => $term->taxonomy,
                        'count'    => $term->count,
                    );
                }
            }
        }
    }

    $response = array(
        'settings'             => $settings,
        'is_first_run'         => $is_first_run,
        'excluded_posts'       => $excluded_posts,
        'excluded_terms'       => $excluded_terms,
        'available_post_types' => $available_post_types,
        'available_taxonomies' => $available_taxonomies,
        'llms_url'             => home_url( '/llms.txt' ),
        'llms_full_url'        => home_url( '/llms-full.txt' ),
    );

    return new \WP_REST_Response( $response, 200 );
}
```

**Step 4: Verify**

Run: `cd /root/agentsurge-wp && wp-env run cli --env-cwd=/var/www/html/wp-content/plugins/agentsurge-wp -- vendor/bin/phpunit --filter test_llms_txt_contains_site_title`

Expected: 1 test, PASS (no regressions)

**Step 5: Commit**

```bash
cd /root/agentsurge-wp
git add includes/class-generator.php includes/class-rest-api.php
git commit -m "feat(generator): smart description fallback + auto-detect post types"
```

---

### Task A2: Essential Pages Splitting + Ordering Improvements

**Files:**
- Modify: `includes/class-generator.php`

**Step 1: Add the ESSENTIAL_SLUGS constant and split_pages() method**

In `includes/class-generator.php`, add this constant inside the class body, right after `class Generator {`:

```php
/**
 * Page slugs that belong in the "Essential Pages" section.
 * These are pages LLM agents are most likely to need.
 */
private const ESSENTIAL_SLUGS = array(
    'about', 'about-us', 'about-me', 'our-story',
    'contact', 'contact-us', 'get-in-touch',
    'faq', 'frequently-asked-questions', 'help', 'support',
    'privacy', 'privacy-policy', 'terms', 'terms-of-service', 'legal',
    'pricing', 'plans', 'services', 'hire-me',
    'portfolio', 'work', 'projects',
    'team', 'our-team', 'people',
);
```

Then add this private method before `generate_summary()`:

```php
/**
 * Split a list of WP_Post page objects into essential and regular.
 *
 * @param  \WP_Post[] $pages All pages for the site.
 * @return array{0: \WP_Post[], 1: \WP_Post[]} [essential_pages, regular_pages]
 */
private function split_pages( array $pages ): array {
    $essential = array();
    $regular   = array();

    foreach ( $pages as $page ) {
        if ( in_array( $page->post_name, self::ESSENTIAL_SLUGS, true ) ) {
            $essential[] = $page;
        } else {
            $regular[] = $page;
        }
    }

    return array( $essential, $regular );
}
```

**Step 2: Update `query_posts()` ordering**

In `includes/class-generator.php`, replace the `$args` array inside `query_posts()` (starting at `$args = array(`) with:

```php
// Order: pages by menu_order (WP manual sort), posts by modified date (recently updated = most relevant).
if ( 'page' === $post_type ) {
    $order_by = 'menu_order';
    $order    = 'ASC';
} else {
    $order_by = 'modified';
    $order    = 'DESC';
}

$args = array(
    'post_type'      => $post_type,
    'post_status'    => 'publish',
    'posts_per_page' => apply_filters( 'agentsurge_posts_per_type', 500, $post_type ),
    'orderby'        => $order_by,
    'order'          => $order,
    'no_found_rows'  => true,
);
```

Then, after `$query = new \WP_Query( $args );`, replace `return $query->posts;` with:

```php
$posts = $query->posts;

// For 'post' type: move sticky posts to the front.
if ( 'post' === $post_type && ! empty( $posts ) ) {
    $sticky_ids = get_option( 'sticky_posts', array() );
    if ( ! empty( $sticky_ids ) ) {
        $stickies = array();
        $regular  = array();
        foreach ( $posts as $post ) {
            if ( in_array( $post->ID, $sticky_ids, true ) ) {
                $stickies[] = $post;
            } else {
                $regular[] = $post;
            }
        }
        $posts = array_merge( $stickies, $regular );
    }
}

return $posts;
```

**Step 3: Rewrite `generate_summary()` to use Essential Pages + smart description**

Replace the entire `generate_summary()` method:

```php
private function generate_summary( ?array $settings = null ): string {
    $settings = $settings ?? $this->get_settings();
    $lines    = array();

    // Header.
    $lines[] = '# ' . get_bloginfo( 'name' );
    $lines[] = '';

    $description = ! empty( $settings['site_description'] )
        ? $settings['site_description']
        : $this->get_smart_description();

    if ( ! empty( $description ) ) {
        $lines[] = '> ' . $description;
        $lines[] = '';
    }

    $lines[] = '---';
    $lines[] = '';

    $post_types    = $this->get_enabled_post_types( $settings );
    $regular_pages = array();

    // Handle pages: split into Essential Pages and regular pages.
    if ( in_array( 'page', $post_types, true ) ) {
        $all_pages                    = $this->query_posts( 'page', $settings );
        list( $essential, $regular_pages ) = $this->split_pages( $all_pages );

        if ( ! empty( $essential ) ) {
            $lines[] = '## Essential Pages';
            $lines[] = '';
            foreach ( $essential as $post ) {
                $title   = get_the_title( $post );
                $url     = get_permalink( $post );
                $excerpt = $this->get_clean_excerpt( $post );
                $lines[] = ! empty( $excerpt )
                    ? sprintf( '- [%s](%s): %s', $title, $url, $excerpt )
                    : sprintf( '- [%s](%s)', $title, $url );
            }
            $lines[] = '';
        }
    }

    // All other enabled post types.
    foreach ( $post_types as $post_type ) {
        $posts = ( 'page' === $post_type )
            ? $regular_pages
            : $this->query_posts( $post_type, $settings );

        if ( empty( $posts ) ) {
            continue;
        }

        $type_object = get_post_type_object( $post_type );
        $label       = $type_object ? $type_object->labels->name : ucfirst( $post_type );

        $lines[] = '## ' . $label;
        $lines[] = '';

        foreach ( $posts as $post ) {
            $title   = get_the_title( $post );
            $url     = get_permalink( $post );
            $excerpt = $this->get_clean_excerpt( $post );
            $lines[] = ! empty( $excerpt )
                ? sprintf( '- [%s](%s): %s', $title, $url, $excerpt )
                : sprintf( '- [%s](%s)', $title, $url );
        }

        $lines[] = '';
    }

    // Optional section: taxonomy archives.
    $optional = $this->generate_optional_section( $settings );
    if ( ! empty( $optional ) ) {
        $lines[] = '## Optional';
        $lines[] = '';
        foreach ( $optional as $line ) {
            $lines[] = $line;
        }
        $lines[] = '';
    }

    // Footer.
    $lines[] = '---';
    $lines[] = sprintf( '*Generated by [AgentSurge](https://agentsurge.com) · Updated %s*', current_time( 'Y-m-d' ) );

    return implode( "\n", $lines );
}
```

**Step 4: Apply the same essential-pages split to `generate_full()`**

Replace the entire `generate_full()` method:

```php
private function generate_full( ?array $settings = null ): string {
    $settings = $settings ?? $this->get_settings();
    $lines    = array();

    // Header.
    $lines[] = '# ' . get_bloginfo( 'name' );
    $lines[] = '';

    $description = ! empty( $settings['site_description'] )
        ? $settings['site_description']
        : $this->get_smart_description();

    if ( ! empty( $description ) ) {
        $lines[] = '> ' . $description;
        $lines[] = '';
    }

    $lines[] = '---';
    $lines[] = '';

    $post_types    = $this->get_enabled_post_types( $settings );
    $regular_pages = array();

    if ( in_array( 'page', $post_types, true ) ) {
        $all_pages                    = $this->query_posts( 'page', $settings );
        list( $essential, $regular_pages ) = $this->split_pages( $all_pages );

        if ( ! empty( $essential ) ) {
            $lines[] = '## Essential Pages';
            $lines[] = '';
            foreach ( $essential as $post ) {
                $title   = get_the_title( $post );
                $url     = get_permalink( $post );
                $content = $this->get_clean_content( $post );
                $lines[] = '### ' . $title;
                $lines[] = '';
                $lines[] = 'URL: ' . $url;
                $lines[] = '';
                if ( ! empty( $content ) ) {
                    $lines[] = $content;
                    $lines[] = '';
                }
                $lines[] = '---';
                $lines[] = '';
            }
        }
    }

    foreach ( $post_types as $post_type ) {
        $posts = ( 'page' === $post_type )
            ? $regular_pages
            : $this->query_posts( $post_type, $settings );

        if ( empty( $posts ) ) {
            continue;
        }

        $type_object = get_post_type_object( $post_type );
        $label       = $type_object ? $type_object->labels->name : ucfirst( $post_type );

        $lines[] = '## ' . $label;
        $lines[] = '';

        foreach ( $posts as $post ) {
            $title   = get_the_title( $post );
            $url     = get_permalink( $post );
            $content = $this->get_clean_content( $post );

            $lines[] = '### ' . $title;
            $lines[] = '';
            $lines[] = 'URL: ' . $url;
            $lines[] = '';

            if ( ! empty( $content ) ) {
                $lines[] = $content;
                $lines[] = '';
            }

            $lines[] = '---';
            $lines[] = '';
        }
    }

    // Footer.
    $lines[] = sprintf( '*Generated by [AgentSurge](https://agentsurge.com) · Updated %s*', current_time( 'Y-m-d' ) );

    return implode( "\n", $lines );
}
```

**Step 5: Run all existing tests**

```bash
cd /root/agentsurge-wp && wp-env run cli --env-cwd=/var/www/html/wp-content/plugins/agentsurge-wp -- vendor/bin/phpunit
```

Expected: 7 tests, all PASS (the output format changed but the assertions check for title/content, not exact structure)

**Step 6: Commit**

```bash
cd /root/agentsurge-wp
git add includes/class-generator.php
git commit -m "feat(generator): essential pages section + sticky-first ordering + footer"
```

---

### Task A3: Better Excerpt + Optional Section

**Files:**
- Modify: `includes/class-generator.php`

**Step 1: Rewrite `get_clean_excerpt()` for first-complete-sentence logic**

Replace the entire `get_clean_excerpt()` method:

```php
private function get_clean_excerpt( \WP_Post $post ): string {
    // 1. Use manually-written excerpt when available.
    if ( ! empty( $post->post_excerpt ) ) {
        $excerpt = wp_strip_all_tags( $post->post_excerpt );
        return trim( preg_replace( '/\s+/', ' ', $excerpt ) );
    }

    // 2. Extract from body: strip markup and find first complete sentence.
    $content = $post->post_content;
    // Remove Gutenberg block comments.
    $content = preg_replace( '/<!--\s*\/?wp:.*?-->/s', '', $content );
    // Process shortcodes.
    $content = do_shortcode( $content );
    // Strip HTML.
    $content = wp_strip_all_tags( $content );
    // Decode entities.
    $content = html_entity_decode( $content, ENT_QUOTES, 'UTF-8' );
    // Normalize whitespace.
    $content = preg_replace( '/\s+/', ' ', trim( $content ) );

    // Find first sentence that is at least 40 characters long.
    if ( preg_match( '/^(.{40,250}[.!?])(?:\s|$)/', $content, $m ) ) {
        return trim( $m[1] );
    }

    // 3. Fallback: first 30 words.
    return wp_trim_words( $content, 30, '…' );
}
```

**Step 2: Add `generate_optional_section()` private method**

Add this method after `get_clean_excerpt()`:

```php
/**
 * Generate the Optional section listing taxonomy archives.
 * "Optional" has semantic meaning in the llmstxt.org spec:
 * LLMs can skip this section when context is limited.
 *
 * @param  array $settings Current settings.
 * @return string[]        Lines to include in the Optional section (without the ## header).
 */
private function generate_optional_section( array $settings ): array {
    // Only include Optional when Posts are enabled.
    if ( ! in_array( 'post', $settings['post_types'] ?? array(), true ) ) {
        return array();
    }

    $categories = get_categories( array(
        'hide_empty' => true,
        'number'     => 8,
        'orderby'    => 'count',
        'order'      => 'DESC',
    ) );

    if ( empty( $categories ) ) {
        return array();
    }

    $lines = array();
    foreach ( $categories as $cat ) {
        $count   = (int) $cat->count;
        $url     = get_category_link( $cat->term_id );
        $desc    = ! empty( $cat->description )
            ? $cat->description
            : $cat->name . ' articles';
        $lines[] = sprintf(
            '- [Category: %s](%s): %s (%d %s)',
            $cat->name,
            $url,
            $desc,
            $count,
            1 === $count ? 'post' : 'posts'
        );
    }

    return $lines;
}
```

**Step 3: Run all tests**

```bash
cd /root/agentsurge-wp && wp-env run cli --env-cwd=/var/www/html/wp-content/plugins/agentsurge-wp -- vendor/bin/phpunit
```

Expected: 7 tests, all PASS

**Step 4: Commit**

```bash
cd /root/agentsurge-wp
git add includes/class-generator.php
git commit -m "feat(generator): first-sentence excerpt + Optional taxonomy section"
```

---

### Task A4: PHP Tests for Track A

**Files:**
- Modify: `tests/phpunit/GeneratorTest.php`

**Step 1: Add tests for `get_smart_description()`**

Append these test methods to `GeneratorTest.php` (inside the class, before the closing `}`):

```php
public function test_smart_description_returns_tagline(): void {
    update_option( 'blogdescription', 'The best site ever.' );

    $result = $this->generator->get_smart_description();

    $this->assertSame( 'The best site ever.', $result );

    // Cleanup.
    update_option( 'blogdescription', '' );
}

public function test_smart_description_falls_back_to_site_name(): void {
    update_option( 'blogdescription', '' );

    $result = $this->generator->get_smart_description();

    // Should at minimum contain the site name.
    $this->assertStringContainsString( get_bloginfo( 'name' ), $result );
}

public function test_smart_description_uses_about_page(): void {
    update_option( 'blogdescription', '' );

    self::factory()->post->create( array(
        'post_type'    => 'page',
        'post_name'    => 'about',
        'post_title'   => 'About Us',
        'post_content' => 'We build great WordPress plugins for developers and designers.',
        'post_status'  => 'publish',
    ) );

    $result = $this->generator->get_smart_description();

    $this->assertStringContainsString( 'We build great WordPress plugins', $result );

    // Cleanup.
    update_option( 'blogdescription', '' );
}
```

**Step 2: Add tests for essential pages splitting**

```php
public function test_essential_page_appears_in_essential_section(): void {
    self::factory()->post->create( array(
        'post_type'   => 'page',
        'post_name'   => 'about',
        'post_title'  => 'About Us',
        'post_status' => 'publish',
    ) );

    $this->cache->invalidate_all();
    $output = $this->generator->get_llms_txt();

    $this->assertStringContainsString( '## Essential Pages', $output );
    $this->assertStringContainsString( 'About Us', $output );
    // Essential Pages section must appear before the regular Pages section.
    $pos_essential = strpos( $output, '## Essential Pages' );
    $pos_pages     = strpos( $output, "\n## Pages\n" );
    if ( false !== $pos_pages ) {
        $this->assertLessThan( $pos_pages, $pos_essential );
    }
}

public function test_non_essential_page_not_in_essential_section(): void {
    self::factory()->post->create( array(
        'post_type'   => 'page',
        'post_name'   => 'sample-page',
        'post_title'  => 'Sample Page',
        'post_status' => 'publish',
    ) );

    $this->cache->invalidate_all();
    $output = $this->generator->get_llms_txt();

    // Should not put "Sample Page" under Essential Pages.
    $essential_section = '';
    if ( preg_match( '/## Essential Pages\n(.*?)(?=\n##|\z)/s', $output, $m ) ) {
        $essential_section = $m[1];
    }
    $this->assertStringNotContainsString( 'Sample Page', $essential_section );
}
```

**Step 3: Add test for better excerpt**

```php
public function test_excerpt_uses_manual_excerpt_when_set(): void {
    self::factory()->post->create( array(
        'post_title'   => 'My Post',
        'post_excerpt' => 'This is the hand-written summary.',
        'post_content' => 'Long body text that should not appear.',
        'post_status'  => 'publish',
    ) );

    $this->cache->invalidate_all();
    $output = $this->generator->get_llms_txt();

    $this->assertStringContainsString( 'This is the hand-written summary.', $output );
    $this->assertStringNotContainsString( 'Long body text', $output );
}

public function test_excerpt_extracts_first_sentence(): void {
    self::factory()->post->create( array(
        'post_title'   => 'Sentence Test Post',
        'post_excerpt' => '',
        'post_content' => 'This is the first complete sentence. This is a second sentence. More text follows.',
        'post_status'  => 'publish',
    ) );

    $this->cache->invalidate_all();
    $output = $this->generator->get_llms_txt();

    $this->assertStringContainsString( 'This is the first complete sentence.', $output );
    // Second sentence should NOT appear in the summary excerpt.
    $this->assertStringNotContainsString( 'This is a second sentence.', $output );
}
```

**Step 4: Add test for footer**

```php
public function test_output_contains_agentsurge_footer(): void {
    $output = $this->generator->get_llms_txt();
    $this->assertStringContainsString( 'Generated by [AgentSurge]', $output );
}
```

**Step 5: Run all tests**

```bash
cd /root/agentsurge-wp && wp-env run cli --env-cwd=/var/www/html/wp-content/plugins/agentsurge-wp -- vendor/bin/phpunit
```

Expected: All tests pass (old 7 + new ~7 = ~14 total)

**Step 6: Commit**

```bash
cd /root/agentsurge-wp
git add tests/phpunit/GeneratorTest.php
git commit -m "test(generator): smart description, essential pages, excerpt, footer"
```

---

## TRACK B — UI Visual Redesign (Vercel + Linear)

> Start Track B only after Track A is complete and tests pass.

---

### Task B1: Tailwind Color System + WP Component CSS Overrides

**Files:**
- Modify: `tailwind.config.js`
- Modify: `src/index.css`

**Step 1: Add neutral color scale to tailwind.config.js**

Replace the entire `tailwind.config.js`:

```js
module.exports = {
  prefix: 'as-',
  important: '#agentsurge-app',
  content: [ './src/**/*.{js,jsx}' ],
  corePlugins: { preflight: false },
  theme: {
    extend: {
      colors: {
        // Legacy WP colors (kept for any un-migrated classes).
        wp: {
          blue: '#2271b1',
          'blue-hover': '#135e96',
          green: '#00a32a',
          red: '#d63638',
          gray: {
            50: '#f6f7f7', 100: '#f0f0f1', 200: '#dcdcde',
            300: '#c3c4c7', 400: '#8c8f94', 500: '#50575e',
            600: '#3c434a', 700: '#2c3338', 800: '#1d2327', 900: '#101517',
          },
        },
        // New Vercel/Linear neutral scale.
        neutral: {
          0:   '#FFFFFF',
          50:  '#FAFAFA',
          100: '#F5F5F5',
          200: '#E5E5E5',
          300: '#D4D4D4',
          400: '#A3A3A3',
          500: '#737373',
          600: '#525252',
          700: '#404040',
          800: '#262626',
          900: '#171717',
          950: '#0A0A0A',
        },
        green:  { 100: '#DCFCE7', 500: '#16A34A' },
        amber:  { 50: '#FFFBEB', 500: '#F59E0B' },
        red:    { 500: '#DC2626' },
      },
      fontFamily: {
        mono: [ '"SF Mono"', '"Fira Code"', '"Fira Mono"', 'Consolas', 'monospace' ],
      },
      fontSize: {
        '2xs': [ '11px', { lineHeight: '1.4', letterSpacing: '0.06em' } ],
      },
    },
  },
  plugins: [],
};
```

**Step 2: Replace src/index.css**

Replace the entire file content:

```css
@tailwind base;
@tailwind components;
@tailwind utilities;

/* ─── WP component input overrides ──────────────────────────────────────── */
/* Override @wordpress/components inputs to match the Vercel/Linear look.    */
#agentsurge-app .components-base-control__field input[type="text"],
#agentsurge-app .components-base-control__field input[type="search"],
#agentsurge-app .components-base-control__field textarea,
#agentsurge-app .components-base-control__field select {
  border: 1px solid #E5E5E5 !important;
  border-radius: 6px !important;
  box-shadow: none !important;
  font-size: 13px !important;
  color: #171717 !important;
  background: #FFFFFF !important;
  padding: 7px 10px !important;
  transition: border-color 0.15s ease !important;
}

#agentsurge-app .components-base-control__field input:focus,
#agentsurge-app .components-base-control__field textarea:focus,
#agentsurge-app .components-base-control__field select:focus {
  border-color: #171717 !important;
  box-shadow: 0 0 0 1px #171717 !important;
  outline: none !important;
}

/* Label → small uppercase tracking (Linear style) */
#agentsurge-app .components-base-control__label {
  display: block !important;
  font-size: 11px !important;
  font-weight: 600 !important;
  text-transform: uppercase !important;
  letter-spacing: 0.06em !important;
  color: #A3A3A3 !important;
  margin-bottom: 6px !important;
}

/* Help text */
#agentsurge-app .components-base-control__help {
  font-size: 12px !important;
  color: #737373 !important;
  margin-top: 4px !important;
}

/* Checkbox */
#agentsurge-app .components-checkbox-control__input {
  border-color: #D4D4D4 !important;
  border-radius: 3px !important;
}
#agentsurge-app .components-checkbox-control__input:focus {
  box-shadow: 0 0 0 2px #171717 !important;
}
#agentsurge-app .components-checkbox-control__label {
  font-size: 13px !important;
  color: #171717 !important;
}

/* ─── Rendered Markdown prose ────────────────────────────────────────────── */
#agentsurge-app .as-prose h1 { font-size: 1.4em; font-weight: 700; margin: 0.6em 0; }
#agentsurge-app .as-prose h2 { font-size: 1.2em; font-weight: 600; margin: 0.5em 0; border-bottom: 1px solid #E5E5E5; padding-bottom: 0.3em; }
#agentsurge-app .as-prose h3 { font-size: 1.05em; font-weight: 600; margin: 0.4em 0; }
#agentsurge-app .as-prose blockquote { border-left: 3px solid #D4D4D4; padding-left: 1em; color: #525252; margin: 0.5em 0; font-style: italic; }
#agentsurge-app .as-prose ul { list-style: disc; padding-left: 1.5em; }
#agentsurge-app .as-prose li { margin: 0.25em 0; }
#agentsurge-app .as-prose a { color: #171717; text-decoration: underline; text-underline-offset: 2px; }
#agentsurge-app .as-prose hr { border: none; border-top: 1px solid #E5E5E5; margin: 1em 0; }
#agentsurge-app .as-prose code { background: #F5F5F5; padding: 0.15em 0.35em; border-radius: 3px; font-size: 0.88em; color: #404040; }

/* ─── Responsive ─────────────────────────────────────────────────────────── */
@media screen and (max-width: 960px) {
  #agentsurge-app .as-flex.as-gap-5.as-items-start {
    flex-direction: column;
  }
  #agentsurge-app .as-w-\[400px\] {
    width: 100%;
    position: static;
  }
}
```

**Step 3: Build**

```bash
cd /root/agentsurge-wp && npm run build
```

Expected: `webpack compiled successfully`

**Step 4: Commit**

```bash
cd /root/agentsurge-wp
git add tailwind.config.js src/index.css
git commit -m "style: Vercel/Linear color system + WP component CSS overrides"
```

---

### Task B2: Header + Layout Redesign

**Files:**
- Modify: `src/components/Header.jsx`
- Modify: `src/components/Layout.jsx`
- Modify: `src/index.js`

**Step 1: Rewrite Header.jsx**

Replace the entire file:

```jsx
import { useSettings } from '../hooks/useSettings';

function FileLink( { url, label } ) {
    if ( ! url ) return null;
    return (
        <a
            href={ url }
            target="_blank"
            rel="noopener noreferrer"
            className="as-flex as-items-center as-gap-1.5 as-text-[13px] as-text-neutral-500 hover:as-text-neutral-900 as-transition-colors as-duration-150 as-no-underline"
        >
            <span className="as-w-1.5 as-h-1.5 as-rounded-full as-bg-green-500 as-flex-shrink-0" />
            { label }
            <span className="as-text-neutral-400 as-text-xs">↗</span>
        </a>
    );
}

export default function Header() {
    const { meta } = useSettings();

    return (
        <div className="as-flex as-items-center as-justify-between as-h-[52px] as-px-6 as-bg-neutral-0 as-border-b as-border-neutral-200 as-mb-0">
            <span className="as-text-[15px] as-font-bold as-text-neutral-900 as-tracking-tight">
                AgentSurge
            </span>
            <div className="as-flex as-items-center as-gap-5">
                <FileLink url={ meta.llms_url } label="llms.txt" />
                <FileLink url={ meta.llms_full_url } label="llms-full.txt" />
            </div>
        </div>
    );
}
```

**Step 2: Update Layout.jsx**

Replace the entire file:

```jsx
export default function Layout( { main, sidebar } ) {
    return (
        <div className="as-flex as-gap-5 as-items-start as-pt-5 as-px-6 as-pb-8">
            <div className="as-flex-1 as-min-w-0">{ main }</div>
            <div className="as-w-[400px] as-flex-shrink-0 as-sticky as-top-[32px]">
                { sidebar }
            </div>
        </div>
    );
}
```

**Step 3: Update src/index.js wrapper div**

In `src/index.js`, the `AppContent` loading spinner div needs updated classes. Replace:

```jsx
<div className="as-flex as-items-center as-justify-center as-py-20">
    <Spinner />
</div>
```

With:

```jsx
<div className="as-flex as-items-center as-justify-center as-h-48">
    <Spinner />
</div>
```

**Step 4: Build and verify**

```bash
cd /root/agentsurge-wp && npm run build
```

Expected: `webpack compiled successfully`

**Step 5: Commit**

```bash
cd /root/agentsurge-wp
git add src/components/Header.jsx src/components/Layout.jsx src/index.js
git commit -m "style: header + layout — Vercel minimal bar, tighter spacing"
```

---

### Task B3: SettingsPanel + SiteDescription + FirstRunNotice

**Files:**
- Create: `src/components/FirstRunNotice.jsx`
- Modify: `src/components/SettingsPanel.jsx`
- Modify: `src/components/SiteDescription.jsx`
- Modify: `src/context/AppContext.jsx`

**Step 1: Add `is_first_run` to AppContext**

In `src/context/AppContext.jsx`, update the `INIT_LOADED` dispatch in `AppProvider` to include `is_first_run`. Find the `meta: {` block inside `.then(data => { dispatch({...})` and add `is_first_run`:

```js
meta: {
    available_post_types: data.available_post_types,
    available_taxonomies: data.available_taxonomies,
    excluded_posts:       data.excluded_posts,
    excluded_terms_resolved: data.excluded_terms,
    llms_url:             data.llms_url,
    llms_full_url:        data.llms_full_url,
    is_first_run:         data.is_first_run || false,
},
```

Also update `initialState.meta` to include `is_first_run: false`.

**Step 2: Create src/components/FirstRunNotice.jsx**

```jsx
import { useState } from '@wordpress/element';
import { useSettings } from '../hooks/useSettings';

export default function FirstRunNotice() {
    const { meta } = useSettings();
    const [ dismissed, setDismissed ] = useState( false );

    if ( ! meta.is_first_run || dismissed ) return null;

    return (
        <div className="as-flex as-items-center as-justify-between as-px-4 as-py-2.5 as-mb-0 as-bg-amber-50 as-border-l-[3px] as-border-amber-500 as-text-[13px] as-text-amber-900">
            <span>
                ✦ Smart defaults configured from your site data. Review and{' '}
                <strong>Save Settings</strong> to apply.
            </span>
            <button
                type="button"
                onClick={ () => setDismissed( true ) }
                className="as-text-amber-600 hover:as-text-amber-900 as-ml-4 as-text-lg as-leading-none as-cursor-pointer as-bg-transparent as-border-0 as-p-0"
                aria-label="Dismiss"
            >
                ×
            </button>
        </div>
    );
}
```

**Step 3: Rewrite SettingsPanel.jsx**

Replace the entire file:

```jsx
import SiteDescription from './SiteDescription';
import PostTypeSelector from './PostTypeSelector';
import PostExcluder from './PostExcluder';
import TermExcluder from './TermExcluder';
import ToolsSection from './ToolsSection';
import FirstRunNotice from './FirstRunNotice';

function Divider() {
    return <div className="as-border-t as-border-neutral-100 as-my-5" />;
}

export default function SettingsPanel() {
    return (
        <div className="as-bg-neutral-0 as-border as-border-neutral-200 as-rounded-lg as-overflow-hidden">
            <FirstRunNotice />
            <div className="as-p-6">
                <SiteDescription />
                <Divider />
                <PostTypeSelector />
                <Divider />
                <PostExcluder />
                <Divider />
                <TermExcluder />
                <Divider />
                <ToolsSection />
            </div>
        </div>
    );
}
```

**Step 4: Update SiteDescription.jsx section label style**

Replace the entire file:

```jsx
import { TextareaControl } from '@wordpress/components';
import { __ } from '@wordpress/i18n';
import { useSettings } from '../hooks/useSettings';

export default function SiteDescription() {
    const { settings, updateSettings } = useSettings();

    return (
        <div>
            <TextareaControl
                label={ __( 'Site Description', 'agentsurge-wp' ) }
                help={ __(
                    'Appears as the introductory blockquote in llms.txt. Auto-filled from your site data if left unchanged.',
                    'agentsurge-wp'
                ) }
                value={ settings.site_description }
                rows={ 3 }
                onChange={ ( value ) =>
                    updateSettings( { site_description: value } )
                }
                __nextHasNoMarginBottom
            />
        </div>
    );
}
```

**Step 5: Build**

```bash
cd /root/agentsurge-wp && npm run build
```

Expected: `webpack compiled successfully`

**Step 6: Commit**

```bash
cd /root/agentsurge-wp
git add src/components/FirstRunNotice.jsx src/components/SettingsPanel.jsx src/components/SiteDescription.jsx src/context/AppContext.jsx
git commit -m "style: settings panel — section dividers, first-run notice, label style"
```

---

### Task B4: PostTypeSelector + ToolsSection (Black Buttons)

**Files:**
- Modify: `src/components/PostTypeSelector.jsx`
- Modify: `src/components/ToolsSection.jsx`

**Step 1: Rewrite PostTypeSelector.jsx**

Replace the entire file:

```jsx
import { CheckboxControl } from '@wordpress/components';
import { __ } from '@wordpress/i18n';
import { useState, useEffect, useCallback } from '@wordpress/element';
import {
    DndContext,
    closestCenter,
    KeyboardSensor,
    PointerSensor,
    useSensor,
    useSensors,
} from '@dnd-kit/core';
import {
    SortableContext,
    verticalListSortingStrategy,
    useSortable,
    arrayMove,
    sortableKeyboardCoordinates,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { useSettings } from '../hooks/useSettings';

function SortableItem( { id, label, checked, onToggle } ) {
    const { attributes, listeners, setNodeRef, transform, transition, isDragging } =
        useSortable( { id } );

    const style = {
        transform: CSS.Transform.toString( transform ),
        transition,
    };

    return (
        <div
            ref={ setNodeRef }
            style={ style }
            className={ `as-flex as-items-center as-gap-3 as-px-3 as-py-2.5 as-bg-neutral-0 as-border as-rounded-md as-mb-1.5 as-transition-colors as-duration-100 ${
                isDragging
                    ? 'as-border-neutral-900 as-shadow-sm as-opacity-90'
                    : 'as-border-neutral-200 hover:as-border-neutral-300'
            }` }
        >
            <span
                { ...attributes }
                { ...listeners }
                className="as-cursor-grab as-text-neutral-300 hover:as-text-neutral-500 as-select-none as-text-base as-leading-none as-transition-colors"
                title={ __( 'Drag to reorder', 'agentsurge-wp' ) }
            >
                ⠿
            </span>
            <CheckboxControl
                label={
                    <>
                        <span className="as-text-neutral-900">{ label }</span>
                        { ' ' }
                        <code className="as-text-[11px] as-text-neutral-400 as-font-mono">
                            { id }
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
    const [ orderedTypes, setOrderedTypes ] = useState( [] );

    const sensors = useSensors(
        useSensor( PointerSensor ),
        useSensor( KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates } )
    );

    useEffect( () => {
        const enabled = settings.post_types || [];
        const all     = meta.available_post_types.map( ( t ) => t.name );
        const ordered = [
            ...enabled.filter( ( n ) => all.includes( n ) ),
            ...all.filter( ( n ) => ! enabled.includes( n ) ),
        ];
        setOrderedTypes( ordered );
    }, [ meta.available_post_types, settings.post_types ] );

    const labelMap = {};
    meta.available_post_types.forEach( ( t ) => {
        labelMap[ t.name ] = t.label;
    } );

    const handleToggle = useCallback(
        ( name ) => {
            const current = settings.post_types || [];
            const next    = current.includes( name )
                ? current.filter( ( n ) => n !== name )
                : [ ...current, name ];
            updateSettings( { post_types: next } );
        },
        [ settings.post_types, updateSettings ]
    );

    function handleDragEnd( event ) {
        const { active, over } = event;
        if ( ! over || active.id === over.id ) return;

        const oldIndex = orderedTypes.indexOf( active.id );
        const newIndex = orderedTypes.indexOf( over.id );
        const newOrder = arrayMove( orderedTypes, oldIndex, newIndex );
        setOrderedTypes( newOrder );

        const checked   = settings.post_types || [];
        const reordered = newOrder.filter( ( n ) => checked.includes( n ) );
        updateSettings( { post_types: reordered } );
    }

    return (
        <div>
            <p className="as-text-2xs as-font-semibold as-uppercase as-tracking-widest as-text-neutral-400 as-mb-3">
                { __( 'Content Types', 'agentsurge-wp' ) }
            </p>
            <p className="as-text-[12px] as-text-neutral-400 as-mb-3 as--mt-1">
                { __( 'Drag to reorder sections in llms.txt.', 'agentsurge-wp' ) }
            </p>
            <DndContext
                sensors={ sensors }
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

**Step 2: Rewrite ToolsSection.jsx (custom black buttons, no @wordpress/components Button)**

Replace the entire file:

```jsx
import { __ } from '@wordpress/i18n';
import { useState } from '@wordpress/element';
import { useSettings } from '../hooks/useSettings';

export default function ToolsSection() {
    const { ui, save, regenerate } = useSettings();
    const [ regenerating, setRegenerating ] = useState( false );
    const [ flushed, setFlushed ]           = useState( false );

    async function handleRegenerate() {
        if ( regenerating ) return;
        setFlushed( false );
        setRegenerating( true );
        try {
            await regenerate();
            setFlushed( true );
            setTimeout( () => setFlushed( false ), 3000 );
        } finally {
            setRegenerating( false );
        }
    }

    return (
        <div>
            <div className="as-flex as-items-center as-gap-2.5 as-flex-wrap">
                { /* Primary: Save */ }
                <button
                    type="button"
                    onClick={ save }
                    disabled={ ui.saving || ! ui.dirty }
                    className="as-inline-flex as-items-center as-px-3.5 as-py-1.5 as-text-[13px] as-font-medium as-rounded-md as-transition-colors as-duration-150 as-cursor-pointer as-border-0
                        as-bg-neutral-900 as-text-neutral-0
                        hover:as-bg-neutral-700
                        disabled:as-bg-neutral-200 disabled:as-text-neutral-400 disabled:as-cursor-not-allowed"
                >
                    { ui.saving
                        ? __( 'Saving…', 'agentsurge-wp' )
                        : __( 'Save Settings', 'agentsurge-wp' ) }
                </button>

                { /* Secondary: Regenerate */ }
                <button
                    type="button"
                    onClick={ handleRegenerate }
                    disabled={ regenerating }
                    className="as-inline-flex as-items-center as-px-3.5 as-py-1.5 as-text-[13px] as-font-medium as-rounded-md as-transition-colors as-duration-150 as-cursor-pointer as-border
                        as-bg-neutral-0 as-border-neutral-200 as-text-neutral-700
                        hover:as-bg-neutral-50 hover:as-border-neutral-300
                        disabled:as-text-neutral-400 disabled:as-cursor-not-allowed"
                >
                    { regenerating
                        ? __( 'Regenerating…', 'agentsurge-wp' )
                        : __( 'Regenerate', 'agentsurge-wp' ) }
                </button>

                { ui.dirty && ! ui.saving && (
                    <span className="as-text-[12px] as-text-neutral-400 as-italic">
                        { __( 'Unsaved changes', 'agentsurge-wp' ) }
                    </span>
                ) }
            </div>

            { flushed && (
                <div className="as-mt-3 as-flex as-items-center as-gap-1.5 as-text-[13px] as-text-green-500">
                    <span>✓</span>
                    <span>{ __( 'Cache cleared — llms.txt regenerated.', 'agentsurge-wp' ) }</span>
                </div>
            ) }
        </div>
    );
}
```

**Step 3: Build**

```bash
cd /root/agentsurge-wp && npm run build
```

Expected: `webpack compiled successfully`

**Step 4: Commit**

```bash
cd /root/agentsurge-wp
git add src/components/PostTypeSelector.jsx src/components/ToolsSection.jsx
git commit -m "style: post type selector grip icon + black button system"
```

---

### Task B5: Excluders Redesign (Chips + Search Dropdown)

**Files:**
- Modify: `src/components/PostExcluder.jsx`
- Modify: `src/components/TermExcluder.jsx`

**Step 1: Rewrite PostExcluder.jsx**

Replace the entire file:

```jsx
import { TextControl } from '@wordpress/components';
import { __ } from '@wordpress/i18n';
import { useState } from '@wordpress/element';
import { useSettings } from '../hooks/useSettings';
import { useSearch } from '../hooks/useSearch';

export default function PostExcluder() {
    const { settings, meta, updateSettings, updateMeta } = useSettings();
    const { results, loading, search, clear }            = useSearch( 'posts' );
    const [ query, setQuery ]                            = useState( '' );

    const excludedPosts = meta.excluded_posts || [];

    function handleSelect( post ) {
        const current = settings.excluded_ids || [];
        if ( ! current.includes( post.id ) ) {
            updateSettings( { excluded_ids: [ ...current, post.id ] } );
            updateMeta( {
                excluded_posts: [
                    ...excludedPosts,
                    { id: post.id, title: post.title, type: post.type },
                ],
            } );
        }
        setQuery( '' );
        clear();
    }

    function handleRemove( id ) {
        updateSettings( {
            excluded_ids: ( settings.excluded_ids || [] ).filter( ( i ) => i !== id ),
        } );
        updateMeta( {
            excluded_posts: excludedPosts.filter( ( p ) => p.id !== id ),
        } );
    }

    function handleInputChange( value ) {
        setQuery( value );
        search( value );
    }

    const selectedIds = settings.excluded_ids || [];

    return (
        <div>
            <p className="as-text-2xs as-font-semibold as-uppercase as-tracking-widest as-text-neutral-400 as-mb-3">
                { __( 'Exclude Posts', 'agentsurge-wp' ) }
            </p>

            { excludedPosts.length > 0 && (
                <div className="as-flex as-flex-wrap as-gap-1.5 as-mb-3">
                    { excludedPosts.map( ( post ) => (
                        <span
                            key={ post.id }
                            className="as-inline-flex as-items-center as-gap-1 as-px-2 as-py-0.5 as-bg-neutral-100 as-border as-border-neutral-200 as-rounded as-text-[12px] as-text-neutral-700"
                        >
                            { post.title }
                            <code className="as-text-neutral-400 as-font-mono as-text-[10px]">
                                #{ post.id }
                            </code>
                            <button
                                type="button"
                                onClick={ () => handleRemove( post.id ) }
                                className="as-ml-0.5 as-text-neutral-400 hover:as-text-neutral-900 as-cursor-pointer as-bg-transparent as-border-0 as-p-0 as-leading-none as-text-base"
                                aria-label={ `${ __( 'Remove', 'agentsurge-wp' ) } ${ post.title }` }
                            >
                                ×
                            </button>
                        </span>
                    ) ) }
                </div>
            ) }

            <div className="as-relative">
                <TextControl
                    placeholder={ __( 'Search posts to exclude…', 'agentsurge-wp' ) }
                    value={ query }
                    onChange={ handleInputChange }
                    __nextHasNoMarginBottom
                />
                { loading && (
                    <span className="as-absolute as-right-3 as-top-[9px] as-text-[11px] as-text-neutral-400">
                        …
                    </span>
                ) }
                { results.length > 0 && (
                    <ul className="as-absolute as-z-10 as-w-full as-bg-neutral-0 as-border as-border-neutral-200 as-rounded-lg as-shadow-[0_4px_6px_-1px_rgba(0,0,0,0.07)] as-max-h-48 as-overflow-auto as-mt-1 as-p-1 as-list-none as-m-0">
                        { results
                            .filter( ( p ) => ! selectedIds.includes( p.id ) )
                            .map( ( post ) => (
                                <li key={ post.id }>
                                    <button
                                        type="button"
                                        onClick={ () => handleSelect( post ) }
                                        className="as-w-full as-text-left as-px-3 as-py-2 as-text-[13px] as-text-neutral-700 hover:as-bg-neutral-50 as-rounded-md as-cursor-pointer as-bg-transparent as-border-0"
                                    >
                                        { post.title }
                                        <code className="as-text-[11px] as-text-neutral-400 as-font-mono as-ml-2">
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

**Step 2: Rewrite TermExcluder.jsx**

Replace the entire file:

```jsx
import { TextControl, SelectControl } from '@wordpress/components';
import { __ } from '@wordpress/i18n';
import { useState, useEffect } from '@wordpress/element';
import { useSettings } from '../hooks/useSettings';
import { useSearch } from '../hooks/useSearch';

export default function TermExcluder() {
    const { settings, meta, updateSettings, updateMeta } = useSettings();
    const { results, loading, search, clear }            = useSearch( 'terms' );
    const [ query, setQuery ]                            = useState( '' );

    const availableTaxonomies = meta.available_taxonomies || [];
    const [ taxonomy, setTaxonomy ] = useState(
        availableTaxonomies.length > 0 ? availableTaxonomies[ 0 ].name : 'category'
    );

    const excludedTerms = meta.excluded_terms_resolved || [];

    useEffect( () => {
        clear();
        setQuery( '' );
    }, [ taxonomy, clear ] );

    function handleSelect( term ) {
        const current   = { ...( settings.excluded_terms || {} ) };
        const taxTerms  = current[ term.taxonomy ] || [];
        if ( ! taxTerms.includes( term.id ) ) {
            current[ term.taxonomy ] = [ ...taxTerms, term.id ];
            updateSettings( { excluded_terms: current } );
            updateMeta( {
                excluded_terms_resolved: [
                    ...excludedTerms,
                    { id: term.id, name: term.name, taxonomy: term.taxonomy },
                ],
            } );
        }
        setQuery( '' );
        clear();
    }

    function handleRemove( termId, tax ) {
        const current = { ...( settings.excluded_terms || {} ) };
        current[ tax ] = ( current[ tax ] || [] ).filter( ( id ) => id !== termId );
        if ( current[ tax ].length === 0 ) delete current[ tax ];
        updateSettings( { excluded_terms: current } );
        updateMeta( {
            excluded_terms_resolved: excludedTerms.filter(
                ( t ) => ! ( t.id === termId && t.taxonomy === tax )
            ),
        } );
    }

    function handleInputChange( value ) {
        setQuery( value );
        search( value, { taxonomy } );
    }

    const taxonomyOptions = availableTaxonomies.map( ( t ) => ( {
        label: t.label,
        value: t.name,
    } ) );

    const selectedTermKeys = new Set(
        Object.entries( settings.excluded_terms || {} ).flatMap( ( [ tax, ids ] ) =>
            ids.map( ( id ) => `${ tax }-${ id }` )
        )
    );

    return (
        <div>
            <p className="as-text-2xs as-font-semibold as-uppercase as-tracking-widest as-text-neutral-400 as-mb-3">
                { __( 'Exclude by Term', 'agentsurge-wp' ) }
            </p>

            { excludedTerms.length > 0 && (
                <div className="as-flex as-flex-wrap as-gap-1.5 as-mb-3">
                    { excludedTerms.map( ( term ) => (
                        <span
                            key={ `${ term.taxonomy }-${ term.id }` }
                            className="as-inline-flex as-items-center as-gap-1 as-px-2 as-py-0.5 as-bg-neutral-100 as-border as-border-neutral-200 as-rounded as-text-[12px] as-text-neutral-700"
                        >
                            { term.name }
                            <code className="as-text-[10px] as-text-neutral-400 as-font-mono">
                                { term.taxonomy }
                            </code>
                            <button
                                type="button"
                                onClick={ () => handleRemove( term.id, term.taxonomy ) }
                                className="as-ml-0.5 as-text-neutral-400 hover:as-text-neutral-900 as-cursor-pointer as-bg-transparent as-border-0 as-p-0 as-leading-none as-text-base"
                                aria-label={ `${ __( 'Remove', 'agentsurge-wp' ) } ${ term.name }` }
                            >
                                ×
                            </button>
                        </span>
                    ) ) }
                </div>
            ) }

            <div className="as-flex as-gap-2">
                { taxonomyOptions.length > 1 && (
                    <div className="as-w-36 as-flex-shrink-0">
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
                        placeholder={ __( 'Search categories, tags…', 'agentsurge-wp' ) }
                        value={ query }
                        onChange={ handleInputChange }
                        __nextHasNoMarginBottom
                    />
                    { loading && (
                        <span className="as-absolute as-right-3 as-top-[9px] as-text-[11px] as-text-neutral-400">
                            …
                        </span>
                    ) }
                    { results.length > 0 && (
                        <ul className="as-absolute as-z-10 as-w-full as-bg-neutral-0 as-border as-border-neutral-200 as-rounded-lg as-shadow-[0_4px_6px_-1px_rgba(0,0,0,0.07)] as-max-h-48 as-overflow-auto as-mt-1 as-p-1 as-list-none as-m-0">
                            { results
                                .filter( ( t ) => ! selectedTermKeys.has( `${ t.taxonomy }-${ t.id }` ) )
                                .map( ( term ) => (
                                    <li key={ term.id }>
                                        <button
                                            type="button"
                                            onClick={ () => handleSelect( term ) }
                                            className="as-w-full as-text-left as-px-3 as-py-2 as-text-[13px] as-text-neutral-700 hover:as-bg-neutral-50 as-rounded-md as-cursor-pointer as-bg-transparent as-border-0"
                                        >
                                            { term.name }
                                            <span className="as-text-[11px] as-text-neutral-400 as-ml-2">
                                                ({ term.count }{ ' ' }{ __( 'posts', 'agentsurge-wp' ) })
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

**Step 3: Build**

```bash
cd /root/agentsurge-wp && npm run build
```

Expected: `webpack compiled successfully`

**Step 4: Commit**

```bash
cd /root/agentsurge-wp
git add src/components/PostExcluder.jsx src/components/TermExcluder.jsx
git commit -m "style: excluders — neutral chips, clean search dropdown"
```

---

### Task B6: Preview Panel Redesign

**Files:**
- Modify: `src/components/PreviewPanel.jsx`
- Modify: `src/components/PreviewContent.jsx`
- Modify: `src/components/StatsBar.jsx`

**Step 1: Rewrite PreviewPanel.jsx**

Replace the entire file:

```jsx
import { __ } from '@wordpress/i18n';
import { useState } from '@wordpress/element';
import { usePreview } from '../hooks/usePreview';
import PreviewContent from './PreviewContent';
import StatsBar from './StatsBar';

export default function PreviewPanel() {
    const { preview, setTab, setViewMode } = usePreview();
    const [ copied, setCopied ]            = useState( false );

    function handleCopy() {
        if ( ! preview.content ) return;
        navigator.clipboard.writeText( preview.content ).then( () => {
            setCopied( true );
            setTimeout( () => setCopied( false ), 1500 );
        } );
    }

    return (
        <div className="as-bg-neutral-0 as-border as-border-neutral-200 as-rounded-lg as-overflow-hidden">
            { /* Tab bar */ }
            <div className="as-flex as-items-center as-justify-between as-px-4 as-border-b as-border-neutral-200 as-bg-neutral-50">
                <div className="as-flex as-gap-0">
                    { [ 'summary', 'full' ].map( ( tab ) => (
                        <button
                            key={ tab }
                            type="button"
                            onClick={ () => setTab( tab ) }
                            className={ `as-px-3 as-py-3 as-text-[13px] as-font-medium as-border-b-2 as-transition-colors as-duration-100 as-cursor-pointer as-bg-transparent as-border-x-0 as-border-t-0 ${
                                preview.activeTab === tab
                                    ? 'as-border-b-neutral-900 as-text-neutral-900'
                                    : 'as-border-b-transparent as-text-neutral-400 hover:as-text-neutral-700'
                            }` }
                        >
                            { tab === 'summary' ? 'llms.txt' : 'llms-full.txt' }
                        </button>
                    ) ) }
                </div>

                <div className="as-flex as-items-center as-gap-3">
                    { /* Source / Rendered toggle */ }
                    <span className="as-text-[12px]">
                        { [ 'source', 'rendered' ].map( ( mode, i ) => (
                            <span key={ mode }>
                                { i > 0 && (
                                    <span className="as-text-neutral-300 as-mx-1">·</span>
                                ) }
                                <button
                                    type="button"
                                    onClick={ () => setViewMode( mode ) }
                                    className={ `as-cursor-pointer as-bg-transparent as-border-0 as-p-0 as-font-medium as-transition-colors as-duration-100 ${
                                        preview.viewMode === mode
                                            ? 'as-text-neutral-900'
                                            : 'as-text-neutral-400 hover:as-text-neutral-700'
                                    }` }
                                >
                                    { mode === 'source'
                                        ? __( 'Source', 'agentsurge-wp' )
                                        : __( 'Rendered', 'agentsurge-wp' ) }
                                </button>
                            </span>
                        ) ) }
                    </span>

                    { /* Copy button */ }
                    <button
                        type="button"
                        onClick={ handleCopy }
                        disabled={ ! preview.content || preview.loading }
                        className="as-text-[12px] as-px-2 as-py-0.5 as-rounded as-border as-border-neutral-200 as-text-neutral-500 hover:as-text-neutral-900 hover:as-border-neutral-300 as-transition-colors as-duration-100 as-cursor-pointer as-bg-transparent disabled:as-opacity-30 disabled:as-cursor-not-allowed"
                    >
                        { copied ? __( 'Copied!', 'agentsurge-wp' ) : __( 'Copy', 'agentsurge-wp' ) }
                    </button>
                </div>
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

**Step 2: Rewrite PreviewContent.jsx**

Replace the entire file:

```jsx
import { __ } from '@wordpress/i18n';
import { renderMarkdown } from '../utils/markdown';

export default function PreviewContent( { content, loading, viewMode } ) {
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

    if ( viewMode === 'rendered' ) {
        return (
            <div
                className="as-prose as-p-5 as-max-h-[520px] as-overflow-auto as-text-[13px] as-leading-relaxed as-text-neutral-800"
                /* Content is generated by the plugin's own PHP from WordPress post data,
                   sanitized by WordPress before storage. Not user-supplied input. */
                dangerouslySetInnerHTML={ { __html: renderMarkdown( content ) } }
            />
        );
    }

    return (
        <pre className="as-p-5 as-max-h-[520px] as-overflow-auto as-text-[12px] as-leading-[1.7] as-font-mono as-text-neutral-200 as-bg-neutral-950 as-whitespace-pre-wrap as-break-words as-m-0">
            { content || __( 'No content generated yet.', 'agentsurge-wp' ) }
        </pre>
    );
}
```

**Step 3: Rewrite StatsBar.jsx**

Replace the entire file:

```jsx
import { __ } from '@wordpress/i18n';

function formatBytes( bytes ) {
    const b = bytes ?? 0;
    if ( b < 1024 ) return b + ' B';
    return ( b / 1024 ).toFixed( 1 ) + ' KB';
}

function Stat( { value, label } ) {
    return (
        <div className="as-flex as-flex-col as-items-start">
            <span className="as-text-[14px] as-font-semibold as-text-neutral-700 as-tabular-nums">
                { value }
            </span>
            <span className="as-text-[11px] as-text-neutral-400">{ label }</span>
        </div>
    );
}

export default function StatsBar( { stats } ) {
    if ( ! stats ) return null;

    return (
        <div className="as-flex as-gap-6 as-px-5 as-py-3 as-bg-neutral-50 as-border-t as-border-neutral-200">
            <Stat
                value={ ( stats.post_count ?? 0 ).toLocaleString() }
                label={ __( 'posts', 'agentsurge-wp' ) }
            />
            <Stat
                value={ '~' + ( stats.estimated_tokens ?? 0 ).toLocaleString() }
                label="tokens"
            />
            <Stat
                value={ formatBytes( stats.file_size_bytes ) }
                label="size"
            />
        </div>
    );
}
```

**Step 4: Build**

```bash
cd /root/agentsurge-wp && npm run build
```

Expected: `webpack compiled successfully`

**Step 5: Commit**

```bash
cd /root/agentsurge-wp
git add src/components/PreviewPanel.jsx src/components/PreviewContent.jsx src/components/StatsBar.jsx
git commit -m "style: preview panel — tab underline, terminal dark, copy button, stat cards"
```

---

### Task B7: Final Build + PHP Tests

**Files:**
- None new — verification task

**Step 1: Full production build**

```bash
cd /root/agentsurge-wp && npm run build
```

Expected: `webpack compiled successfully`, no warnings

**Step 2: Run PHP test suite**

```bash
cd /root/agentsurge-wp && wp-env run cli --env-cwd=/var/www/html/wp-content/plugins/agentsurge-wp -- vendor/bin/phpunit
```

Expected: ~14 tests, all PASS

**Step 3: Git log sanity check**

```bash
cd /root/agentsurge-wp && git log --oneline -15
```

Expected: Ordered list of Track A and Track B commits

**Step 4: Commit if any last files aren't staged**

```bash
cd /root/agentsurge-wp && git status
```

If anything is unstaged, add and commit with `git commit -m "chore: final build artifacts"`.

---

## Task Summary

| Task | Track | What changes |
|------|-------|-------------|
| A1 | PHP | Smart description fallback, auto-detect post types, is_first_run |
| A2 | PHP | Essential Pages split, better ordering (menu_order/modified/sticky) |
| A3 | PHP | First-sentence excerpt, Optional taxonomy section, footer |
| A4 | PHP | Tests for all above |
| B1 | CSS | Neutral color scale, WP component CSS overrides |
| B2 | React | Header (brand bar + file links), Layout (tight spacing) |
| B3 | React | SettingsPanel (dividers), SiteDescription, FirstRunNotice |
| B4 | React | PostTypeSelector (⠿ grip, clean rows), ToolsSection (black buttons) |
| B5 | React | PostExcluder + TermExcluder (neutral chips, clean dropdown) |
| B6 | React | PreviewPanel (tab underline, source/rendered toggle, Copy), PreviewContent (skeleton loader, terminal black), StatsBar (stat cards) |
| B7 | — | Final build + test verification |
