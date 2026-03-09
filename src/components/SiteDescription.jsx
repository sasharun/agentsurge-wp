import { TextareaControl } from '@wordpress/components';
import { __ } from '@wordpress/i18n';
import { useSettings } from '../hooks/useSettings';

export default function SiteDescription() {
    const { settings, updateSettings } = useSettings();

    return (
        <div>
            <TextareaControl
                label={ __( 'Intro Blockquote', 'agentsurge-wp' ) }
                help={ __(
                    'Appears as > blockquote below the title. Describe what your site is about in 1–3 sentences for AI agents.',
                    'agentsurge-wp'
                ) }
                value={ settings.site_description }
                rows={ 3 }
                onChange={ ( value ) =>
                    updateSettings( { site_description: value } )
                }
                __nextHasNoMarginBottom
            />
        </div>
    );
}
