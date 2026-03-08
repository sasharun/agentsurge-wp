import { useCallback } from '@wordpress/element';
import { useAppState } from '../context/AppContext';
import { saveSettings as apiSave, flushCache } from '../utils/api';

export function useSettings() {
    const { state, dispatch } = useAppState();

    const updateSettings = useCallback(
        ( partial ) => {
            dispatch( { type: 'SET_SETTINGS', settings: partial } );
        },
        [ dispatch ]
    );

    const updateMeta = useCallback(
        ( updates ) => {
            dispatch( { type: 'SET_META', meta: updates } );
        },
        [ dispatch ]
    );

    const save = useCallback( async () => {
        dispatch( { type: 'SET_UI', ui: { saving: true } } );
        try {
            await apiSave( state.settings );
            dispatch( { type: 'SAVED' } );
        } catch {
            dispatch( { type: 'SET_UI', ui: { saving: false, error: 'Save failed' } } );
        }
    }, [ state.settings, dispatch ] );

    const regenerate = useCallback( async () => {
        await flushCache();
    }, [] );

    return {
        settings: state.settings,
        meta: state.meta,
        ui: state.ui,
        updateSettings,
        updateMeta,
        save,
        regenerate,
    };
}
