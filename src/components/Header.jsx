import { useSettings } from '../hooks/useSettings';

function FileLink( { url, label } ) {
    if ( ! url ) return null;
    return (
        <a
            href={ url }
            target="_blank"
            rel="noopener noreferrer"
            className="as-flex as-items-center as-gap-1.5 as-text-[13px] as-text-neutral-500 hover:as-text-neutral-900 as-transition-colors as-duration-150 as-no-underline"
        >
            <span className="as-w-1.5 as-h-1.5 as-rounded-full as-bg-green-500 as-flex-shrink-0" />
            { label }
            <span className="as-text-neutral-400 as-text-xs">↗</span>
        </a>
    );
}

export default function Header() {
    const { meta } = useSettings();

    return (
        <div className="as-flex as-items-center as-justify-between as-h-[52px] as-px-6 as-bg-neutral-0 as-border-b as-border-neutral-200 as-mb-0">
            <span className="as-text-[15px] as-font-bold as-text-neutral-900 as-tracking-tight">
                AgentSurge
            </span>
            <div className="as-flex as-items-center as-gap-5">
                <FileLink url={ meta.llms_url } label="llms.txt" />
                <FileLink url={ meta.llms_full_url } label="llms-full.txt" />
            </div>
        </div>
    );
}
