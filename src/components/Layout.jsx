export default function Layout( { main, sidebar } ) {
    return (
        <div className="as-flex as-gap-6 as-items-start">
            <div className="as-flex-1 as-min-w-0">{ main }</div>
            <div className="as-w-[420px] as-flex-shrink-0 as-sticky as-top-[46px]">
                { sidebar }
            </div>
        </div>
    );
}
