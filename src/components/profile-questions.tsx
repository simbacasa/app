import { answeredProfilePrompts, profilePrompts, profilePromptsDe } from "@/lib/profile-prompts";

export function ProfileQuestions({ answers, locale, heading }: {
  answers: ReturnType<typeof answeredProfilePrompts>;
  locale: "en" | "de";
  heading?: string;
}) {
  if (!answers.length) return null;
  const prompts = locale === "de" ? profilePromptsDe : profilePrompts;
  return (
    <div className="mt-5">
      {heading && <h2 className="v6-h2 mb-4">{heading}</h2>}
      <dl className="space-y-4 [overflow-wrap:anywhere]">
        {answers.map(({ key, answer }) => (
          <div key={key}>
            <dt className="font-retro text-lg leading-tight text-petrol">{prompts[key]}</dt>
            <dd className="mt-1 whitespace-pre-wrap font-serif text-lg leading-relaxed text-ink-soft">{answer}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
