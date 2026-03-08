import { Spinner } from '@wordpress/components';
import { renderMarkdown } from '../utils/markdown';

export default function PreviewContent( { content, loading, viewMode } ) {
    if ( loading ) {
        return (
            <div className="as-flex as-items-center as-justify-center as-h-64">
                <Spinner />
            </div>
        );
    }

    if ( viewMode === 'rendered' ) {
        return (
            <div
                className="as-prose as-p-4 as-max-h-[500px] as-overflow-auto as-text-sm as-leading-relaxed"
                dangerouslySetInnerHTML={ { __html: renderMarkdown( content ) } }
            />
        );
    }

    return (
        <pre className="as-p-4 as-max-h-[500px] as-overflow-auto as-text-xs as-leading-6 as-font-mono as-text-green-400 as-bg-wp-gray-800 as-rounded-b as-whitespace-pre-wrap as-break-words">
            { content || 'No content generated yet.' }
        </pre>
    );
}
