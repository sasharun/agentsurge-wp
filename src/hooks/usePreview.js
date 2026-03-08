import { useEffect, useRef, useCallback } from '@wordpress/element';
import { useAppState } from '../context/AppContext';
import { fetchPreview } from '../utils/api';

export function usePreview() {
    const { state, dispatch } = useAppState();
    const timerRef = useRef( null );

    const loadPreview = useCallback(
        ( settings, tab ) => {
            dispatch( { type: 'SET_PREVIEW', preview: { loading: true } } );

            fetchPreview( settings, tab )
                .then( ( data ) => {
                    dispatch( {
                        type: 'SET_PREVIEW',
                        preview: {
                            content: data.content,
                            stats: data.stats,
                            loading: false,
                        },
                    } );
                } )
                .catch( () => {
                    dispatch( {
                        type: 'SET_PREVIEW',
                        preview: {
                            loading: false,
                            content: '⚠ Preview unavailable — check your settings and try again.',
                        },
                    } );
                } );
        },
        [ dispatch ]
    );

    // Debounced preview on settings change.
    useEffect( () => {
        if ( ! state.ui.loaded ) {
            return;
        }

        if ( timerRef.current ) {
            clearTimeout( timerRef.current );
        }

        timerRef.current = setTimeout( () => {
            loadPreview( state.settings, state.preview.activeTab );
        }, 500 );

        return () => {
            if ( timerRef.current ) {
                clearTimeout( timerRef.current );
            }
        };
    }, [ state.settings, state.preview.activeTab, state.ui.loaded, loadPreview ] );

    const setTab = useCallback(
        ( tab ) => {
            dispatch( { type: 'SET_PREVIEW', preview: { activeTab: tab } } );
        },
        [ dispatch ]
    );

    const setViewMode = useCallback(
        ( mode ) => {
            dispatch( { type: 'SET_PREVIEW', preview: { viewMode: mode } } );
        },
        [ dispatch ]
    );

    return { preview: state.preview, setTab, setViewMode, loadPreview };
}
