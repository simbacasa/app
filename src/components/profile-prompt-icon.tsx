import type { ProfilePromptKey } from "@/lib/profile-prompts";

export const profilePromptIcons = {
  perfectSunday: "/onboarding/perfect-sunday.png",
  essentialItem: "/onboarding/essential-item.png",
  homeSuperpower: "/onboarding/home-superpower.png",
  homeName: "/onboarding/home-name.png",
  littleJoy: "/onboarding/little-joy.png",
} satisfies Record<ProfilePromptKey, string>;

export function ProfilePromptIcon({ prompt }: { prompt: ProfilePromptKey }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={profilePromptIcons[prompt]} alt="" width={24} height={24} className="shrink-0 [image-rendering:pixelated]" />;
}
