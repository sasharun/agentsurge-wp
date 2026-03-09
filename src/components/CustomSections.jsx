import { __ } from '@wordpress/i18n';
import { useState, useRef } from '@wordpress/element';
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

function genId() {
    return Math.random().toString( 36 ).slice( 2 );
}

function SectionItem( { id, item, onUpdate, onRemove } ) {
    const { attributes, listeners, setNodeRef, transform, transition, isDragging } =
        useSortable( { id } );

    const style = { transform: CSS.Transform.toString( transform ), transition };

    return (
        <div
            ref={ setNodeRef }
            style={ style }
            className={ `as-flex as-gap-1.5 as-items-center as-mb-1.5 ${ isDragging ? 'as-opacity-80' : '' }` }
        >
            <span
                { ...attributes }
                { ...listeners }
                className="as-cursor-grab as-text-neutral-300 hover:as-text-neutral-500 as-select-none as-text-base as-leading-none as-flex-shrink-0"
            >
                ⠿
            </span>
            <input
                type="text"
                placeholder={ __( 'Title', 'agentsurge-wp' ) }
                value={ item.title }
                onChange={ ( e ) => onUpdate( { ...item, title: e.target.value } ) }
                className="as-flex-1 as-text-[12px] as-border as-border-neutral-200 as-rounded as-px-2 as-py-1.5 as-text-neutral-700 focus:as-outline-none focus:as-border-neutral-400"
            />
            <input
                type="url"
                placeholder="URL"
                value={ item.url }
                onChange={ ( e ) => onUpdate( { ...item, url: e.target.value } ) }
                className="as-flex-1 as-text-[12px] as-border as-border-neutral-200 as-rounded as-px-2 as-py-1.5 as-text-neutral-700 focus:as-outline-none focus:as-border-neutral-400"
            />
            <input
                type="text"
                placeholder={ __( 'Description (optional)', 'agentsurge-wp' ) }
                value={ item.description }
                onChange={ ( e ) => onUpdate( { ...item, description: e.target.value } ) }
                className="as-flex-[1.5] as-text-[12px] as-border as-border-neutral-200 as-rounded as-px-2 as-py-1.5 as-text-neutral-700 focus:as-outline-none focus:as-border-neutral-400"
            />
            <button
                type="button"
                onClick={ onRemove }
                className="as-text-neutral-400 hover:as-text-neutral-900 as-cursor-pointer as-bg-transparent as-border-0 as-p-0 as-text-lg as-leading-none as-flex-shrink-0"
                aria-label={ __( 'Remove link', 'agentsurge-wp' ) }
            >
                ×
            </button>
        </div>
    );
}

