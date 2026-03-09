import { __ } from '@wordpress/i18n';
import { useState } from '@wordpress/element';
import { useSettings } from '../hooks/useSettings';

export default function ToolsSection() {
    const { ui, save, regenerate } = useSettings();
    const [ regenerating, setRegenerating ] = useState( false );
    const [ flushed, setFlushed ]           = useState( false );

    async function handleRegenerate() {
        if ( regenerating ) return;
        setFlushed( false );
        setRegenerating( true );
        try {
            await regenerate();
            setFlushed( true );
            setTimeout( () => setFlushed( false ), 3000 );
        } finally {
            setRegenerating( false );
        }
    }

    return (
        <div>
            <div className="as-flex as-items-center as-gap-2.5 as-flex-wrap">
                { /* Primary: Save */ }
                <button
                    type="button"
                    onClick={ save }
                    disabled={ ui.saving || ! ui.dirty }
                    className="as-inline-flex as-items-center as-px-3.5 as-py-1.5 as-text-[13px] as-font-medium as-rounded-md as-transition-colors as-duration-150 as-cursor-pointer as-border-0
                        as-bg-neutral-900 as-text-neutral-0
                        hover:as-bg-neutral-700
                        disabled:as-bg-neutral-200 disabled:as-text-neutral-400 disabled:as-cursor-not-allowed"
                >
                    { ui.saving
                        ? __( 'Saving…', 'agentsurge-wp' )
                        : __( 'Save Settings', 'agentsurge-wp' ) }
                </button>

                { /* Secondary: Regenerate */ }
                <button
                    type="button"
                    onClick={ handleRegenerate }
                    disabled={ regenerating }
                    className="as-inline-flex as-items-center as-px-3.5 as-py-1.5 as-text-[13px] as-font-medium as-rounded-md as-transition-colors as-duration-150 as-cursor-pointer as-border
                        as-bg-neutral-0 as-border-neutral-200 as-text-neutral-700
                        hover:as-bg-neutral-50 hover:as-border-neutral-300
                        disabled:as-text-neutral-400 disabled:as-cursor-not-allowed"
                >
                    { regenerating
                        ? __( 'Regenerating…', 'agentsurge-wp' )
                        : __( 'Regenerate', 'agentsurge-wp' ) }
                </button>

                { ui.dirty && ! ui.saving && (
                    <span className="as-text-[12px] as-text-neutral-400 as-italic">
                        { __( 'Unsaved changes', 'agentsurge-wp' ) }
                    </span>
                ) }
            </div>

            { flushed && (
                <div className="as-mt-3 as-flex as-items-center as-gap-1.5 as-text-[13px] as-text-green-500">
                    <span>✓</span>
                    <span>{ __( 'Cache cleared — llms.txt regenerated.', 'agentsurge-wp' ) }</span>
                </div>
            ) }
        </div>
    );
}
