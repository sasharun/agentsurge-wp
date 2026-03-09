<?php

namespace AgentSurge;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Generates llms.txt and llms-full.txt content from WordPress data.
 *
 * llms.txt spec: https://llmstxt.org/
 *
 * Format:
 *   # {Site Title}
 *   > {Site Description}
 *   ## {Section}
 *   - [{Title}]({URL}): {Excerpt}
 */
class Generator {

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

	private Cache $cache;

	public function __construct( Cache $cache ) {
		$this->cache = $cache;
	}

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

	/**
	 * Get llms.txt content (summary version).
	 */
	public function get_llms_txt(): string {
		$cached = $this->cache->get( 'llms_txt' );
		if ( false !== $cached ) {
			return $cached;
		}

		$content = $this->generate_summary();
		$this->cache->set( 'llms_txt', $content );

		return $content;
	}

	/**
	 * Get llms-full.txt content (full version with body text).
	 */
	public function get_llms_full_txt(): string {
		$cached = $this->cache->get( 'llms_full_txt' );
		if ( false !== $cached ) {
			return $cached;
		}

		$content = $this->generate_full();
		$this->cache->set( 'llms_full_txt', $content );

		return $content;
	}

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

	/**
	 * Generate the standard header lines (title, description, separator).
	 *
	 * @param array $settings Plugin settings.
	 * @return string[] Lines to prepend to the output.
	 */
	private function generate_header_lines( array $settings ): array {
		$lines = array();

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

		return $lines;
	}

