import { __ } from '@wordpress/i18n';
import { useSettings } from '../hooks/useSettings';

function SectionItem( { item, onUpdate, onRemove } ) {
    return (
        <div className="as-flex as-gap-1.5 as-items-start as-mb-1.5">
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
                className="as-text-neutral-400 hover:as-text-neutral-900 as-cursor-pointer as-bg-transparent as-border-0 as-p-0 as-text-lg as-leading-none as-flex-shrink-0 as-mt-1"
                aria-label={ __( 'Remove link', 'agentsurge-wp' ) }
            >
                ×
            </button>
        </div>
    );
}

function CustomSection( { section, onUpdate, onRemove } ) {
    function updateItem( index, updated ) {
        onUpdate( {
            ...section,
            items: section.items.map( ( item, i ) => ( i === index ? updated : item ) ),
        } );
    }

    function removeItem( index ) {
        onUpdate( { ...section, items: section.items.filter( ( _, i ) => i !== index ) } );
    }

    function addItem() {
        onUpdate( {
            ...section,
            items: [ ...section.items, { title: '', url: '', description: '' } ],
        } );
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
                    <div className="as-flex as-gap-1.5 as-mb-1">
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
                    { section.items.map( ( item, i ) => (
                        <SectionItem
                            key={ i }
                            item={ item }
                            onUpdate={ ( updated ) => updateItem( i, updated ) }
                            onRemove={ () => removeItem( i ) }
                        />
                    ) ) }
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
