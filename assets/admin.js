/**
 * AgentSurge Admin JavaScript
 */
(function ($) {
	'use strict';

	$(function () {
		var $preview = $('#agentsurge-preview');
		var $status  = $('#agentsurge-flush-status');
		var config   = window.agentsurgeAdmin || {};

		// Tab switching & preview loading.
		$('.agentsurge-tab').on('click', function () {
			var $btn = $(this);
			var type = $btn.data('type');

			$('.agentsurge-tab').removeClass('active');
			$btn.addClass('active');

			loadPreview(type);
		});

		// Flush cache button.
		$('#agentsurge-flush-cache').on('click', function () {
			var $btn = $(this);
			$btn.prop('disabled', true);
			$status.text(config.i18n.flushing).removeClass('success error');

			$.post(config.ajaxUrl, {
				action: 'agentsurge_flush_cache',
				nonce:  config.nonce
			})
			.done(function () {
				$status.text(config.i18n.flushed).addClass('success');

				// Reload preview for active tab.
				var activeType = $('.agentsurge-tab.active').data('type') || 'summary';
				loadPreview(activeType);
			})
			.fail(function () {
				$status.text(config.i18n.error).addClass('error');
			})
			.always(function () {
				$btn.prop('disabled', false);
			});
		});

		// Load preview on page load.
		loadPreview('summary');

		/**
		 * Load preview content via AJAX.
		 *
		 * @param {string} type - 'summary' or 'full'
		 */
		function loadPreview(type) {
			$preview.text(config.i18n.loading);

			$.post(config.ajaxUrl, {
				action: 'agentsurge_preview',
				nonce:  config.nonce,
				type:   type
			})
			.done(function (response) {
				if (response.success && response.data.content) {
					$preview.text(response.data.content);
				} else {
					$preview.text(config.i18n.error);
				}
			})
			.fail(function () {
				$preview.text(config.i18n.error);
			});
		}
	});
})(jQuery);
