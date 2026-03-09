<?php
/**
 * Uninstall script for AgentSurge.
 *
 * Fires when the plugin is deleted via the WordPress admin.
 * Cleans up all plugin data from the database.
 *
 * @package AgentSurge
 */

if ( ! defined( 'WP_UNINSTALL_PLUGIN' ) ) {
	exit;
}

// Remove plugin options.
delete_option( 'agentsurge_settings' );

// Remove transients.
delete_transient( 'agentsurge_llms_txt' );
delete_transient( 'agentsurge_llms_full_txt' );

// Flush rewrite rules to remove our custom rules.
flush_rewrite_rules();
