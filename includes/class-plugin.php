<?php

namespace AgentSurge;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Main plugin class. Bootstraps all components.
 */
final class Plugin {

	/**
	 * Singleton instance.
	 */
	private static ?Plugin $instance = null;

	/**
	 * Plugin components.
	 */
	private Generator $generator;
	private Rewrite   $rewrite;
	private Settings  $settings;
	private Cache     $cache;
	private Rest_API  $rest_api;

	/**
	 * Get the singleton instance.
	 */
	public static function get_instance(): self {
		if ( null === self::$instance ) {
			self::$instance = new self();
		}
		return self::$instance;
	}

	/**
	 * Constructor. Wires up all components.
	 */
	private function __construct() {
		$this->cache     = new Cache();
		$this->generator = new Generator( $this->cache );
		$this->rewrite   = new Rewrite( $this->generator, $this->cache );
		$this->settings  = new Settings( $this->cache );
		$this->rest_api  = new Rest_API( $this->generator, $this->cache );

		$this->register_hooks();
	}

	/**
	 * Register global hooks.
	 */
	private function register_hooks(): void {
		add_action( 'init', array( $this, 'load_textdomain' ) );
		add_filter( 'plugin_action_links_' . AGENTSURGE_PLUGIN_BASENAME, array( $this, 'add_action_links' ) );
	}

	/**
	 * Load plugin text domain for translations.
	 */
	public function load_textdomain(): void {
		load_plugin_textdomain( 'agentsurge-wp', false, dirname( AGENTSURGE_PLUGIN_BASENAME ) . '/languages' );
	}

	/**
	 * Add "Settings" link to plugins list page.
	 *
	 * @param array<string> $links Existing action links.
	 * @return array<string>
	 */
	public function add_action_links( array $links ): array {
		$settings_link = sprintf(
			'<a href="%s">%s</a>',
			esc_url( admin_url( 'options-general.php?page=agentsurge' ) ),
			esc_html__( 'Settings', 'agentsurge-wp' )
		);
		array_unshift( $links, $settings_link );
		return $links;
	}

	/**
	 * Get a component instance.
	 */
	public function generator(): Generator {
		return $this->generator;
	}

	public function cache(): Cache {
		return $this->cache;
	}
}
