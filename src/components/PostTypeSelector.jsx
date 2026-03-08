import { CheckboxControl } from '@wordpress/components';
import { __ } from '@wordpress/i18n';
import { useState, useEffect } from '@wordpress/element';
import { DndContext, closestCenter, KeyboardSensor, PointerSensor, useSensor, useSensors } from '@dnd-kit/core';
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
    const { attributes, listeners, setNodeRef, transform, transition } =
        useSortable( { id } );

    const style = {
        transform: CSS.Transform.toString( transform ),
        transition,
    };

    return (
        <div
            ref={ setNodeRef }
            style={ style }
            className="as-flex as-items-center as-gap-3 as-p-3 as-bg-white as-border as-border-wp-gray-200 as-rounded as-mb-2 as-cursor-default"
        >
            <span
                { ...attributes }
                { ...listeners }
                className="as-cursor-grab as-text-wp-gray-400 as-select-none"
                title={ __( 'Drag to reorder', 'agentsurge-wp' ) }
            >
                &#x2630;
            </span>
            <CheckboxControl
                label={
                    <>
                        { label }{ ' ' }
                        <code className="as-text-xs as-text-wp-gray-400">
                            ({ id })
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
        useSensor( KeyboardSensor, {
            coordinateGetter: sortableKeyboardCoordinates,
        } )
    );

    useEffect( () => {
        const enabled = settings.post_types || [];
        const all = meta.available_post_types.map( ( t ) => t.name );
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

    function handleToggle( name ) {
        const current = settings.post_types || [];
        const next = current.includes( name )
            ? current.filter( ( n ) => n !== name )
            : [ ...current, name ];
        updateSettings( { post_types: next } );
    }

    function handleDragEnd( event ) {
        const { active, over } = event;
        if ( ! over || active.id === over.id ) return;

        const oldIndex = orderedTypes.indexOf( active.id );
        const newIndex = orderedTypes.indexOf( over.id );
        const newOrder = arrayMove( orderedTypes, oldIndex, newIndex );
        setOrderedTypes( newOrder );

        const checked = settings.post_types || [];
        const reordered = newOrder.filter( ( n ) => checked.includes( n ) );
        updateSettings( { post_types: reordered } );
    }

    return (
        <div className="as-mb-6">
            <fieldset className="as-border-0 as-p-0 as-m-0">
                <legend className="as-block as-text-sm as-font-semibold as-text-wp-gray-700 as-mb-2">
                    { __( 'Include Post Types', 'agentsurge-wp' ) }
                </legend>
                <p className="as-text-xs as-text-wp-gray-400 as-mb-3">
                    { __( 'Drag to reorder sections in llms.txt output.', 'agentsurge-wp' ) }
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
            </fieldset>
        </div>
    );
}
