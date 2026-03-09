=== AgentSurge - LLMs.txt Generator ===
Contributors: agentsurge
Tags: llms.txt, ai, seo, llm, artificial intelligence
Requires at least: 6.0
Tested up to: 6.7
Requires PHP: 8.0
Stable tag: 1.0.0
License: GPLv2 or later
License URI: https://www.gnu.org/licenses/gpl-2.0.html

Auto-generate llms.txt & llms-full.txt for your WordPress site. Make your content AI-readable in one click.

== Description ==

**AgentSurge** automatically generates [llms.txt](https://llmstxt.org/) files for your WordPress site, making your content easily readable by AI models like ChatGPT, Claude, Gemini, and other large language models.

= What is llms.txt? =

`llms.txt` is an emerging standard (similar to `robots.txt`) that helps AI models understand your website's content in a structured, markdown-based format. As AI-powered search and assistants become mainstream, having a well-formatted `llms.txt` ensures your content is accurately represented.

= Key Features =

* **One-Click Setup** - Install, activate, done. Zero configuration required.
* **Auto-Generated** - Scans your posts, pages, and custom post types automatically.
* **Two Formats** - Generates both `llms.txt` (summary) and `llms-full.txt` (complete content).
* **Smart Caching** - Content is cached and automatically regenerated when you publish or update posts.
* **robots.txt Integration** - Automatically adds llms.txt references to your robots.txt.
* **Customizable** - Choose which post types to include, exclude specific posts, and customize your site description.
* **Lightweight** - No bloat. No external dependencies. Just works.

= How It Works =

1. Install and activate the plugin.
2. Visit `yoursite.com/llms.txt` - it's already there!
3. (Optional) Go to **Settings > AgentSurge** to customize.

= llms.txt Format Example =

    # My Website
    > A brief description of my site

    ## Posts
    - [My First Post](https://example.com/my-first-post): A short excerpt...
    - [Another Post](https://example.com/another-post): Another excerpt...

    ## Pages
    - [About](https://example.com/about): Learn more about us...
    - [Contact](https://example.com/contact): Get in touch...

== Installation ==

1. Upload the `agentsurge-wp` folder to the `/wp-content/plugins/` directory.
2. Activate the plugin through the 'Plugins' menu in WordPress.
3. That's it! Visit `yoursite.com/llms.txt` to see it in action.
4. (Optional) Configure settings at **Settings > AgentSurge**.

== Frequently Asked Questions ==

= Do I need to configure anything? =

No! The plugin works out of the box. Just install and activate. You can optionally customize settings at **Settings > AgentSurge**.

= What's the difference between llms.txt and llms-full.txt? =

* `llms.txt` contains a summary with titles, links, and excerpts.
* `llms-full.txt` contains the complete content of all your posts in markdown format.

= Will this slow down my site? =

No. The generated content is cached and only regenerated when you publish or update content. The files are served as plain text with minimal overhead.

= Does this work with custom post types? =

Yes! Go to **Settings > AgentSurge** and check the post types you want to include.

= Is llms.txt the same as robots.txt? =

No. `robots.txt` tells crawlers what they can/cannot access. `llms.txt` provides a structured, AI-friendly summary of your content. They work together - the plugin automatically adds a reference to your llms.txt in robots.txt.

= Does this work with WooCommerce? =

Yes, you can include WooCommerce products by enabling the "Products" post type in settings.

== Screenshots ==

1. Settings page with live preview
2. Example llms.txt output
3. robots.txt integration

== Changelog ==

= 1.0.0 =
* Initial release.
* Auto-generate llms.txt and llms-full.txt.
* Settings page with live preview.
* Smart caching with auto-invalidation.
* robots.txt integration.
* Support for all public post types.
* Post/page exclusion by ID.

== Upgrade Notice ==

= 1.0.0 =
Initial release. Install to make your WordPress site AI-readable!
