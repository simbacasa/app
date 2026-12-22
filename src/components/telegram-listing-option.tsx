import { telegramListingAction, type TelegramListingPreview } from "@/lib/telegram-listing-preview";

export function TelegramListingOption({ checked, onChange, preview, artwork, artworkLabel }: {
  checked: boolean; onChange: (value: boolean) => void; preview: TelegramListingPreview; artwork: string; artworkLabel?: string;
}) {
  return <section className="space-y-2 py-3">
    <label className="flex min-h-11 cursor-pointer items-start gap-2 py-2">
      <input type="checkbox" checked={checked} className="mt-1" onChange={event => onChange(event.target.checked)} />
      <span>
        <span className="block font-retro text-lg text-petrol">Also share on Telegram</span>
        <span className="block text-sm text-ink-muted">Share a preview with our Telegram community. Your profile and contact details won&apos;t be included.</span>
      </span>
    </label>
    {checked && <>
      <div className="grid grid-cols-[minmax(0,5rem)_minmax(0,1fr)] items-start gap-3 border border-stone-300 bg-paper p-3 break-words">
        <figure><img src={artwork} alt="" className="aspect-square w-full object-cover" />
          {artworkLabel && <figcaption className="mt-1 text-[0.625rem] text-ink-muted">{artworkLabel}</figcaption>}</figure>
        <div>
          <p className="font-retro text-sm text-petrol">Telegram preview</p>
          <p className="public-card-title text-petrol">{preview.title}</p>
          <p className="text-sm text-ink-muted">{[preview.location, preview.dates, preview.price].filter(Boolean).join(" · ")}</p>
          <p className="mt-1 font-retro text-sm text-petrol">{telegramListingAction(preview.kind)}</p>
        </div>
      </div>
      <p className="text-xs text-ink-muted">You can turn sharing off when you edit this post. Copies already forwarded may remain on Telegram.</p>
    </>}
  </section>;
}
