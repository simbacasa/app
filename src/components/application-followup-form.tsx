import { BackToSimbaCasa } from "./v6/back-link";
import { WindowTitleBar } from "./v6/window-title-bar";

export function ApplicationFollowupForm({ question, requestedAt, de, retry, returnTo }: {
  question: string | null;
  requestedAt: Date;
  de: boolean;
  retry: boolean;
  returnTo: "verify" | "join";
}) {
  return <div className="mx-auto max-w-xl px-5 py-10">
    <BackToSimbaCasa de={de} />
    <section className="special-window">
      <WindowTitleBar label={de ? "Deine Bewerbung" : "Your application"} />
      <form action="/api/join/followup" method="post" className="space-y-4 p-5 sm:p-8">
        <h1 className="v6-h1">{de ? "Eine kurze Rückfrage" : "A quick follow-up"}</h1>
        <p className="whitespace-pre-wrap">{question}</p>
        <p className="text-sm text-ink-muted">{de ? "Bitte sende hier keine Ausweisdaten oder Fotos." : "Please leave out identity document details and photos."}</p>
        <label className="block">
          <span className="label">{de ? "Deine Antwort" : "Your reply"}</span>
          <textarea name="answer" className="field" rows={4} maxLength={2000} required />
        </label>
        <input type="hidden" name="requestedAt" value={requestedAt.toISOString()} />
        <input type="hidden" name="returnTo" value={returnTo} />
        <input type="hidden" name="lang" value={de ? "de" : "en"} />
        {retry && <p role="alert">{de ? "Deine Antwort konnte nicht gespeichert werden. Versuche es erneut." : "We couldn’t save your reply. Please try again."}</p>}
        <button className="btn btn-primary">{de ? "Antwort senden" : "Send reply"}</button>
      </form>
    </section>
  </div>;
}
