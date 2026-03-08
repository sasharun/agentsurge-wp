<?php

namespace AgentSurge;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Plugin settings page under Settings > AgentSurge.
 */
class Settings {

	private const OPTION_KEY = 'agentsurge_settings';
	private const PAGE_SLUG  = 'agentsurge';

	private Cache $cache;

	public function __construct( Cache $cache ) {
		$this->cache = $cache;
		$this->register_hooks();
	}

	/**
	 * Register hooks.
	 */
	private function register_hooks(): void {
		add_action( 'admin_menu', array( $this, 'add_menu_page' ) );
		add_action( 'admin_init', array( $this, 'register_settings' ) );
		add_action( 'admin_enqueue_scripts', array( $this, 'enqueue_assets' ) );
		add_action( 'wp_ajax_agentsurge_flush_cache', array( $this, 'ajax_flush_cache' ) );
		add_action( 'wp_ajax_agentsurge_preview', array( $this, 'ajax_preview' ) );
	}

	/**
	 * Add settings page to the WordPress admin menu.
	 */
	public function add_menu_page(): void {
		add_options_page(
			__( 'AgentSurge - LLMs.txt', 'agentsurge-wp' ),
			__( 'AgentSurge', 'agentsurge-wp' ),
			'manage_options',
			self::PAGE_SLUG,
			array( $this, 'render_page' )
		);
	}

	/**
	 * Register settings, sections and fields.
	 */
	public function register_settings(): void {
		register_setting(
			'agentsurge_settings_group',
			self::OPTION_KEY,
			array(
				'type'              => 'array',
				'sanitize_callback' => array( $this, 'sanitize_settings' ),
			)
		);

		// General section.
		add_settings_section(
			'agentsurge_general',
			__( 'General Settings', 'agentsurge-wp' ),
			'__return_null',
			self::PAGE_SLUG
		);

		add_settings_field(
			'site_description',
			__( 'Site Description', 'agentsurge-wp' ),
			array( $this, 'render_field_description' ),
			self::PAGE_SLUG,
			'agentsurge_general'
		);

		add_settings_field(
			'post_types',
			__( 'Include Post Types', 'agentsurge-wp' ),
			array( $this, 'render_field_post_types' ),
			self::PAGE_SLUG,
			'agentsurge_general'
		);

		add_settings_field(
			'excluded_ids',
			__( 'Exclude Posts/Pages', 'agentsurge-wp' ),
			array( $this, 'render_field_excluded_ids' ),
			self::PAGE_SLUG,
			'agentsurge_general'
		);
	}

	/**
	 * Enqueue admin assets.
	 */
	public function enqueue_assets( string $hook ): void {
		if ( 'settings_page_agentsurge' !== $hook ) {
			return;
		}

		wp_enqueue_style(
			'agentsurge-admin',
			AGENTSURGE_PLUGIN_URL . 'assets/admin.css',
			array(),
			AGENTSURGE_VERSION
		);

		wp_enqueue_script(
			'agentsurge-admin',
			AGENTSURGE_PLUGIN_URL . 'assets/admin.js',
			array( 'jquery' ),
			AGENTSURGE_VERSION,
			true
		);

		wp_localize_script( 'agentsurge-admin', 'agentsurgeAdmin', array(
			'ajaxUrl' => admin_url( 'admin-ajax.php' ),
			'nonce'   => wp_create_nonce( 'agentsurge_admin' ),
			'i18n'    => array(
				'flushing'    => __( 'Regenerating...', 'agentsurge-wp' ),
				'flushed'     => __( 'Cache cleared! LLMs.txt regenerated.', 'agentsurge-wp' ),
				'loading'     => __( 'Loading preview...', 'agentsurge-wp' ),
				'error'       => __( 'An error occurred. Please try again.', 'agentsurge-wp' ),
			),
		) );
	}

	/**
	 * Render the settings page.
	 */
	public function render_page(): void {
		if ( ! current_user_can( 'manage_options' ) ) {
			return;
		}

		require AGENTSURGE_PLUGIN_DIR . 'templates/settings-page.php';
	}

	/**
	 * Render the site description field.
	 */
	public function render_field_description(): void {
		$settings = get_option( self::OPTION_KEY, array() );
		$value    = $settings['site_description'] ?? get_bloginfo( 'description' );
		?>
		<textarea
			name="<?php echo esc_attr( self::OPTION_KEY ); ?>[site_description]"
			id="agentsurge-site-description"
			class="large-text"
			rows="3"
			placeholder="<?php esc_attr_e( 'A brief description of your site for AI models...', 'agentsurge-wp' ); ?>"
		><?php echo esc_textarea( $value ); ?></textarea>
		<p class="description">
			<?php esc_html_e( 'This appears as the blockquote under your site title in llms.txt.', 'agentsurge-wp' ); ?>
		</p>
		<?php
	}

