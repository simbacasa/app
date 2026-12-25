export function NavigationLoading({ label }: { label: string }) {
  return (
    <div role="status" className="mx-auto max-w-4xl px-4 py-8 text-petrol sm:px-6">
      <p className="font-retro text-xl">Loading {label}…</p>
      <div aria-hidden="true" className="mt-3 flex gap-1">
        {[0, 1, 2, 3].map(segment => (
          <span key={segment} className="h-2 w-5 border border-petrol/60 bg-petrol-tint" />
        ))}
      </div>
    </div>
  );
}
