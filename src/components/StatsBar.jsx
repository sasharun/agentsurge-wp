import { __ } from '@wordpress/i18n';

function formatBytes( bytes ) {
    if ( bytes < 1024 ) return bytes + ' B';
    return ( bytes / 1024 ).toFixed( 1 ) + ' KB';
}

export default function StatsBar( { stats } ) {
    if ( ! stats ) return null;

    return (
        <div className="as-flex as-gap-4 as-text-xs as-text-wp-gray-400 as-px-4 as-py-2 as-bg-wp-gray-50 as-border-t as-border-wp-gray-200">
            <span>
                { stats.post_count }{ ' ' }
                { __( 'posts', 'agentsurge-wp' ) }
            </span>
            <span>~{ ( stats.estimated_tokens ?? 0 ).toLocaleString() } tokens</span>
            <span>{ formatBytes( stats.file_size_bytes ?? 0 ) }</span>
        </div>
    );
}
