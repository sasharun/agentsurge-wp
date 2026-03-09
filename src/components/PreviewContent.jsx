import { __ } from '@wordpress/i18n';

export default function PreviewContent( { content, loading } ) {
    if ( loading ) {
        return (
            <div className="as-flex as-flex-col as-gap-2 as-p-5 as-bg-neutral-950 as-min-h-[200px]">
                { [ '60%', '80%', '45%', '70%', '55%' ].map( ( w, i ) => (
                    <div
                        key={ i }
                        style={ { width: w } }
                        className="as-h-3 as-bg-neutral-800 as-rounded as-animate-pulse"
                    />
                ) ) }
            </div>
        );
    }

    return (
        <pre className="as-p-5 as-max-h-[520px] as-overflow-auto as-text-[12px] as-leading-[1.7] as-font-mono as-text-neutral-200 as-bg-neutral-950 as-whitespace-pre-wrap as-break-words as-m-0">
            { content || __( 'No content generated yet.', 'agentsurge-wp' ) }
        </pre>
    );
}
