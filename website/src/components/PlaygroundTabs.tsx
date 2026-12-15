const labels = { demos: "Demos", api: "API docs", compat: "Pretext" };
export type PlaygroundTab = keyof typeof labels;
export default function PlaygroundTabs({
  value,
  onChange,
}: {
  value: PlaygroundTab;
  onChange: (tab: PlaygroundTab) => void;
}) {
  return (
    <div
      className="flex flex-wrap gap-x-5 gap-y-2 mb-10 font-mono text-s border-b border-base/15"
      role="group"
      aria-label="Playground views"
    >
      {(Object.keys(labels) as PlaygroundTab[]).map((tab) => (
        <button
          key={tab}
          type="button"
          aria-pressed={tab === value}
          onClick={() => onChange(tab)}
          className={`cursor-pointer uppercase tracking-wider pb-1 mb-[-1px] border-b-2 ${tab === value ? "text-base border-base" : "text-base/60 hover:text-base border-transparent"}`}
        >
          {labels[tab]}
        </button>
      ))}
    </div>
  );
}
