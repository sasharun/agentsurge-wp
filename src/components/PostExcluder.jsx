import { TextControl } from '@wordpress/components';
import { __ } from '@wordpress/i18n';
import { useState } from '@wordpress/element';
import { useSettings } from '../hooks/useSettings';
import { useSearch } from '../hooks/useSearch';

export default function PostExcluder() {
    const { settings, meta, updateSettings, updateMeta } = useSettings();
    const { results, loading, search, clear } = useSearch( 'posts' );
    const [ query, setQuery ] = useState( '' );

    // Currently excluded posts with titles.
    const excludedPosts = meta.excluded_posts || [];

    function handleSelect( post ) {
        const current = settings.excluded_ids || [];
        if ( ! current.includes( post.id ) ) {
            updateSettings( { excluded_ids: [ ...current, post.id ] } );
            updateMeta( {
                excluded_posts: [
                    ...excludedPosts,
                    { id: post.id, title: post.title, type: post.type },
                ],
            } );
        }
        setQuery( '' );
        clear();
    }

    function handleRemove( id ) {
        const current = settings.excluded_ids || [];
        updateSettings( { excluded_ids: current.filter( ( i ) => i !== id ) } );
        updateMeta( {
            excluded_posts: excludedPosts.filter( ( p ) => p.id !== id ),
        } );
    }

    function handleInputChange( value ) {
        setQuery( value );
        search( value );
    }

    return (
        <div className="as-mb-6">
            <label className="as-block as-text-sm as-font-semibold as-text-wp-gray-700 as-mb-2">
                { __( 'Exclude Posts/Pages', 'agentsurge-wp' ) }
            </label>

            { /* Selected chips */ }
            { excludedPosts.length > 0 && (
                <div className="as-flex as-flex-wrap as-gap-2 as-mb-3">
                    { excludedPosts.map( ( post ) => (
                        <span
                            key={ post.id }
                            className="as-inline-flex as-items-center as-gap-1 as-px-2 as-py-1 as-bg-wp-gray-100 as-border as-border-wp-gray-200 as-rounded as-text-xs as-text-wp-gray-600"
                        >
                            { post.title }
                            <code className="as-text-wp-gray-400">
                                #{ post.id }
                            </code>
                            <button
                                type="button"
                                onClick={ () => handleRemove( post.id ) }
                                className="as-ml-1 as-text-red-600 hover:as-text-red-700 as-font-bold as-cursor-pointer"
                                aria-label={ `${ __( 'Remove', 'agentsurge-wp' ) } ${ post.title }` }
                            >
                                &times;
                            </button>
                        </span>
                    ) ) }
                </div>
            ) }

            { /* Search input */ }
            <div className="as-relative">
                <TextControl
                    placeholder={ __(
                        'Search posts to exclude...',
                        'agentsurge-wp'
                    ) }
                    value={ query }
                    onChange={ handleInputChange }
                    __nextHasNoMarginBottom
                />
                { loading && (
                    <span className="as-absolute as-right-3 as-top-2 as-text-xs as-text-wp-gray-400">
                        ...
                    </span>
                ) }

                { /* Dropdown results */ }
                { results.length > 0 && (
                    <ul className="as-absolute as-z-10 as-w-full as-bg-white as-border as-border-wp-gray-300 as-rounded as-shadow-lg as-max-h-48 as-overflow-auto as-mt-1">
                        { results
                            .filter( ( post ) => ! ( settings.excluded_ids || [] ).includes( post.id ) )
                            .map( ( post ) => (
                                <li key={ post.id }>
                                    <button
                                        type="button"
                                        onClick={ () => handleSelect( post ) }
                                        className="as-w-full as-text-left as-px-3 as-py-2 as-text-sm hover:as-bg-wp-gray-50 as-cursor-pointer"
                                    >
                                        { post.title }
                                        <code className="as-text-xs as-text-wp-gray-400 as-ml-2">
                                            { post.type } #{ post.id }
                                        </code>
                                    </button>
                                </li>
                            ) ) }
                    </ul>
                ) }
            </div>
        </div>
    );
}
