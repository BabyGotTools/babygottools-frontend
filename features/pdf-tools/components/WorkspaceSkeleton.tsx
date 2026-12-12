/** Placeholder matching the workspace grid footprint while the chunk loads. */
export default function WorkspaceSkeleton() {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-space-md animate-pulse" aria-busy="true">
      <div className="lg:col-span-7 flex flex-col gap-space-sm">
        <div className="h-40 rounded-xl bg-surface-container-low" />
        <div className="h-64 rounded-xl bg-surface-container-low" />
      </div>
      <div className="lg:col-span-5 flex flex-col gap-space-sm">
        <div className="h-72 rounded-xl bg-surface-container-low" />
      </div>
      <span className="sr-only">Loading workspace…</span>
    </div>
  );
}

