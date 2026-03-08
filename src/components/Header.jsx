import { __ } from '@wordpress/i18n';
import { useSettings } from '../hooks/useSettings';

export default function Header() {
    const { meta } = useSettings();

    return (
        <div className="as-mb-6">
            <h1 className="as-text-2xl as-font-bold as-text-wp-gray-800 as-mb-2">
                { __( 'AgentSurge', 'agentsurge-wp' ) }
                <span className="as-text-base as-font-normal as-text-wp-gray-400 as-ml-2">
                    LLMs.txt Generator
                </span>
            </h1>
            { meta.llms_url && (
                <div className="as-flex as-items-center as-gap-3 as-text-sm as-text-wp-gray-500">
                    <span>{ __( 'Live at:', 'agentsurge-wp' ) }</span>
                    <a
                        href={ meta.llms_url }
                        target="_blank"
                        rel="noopener noreferrer"
                        className="as-text-wp-blue hover:as-text-wp-blue-hover as-underline"
                    >
                        llms.txt
                    </a>
                    <span className="as-text-wp-gray-300">|</span>
                    <a
                        href={ meta.llms_full_url }
                        target="_blank"
                        rel="noopener noreferrer"
                        className="as-text-wp-blue hover:as-text-wp-blue-hover as-underline"
                    >
                        llms-full.txt
                    </a>
                </div>
            ) }
        </div>
    );
}
