<?php
/**
 * Tests for the Generator class.
 *
 * @package AgentSurge
 */

use AgentSurge\Cache;
use AgentSurge\Generator;

class GeneratorTest extends WP_UnitTestCase {

	private Generator $generator;
	private Cache $cache;

	public function set_up(): void {
		parent::set_up();

		$this->cache     = new Cache();
		$this->generator = new Generator( $this->cache );

		// Set default plugin settings.
		update_option( 'agentsurge_settings', array(
			'site_description' => 'A test site for AgentSurge',
			'post_types'       => array( 'post', 'page' ),
			'excluded_ids'     => array(),
			'excluded_terms'   => array(),
		) );
	}

	public function tear_down(): void {
		delete_option( 'agentsurge_settings' );
		$this->cache->invalidate_all();
		parent::tear_down();
	}

	public function test_llms_txt_contains_site_title(): void {
		$output = $this->generator->get_llms_txt();
		$this->assertStringContainsString( '# ' . get_bloginfo( 'name' ), $output );
	}

	public function test_llms_txt_contains_site_description(): void {
		$output = $this->generator->get_llms_txt();
		$this->assertStringContainsString( '> A test site for AgentSurge', $output );
	}

	public function test_llms_txt_includes_published_posts(): void {
		$post_id = self::factory()->post->create( array(
			'post_title'  => 'Hello LLMs Test',
			'post_status' => 'publish',
		) );

		$this->cache->invalidate_all();
		$output = $this->generator->get_llms_txt();

		$this->assertStringContainsString( 'Hello LLMs Test', $output );
	}

	public function test_llms_txt_excludes_draft_posts(): void {
		self::factory()->post->create( array(
			'post_title'  => 'Draft Post Should Not Appear',
			'post_status' => 'draft',
		) );

		$this->cache->invalidate_all();
		$output = $this->generator->get_llms_txt();

		$this->assertStringNotContainsString( 'Draft Post Should Not Appear', $output );
	}

	public function test_llms_txt_excludes_by_id(): void {
		$post_id = self::factory()->post->create( array(
			'post_title'  => 'Excluded Post',
			'post_status' => 'publish',
		) );

		update_option( 'agentsurge_settings', array(
			'site_description' => 'Test',
			'post_types'       => array( 'post', 'page' ),
			'excluded_ids'     => array( $post_id ),
			'excluded_terms'   => array(),
		) );

		$this->cache->invalidate_all();
		$output = $this->generator->get_llms_txt();

		$this->assertStringNotContainsString( 'Excluded Post', $output );
	}

	public function test_llms_full_txt_contains_post_content(): void {
		self::factory()->post->create( array(
			'post_title'   => 'Full Content Post',
			'post_content' => 'This is the full body content for testing.',
			'post_status'  => 'publish',
		) );

		$this->cache->invalidate_all();
		$output = $this->generator->get_llms_full_txt();

		$this->assertStringContainsString( 'Full Content Post', $output );
		$this->assertStringContainsString( 'This is the full body content for testing.', $output );
	}

	public function test_output_is_cached(): void {
		self::factory()->post->create( array(
			'post_title'  => 'Cached Post',
			'post_status' => 'publish',
		) );

		$this->cache->invalidate_all();

		// First call generates and caches.
		$first = $this->generator->get_llms_txt();

		// Second call should return cached.
		$second = $this->generator->get_llms_txt();

		$this->assertSame( $first, $second );
	}
}
