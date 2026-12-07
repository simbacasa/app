"use client";

/** How I can be reached: my @username (if I have one) or a temporary contact link. Never a phone number. */
export function IntroShareFields({ hasUsername, kind, setKind, url, setUrl }: {
  hasUsername: boolean; kind: "username" | "link"; setKind: (k: "username" | "link") => void;
  url: string; setUrl: (u: string) => void;
}) {
  return (
    <fieldset className="mt-3 space-y-2">
      <legend className="text-sm font-medium">How can they reach you?</legend>
      {hasUsername && (
        <label className="flex items-center gap-2 text-sm">
          <input type="radio" checked={kind === "username"} onChange={() => setKind("username")} /> My Telegram @username
        </label>
      )}
      <label className="flex items-center gap-2 text-sm">
        <input type="radio" checked={kind === "link"} onChange={() => setKind("link")} /> A temporary contact link
      </label>
      {kind === "link" && (
        <div>
          <input className="field" inputMode="url" placeholder="https://t.me/contact/…" value={url}
                 onChange={(e) => setUrl(e.target.value)} aria-label="Temporary Telegram contact link" />
          <p className="mt-1 text-xs text-ink-muted">
            In Telegram: Settings → your profile → QR code / link. It expires, and works without a username.
          </p>
        </div>
      )}
      <p className="text-xs text-ink-muted">Shared only if they accept. We never ask for your phone number.</p>
    </fieldset>
  );
}
