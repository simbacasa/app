import { lionAvatarsEnabled, lionAvatarUrl, type ProfilePortraitChange } from "./lion-avatars";
import { photoUrl } from "./photos";

/** Undefined means leave the existing portrait alone. */
export function profilePortraitImage({ avatarKey, avatarId }: ProfilePortraitChange): string | null | undefined {
  if (avatarId && lionAvatarsEnabled()) return lionAvatarUrl(avatarId);
  if (avatarKey === undefined) return undefined;
  if (avatarKey) return photoUrl(avatarKey);
  return lionAvatarsEnabled() ? lionAvatarUrl("classic") : null;
}