function CustomSection( { section, onUpdate, onRemove } ) {
    // Stable dnd-kit IDs live in local state, not persisted.
    const idsRef = useRef( section.items.map( () => genId() ) );

    // Ensure IDs array stays in sync with items length.
    while ( idsRef.current.length < section.items.length ) {
        idsRef.current.push( genId() );
    }
    const itemIds = idsRef.current.slice( 0, section.items.length );

    const sensors = useSensors(
        useSensor( PointerSensor ),
        useSensor( KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates } )
    );

    function updateItem( index, updated ) {
        onUpdate( {
            ...section,
            items: section.items.map( ( item, i ) => ( i === index ? updated : item ) ),
        } );
    }

    function removeItem( index ) {
        idsRef.current.splice( index, 1 );
        onUpdate( { ...section, items: section.items.filter( ( _, i ) => i !== index ) } );
    }

    function addItem() {
        idsRef.current.push( genId() );
        onUpdate( {
            ...section,
            items: [ ...section.items, { title: '', url: '', description: '' } ],
        } );
    }

    function handleDragEnd( event ) {
        const { active, over } = event;
        if ( ! over || active.id === over.id ) return;

        const oldIndex = itemIds.indexOf( active.id );
        const newIndex = itemIds.indexOf( over.id );
        idsRef.current = arrayMove( idsRef.current, oldIndex, newIndex );
        onUpdate( { ...section, items: arrayMove( section.items, oldIndex, newIndex ) } );
    }

    return (
        <div className="as-border as-border-neutral-200 as-rounded-md as-p-3 as-mb-3 as-bg-neutral-50">
            <div className="as-flex as-items-center as-gap-2 as-mb-3">
                <input
                    type="text"
                    placeholder={ __( 'Section title (e.g. Documentation)', 'agentsurge-wp' ) }
                    value={ section.title }
                    onChange={ ( e ) => onUpdate( { ...section, title: e.target.value } ) }
                    className="as-flex-1 as-text-[13px] as-font-medium as-border as-border-neutral-200 as-rounded as-px-2.5 as-py-1.5 as-text-neutral-900 focus:as-outline-none focus:as-border-neutral-400 as-bg-neutral-0"
                />
                <button
                    type="button"
                    onClick={ onRemove }
                    className="as-text-[12px] as-text-neutral-400 hover:as-text-red-500 as-cursor-pointer as-bg-transparent as-border-0 as-p-0 as-flex-shrink-0"
                >
                    { __( 'Remove', 'agentsurge-wp' ) }
                </button>
            </div>

            { section.items.length > 0 && (
                <div className="as-mb-2">
                    <div className="as-flex as-gap-1.5 as-mb-1 as-pl-5">
                        <span className="as-flex-1 as-text-[11px] as-text-neutral-400 as-uppercase as-tracking-wider">
                            { __( 'Title', 'agentsurge-wp' ) }
                        </span>
                        <span className="as-flex-1 as-text-[11px] as-text-neutral-400 as-uppercase as-tracking-wider">
                            URL
                        </span>
                        <span className="as-flex-[1.5] as-text-[11px] as-text-neutral-400 as-uppercase as-tracking-wider">
                            { __( 'Description', 'agentsurge-wp' ) }
                        </span>
                        <span className="as-w-4" />
                    </div>
                    <DndContext
                        sensors={ sensors }
                        collisionDetection={ closestCenter }
                        onDragEnd={ handleDragEnd }
                    >
                        <SortableContext items={ itemIds } strategy={ verticalListSortingStrategy }>
                            { section.items.map( ( item, i ) => (
                                <SectionItem
                                    key={ itemIds[ i ] }
                                    id={ itemIds[ i ] }
                                    item={ item }
                                    onUpdate={ ( updated ) => updateItem( i, updated ) }
                                    onRemove={ () => removeItem( i ) }
                                />
                            ) ) }
                        </SortableContext>
                    </DndContext>
                </div>
            ) }

            <button
                type="button"
                onClick={ addItem }
                className="as-text-[12px] as-text-neutral-500 hover:as-text-neutral-900 as-cursor-pointer as-bg-transparent as-border-0 as-p-0 as-transition-colors"
            >
                + { __( 'Add link', 'agentsurge-wp' ) }
            </button>
        </div>
    );
}

export default function CustomSections() {
    const { settings, updateSettings } = useSettings();
    const sections = settings.custom_sections || [];

    function updateSection( index, updated ) {
        updateSettings( {
            custom_sections: sections.map( ( s, i ) => ( i === index ? updated : s ) ),
        } );
    }

    function removeSection( index ) {
        updateSettings( { custom_sections: sections.filter( ( _, i ) => i !== index ) } );
    }

    function addSection() {
        updateSettings( {
            custom_sections: [ ...sections, { title: '', items: [] } ],
        } );
    }

    return (
        <div>
            <p className="as-text-2xs as-font-semibold as-uppercase as-tracking-widest as-text-neutral-400 as-mb-3">
                { __( 'Custom Sections', 'agentsurge-wp' ) }
            </p>
            <p className="as-text-[12px] as-text-neutral-400 as-mb-3 as--mt-1">
                { __( 'Add curated links that appear after auto-generated sections.', 'agentsurge-wp' ) }
            </p>

            { sections.map( ( section, i ) => (
                <CustomSection
                    key={ i }
                    section={ section }
                    onUpdate={ ( updated ) => updateSection( i, updated ) }
                    onRemove={ () => removeSection( i ) }
                />
            ) ) }

            <button
                type="button"
                onClick={ addSection }
                className="as-text-[13px] as-text-neutral-500 hover:as-text-neutral-900 as-cursor-pointer as-bg-transparent as-border as-border-dashed as-border-neutral-200 hover:as-border-neutral-400 as-rounded-md as-px-3 as-py-2 as-w-full as-transition-colors"
            >
                + { __( 'Add section', 'agentsurge-wp' ) }
            </button>
        </div>
    );
}
