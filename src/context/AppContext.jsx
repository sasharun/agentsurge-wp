import { createContext, useContext, useReducer, useEffect } from '@wordpress/element';
import { fetchSettings } from '../utils/api';

const AppContext = createContext();

const initialState = {
    settings: {
        site_description: '',
        post_types: [ 'post', 'page' ],
        excluded_ids: [],
        excluded_terms: {},
        max_posts_per_type: 50,
        custom_sections: [],
        featured_posts: [],
        featured_posts_label: 'Highlights',
    },
    meta: {
        available_post_types: [],
        available_taxonomies: [],
        excluded_posts: [],
        excluded_terms_resolved: [],
        featured_posts_resolved: [],
        llms_url: '',
        is_first_run: false,
    },
    preview: {
        content: '',
        loading: false,
        stats: { post_count: 0, estimated_tokens: 0, file_size_bytes: 0 },
    },
    ui: {
        saving: false,
        dirty: false,
        loaded: false,
        error: null,
    },
};

function reducer( state, action ) {
    switch ( action.type ) {
        case 'INIT_LOADED':
            return {
                ...state,
                settings: action.settings,
                meta: action.meta,
                ui: { ...state.ui, loaded: true },
            };
        case 'SET_META':
            return { ...state, meta: { ...state.meta, ...action.meta } };
        case 'SET_SETTINGS':
            return {
                ...state,
                settings: { ...state.settings, ...action.settings },
                ui: { ...state.ui, dirty: true },
            };
        case 'SET_PREVIEW':
            return {
                ...state,
                preview: { ...state.preview, ...action.preview },
            };
        case 'SET_UI':
            return {
                ...state,
                ui: { ...state.ui, ...action.ui },
            };
        case 'SAVED':
            return {
                ...state,
                ui: { ...state.ui, saving: false, dirty: false },
            };
        default:
            return state;
    }
}

export function AppProvider( { children } ) {
    const [ state, dispatch ] = useReducer( reducer, initialState );

    useEffect( () => {
        fetchSettings()
            .then( ( data ) => {
                dispatch( {
                    type: 'INIT_LOADED',
                    settings: data.settings,
                    meta: {
                        available_post_types: data.available_post_types,
                        available_taxonomies: data.available_taxonomies,
                        excluded_posts: data.excluded_posts,
                        excluded_terms_resolved: data.excluded_terms,
                        featured_posts_resolved: data.featured_posts_resolved || [],
                        llms_url: data.llms_url,
                        is_first_run: data.is_first_run || false,
                    },
                } );
            } )
            .catch( () => {
                dispatch( {
                    type: 'SET_UI',
                    ui: { loaded: true },
                } );
            } );
    }, [] );

    return (
        <AppContext.Provider value={ { state, dispatch } }>
            { children }
        </AppContext.Provider>
    );
}

export function useAppState() {
    return useContext( AppContext );
}
