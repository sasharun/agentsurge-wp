import { TextControl, SelectControl } from '@wordpress/components';
import { __ } from '@wordpress/i18n';
import { useState, useEffect } from '@wordpress/element';
import { useSettings } from '../hooks/useSettings';
import { useSearch } from '../hooks/useSearch';

export default function TermExcluder() {
    const { settings, meta, updateSettings, updateMeta } = useSettings();
    const { results, loading, search, clear } = useSearch( 'terms' );
    const [ query, setQuery ] = useState( '' );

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
        const current = { ...( settings.excluded_terms || {} ) };
        const taxTerms = current[ term.taxonomy ] || [];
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
        current[ tax ] = ( current[ tax ] || [] ).filter(
            ( id ) => id !== termId
        );
        if ( current[ tax ].length === 0 ) {
            delete current[ tax ];
        }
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

    const taxonomyOptions = ( meta.available_taxonomies || [] ).map( ( t ) => ( {
        label: t.label,
        value: t.name,
    } ) );

    return (
        <div className="as-mb-6">
            <label className="as-block as-text-sm as-font-semibold as-text-wp-gray-700 as-mb-2">
                { __( 'Exclude by Category/Tag', 'agentsurge-wp' ) }
            </label>

            { excludedTerms.length > 0 && (
                <div className="as-flex as-flex-wrap as-gap-2 as-mb-3">
                    { excludedTerms.map( ( term ) => (
                        <span
                            key={ `${ term.taxonomy }-${ term.id }` }
                            className="as-inline-flex as-items-center as-gap-1 as-px-2 as-py-1 as-bg-blue-50 as-border as-border-blue-200 as-rounded as-text-xs as-text-blue-700"
                        >
                            { term.name }
                            <code className="as-text-blue-400">
                                { term.taxonomy }
                            </code>
                            <button
                                type="button"
                                onClick={ () =>
                                    handleRemove( term.id, term.taxonomy )
                                }
                                className="as-ml-1 as-text-red-600 hover:as-text-red-700 as-font-bold as-cursor-pointer"
                                aria-label={ `${ __( 'Remove', 'agentsurge-wp' ) } ${ term.name }` }
                            >
                                &times;
                            </button>
                        </span>
                    ) ) }
                </div>
            ) }

            <div className="as-flex as-gap-2">
                { taxonomyOptions.length > 1 && (
                    <div className="as-w-36">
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
                        placeholder={ __(
                            'Search categories/tags...',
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
                    { results.length > 0 && (
                        <ul className="as-absolute as-z-10 as-w-full as-bg-white as-border as-border-wp-gray-300 as-rounded as-shadow-lg as-max-h-48 as-overflow-auto as-mt-1">
                            { results
                                .filter( ( term ) => {
                                    const taxTerms = ( settings.excluded_terms || {} )[ term.taxonomy ] || [];
                                    return ! taxTerms.includes( term.id );
                                } )
                                .map( ( term ) => (
                                    <li key={ term.id }>
                                        <button
                                            type="button"
                                            onClick={ () =>
                                                handleSelect( term )
                                            }
                                            className="as-w-full as-text-left as-px-3 as-py-2 as-text-sm hover:as-bg-wp-gray-50 as-cursor-pointer"
                                        >
                                            { term.name }
                                            <span className="as-text-xs as-text-wp-gray-400 as-ml-2">
                                                ({ term.count }{ ' ' }
                                                { __( 'posts', 'agentsurge-wp' ) })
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
