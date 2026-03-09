<?php
/**
 * PHPUnit bootstrap file for AgentSurge tests.
 *
 * @package AgentSurge
 */

// Load Composer autoloader if available.
$autoloader = dirname( __DIR__, 2 ) . '/vendor/autoload.php';
if ( file_exists( $autoloader ) ) {
	require_once $autoloader;
}

// Locate the WordPress test library.
$wp_tests_dir = getenv( 'WP_TESTS_DIR' ) ?: '/tmp/wordpress-tests-lib';

if ( ! file_exists( $wp_tests_dir . '/includes/functions.php' ) ) {
	echo "Could not find WordPress test library at {$wp_tests_dir}.\n";
	echo "Set WP_TESTS_DIR environment variable to point to your WP test library.\n";
	exit( 1 );
}

// Load WordPress test functions.
require_once $wp_tests_dir . '/includes/functions.php';

/**
 * Load our plugin during tests.
 */
tests_add_filter( 'muplugins_loaded', function () {
	require dirname( __DIR__, 2 ) . '/agentsurge-wp.php';
} );

// Start WordPress test environment.
require $wp_tests_dir . '/includes/bootstrap.php';
