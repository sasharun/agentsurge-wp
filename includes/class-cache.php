<?php

namespace AgentSurge;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Cache management for generated llms.txt content.
 *
 * Uses WordPress Transients API for storage.
 * Invalidates on post save/update/delete/trash.
 */
class Cache {

	/**
	 * Cache expiration in seconds (24 hours).
	 */
	private const EXPIRATION = DAY_IN_SECONDS;

	/**
	 * Transient key prefix.
	 */
	private const PREFIX = 'agentsurge_';

	public function __construct() {
		$this->register_hooks();
	}

	/**
	 * Register cache invalidation hooks.
	 */
	private function register_hooks(): void {
		// Invalidate on content changes.
		add_action( 'save_post', array( $this, 'invalidate_all' ) );
		add_action( 'delete_post', array( $this, 'invalidate_all' ) );
		add_action( 'wp_trash_post', array( $this, 'invalidate_all' ) );
		add_action( 'untrash_post', array( $this, 'invalidate_all' ) );

		// Invalidate when settings change.
		add_action( 'update_option_agentsurge_settings', array( $this, 'invalidate_all' ) );
	}

	/**
	 * Get a cached value.
	 *
	 * @return string|false Cached content or false if not found.
	 */
	public function get( string $key ): string|false {
		return get_transient( self::PREFIX . $key );
	}

	/**
	 * Set a cached value.
	 */
	public function set( string $key, string $value ): void {
		set_transient( self::PREFIX . $key, $value, self::EXPIRATION );
	}

	/**
	 * Delete a specific cache entry.
	 */
	public function delete( string $key ): void {
		delete_transient( self::PREFIX . $key );
	}

	/**
	 * Invalidate all cached llms.txt data.
	 */
	public function invalidate_all(): void {
		$this->delete( 'llms_txt' );
		$this->delete( 'llms_full_txt' );
	}
}
