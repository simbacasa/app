import { OnboardingStage } from "./onboarding-steps";

/** Shown after signing in when the bot can't write to the person yet. */
export function BotMessagesStep({ bot, retryHref, retried }: {
  bot: string | null;
  retryHref: string;
  retried: boolean;
}) {
  const open = bot ? `https://t.me/${bot}?start=join` : "https://t.me";
  return (
    <div className="mx-auto max-w-md px-5 pt-8 pb-12 sm:pt-14">
      <OnboardingStage>Messages</OnboardingStage>
      <h1 className="v6-h1">Let SimbaCasa message you.</h1>
      <p className="mt-3 text-body text-ink-muted">
        We tell you on Telegram when you’re approved, how your ID check went, and anything about your posts.
        Right now our bot can’t write to you.
      </p>
      <ol className="mt-5 list-decimal space-y-2 pl-5 text-body">
        <li>Open {bot ? <b>@{bot}</b> : "the SimbaCasa bot"} in Telegram.</li>
        <li>Press <b>Start</b>.</li>
        <li>Come back here and press <b>Continue</b>.</li>
      </ol>
      {retried && (
        <p role="status" className="mt-4 text-sm text-ink-muted">
          We still can’t message you. Make sure you pressed Start in the bot’s chat, then try again.
        </p>
      )}
      <div className="mt-6 flex flex-wrap gap-3">
        <a href={open} target="_blank" rel="noopener noreferrer" className="btn btn-primary">Open the bot</a>
        <a href={retryHref} className="btn btn-secondary">Continue</a>
      </div>
    </div>
  );
}