	/**
	 * Render the post types checkboxes field.
	 */
	public function render_field_post_types(): void {
		$settings       = get_option( self::OPTION_KEY, array() );
		$enabled_types  = $settings['post_types'] ?? array( 'post', 'page' );
		$all_post_types = get_post_types( array( 'public' => true ), 'objects' );

		foreach ( $all_post_types as $post_type ) {
			if ( 'attachment' === $post_type->name ) {
				continue;
			}
			$checked = in_array( $post_type->name, $enabled_types, true );
			?>
			<label style="display: block; margin-bottom: 6px;">
				<input
					type="checkbox"
					name="<?php echo esc_attr( self::OPTION_KEY ); ?>[post_types][]"
					value="<?php echo esc_attr( $post_type->name ); ?>"
					<?php checked( $checked ); ?>
				/>
				<?php echo esc_html( $post_type->labels->name ); ?>
				<code>(<?php echo esc_html( $post_type->name ); ?>)</code>
			</label>
			<?php
		}
	}

	/**
	 * Render the excluded IDs field.
	 */
	public function render_field_excluded_ids(): void {
		$settings     = get_option( self::OPTION_KEY, array() );
		$excluded_ids = $settings['excluded_ids'] ?? array();
		$value        = implode( ', ', $excluded_ids );
		?>
		<input
			type="text"
			name="<?php echo esc_attr( self::OPTION_KEY ); ?>[excluded_ids]"
			id="agentsurge-excluded-ids"
			class="regular-text"
			value="<?php echo esc_attr( $value ); ?>"
			placeholder="<?php esc_attr_e( 'e.g. 42, 105, 230', 'agentsurge-wp' ); ?>"
		/>
		<p class="description">
			<?php esc_html_e( 'Comma-separated post/page IDs to exclude from llms.txt.', 'agentsurge-wp' ); ?>
		</p>
		<?php
	}

	/**
	 * Sanitize settings before saving.
	 *
	 * @param array<string, mixed> $input Raw input.
	 * @return array<string, mixed>
	 */
	public function sanitize_settings( array $input ): array {
		$sanitized = array();

		$sanitized['site_description'] = sanitize_textarea_field( $input['site_description'] ?? '' );

		// Post types - only allow valid public post types.
		$valid_types              = array_keys( get_post_types( array( 'public' => true ) ) );
		$sanitized['post_types'] = array();
		if ( ! empty( $input['post_types'] ) && is_array( $input['post_types'] ) ) {
			$sanitized['post_types'] = array_intersect( $input['post_types'], $valid_types );
		}

		// Excluded IDs.
		$sanitized['excluded_ids'] = array();
		if ( ! empty( $input['excluded_ids'] ) ) {
			$ids                       = is_array( $input['excluded_ids'] )
				? $input['excluded_ids']
				: explode( ',', $input['excluded_ids'] );
			$sanitized['excluded_ids'] = array_filter( array_map( 'absint', $ids ) );
		}

		// Excluded terms (preserve existing if not in this submission).
		$old_settings                = get_option( self::OPTION_KEY, array() );
		$sanitized['excluded_terms'] = $input['excluded_terms'] ?? ( $old_settings['excluded_terms'] ?? array() );

		return $sanitized;
	}

	/**
	 * AJAX handler: flush cache and regenerate.
	 */
	public function ajax_flush_cache(): void {
		check_ajax_referer( 'agentsurge_admin', 'nonce' );

		if ( ! current_user_can( 'manage_options' ) ) {
			wp_send_json_error( __( 'Permission denied.', 'agentsurge-wp' ), 403 );
		}

		$this->cache->invalidate_all();

		wp_send_json_success( array(
			'message' => __( 'Cache flushed successfully.', 'agentsurge-wp' ),
		) );
	}

	/**
	 * AJAX handler: preview llms.txt content.
	 */
	public function ajax_preview(): void {
		check_ajax_referer( 'agentsurge_admin', 'nonce' );

		if ( ! current_user_can( 'manage_options' ) ) {
			wp_send_json_error( __( 'Permission denied.', 'agentsurge-wp' ), 403 );
		}

		$type = sanitize_text_field( wp_unslash( $_POST['type'] ?? 'summary' ) );

		$plugin    = Plugin::get_instance();
		$generator = $plugin->generator();

		// Force regenerate by clearing cache first.
		$this->cache->invalidate_all();

		$content = ( 'full' === $type )
			? $generator->get_llms_full_txt()
			: $generator->get_llms_txt();

		wp_send_json_success( array( 'content' => $content ) );
	}
}
