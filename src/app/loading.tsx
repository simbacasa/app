/** Loading: quiet. A thin petrol line that moves, and words for screen readers. */
export default function Loading() {
  return (
    <div role="status" className="mx-auto max-w-6xl px-5 pt-10 lg:px-6">
      <div className="h-0.5 w-full overflow-hidden bg-[#E8E1D6]">
        <div className="h-full w-1/3 animate-[v6-load_1.2s_ease-in-out_infinite] bg-petrol motion-reduce:animate-none" />
      </div>
      <p className="mt-3 text-sm text-ink-muted">Loading…</p>
    </div>
  );
}
