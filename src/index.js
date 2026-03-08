import { createRoot } from '@wordpress/element';
import { Spinner } from '@wordpress/components';
import { AppProvider, useAppState } from './context/AppContext';
import Header from './components/Header';
import Layout from './components/Layout';
import SettingsPanel from './components/SettingsPanel';
import PreviewPanel from './components/PreviewPanel';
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
                main={ <SettingsPanel /> }
                sidebar={ <PreviewPanel /> }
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
