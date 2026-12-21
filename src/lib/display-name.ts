import { profileTextLength } from "./profile-text";

export const DISPLAY_NAME_MAX = 16;
export const DISPLAY_NAME_LIMIT_MESSAGE = "Use 16 characters or fewer for your display name.";

export function displayNameLength(name: string) {
  return profileTextLength(name);
}

export function displayNameError(name: string, previousName?: string | null) {
  if (name.trim() === previousName?.trim()) return null;
  if (!name.trim()) return "Enter a display name.";
  if (displayNameLength(name) > DISPLAY_NAME_MAX) return DISPLAY_NAME_LIMIT_MESSAGE;
  return null;
}
