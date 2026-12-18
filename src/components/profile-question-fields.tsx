"use client";

import { PROFILE_ANSWER_MAX, profilePromptKeys, profileQuestionCopy, type ProfileAnswers, type ProfilePromptKey } from "@/lib/profile-prompts";

export function ProfileQuestionFields({ answers, german, onChange }: {
  answers: ProfileAnswers;
  german: boolean;
  onChange: (key: ProfilePromptKey, answer: string) => void;
}) {
  const { prompts } = profileQuestionCopy(german);
  return (
    <div className="space-y-3">
      {profilePromptKeys.map((key) => (
        <label key={key} className="label block">
          {prompts[key]}
          <textarea className="field mt-1 min-h-14 !py-1.5" rows={2} maxLength={PROFILE_ANSWER_MAX}
                    value={answers[key] ?? ""} onChange={(event) => onChange(key, event.target.value)} />
        </label>
      ))}
    </div>
  );
}
