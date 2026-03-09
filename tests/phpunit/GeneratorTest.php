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

	public function test_smart_description_returns_tagline(): void {
		update_option( 'blogdescription', 'The best site ever.' );

		$result = $this->generator->get_smart_description();

		$this->assertSame( 'The best site ever.', $result );

		// Cleanup.
		update_option( 'blogdescription', '' );
	}

	public function test_smart_description_falls_back_to_site_name(): void {
		update_option( 'blogdescription', '' );

		$result = $this->generator->get_smart_description();

		// Should at minimum contain the site name.
		$this->assertStringContainsString( get_bloginfo( 'name' ), $result );
	}

	public function test_smart_description_uses_about_page(): void {
		update_option( 'blogdescription', '' );

		self::factory()->post->create( array(
			'post_type'    => 'page',
			'post_name'    => 'about',
			'post_title'   => 'About Us',
			'post_content' => 'We build great WordPress plugins for developers and designers.',
			'post_status'  => 'publish',
		) );

		$result = $this->generator->get_smart_description();

		$this->assertStringContainsString( 'We build great WordPress plugins', $result );

		// Cleanup.
		update_option( 'blogdescription', '' );
	}

	public function test_essential_page_appears_in_essential_section(): void {
		self::factory()->post->create( array(
			'post_type'   => 'page',
			'post_name'   => 'about',
			'post_title'  => 'About Us',
			'post_status' => 'publish',
		) );

		$this->cache->invalidate_all();
		$output = $this->generator->get_llms_txt();

		$this->assertStringContainsString( '## Essential Pages', $output );
		$this->assertStringContainsString( 'About Us', $output );
		// Essential Pages section must appear before the regular Pages section.
		$pos_essential = strpos( $output, '## Essential Pages' );
		$pos_pages     = strpos( $output, "\n## Pages\n" );
		if ( false !== $pos_pages ) {
			$this->assertLessThan( $pos_pages, $pos_essential );
		}
	}

	public function test_non_essential_page_not_in_essential_section(): void {
		self::factory()->post->create( array(
			'post_type'   => 'page',
			'post_name'   => 'sample-page',
			'post_title'  => 'Sample Page',
			'post_status' => 'publish',
		) );

		$this->cache->invalidate_all();
		$output = $this->generator->get_llms_txt();

		// Should not put "Sample Page" under Essential Pages.
		$essential_section = '';
		if ( preg_match( '/## Essential Pages\n(.*?)(?=\n##|\z)/s', $output, $m ) ) {
			$essential_section = $m[1];
		}
		$this->assertStringNotContainsString( 'Sample Page', $essential_section );
	}

	public function test_excerpt_uses_manual_excerpt_when_set(): void {
		self::factory()->post->create( array(
			'post_title'   => 'My Post',
			'post_excerpt' => 'This is the hand-written summary.',
			'post_content' => 'Long body text that should not appear.',
			'post_status'  => 'publish',
		) );

		$this->cache->invalidate_all();
		$output = $this->generator->get_llms_txt();

		$this->assertStringContainsString( 'This is the hand-written summary.', $output );
		$this->assertStringNotContainsString( 'Long body text', $output );
	}

	public function test_excerpt_extracts_first_sentence(): void {
		self::factory()->post->create( array(
			'post_title'   => 'Sentence Test Post',
			'post_excerpt' => '',
			'post_content' => 'This is the first complete sentence with enough characters here. This is a second sentence. More text follows.',
			'post_status'  => 'publish',
		) );

		$this->cache->invalidate_all();
		$output = $this->generator->get_llms_txt();

		$this->assertStringContainsString( 'This is the first complete sentence with enough characters here.', $output );
		// Second sentence should NOT appear in the summary excerpt.
		$this->assertStringNotContainsString( 'This is a second sentence.', $output );
	}

	public function test_output_contains_agentsurge_footer(): void {
		$output = $this->generator->get_llms_txt();
		$this->assertStringContainsString( 'Generated by [AgentSurge]', $output );
	}
}
