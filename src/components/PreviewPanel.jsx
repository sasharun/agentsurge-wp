import { __ } from '@wordpress/i18n';
import { useState } from '@wordpress/element';
import { usePreview } from '../hooks/usePreview';
import PreviewContent from './PreviewContent';
import StatsBar from './StatsBar';

export default function PreviewPanel() {
    const { preview }       = usePreview();
    const [ copied, setCopied ] = useState( false );

    function handleCopy() {
        if ( ! preview.content ) return;
        navigator.clipboard.writeText( preview.content ).then( () => {
            setCopied( true );
            setTimeout( () => setCopied( false ), 1500 );
        } );
    }

    return (
        <div className="as-bg-neutral-0 as-border as-border-neutral-200 as-rounded-lg as-overflow-hidden">
            { /* Header */ }
            <div className="as-flex as-items-center as-justify-between as-px-4 as-py-2.5 as-border-b as-border-neutral-200 as-bg-neutral-50">
                <span className="as-text-[13px] as-font-medium as-text-neutral-600">
                    llms.txt
                </span>
                <button
                    type="button"
                    onClick={ handleCopy }
                    disabled={ ! preview.content || preview.loading }
                    className="as-text-[12px] as-px-2 as-py-0.5 as-rounded as-border as-border-neutral-200 as-text-neutral-500 hover:as-text-neutral-900 hover:as-border-neutral-300 as-transition-colors as-duration-100 as-cursor-pointer as-bg-transparent disabled:as-opacity-30 disabled:as-cursor-not-allowed"
                >
                    { copied ? __( 'Copied!', 'agentsurge-wp' ) : __( 'Copy', 'agentsurge-wp' ) }
                </button>
            </div>

            { /* Content */ }
            <PreviewContent content={ preview.content } loading={ preview.loading } />

            { /* Stats */ }
            <StatsBar stats={ preview.stats } />
        </div>
    );
}
