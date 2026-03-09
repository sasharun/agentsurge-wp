import { TextControl, SelectControl } from '@wordpress/components';
import { __ } from '@wordpress/i18n';
import { useState, useEffect } from '@wordpress/element';
import { useSettings } from '../hooks/useSettings';
import { useSearch } from '../hooks/useSearch';

export default function TermExcluder() {
    const { settings, meta, updateSettings, updateMeta } = useSettings();
    const { results, loading, search, clear }            = useSearch( 'terms' );
    const [ query, setQuery ]                            = useState( '' );

    const availableTaxonomies = meta.available_taxonomies || [];
    const [ taxonomy, setTaxonomy ] = useState(
        availableTaxonomies.length > 0 ? availableTaxonomies[ 0 ].name : 'category'
    );

    const excludedTerms = meta.excluded_terms_resolved || [];

    useEffect( () => {
        clear();
        setQuery( '' );
    }, [ taxonomy, clear ] );

    function handleSelect( term ) {
        const current   = { ...( settings.excluded_terms || {} ) };
        const taxTerms  = current[ term.taxonomy ] || [];
        if ( ! taxTerms.includes( term.id ) ) {
            current[ term.taxonomy ] = [ ...taxTerms, term.id ];
            updateSettings( { excluded_terms: current } );
            updateMeta( {
                excluded_terms_resolved: [
                    ...excludedTerms,
                    { id: term.id, name: term.name, taxonomy: term.taxonomy },
                ],
            } );
        }
        setQuery( '' );
        clear();
    }

    function handleRemove( termId, tax ) {
        const current = { ...( settings.excluded_terms || {} ) };
        current[ tax ] = ( current[ tax ] || [] ).filter( ( id ) => id !== termId );
        if ( current[ tax ].length === 0 ) delete current[ tax ];
        updateSettings( { excluded_terms: current } );
        updateMeta( {
            excluded_terms_resolved: excludedTerms.filter(
                ( t ) => ! ( t.id === termId && t.taxonomy === tax )
            ),
        } );
    }

    function handleInputChange( value ) {
        setQuery( value );
        search( value, { taxonomy } );
    }

    const taxonomyOptions = availableTaxonomies.map( ( t ) => ( {
        label: t.label,
        value: t.name,
    } ) );

    const selectedTermKeys = new Set(
        Object.entries( settings.excluded_terms || {} ).flatMap( ( [ tax, ids ] ) =>
            ids.map( ( id ) => `${ tax }-${ id }` )
        )
    );

    return (
        <div>
            <p className="as-text-2xs as-font-semibold as-uppercase as-tracking-widest as-text-neutral-400 as-mb-3">
                { __( 'Exclude by Term', 'agentsurge-wp' ) }
            </p>

            { excludedTerms.length > 0 && (
                <div className="as-flex as-flex-wrap as-gap-1.5 as-mb-3">
                    { excludedTerms.map( ( term ) => (
                        <span
                            key={ `${ term.taxonomy }-${ term.id }` }
                            className="as-inline-flex as-items-center as-gap-1 as-px-2 as-py-0.5 as-bg-neutral-100 as-border as-border-neutral-200 as-rounded as-text-[12px] as-text-neutral-700"
                        >
                            { term.name }
                            <code className="as-text-[10px] as-text-neutral-400 as-font-mono">
                                { term.taxonomy }
                            </code>
                            <button
                                type="button"
                                onClick={ () => handleRemove( term.id, term.taxonomy ) }
                                className="as-ml-0.5 as-text-neutral-400 hover:as-text-neutral-900 as-cursor-pointer as-bg-transparent as-border-0 as-p-0 as-leading-none as-text-base"
                                aria-label={ `${ __( 'Remove', 'agentsurge-wp' ) } ${ term.name }` }
                            >
                                ×
                            </button>
                        </span>
                    ) ) }
                </div>
            ) }

            <div className="as-flex as-gap-2">
                { taxonomyOptions.length > 1 && (
                    <div className="as-w-36 as-flex-shrink-0">
                        <SelectControl
                            value={ taxonomy }
                            options={ taxonomyOptions }
                            onChange={ setTaxonomy }
                            __nextHasNoMarginBottom
                        />
                    </div>
                ) }
                <div className="as-flex-1 as-relative">
                    <TextControl
                        placeholder={ __( 'Search categories, tags…', 'agentsurge-wp' ) }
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
                                .filter( ( t ) => ! selectedTermKeys.has( `${ t.taxonomy }-${ t.id }` ) )
                                .map( ( term ) => (
                                    <li key={ term.id }>
                                        <button
                                            type="button"
                                            onClick={ () => handleSelect( term ) }
                                            className="as-w-full as-text-left as-px-3 as-py-2 as-text-[13px] as-text-neutral-700 hover:as-bg-neutral-50 as-rounded-md as-cursor-pointer as-bg-transparent as-border-0"
                                        >
                                            { term.name }
                                            <span className="as-text-[11px] as-text-neutral-400 as-ml-2">
                                                ({ term.count }{ ' ' }{ __( 'posts', 'agentsurge-wp' ) })
                                            </span>
                                        </button>
                                    </li>
                                ) ) }
                        </ul>
                    ) }
                </div>
            </div>
        </div>
    );
}
