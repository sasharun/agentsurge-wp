import { useState, useCallback, useRef, useEffect } from '@wordpress/element';
import { searchPosts, searchTerms } from '../utils/api';

export function useSearch( type = 'posts' ) {
    const [ results, setResults ] = useState( [] );
    const [ loading, setLoading ] = useState( false );
    const timerRef = useRef( null );

    const search = useCallback(
        ( query, extra = {} ) => {
            if ( timerRef.current ) clearTimeout( timerRef.current );

            if ( ! query || query.length < 2 ) {
                setResults( [] );
                return;
            }

            timerRef.current = setTimeout( async () => {
                setLoading( true );
                try {
                    const data =
                        type === 'posts'
                            ? await searchPosts( query, extra.postType )
                            : await searchTerms( query, extra.taxonomy );
                    setResults( data );
                } catch {
                    setResults( [] );
                } finally {
                    setLoading( false );
                }
            }, 300 );
        },
        [ type ]
    );

    const clear = useCallback( () => {
        setResults( [] );
    }, [] );

    useEffect( () => {
        return () => {
            if ( timerRef.current ) {
                clearTimeout( timerRef.current );
            }
        };
    }, [] );

    return { results, loading, search, clear };
}
