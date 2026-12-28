import { answeredProfilePrompts, profilePrompts, profilePromptsDe } from "@/lib/profile-prompts";
import { ProfilePromptIcon } from "./profile-prompt-icon";

export function ProfileQuestions({ answers, locale, heading, illustrated = false }: {
  answers: ReturnType<typeof answeredProfilePrompts>;
  locale: "en" | "de";
  heading?: string;
  illustrated?: boolean;
}) {
  if (!answers.length) return null;
  const prompts = locale === "de" ? profilePromptsDe : profilePrompts;
  return (
    <div className="mt-5">
      {heading && <h2 className="v6-h2 mb-4">{heading}</h2>}
      <dl className="space-y-4 [overflow-wrap:anywhere]">
        {answers.map(({ key, answer }) => (
          <div key={key}>
            <dt className={illustrated ? "flex items-start gap-3 font-sans text-sm font-medium leading-6 text-petrol" : "font-retro text-lg leading-tight text-petrol"}>
              {illustrated && <ProfilePromptIcon prompt={key} />}
              <span>{prompts[key]}</span>
            </dt>
            <dd className={illustrated ? "ml-9 mt-0.5 whitespace-pre-wrap font-sans text-sm leading-relaxed text-ink-soft" : "mt-1 whitespace-pre-wrap font-display text-lg leading-relaxed text-ink-soft"}>{answer}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
