import { Button, Notice } from '@wordpress/components';
import { __ } from '@wordpress/i18n';
import { useState } from '@wordpress/element';
import { useSettings } from '../hooks/useSettings';

export default function ToolsSection() {
    const { ui, save, regenerate } = useSettings();
    const [ flushed, setFlushed ] = useState( false );
    const [ regenerating, setRegenerating ] = useState( false );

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
        <div className="as-border-t as-border-wp-gray-200 as-pt-6 as-mt-6">
            <div className="as-flex as-items-center as-gap-3">
                <Button
                    variant="primary"
                    onClick={ save }
                    isBusy={ ui.saving }
                    disabled={ ui.saving || ! ui.dirty }
                >
                    { ui.saving
                        ? __( 'Saving...', 'agentsurge-wp' )
                        : __( 'Save Settings', 'agentsurge-wp' ) }
                </Button>
                <Button variant="secondary" onClick={ handleRegenerate } isBusy={ regenerating } disabled={ regenerating }>
                    { __( 'Regenerate', 'agentsurge-wp' ) }
                </Button>
                { ui.dirty && (
                    <span className="as-text-xs as-text-wp-gray-400 as-italic">
                        { __( 'Unsaved changes', 'agentsurge-wp' ) }
                    </span>
                ) }
            </div>
            { flushed && (
                <Notice
                    status="success"
                    isDismissible={ false }
                    className="as-mt-3"
                >
                    { __( 'Cache cleared! LLMs.txt regenerated.', 'agentsurge-wp' ) }
                </Notice>
            ) }
        </div>
    );
}
