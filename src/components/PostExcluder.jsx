import { TextControl } from '@wordpress/components';
import { __ } from '@wordpress/i18n';
import { useState } from '@wordpress/element';
import { useSettings } from '../hooks/useSettings';
import { useSearch } from '../hooks/useSearch';

export default function PostExcluder() {
    const { settings, meta, updateSettings, updateMeta } = useSettings();
    const { results, loading, search, clear }            = useSearch( 'posts' );
    const [ query, setQuery ]                            = useState( '' );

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
        updateSettings( {
            excluded_ids: ( settings.excluded_ids || [] ).filter( ( i ) => i !== id ),
        } );
        updateMeta( {
            excluded_posts: excludedPosts.filter( ( p ) => p.id !== id ),
        } );
    }

    function handleInputChange( value ) {
        setQuery( value );
        search( value );
    }

    const selectedIds = settings.excluded_ids || [];

    return (
        <div>
            <p className="as-text-2xs as-font-semibold as-uppercase as-tracking-widest as-text-neutral-400 as-mb-3">
                { __( 'Exclude Posts', 'agentsurge-wp' ) }
            </p>

            { excludedPosts.length > 0 && (
                <div className="as-flex as-flex-wrap as-gap-1.5 as-mb-3">
                    { excludedPosts.map( ( post ) => (
                        <span
                            key={ post.id }
                            className="as-inline-flex as-items-center as-gap-1 as-px-2 as-py-0.5 as-bg-neutral-100 as-border as-border-neutral-200 as-rounded as-text-[12px] as-text-neutral-700"
                        >
                            { post.title }
                            <code className="as-text-neutral-400 as-font-mono as-text-[10px]">
                                #{ post.id }
                            </code>
                            <button
                                type="button"
                                onClick={ () => handleRemove( post.id ) }
                                className="as-ml-0.5 as-text-neutral-400 hover:as-text-neutral-900 as-cursor-pointer as-bg-transparent as-border-0 as-p-0 as-leading-none as-text-base"
                                aria-label={ `${ __( 'Remove', 'agentsurge-wp' ) } ${ post.title }` }
                            >
                                ×
                            </button>
                        </span>
                    ) ) }
                </div>
            ) }

            <div className="as-relative">
                <TextControl
                    placeholder={ __( 'Search posts to exclude…', 'agentsurge-wp' ) }
                    value={ query }
                    onChange={ handleInputChange }
                    __nextHasNoMarginBottom
                />
                { loading && (
                    <span className="as-absolute as-right-3 as-top-[9px] as-text-[11px] as-text-neutral-400">
                        …
                    </span>
                ) }
                { results.length > 0 && (
                    <ul className="as-absolute as-z-10 as-w-full as-bg-neutral-0 as-border as-border-neutral-200 as-rounded-lg as-shadow-[0_4px_6px_-1px_rgba(0,0,0,0.07)] as-max-h-48 as-overflow-auto as-mt-1 as-p-1 as-list-none as-m-0">
                        { results
                            .filter( ( p ) => ! selectedIds.includes( p.id ) )
                            .map( ( post ) => (
                                <li key={ post.id }>
                                    <button
                                        type="button"
                                        onClick={ () => handleSelect( post ) }
                                        className="as-w-full as-text-left as-px-3 as-py-2 as-text-[13px] as-text-neutral-700 hover:as-bg-neutral-50 as-rounded-md as-cursor-pointer as-bg-transparent as-border-0"
                                    >
                                        { post.title }
                                        <code className="as-text-[11px] as-text-neutral-400 as-font-mono as-ml-2">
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
