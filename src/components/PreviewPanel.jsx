import { __ } from '@wordpress/i18n';
import { useState } from '@wordpress/element';
import { usePreview } from '../hooks/usePreview';
import PreviewContent from './PreviewContent';
import StatsBar from './StatsBar';

export default function PreviewPanel() {
    const { preview, setTab, setViewMode } = usePreview();
    const [ copied, setCopied ]            = useState( false );

    function handleCopy() {
        if ( ! preview.content ) return;
        navigator.clipboard.writeText( preview.content ).then( () => {
            setCopied( true );
            setTimeout( () => setCopied( false ), 1500 );
        } );
    }

    return (
        <div className="as-bg-neutral-0 as-border as-border-neutral-200 as-rounded-lg as-overflow-hidden">
            { /* Tab bar */ }
            <div className="as-flex as-items-center as-justify-between as-px-4 as-border-b as-border-neutral-200 as-bg-neutral-50">
                <div className="as-flex as-gap-0">
                    { [ 'summary', 'full' ].map( ( tab ) => (
                        <button
                            key={ tab }
                            type="button"
                            onClick={ () => setTab( tab ) }
                            className={ `as-px-3 as-py-3 as-text-[13px] as-font-medium as-border-b-2 as-transition-colors as-duration-100 as-cursor-pointer as-bg-transparent as-border-x-0 as-border-t-0 ${
                                preview.activeTab === tab
                                    ? 'as-border-b-neutral-900 as-text-neutral-900'
                                    : 'as-border-b-transparent as-text-neutral-400 hover:as-text-neutral-700'
                            }` }
                        >
                            { tab === 'summary' ? 'llms.txt' : 'llms-full.txt' }
                        </button>
                    ) ) }
                </div>

                <div className="as-flex as-items-center as-gap-3">
                    { /* Source / Rendered toggle */ }
                    <span className="as-text-[12px]">
                        { [ 'source', 'rendered' ].map( ( mode, i ) => (
                            <span key={ mode }>
                                { i > 0 && (
                                    <span className="as-text-neutral-300 as-mx-1">·</span>
                                ) }
                                <button
                                    type="button"
                                    onClick={ () => setViewMode( mode ) }
                                    className={ `as-cursor-pointer as-bg-transparent as-border-0 as-p-0 as-font-medium as-transition-colors as-duration-100 ${
                                        preview.viewMode === mode
                                            ? 'as-text-neutral-900'
                                            : 'as-text-neutral-400 hover:as-text-neutral-700'
                                    }` }
                                >
                                    { mode === 'source'
                                        ? __( 'Source', 'agentsurge-wp' )
                                        : __( 'Rendered', 'agentsurge-wp' ) }
                                </button>
                            </span>
                        ) ) }
                    </span>

                    { /* Copy button */ }
                    <button
                        type="button"
                        onClick={ handleCopy }
                        disabled={ ! preview.content || preview.loading }
                        className="as-text-[12px] as-px-2 as-py-0.5 as-rounded as-border as-border-neutral-200 as-text-neutral-500 hover:as-text-neutral-900 hover:as-border-neutral-300 as-transition-colors as-duration-100 as-cursor-pointer as-bg-transparent disabled:as-opacity-30 disabled:as-cursor-not-allowed"
                    >
                        { copied ? __( 'Copied!', 'agentsurge-wp' ) : __( 'Copy', 'agentsurge-wp' ) }
                    </button>
                </div>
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
