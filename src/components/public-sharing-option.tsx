export function PublicSharingOption({ checked, onChange }: {
  checked: boolean;
  onChange: (value: boolean) => void;
}) {
  return <section className="space-y-2 bg-page/35 px-3 py-2">
    <label className="flex min-h-11 cursor-pointer items-start gap-3 py-1">
      <input type="checkbox" checked={checked} className="mt-1 size-4 shrink-0" onChange={event => onChange(event.target.checked)} />
      <span className="space-y-1">
        <span className="block font-retro text-lg text-petrol">Allow sharing beyond the community</span>
        <span className="block text-sm text-ink-muted">Anyone with the link can view a preview without being a SimbaCasa member. Your profile and contact details remain private.</span>
        <span className="block text-xs text-ink-muted">By default, only approved SimbaCasa members who have completed their identity check can view your post.</span>
      </span>
    </label>
    {checked && <p className="pl-7 text-xs text-ink-muted">You can turn the public link off later. Copies already shared may remain.</p>}
  </section>;
}
