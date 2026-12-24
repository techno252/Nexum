export default function Loading() {
  return (
    <div role="status" className="gutter animate-pulse pt-28">
      <span className="sr-only">Loading</span>
      <div className="h-10 w-64 rounded-lg bg-white/7" />
      <div className="mt-12 flex gap-5 overflow-hidden">
        {Array.from({ length: 8 }, (_, i) => <div key={i} className="aspect-2/3 w-[180px] shrink-0 rounded-card bg-white/6" />)}
      </div>
    </div>
  );
}
