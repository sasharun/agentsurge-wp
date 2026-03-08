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
		add_action( 'admin_enqueue_scripts', array( $this, 'enqueue_assets' ) );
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
	 * Enqueue admin assets.
	 */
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

	/**
	 * Render the settings page.
	 */
	public function render_page(): void {
		if ( ! current_user_can( 'manage_options' ) ) {
			return;
		}

		require AGENTSURGE_PLUGIN_DIR . 'templates/settings-page.php';
	}
}
