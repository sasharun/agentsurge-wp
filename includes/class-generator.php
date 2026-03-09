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
	 * Generate summary llms.txt.
	 */
	private function generate_summary( ?array $settings = null ): string {
		$settings = $settings ?? $this->get_settings();
		$lines    = array();

		// Header.
		$lines[] = '# ' . get_bloginfo( 'name' );
		$lines[] = '';

		$description = ! empty( $settings['site_description'] )
			? $settings['site_description']
			: get_bloginfo( 'description' );

		if ( ! empty( $description ) ) {
			$lines[] = '> ' . $description;
			$lines[] = '';
		}

		// Group posts by post type.
		$post_types = $this->get_enabled_post_types( $settings );

		foreach ( $post_types as $post_type ) {
			$posts = $this->query_posts( $post_type, $settings );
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

				if ( ! empty( $excerpt ) ) {
					$lines[] = sprintf( '- [%s](%s): %s', $title, $url, $excerpt );
				} else {
					$lines[] = sprintf( '- [%s](%s)', $title, $url );
				}
			}

			$lines[] = '';
		}

		return implode( "\n", $lines );
	}

	/**
	 * Generate full llms-full.txt with complete content.
	 */
	private function generate_full( ?array $settings = null ): string {
		$settings = $settings ?? $this->get_settings();
		$lines    = array();

		// Header.
		$lines[] = '# ' . get_bloginfo( 'name' );
		$lines[] = '';

		$description = ! empty( $settings['site_description'] )
			? $settings['site_description']
			: get_bloginfo( 'description' );

		if ( ! empty( $description ) ) {
			$lines[] = '> ' . $description;
			$lines[] = '';
		}

		// Group posts by post type.
		$post_types = $this->get_enabled_post_types( $settings );

		foreach ( $post_types as $post_type ) {
			$posts = $this->query_posts( $post_type, $settings );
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

		return implode( "\n", $lines );
	}

	/**
	 * Query published posts for a given post type, respecting exclusion settings.
	 *
	 * @return \WP_Post[]
	 */
	private function query_posts( string $post_type, ?array $settings = null ): array {
		$settings = $settings ?? $this->get_settings();

		$args = array(
			'post_type'      => $post_type,
			'post_status'    => 'publish',
			'posts_per_page' => apply_filters( 'agentsurge_posts_per_type', 500, $post_type ),
			'orderby'        => 'date',
			'order'          => 'DESC',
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

		return $query->posts;
	}

	/**
	 * Get a cleaned-up excerpt for a post.
	 */
	private function get_clean_excerpt( \WP_Post $post ): string {
		$excerpt = $post->post_excerpt;

		if ( empty( $excerpt ) ) {
			$excerpt = wp_trim_words( wp_strip_all_tags( $post->post_content ), 30, '...' );
		}

		// Remove line breaks.
		$excerpt = preg_replace( '/\s+/', ' ', $excerpt );

		return trim( $excerpt );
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
