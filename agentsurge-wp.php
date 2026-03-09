<?php
/**
 * Plugin Name:       AgentSurge - LLMs.txt Generator
 * Plugin URI:        https://agentsurge.com/wordpress-plugin
 * Description:       Auto-generate llms.txt & llms-full.txt for your WordPress site. Make your content AI-readable in one click.
 * Version:           1.0.0
 * Requires at least: 6.0
 * Requires PHP:      8.0
 * Author:            AgentSurge
 * Author URI:        https://agentsurge.com
 * License:           GPL v2 or later
 * License URI:       https://www.gnu.org/licenses/gpl-2.0.html
 * Text Domain:       agentsurge-wp
 * Domain Path:       /languages
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Plugin constants.
 */
define( 'AGENTSURGE_VERSION', '1.0.0' );
define( 'AGENTSURGE_PLUGIN_FILE', __FILE__ );
define( 'AGENTSURGE_PLUGIN_DIR', plugin_dir_path( __FILE__ ) );
define( 'AGENTSURGE_PLUGIN_URL', plugin_dir_url( __FILE__ ) );
define( 'AGENTSURGE_PLUGIN_BASENAME', plugin_basename( __FILE__ ) );

/**
 * Autoload plugin classes.
 */
spl_autoload_register( function ( string $class_name ) {
	$prefix    = 'AgentSurge\\';
	$base_dir  = AGENTSURGE_PLUGIN_DIR . 'includes/';

	if ( strpos( $class_name, $prefix ) !== 0 ) {
		return;
	}

	$relative_class = substr( $class_name, strlen( $prefix ) );
	$file           = $base_dir . 'class-' . strtolower( str_replace( '_', '-', $relative_class ) ) . '.php';

	if ( file_exists( $file ) ) {
		require_once $file;
	}
} );

/**
 * Plugin activation.
 */
function agentsurge_activate(): void {
	// Set default options.
	$defaults = array(
		'site_description' => get_bloginfo( 'description' ),
		'post_types'       => array( 'post', 'page' ),
		'excluded_ids'     => array(),
		'excluded_terms'   => array(),
	);

	if ( ! get_option( 'agentsurge_settings' ) ) {
		add_option( 'agentsurge_settings', $defaults );
	}

	// Register rewrite rules and flush.
	\AgentSurge\Rewrite::add_rules();
	flush_rewrite_rules();
}
register_activation_hook( __FILE__, 'agentsurge_activate' );

/**
 * Plugin deactivation.
 */
function agentsurge_deactivate(): void {
	flush_rewrite_rules();
}
register_deactivation_hook( __FILE__, 'agentsurge_deactivate' );

/**
 * Initialize the plugin.
 */
function agentsurge_init(): void {
	\AgentSurge\Plugin::get_instance();
}
add_action( 'plugins_loaded', 'agentsurge_init' );
