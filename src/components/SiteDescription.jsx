import { TextareaControl } from '@wordpress/components';
import { __ } from '@wordpress/i18n';
import { useSettings } from '../hooks/useSettings';

export default function SiteDescription() {
    const { settings, updateSettings } = useSettings();

    return (
        <div>
            <TextareaControl
                label={ __( 'Site Description', 'agentsurge-wp' ) }
                help={ __(
                    'Appears as the introductory blockquote in llms.txt. Auto-filled from your site data if left unchanged.',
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
