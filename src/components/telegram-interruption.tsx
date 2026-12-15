import Link from "next/link";
import { TelevisionInterruption } from "./v6/television-interruption";

export function TelegramInterruption({ retry, reason, de = false }: {
  retry: string;
  reason: "membership" | "sign-in";
  de?: boolean;
}) {
  const membership = reason === "membership";
  return <div className="grid min-h-[min(34rem,65dvh)] place-items-center">
    <TelevisionInterruption message="SIGNAL INTERRUPTED" headline={de ? "Eine kleine Störung." : "A little hiccup."}
      actions={<>
        <a href={retry} className="btn btn-primary">{de ? "Erneut versuchen" : "Try again"}</a>
        <Link href={de ? "/?lang=de" : "/"} className="v6-link inline-flex min-h-11 items-center">{de ? "Zur Startseite" : "Take me home"}</Link>
      </>}>
      <span lang={de ? "de" : "en"}>{membership
        ? de ? "Wir konnten deine Telegram-Mitgliedschaft gerade nicht prüfen. Versuch es gleich noch einmal."
          : "We couldn't check your Telegram membership right now. Please try again in a moment."
        : de ? "Die Anmeldung über Telegram wurde unterbrochen. Versuch es gleich noch einmal."
          : "Telegram sign-in was interrupted. Please try again in a moment."}</span>
    </TelevisionInterruption>
  </div>;
}