	/**
	 * Generate summary llms.txt.
	 */
	private function generate_summary( ?array $settings = null ): string {
		$settings = $settings ?? $this->get_settings();
		$lines    = $this->generate_header_lines( $settings );

		$post_types    = $this->get_enabled_post_types( $settings );
		$regular_pages = array();

		// Handle pages: split into Essential Pages and regular pages.
		if ( in_array( 'page', $post_types, true ) ) {
			$all_pages                         = $this->query_posts( 'page', $settings );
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

	/**
	 * Generate full llms-full.txt with complete content.
	 */
	private function generate_full( ?array $settings = null ): string {
		$settings = $settings ?? $this->get_settings();
		$lines    = $this->generate_header_lines( $settings );

		$post_types    = $this->get_enabled_post_types( $settings );
		$regular_pages = array();

		if ( in_array( 'page', $post_types, true ) ) {
			$all_pages                         = $this->query_posts( 'page', $settings );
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

	/**
	 * Query published posts for a given post type, respecting exclusion settings.
	 *
	 * @return \WP_Post[]
	 */
	private function query_posts( string $post_type, ?array $settings = null ): array {
		$settings = $settings ?? $this->get_settings();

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

		// Exclude specific post IDs.
		$excluded_ids = ! empty( $settings['excluded_ids'] ) ? array_map( 'intval', $settings['excluded_ids'] ) : array();
		if ( ! empty( $excluded_ids ) ) {
			$args['post__not_in'] = $excluded_ids;
		}

		// Exclude by taxonomy terms.
		if ( ! empty( $settings['excluded_terms'] ) ) {
			$tax_query = array();
			foreach ( $settings['excluded_terms'] as $taxonomy => $term_ids ) {
				if ( ! empty( $term_ids ) ) {
					$tax_query[] = array(
						'taxonomy' => $taxonomy,
						'field'    => 'term_id',
						'terms'    => array_map( 'intval', $term_ids ),
						'operator' => 'NOT IN',
					);
				}
			}
			if ( ! empty( $tax_query ) ) {
				$args['tax_query'] = $tax_query; // phpcs:ignore WordPress.DB.SlowDBQuery.slow_db_query_tax_query
			}
		}

		/**
		 * Filter the WP_Query args for llms.txt generation.
		 *
		 * @param array  $args      WP_Query arguments.
		 * @param string $post_type The post type being queried.
		 */
		$args = apply_filters( 'agentsurge_query_args', $args, $post_type );

		$query = new \WP_Query( $args );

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
	}

	/**
	 * Get a cleaned-up excerpt for a post.
	 */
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
		// Strip HTML.
		$content = wp_strip_all_tags( $content );
		// Decode entities.
		$content = html_entity_decode( $content, ENT_QUOTES, 'UTF-8' );
		// Normalize whitespace.
		$content = preg_replace( '/\s+/', ' ', trim( $content ) );

		// Find first sentence that is at least 40 characters long.
		// Use [^.!?] to stop at the first sentence boundary (non-greedy alternative).
		if ( preg_match( '/^([^.!?]{39,249}[.!?])(?:\s|$)/', $content, $m ) ) {
			return trim( $m[1] );
		}

		// 3. Fallback: first 30 words.
		return wp_trim_words( $content, 30, '…' );
	}

	/**
	 * Get cleaned-up full content for a post, converted to plain text / markdown.
	 */
	private function get_clean_content( \WP_Post $post ): string {
		$content = $post->post_content;

		// Process shortcodes.
		$content = do_shortcode( $content );

		// Remove Gutenberg block comments.
		$content = preg_replace( '/<!--\s*\/?wp:.*?-->/s', '', $content );

		// Convert common HTML to markdown-ish text.
		$content = $this->html_to_markdown( $content );

		// Clean up excessive whitespace.
		$content = preg_replace( '/\n{3,}/', "\n\n", $content );

		return trim( $content );
	}

	/**
	 * Basic HTML to Markdown conversion.
	 */
	private function html_to_markdown( string $html ): string {
		// Headings.
		$html = preg_replace( '/<h1[^>]*>(.*?)<\/h1>/i', "\n# $1\n", $html );
		$html = preg_replace( '/<h2[^>]*>(.*?)<\/h2>/i', "\n## $1\n", $html );
		$html = preg_replace( '/<h3[^>]*>(.*?)<\/h3>/i', "\n### $1\n", $html );
		$html = preg_replace( '/<h4[^>]*>(.*?)<\/h4>/i', "\n#### $1\n", $html );
		$html = preg_replace( '/<h5[^>]*>(.*?)<\/h5>/i', "\n##### $1\n", $html );
		$html = preg_replace( '/<h6[^>]*>(.*?)<\/h6>/i', "\n###### $1\n", $html );

		// Bold & italic.
		$html = preg_replace( '/<strong[^>]*>(.*?)<\/strong>/i', '**$1**', $html );
		$html = preg_replace( '/<b[^>]*>(.*?)<\/b>/i', '**$1**', $html );
		$html = preg_replace( '/<em[^>]*>(.*?)<\/em>/i', '*$1*', $html );
		$html = preg_replace( '/<i[^>]*>(.*?)<\/i>/i', '*$1*', $html );

		// Links.
		$html = preg_replace( '/<a[^>]+href=["\']([^"\']+)["\'][^>]*>(.*?)<\/a>/i', '[$2]($1)', $html );

		// List items.
		$html = preg_replace( '/<li[^>]*>(.*?)<\/li>/i', "- $1\n", $html );

		// Line breaks and paragraphs.
		$html = preg_replace( '/<br\s*\/?>/i', "\n", $html );
		$html = preg_replace( '/<\/p>/i', "\n\n", $html );
		$html = preg_replace( '/<p[^>]*>/i', '', $html );

		// Images - keep alt text.
		$html = preg_replace( '/<img[^>]+alt=["\']([^"\']*)["\'][^>]*>/i', '[$1]', $html );

		// Strip all remaining tags.
		$html = wp_strip_all_tags( $html );

		// Decode HTML entities.
		$html = html_entity_decode( $html, ENT_QUOTES, 'UTF-8' );

		return $html;
	}

	/**
	 * Get the list of enabled post types from settings.
	 *
	 * @return string[]
	 */
	private function get_enabled_post_types( ?array $settings = null ): array {
		$settings   = $settings ?? $this->get_settings();
		$post_types = $settings['post_types'] ?? array( 'post', 'page' );

		return array_filter( $post_types, 'post_type_exists' );
	}

	/**
	 * Generate a preview using the provided settings, without touching the cache.
	 *
	 * @param array  $settings Plugin settings to use for generation.
	 * @param string $type     'summary' or 'full'.
	 * @return array{content: string, stats: array{post_count: int, estimated_tokens: int, file_size_bytes: int}}
	 */
	public function generate_preview( array $settings, string $type = 'summary' ): array {
		$content = ( 'full' === $type )
			? $this->generate_full( $settings )
			: $this->generate_summary( $settings );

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

	/**
	 * Get plugin settings.
	 *
	 * @return array<string, mixed>
	 */
	private function get_settings(): array {
		$defaults = array(
			'site_description' => get_bloginfo( 'description' ),
			'post_types'       => array( 'post', 'page' ),
			'excluded_ids'     => array(),
			'excluded_terms'   => array(),
		);

		$settings = get_option( 'agentsurge_settings', $defaults );

		return wp_parse_args( $settings, $defaults );
	}
}
