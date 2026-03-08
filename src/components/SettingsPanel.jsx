import SiteDescription from './SiteDescription';
import PostTypeSelector from './PostTypeSelector';
import ToolsSection from './ToolsSection';

export default function SettingsPanel() {
    return (
        <div className="as-bg-white as-border as-border-wp-gray-300 as-rounded as-p-6">
            <SiteDescription />
            <PostTypeSelector />
            <ToolsSection />
        </div>
    );
}
