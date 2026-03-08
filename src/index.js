import { createRoot } from '@wordpress/element';
import { Spinner } from '@wordpress/components';
import { AppProvider, useAppState } from './context/AppContext';
import Header from './components/Header';
import Layout from './components/Layout';
import './index.css';

function AppContent() {
    const { state } = useAppState();

    if ( ! state.ui.loaded ) {
        return (
            <div className="as-flex as-items-center as-justify-center as-py-20">
                <Spinner />
            </div>
        );
    }

    return (
        <>
            <Header />
            <Layout
                main={ <div className="as-text-wp-gray-500 as-p-6">Settings panel coming soon...</div> }
                sidebar={ <div className="as-text-wp-gray-500 as-p-6">Preview panel coming soon...</div> }
            />
        </>
    );
}

function App() {
    return (
        <AppProvider>
            <AppContent />
        </AppProvider>
    );
}

const container = document.getElementById( 'agentsurge-app' );
if ( container ) {
    const root = createRoot( container );
    root.render( <App /> );
}
