import { CheckboxControl } from '@wordpress/components';
import { __ } from '@wordpress/i18n';
import { useState, useEffect, useCallback } from '@wordpress/element';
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

function SortableItem( { id, label, checked, onToggle } ) {
    const { attributes, listeners, setNodeRef, transform, transition, isDragging } =
        useSortable( { id } );

    const style = {
        transform: CSS.Transform.toString( transform ),
        transition,
    };

    return (
        <div
            ref={ setNodeRef }
            style={ style }
            className={ `as-flex as-items-center as-gap-3 as-px-3 as-py-2.5 as-bg-neutral-0 as-border as-rounded-md as-mb-1.5 as-transition-colors as-duration-100 ${
                isDragging
                    ? 'as-border-neutral-900 as-shadow-sm as-opacity-90'
                    : 'as-border-neutral-200 hover:as-border-neutral-300'
            }` }
        >
            <span
                { ...attributes }
                { ...listeners }
                className="as-cursor-grab as-text-neutral-300 hover:as-text-neutral-500 as-select-none as-text-base as-leading-none as-transition-colors"
                title={ __( 'Drag to reorder', 'agentsurge-wp' ) }
            >
                ⠿
            </span>
            <CheckboxControl
                label={
                    <>
                        <span className="as-text-neutral-900">{ label }</span>
                        { ' ' }
                        <code className="as-text-[11px] as-text-neutral-400 as-font-mono">
                            { id }
                        </code>
                    </>
                }
                checked={ checked }
                onChange={ () => onToggle( id ) }
                __nextHasNoMarginBottom
            />
        </div>
    );
}

export default function PostTypeSelector() {
    const { settings, meta, updateSettings } = useSettings();
    const [ orderedTypes, setOrderedTypes ] = useState( [] );

    const sensors = useSensors(
        useSensor( PointerSensor ),
        useSensor( KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates } )
    );

    useEffect( () => {
        const enabled = settings.post_types || [];
        const all     = meta.available_post_types.map( ( t ) => t.name );
        const ordered = [
            ...enabled.filter( ( n ) => all.includes( n ) ),
            ...all.filter( ( n ) => ! enabled.includes( n ) ),
        ];
        setOrderedTypes( ordered );
    }, [ meta.available_post_types, settings.post_types ] );

    const labelMap = {};
    meta.available_post_types.forEach( ( t ) => {
        labelMap[ t.name ] = t.label;
    } );

    const handleToggle = useCallback(
        ( name ) => {
            const current = settings.post_types || [];
            const next    = current.includes( name )
                ? current.filter( ( n ) => n !== name )
                : [ ...current, name ];
            updateSettings( { post_types: next } );
        },
        [ settings.post_types, updateSettings ]
    );

    function handleDragEnd( event ) {
        const { active, over } = event;
        if ( ! over || active.id === over.id ) return;

        const oldIndex = orderedTypes.indexOf( active.id );
        const newIndex = orderedTypes.indexOf( over.id );
        const newOrder = arrayMove( orderedTypes, oldIndex, newIndex );
        setOrderedTypes( newOrder );

        const checked   = settings.post_types || [];
        const reordered = newOrder.filter( ( n ) => checked.includes( n ) );
        updateSettings( { post_types: reordered } );
    }

    return (
        <div>
            <p className="as-text-2xs as-font-semibold as-uppercase as-tracking-widest as-text-neutral-400 as-mb-3">
                { __( 'Content Types', 'agentsurge-wp' ) }
            </p>
            <p className="as-text-[12px] as-text-neutral-400 as-mb-3 as--mt-1">
                { __( 'Drag to reorder sections in llms.txt.', 'agentsurge-wp' ) }
            </p>
            <DndContext
                sensors={ sensors }
                collisionDetection={ closestCenter }
                onDragEnd={ handleDragEnd }
            >
                <SortableContext
                    items={ orderedTypes }
                    strategy={ verticalListSortingStrategy }
                >
                    { orderedTypes.map( ( name ) => (
                        <SortableItem
                            key={ name }
                            id={ name }
                            label={ labelMap[ name ] || name }
                            checked={ ( settings.post_types || [] ).includes( name ) }
                            onToggle={ handleToggle }
                        />
                    ) ) }
                </SortableContext>
            </DndContext>
            <div className="as-mt-3 as-flex as-items-center as-gap-2">
                <span className="as-text-[12px] as-text-neutral-500">
                    { __( 'Max posts per section:', 'agentsurge-wp' ) }
                </span>
                <input
                    type="number"
                    min="1"
                    max="500"
                    value={ settings.max_posts_per_type ?? 50 }
                    onChange={ ( e ) =>
                        updateSettings( {
                            max_posts_per_type: Math.max( 1, parseInt( e.target.value, 10 ) || 1 ),
                        } )
                    }
                    className="as-w-16 as-text-[12px] as-text-center as-border as-border-neutral-200 as-rounded as-px-2 as-py-1 as-text-neutral-700 focus:as-outline-none focus:as-border-neutral-400"
                />
            </div>
        </div>
    );
}
