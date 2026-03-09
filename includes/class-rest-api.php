<?php

namespace AgentSurge;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * REST API controller for AgentSurge endpoints.
 *
 * Registers all /wp-json/agentsurge/v1/* routes.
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

	/**
	 * Register all REST routes.
	 */
	public function register_routes(): void {
		// POST /preview
		register_rest_route(
			self::NAMESPACE,
			'/preview',
			array(
				'methods'             => \WP_REST_Server::CREATABLE,
				'callback'            => array( $this, 'handle_preview' ),
				'permission_callback' => array( $this, 'require_manage_options' ),
				'args'                => array(
					'settings' => array(
						'type'     => 'object',
						'required' => true,
					),
				),
			)
		);

		// GET /settings
		register_rest_route(
			self::NAMESPACE,
			'/settings',
			array(
				array(
					'methods'             => \WP_REST_Server::READABLE,
					'callback'            => array( $this, 'handle_get_settings' ),
					'permission_callback' => array( $this, 'require_manage_options' ),
				),
				array(
					'methods'             => \WP_REST_Server::CREATABLE,
					'callback'            => array( $this, 'handle_save_settings' ),
					'permission_callback' => array( $this, 'require_manage_options' ),
					'args'                => array(
						'settings' => array(
							'type'     => 'object',
							'required' => true,
						),
					),
				),
			)
		);

		// POST /cache/flush
		register_rest_route(
			self::NAMESPACE,
			'/cache/flush',
			array(
				'methods'             => \WP_REST_Server::CREATABLE,
				'callback'            => array( $this, 'handle_cache_flush' ),
				'permission_callback' => array( $this, 'require_manage_options' ),
			)
		);

		// GET /search/posts
		register_rest_route(
			self::NAMESPACE,
			'/search/posts',
			array(
				'methods'             => \WP_REST_Server::READABLE,
				'callback'            => array( $this, 'handle_search_posts' ),
				'permission_callback' => array( $this, 'require_manage_options' ),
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
			)
		);

		// GET /search/terms
		register_rest_route(
			self::NAMESPACE,
			'/search/terms',
			array(
				'methods'             => \WP_REST_Server::READABLE,
				'callback'            => array( $this, 'handle_search_terms' ),
				'permission_callback' => array( $this, 'require_manage_options' ),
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
			)
		);
	}

	/**
	 * Permission callback: require manage_options capability.
	 */
	public function require_manage_options(): bool {
		return current_user_can( 'manage_options' );
	}

	/**
	 * POST /preview
	 */
	public function handle_preview( \WP_REST_Request $request ): \WP_REST_Response {
		$raw      = $request->get_param( 'settings' );
		$settings = $this->sanitize_settings_input( (array) $raw );
		$result   = $this->generator->generate_preview( $settings );
		return new \WP_REST_Response( $result, 200 );
	}

	/**
	 * GET /settings
	 */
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

		// Resolve featured post IDs to display objects.
		$featured_posts_resolved = array();
		if ( ! empty( $settings['featured_posts'] ) ) {
			foreach ( $settings['featured_posts'] as $fp ) {
				$post_id = (int) ( $fp['id'] ?? 0 );
				if ( $post_id <= 0 ) {
					continue;
				}
				$post = get_post( $post_id );
				if ( $post ) {
					$featured_posts_resolved[] = array(
						'id'          => $post->ID,
						'title'       => get_the_title( $post ),
						'type'        => $post->post_type,
						'description' => $fp['description'] ?? '',
					);
				}
			}
		}

		$response = array(
			'settings'               => $settings,
			'is_first_run'           => $is_first_run,
			'excluded_posts'         => $excluded_posts,
			'excluded_terms'         => $excluded_terms,
			'featured_posts_resolved' => $featured_posts_resolved,
			'available_post_types'   => $available_post_types,
			'available_taxonomies'   => $available_taxonomies,
			'llms_url'               => home_url( '/llms.txt' ),
		);

		return new \WP_REST_Response( $response, 200 );
	}

	/**
	 * POST /settings
	 */
	public function handle_save_settings( \WP_REST_Request $request ): \WP_REST_Response {
		$raw       = $request->get_param( 'settings' );
		$sanitized = $this->sanitize_settings_input( (array) $raw );

		update_option( 'agentsurge_settings', $sanitized );

		return new \WP_REST_Response( array( 'saved' => true ), 200 );
	}

	/**
	 * POST /cache/flush
	 */
	public function handle_cache_flush( \WP_REST_Request $request ): \WP_REST_Response {
		$this->cache->invalidate_all();

		return new \WP_REST_Response( array( 'flushed' => true ), 200 );
	}

	/**
	 * GET /search/posts
	 */
	public function handle_search_posts( \WP_REST_Request $request ): \WP_REST_Response {
		$s         = $request->get_param( 's' );
		$post_type = $request->get_param( 'post_type' );

		$public_post_types = array_keys( get_post_types( array( 'public' => true ) ) );
		$post_types        = ( 'any' === $post_type )
			? $public_post_types
			: ( in_array( $post_type, $public_post_types, true ) ? array( $post_type ) : $public_post_types );

		$query = new \WP_Query(
			array(
				's'              => $s,
				'post_type'      => $post_types,
				'post_status'    => 'publish',
				'posts_per_page' => 20,
				'no_found_rows'  => true,
			)
		);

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
	 * GET /search/terms
	 */
	public function handle_search_terms( \WP_REST_Request $request ): \WP_REST_Response {
		$s        = $request->get_param( 's' );
		$taxonomy = $request->get_param( 'taxonomy' );

		$terms = get_terms(
			array(
				'taxonomy'   => $taxonomy,
				'search'     => $s,
				'number'     => 20,
				'hide_empty' => false,
			)
		);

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
	 *
	 * @param array $raw Raw settings array from request.
	 * @return array Sanitized settings.
	 */
	private function sanitize_settings_input( array $raw ): array {
		$sanitized = array();

		// site_description.
		if ( isset( $raw['site_description'] ) ) {
			$sanitized['site_description'] = sanitize_textarea_field( $raw['site_description'] );
		}

		// post_types: intersect with valid public post types.
		if ( isset( $raw['post_types'] ) && is_array( $raw['post_types'] ) ) {
			$valid_post_types          = array_keys( get_post_types( array( 'public' => true ) ) );
			$sanitized['post_types']   = array_values( array_intersect( $raw['post_types'], $valid_post_types ) );
		}

		// excluded_ids: absint each, filter zeros.
		if ( isset( $raw['excluded_ids'] ) && is_array( $raw['excluded_ids'] ) ) {
			$sanitized['excluded_ids'] = array_values(
				array_filter(
					array_map( 'absint', $raw['excluded_ids'] )
				)
			);
		}

		// excluded_terms: taxonomy => term_ids[].
		if ( isset( $raw['excluded_terms'] ) && is_array( $raw['excluded_terms'] ) ) {
			$sanitized['excluded_terms'] = array();
			foreach ( $raw['excluded_terms'] as $taxonomy => $term_ids ) {
				$taxonomy = sanitize_key( $taxonomy );
				if ( ! taxonomy_exists( $taxonomy ) ) {
					continue;
				}
				$sanitized['excluded_terms'][ $taxonomy ] = array_map( 'absint', (array) $term_ids );
			}
		}

		// featured_posts_label.
		if ( isset( $raw['featured_posts_label'] ) ) {
			$label = sanitize_text_field( $raw['featured_posts_label'] );
			$sanitized['featured_posts_label'] = ! empty( $label ) ? $label : 'Highlights';
		}

		// featured_posts: array of { id, description }.
		if ( isset( $raw['featured_posts'] ) && is_array( $raw['featured_posts'] ) ) {
			$sanitized['featured_posts'] = array();
			foreach ( $raw['featured_posts'] as $fp ) {
				if ( ! is_array( $fp ) ) {
					continue;
				}
				$post_id = absint( $fp['id'] ?? 0 );
				if ( $post_id <= 0 ) {
					continue;
				}
				$sanitized['featured_posts'][] = array(
					'id'          => $post_id,
					'description' => sanitize_text_field( $fp['description'] ?? '' ),
				);
			}
		}

		// max_posts_per_type: positive integer, clamped 1-500.
		if ( isset( $raw['max_posts_per_type'] ) ) {
			$sanitized['max_posts_per_type'] = min( 500, max( 1, absint( $raw['max_posts_per_type'] ) ) );
		}

		// custom_sections: array of { title, items: [{ title, url, description }] }.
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

		return $sanitized;
	}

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
}
