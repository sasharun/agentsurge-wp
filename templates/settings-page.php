<?php
/**
 * Settings page template.
 *
 * @package AgentSurge
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}
?>
<div class="wrap agentsurge-settings">
	<h1><?php esc_html_e( 'AgentSurge - LLMs.txt Generator', 'agentsurge-wp' ); ?></h1>

	<div class="agentsurge-header-card">
		<p>
			<?php
			printf(
				/* translators: 1: llms.txt URL, 2: llms-full.txt URL */
				wp_kses(
					__( 'Your files are live at: <a href="%1$s" target="_blank">llms.txt</a> | <a href="%2$s" target="_blank">llms-full.txt</a>', 'agentsurge-wp' ),
					array( 'a' => array( 'href' => array(), 'target' => array() ) )
				),
				esc_url( home_url( '/llms.txt' ) ),
				esc_url( home_url( '/llms-full.txt' ) )
			);
			?>
		</p>
	</div>

	<div class="agentsurge-layout">
		<div class="agentsurge-main">
			<form method="post" action="options.php">
				<?php
				settings_fields( 'agentsurge_settings_group' );
				do_settings_sections( 'agentsurge' );
				submit_button( __( 'Save Settings', 'agentsurge-wp' ) );
				?>
			</form>

			<hr />

			<h2><?php esc_html_e( 'Tools', 'agentsurge-wp' ); ?></h2>
			<p>
				<button type="button" id="agentsurge-flush-cache" class="button button-secondary">
					<?php esc_html_e( 'Regenerate LLMs.txt', 'agentsurge-wp' ); ?>
				</button>
				<span id="agentsurge-flush-status" class="agentsurge-status"></span>
			</p>
		</div>

		<div class="agentsurge-sidebar">
			<div class="agentsurge-preview-card">
				<h3>
					<?php esc_html_e( 'Preview', 'agentsurge-wp' ); ?>
					<span class="agentsurge-preview-tabs">
						<button type="button" class="button button-small agentsurge-tab active" data-type="summary">llms.txt</button>
						<button type="button" class="button button-small agentsurge-tab" data-type="full">llms-full.txt</button>
					</span>
				</h3>
				<pre id="agentsurge-preview" class="agentsurge-preview-content"><?php esc_html_e( 'Click a tab to load preview...', 'agentsurge-wp' ); ?></pre>
			</div>
		</div>
	</div>
</div>
