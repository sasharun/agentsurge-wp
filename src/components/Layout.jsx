export default function Layout( { main, sidebar } ) {
    return (
        <div className="as-flex as-gap-5 as-items-start as-pt-5 as-px-6 as-pb-8">
            <div className="as-flex-1 as-min-w-0">{ main }</div>
            <div className="as-w-[400px] as-flex-shrink-0 as-sticky as-top-[32px]">
                { sidebar }
            </div>
        </div>
    );
}
