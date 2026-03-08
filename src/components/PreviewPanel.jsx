import { Button, ButtonGroup } from '@wordpress/components';
import { __ } from '@wordpress/i18n';
import { usePreview } from '../hooks/usePreview';
import PreviewContent from './PreviewContent';
import StatsBar from './StatsBar';

export default function PreviewPanel() {
    const { preview, setTab, setViewMode } = usePreview();

    return (
        <div className="as-bg-white as-border as-border-wp-gray-300 as-rounded as-overflow-hidden">
            { /* Header */ }
            <div className="as-flex as-items-center as-justify-between as-px-4 as-py-3 as-border-b as-border-wp-gray-200">
                <span className="as-font-semibold as-text-sm as-text-wp-gray-700">
                    { __( 'Preview', 'agentsurge-wp' ) }
                </span>
                <ButtonGroup>
                    <Button
                        variant={ preview.activeTab === 'summary' ? 'primary' : 'secondary' }
                        size="small"
                        onClick={ () => setTab( 'summary' ) }
                    >
                        llms.txt
                    </Button>
                    <Button
                        variant={ preview.activeTab === 'full' ? 'primary' : 'secondary' }
                        size="small"
                        onClick={ () => setTab( 'full' ) }
                    >
                        llms-full.txt
                    </Button>
                </ButtonGroup>
            </div>

            { /* View mode toggle */ }
            <div className="as-flex as-gap-1 as-px-4 as-pt-2">
                { [ 'source', 'rendered' ].map( ( mode ) => (
                    <button
                        key={ mode }
                        type="button"
                        onClick={ () => setViewMode( mode ) }
                        className={ `as-text-xs as-px-2 as-py-1 as-rounded ${
                            preview.viewMode === mode
                                ? 'as-bg-wp-gray-700 as-text-white'
                                : 'as-text-wp-gray-400 hover:as-text-wp-gray-600'
                        }` }
                    >
                        { mode === 'source'
                            ? __( 'Source', 'agentsurge-wp' )
                            : __( 'Rendered', 'agentsurge-wp' ) }
                    </button>
                ) ) }
            </div>

            { /* Content */ }
            <PreviewContent
                content={ preview.content }
                loading={ preview.loading }
                viewMode={ preview.viewMode }
            />

            { /* Stats */ }
            <StatsBar stats={ preview.stats } />
        </div>
    );
}
