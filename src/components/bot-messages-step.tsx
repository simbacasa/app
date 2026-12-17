import { BackToSimbaCasa } from "./v6/back-link";
import { OnboardingStage } from "./onboarding-steps";

/** Shown after signing in when the bot can't write to the person yet. */
export function BotMessagesStep({ bot, retryHref, retried, de = false }: {
  bot: string | null;
  retryHref: string;
  retried: boolean;
  de?: boolean;
}) {
  const open = bot ? `https://t.me/${bot}?start=join` : "https://t.me";
  return (
    <div className="mx-auto max-w-md px-5 pt-8 pb-12 sm:pt-14">
      <BackToSimbaCasa de={de} />
      <OnboardingStage>{de ? "Nachrichten" : "Messages"}</OnboardingStage>
      <h1 className="v6-h1">{de ? "Bleib in Kontakt." : "Stay connected."}</h1>
      <p className="mt-3 text-body text-ink-muted">
        {de ? "Unser Telegram-Bot kann dir gerade keine Nachrichten schicken. Öffne den Chat, um Updates zu deiner Bewerbung und deinem Konto zu erhalten."
          : "Our Telegram bot can’t message you yet. Open the chat to receive updates about your application and account."}
      </p>
      <ol className="mt-5 list-decimal space-y-2 pl-5 text-body">
        <li>{de ? <>Öffne {bot ? <b>@{bot}</b> : "den SimbaCasa-Bot"} in Telegram.</> : <>Open {bot ? <b>@{bot}</b> : "the SimbaCasa bot"} in Telegram.</>}</li>
        <li>{de ? <>Tippe auf <b>Start</b>.</> : <>Press <b>Start</b>.</>}</li>
        <li>{de ? <>Komm hierher zurück und tippe auf <b>Weiter</b>.</> : <>Come back here and press <b>Continue</b>.</>}</li>
      </ol>
      {retried && (
        <p role="status" className="mt-4 text-sm text-ink-muted">
          {de ? "Wir können dir noch keine Nachrichten schicken. Tippe im Chat auf Start und versuche es erneut."
            : "We still can’t message you. Make sure you pressed Start in the bot’s chat, then try again."}
        </p>
      )}
      <div className="mt-6 flex flex-wrap gap-3">
        <a href={open} target="_blank" rel="noopener noreferrer" className="btn btn-primary">{de ? "Bot öffnen" : "Open the bot"}</a>
        <a href={retryHref} className="btn btn-secondary">{de ? "Weiter" : "Continue"}</a>
      </div>
    </div>
  );
}
