import { profileTextLength } from "./profile-text";

export const DISPLAY_NAME_MAX = 16;
export const DISPLAY_NAME_LIMIT_MESSAGE = "Use 16 characters or fewer for your display name.";

export const RESERVED_NAME_MESSAGE = "This name looks like it’s from the SimbaCasa team. Please choose another.";

/** Names that would let a member pass as one of us (Boris, 27 Dec 2026). */
export function isReservedName(name: string) {
  const plain = name.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase();
  return plain.replace(/[^a-z0-9]/g, "").includes("simbacasa")
    || /(?<![\p{L}\p{N}])(?:admin|administrator|moderator|support|staff|team|official)(?![\p{L}\p{N}])/u.test(plain);
}

export function displayNameLength(name: string) {
  return profileTextLength(name);
}

export function displayNameError(name: string, previousName?: string | null) {
  if (name.trim() === previousName?.trim()) return null;
  if (!name.trim()) return "Enter a display name.";
  if (displayNameLength(name) > DISPLAY_NAME_MAX) return DISPLAY_NAME_LIMIT_MESSAGE;
  if (isReservedName(name)) return RESERVED_NAME_MESSAGE;
  return null;
}
