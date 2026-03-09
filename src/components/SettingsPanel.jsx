import SiteDescription from './SiteDescription';
import FeaturedPosts from './FeaturedPosts';
import PostTypeSelector from './PostTypeSelector';
import PostExcluder from './PostExcluder';
import TermExcluder from './TermExcluder';
import CustomSections from './CustomSections';
import ToolsSection from './ToolsSection';
import FirstRunNotice from './FirstRunNotice';

function Divider() {
    return <div className="as-border-t as-border-neutral-100 as-my-5" />;
}

export default function SettingsPanel() {
    return (
        <div className="as-bg-neutral-0 as-border as-border-neutral-200 as-rounded-lg as-overflow-hidden">
            <FirstRunNotice />
            <div className="as-p-6">
                <SiteDescription />
                <Divider />
                <FeaturedPosts />
                <Divider />
                <PostTypeSelector />
                <Divider />
                <PostExcluder />
                <Divider />
                <TermExcluder />
                <Divider />
                <CustomSections />
                <Divider />
                <ToolsSection />
            </div>
        </div>
    );
}
