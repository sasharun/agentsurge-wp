import { __ } from '@wordpress/i18n';

function formatBytes( bytes ) {
    const b = bytes ?? 0;
    if ( b < 1024 ) return b + ' B';
    return ( b / 1024 ).toFixed( 1 ) + ' KB';
}

function Stat( { value, label } ) {
    return (
        <div className="as-flex as-flex-col as-items-start">
            <span className="as-text-[14px] as-font-semibold as-text-neutral-700 as-tabular-nums">
                { value }
            </span>
            <span className="as-text-[11px] as-text-neutral-400">{ label }</span>
        </div>
    );
}

export default function StatsBar( { stats } ) {
    if ( ! stats ) return null;

    return (
        <div className="as-flex as-gap-6 as-px-5 as-py-3 as-bg-neutral-50 as-border-t as-border-neutral-200">
            <Stat
                value={ ( stats.post_count ?? 0 ).toLocaleString() }
                label={ __( 'posts', 'agentsurge-wp' ) }
            />
            <Stat
                value={ '~' + ( stats.estimated_tokens ?? 0 ).toLocaleString() }
                label="tokens"
            />
            <Stat
                value={ formatBytes( stats.file_size_bytes ) }
                label="size"
            />
        </div>
    );
}
