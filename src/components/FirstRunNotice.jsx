import { useState } from '@wordpress/element';
import { useSettings } from '../hooks/useSettings';

export default function FirstRunNotice() {
    const { meta } = useSettings();
    const [ dismissed, setDismissed ] = useState( false );

    if ( ! meta.is_first_run || dismissed ) return null;

    return (
        <div className="as-flex as-items-center as-justify-between as-px-4 as-py-2.5 as-mb-0 as-bg-amber-50 as-border-l-[3px] as-border-amber-500 as-text-[13px] as-text-amber-900">
            <span>
                ✦ Smart defaults configured from your site data. Review and{ ' ' }
                <strong>Save Settings</strong> to apply.
            </span>
            <button
                type="button"
                onClick={ () => setDismissed( true ) }
                className="as-text-amber-600 hover:as-text-amber-900 as-ml-4 as-text-lg as-leading-none as-cursor-pointer as-bg-transparent as-border-0 as-p-0"
                aria-label="Dismiss"
            >
                ×
            </button>
        </div>
    );
}
