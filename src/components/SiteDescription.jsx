import { TextareaControl } from '@wordpress/components';
import { __ } from '@wordpress/i18n';
import { useSettings } from '../hooks/useSettings';

export default function SiteDescription() {
    const { settings, updateSettings } = useSettings();

    return (
        <div className="as-mb-6">
            <TextareaControl
                label={ __( 'Site Description', 'agentsurge-wp' ) }
                help={ __( 'Appears as the blockquote under your site title in llms.txt.', 'agentsurge-wp' ) }
                value={ settings.site_description }
                rows={ 3 }
                onChange={ ( value ) => updateSettings( { site_description: value } ) }
                __nextHasNoMarginBottom
            />
        </div>
    );
}
