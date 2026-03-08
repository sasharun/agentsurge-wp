import apiFetch from '@wordpress/api-fetch';

const config = window.agentsurgeData || {};

apiFetch.use( apiFetch.createNonceMiddleware( config.nonce ) );

const BASE = config.restUrl || '/wp-json/agentsurge/v1/';

export function fetchSettings() {
    return apiFetch( { url: BASE + 'settings' } );
}

export function saveSettings( settings ) {
    return apiFetch( {
        url: BASE + 'settings',
        method: 'POST',
        data: { settings },
    } );
}

export function fetchPreview( settings, type = 'summary' ) {
    return apiFetch( {
        url: BASE + 'preview',
        method: 'POST',
        data: { settings, type },
    } );
}

export function flushCache() {
    return apiFetch( {
        url: BASE + 'cache/flush',
        method: 'POST',
    } );
}

export function searchPosts( s, postType = 'any' ) {
    const params = new URLSearchParams( { s, post_type: postType } );
    return apiFetch( { url: BASE + 'search/posts?' + params } );
}

export function searchTerms( s, taxonomy = 'category' ) {
    const params = new URLSearchParams( { s, taxonomy } );
    return apiFetch( { url: BASE + 'search/terms?' + params } );
}
