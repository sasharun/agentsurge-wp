import { __ } from '@wordpress/i18n';
import { useState } from '@wordpress/element';
import {
    DndContext,
    closestCenter,
    KeyboardSensor,
    PointerSensor,
    useSensor,
    useSensors,
} from '@dnd-kit/core';
import {
    SortableContext,
    verticalListSortingStrategy,
    useSortable,
    arrayMove,
    sortableKeyboardCoordinates,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { useSettings } from '../hooks/useSettings';
import { useSearch } from '../hooks/useSearch';

function FeaturedItem( { item, onUpdateDesc, onRemove } ) {
    const { attributes, listeners, setNodeRef, transform, transition, isDragging } =
        useSortable( { id: item.id } );

    const style = { transform: CSS.Transform.toString( transform ), transition };

    return (
        <div
            ref={ setNodeRef }
            style={ style }
            className={ `as-flex as-items-center as-gap-2 as-px-3 as-py-2 as-bg-neutral-0 as-border as-rounded-md as-mb-1.5 as-transition-colors as-duration-100 ${
                isDragging
                    ? 'as-border-neutral-900 as-shadow-sm as-opacity-90'
                    : 'as-border-neutral-200 hover:as-border-neutral-300'
            }` }
        >
            <span
                { ...attributes }
                { ...listeners }
                className="as-cursor-grab as-text-neutral-300 hover:as-text-neutral-500 as-select-none as-text-base as-leading-none as-flex-shrink-0"
                title={ __( 'Drag to reorder', 'agentsurge-wp' ) }
            >
                ⠿
            </span>
            <span className="as-text-[12px] as-text-neutral-700 as-font-medium as-min-w-[80px] as-flex-shrink-0 as-truncate" title={ item.title }>
                { item.title }
            </span>
            <input
                type="text"
                placeholder={ __( 'Custom description (optional, overrides auto)', 'agentsurge-wp' ) }
                value={ item.description }
                onChange={ ( e ) => onUpdateDesc( e.target.value ) }
                className="as-flex-1 as-text-[12px] as-border as-border-neutral-200 as-rounded as-px-2 as-py-1 as-text-neutral-600 focus:as-outline-none focus:as-border-neutral-400"
            />
            <button
                type="button"
                onClick={ onRemove }
                className="as-text-neutral-400 hover:as-text-neutral-900 as-cursor-pointer as-bg-transparent as-border-0 as-p-0 as-text-lg as-leading-none as-flex-shrink-0"
                aria-label={ __( 'Remove', 'agentsurge-wp' ) }
            >
                ×
            </button>
        </div>
    );
}

export default function FeaturedPosts() {
    const { settings, meta, updateSettings, updateMeta } = useSettings();
    const { results, loading, search, clear }            = useSearch( 'posts' );
    const [ query, setQuery ]                            = useState( '' );

    const featuredResolved = meta.featured_posts_resolved || [];
    const featuredIds      = ( settings.featured_posts || [] ).map( ( fp ) => fp.id );

    const sensors = useSensors(
        useSensor( PointerSensor ),
        useSensor( KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates } )
    );

    function handleSelect( post ) {
        if ( featuredIds.includes( post.id ) ) return;
        updateSettings( {
            featured_posts: [ ...( settings.featured_posts || [] ), { id: post.id, description: '' } ],
        } );
        updateMeta( {
            featured_posts_resolved: [ ...featuredResolved, { id: post.id, title: post.title, type: post.type, description: '' } ],
        } );
        setQuery( '' );
        clear();
    }

    function handleRemove( id ) {
        updateSettings( { featured_posts: ( settings.featured_posts || [] ).filter( ( fp ) => fp.id !== id ) } );
        updateMeta( { featured_posts_resolved: featuredResolved.filter( ( fp ) => fp.id !== id ) } );
    }

    function handleUpdateDesc( id, description ) {
        updateSettings( {
            featured_posts: ( settings.featured_posts || [] ).map( ( fp ) =>
                fp.id === id ? { ...fp, description } : fp
            ),
        } );
        updateMeta( {
            featured_posts_resolved: featuredResolved.map( ( fp ) =>
                fp.id === id ? { ...fp, description } : fp
            ),
        } );
    }

    function handleDragEnd( event ) {
        const { active, over } = event;
        if ( ! over || active.id === over.id ) return;

        const oldIndex = featuredIds.indexOf( active.id );
        const newIndex = featuredIds.indexOf( over.id );

        updateSettings( { featured_posts: arrayMove( settings.featured_posts || [], oldIndex, newIndex ) } );
        updateMeta( { featured_posts_resolved: arrayMove( featuredResolved, oldIndex, newIndex ) } );
    }

    return (
        <div>
            <p className="as-text-2xs as-font-semibold as-uppercase as-tracking-widest as-text-neutral-400 as-mb-3">
                { __( 'Featured Posts', 'agentsurge-wp' ) }
            </p>
            <p className="as-text-[12px] as-text-neutral-400 as-mb-3 as--mt-1">
                { __( 'Pin your most important posts to the top of llms.txt with custom descriptions.', 'agentsurge-wp' ) }
            </p>

            { /* Section label */ }
            <div className="as-flex as-items-center as-gap-2 as-mb-3">
                <span className="as-text-[12px] as-text-neutral-500 as-flex-shrink-0">
                    { __( 'Section title:', 'agentsurge-wp' ) }
                </span>
                <input
                    type="text"
                    value={ settings.featured_posts_label ?? 'Highlights' }
                    onChange={ ( e ) =>
                        updateSettings( { featured_posts_label: e.target.value || 'Highlights' } )
                    }
                    className="as-w-40 as-text-[12px] as-border as-border-neutral-200 as-rounded as-px-2 as-py-1 as-text-neutral-700 focus:as-outline-none focus:as-border-neutral-400"
                />
            </div>

            { /* Sorted list */ }
            { featuredResolved.length > 0 && (
                <DndContext
                    sensors={ sensors }
                    collisionDetection={ closestCenter }
                    onDragEnd={ handleDragEnd }
                >
                    <SortableContext
                        items={ featuredIds }
                        strategy={ verticalListSortingStrategy }
                    >
                        { featuredResolved.map( ( item ) => (
                            <FeaturedItem
                                key={ item.id }
                                item={ item }
                                onUpdateDesc={ ( desc ) => handleUpdateDesc( item.id, desc ) }
                                onRemove={ () => handleRemove( item.id ) }
                            />
                        ) ) }
                    </SortableContext>
                </DndContext>
            ) }

            { /* Search */ }
            <div className="as-relative as-mt-2">
                <input
                    type="text"
                    placeholder={ __( 'Search posts to feature…', 'agentsurge-wp' ) }
                    value={ query }
                    onChange={ ( e ) => {
                        setQuery( e.target.value );
                        search( e.target.value );
                    } }
                    className="as-w-full as-text-[13px] as-border as-border-neutral-200 as-rounded-md as-px-3 as-py-2 as-text-neutral-700 focus:as-outline-none focus:as-border-neutral-400"
                />
                { loading && (
                    <span className="as-absolute as-right-3 as-top-[9px] as-text-[11px] as-text-neutral-400">…</span>
                ) }
                { results.length > 0 && (
                    <ul className="as-absolute as-z-10 as-w-full as-bg-neutral-0 as-border as-border-neutral-200 as-rounded-lg as-shadow-[0_4px_6px_-1px_rgba(0,0,0,0.07)] as-max-h-48 as-overflow-auto as-mt-1 as-p-1 as-list-none as-m-0">
                        { results
                            .filter( ( p ) => ! featuredIds.includes( p.id ) )
                            .map( ( post ) => (
                                <li key={ post.id }>
                                    <button
                                        type="button"
                                        onClick={ () => handleSelect( post ) }
                                        className="as-w-full as-text-left as-px-3 as-py-2 as-text-[13px] as-text-neutral-700 hover:as-bg-neutral-50 as-rounded-md as-cursor-pointer as-bg-transparent as-border-0"
                                    >
                                        { post.title }
                                        <code className="as-text-[11px] as-text-neutral-400 as-font-mono as-ml-2">
                                            { post.type }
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
