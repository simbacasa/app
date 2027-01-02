export const lionAvatarIds = ["classic", "relaxed", "sunglasses", "headphones", "bucket-hat", "scarf", "round-glasses", "flower"] as const;
export type LionAvatarId = (typeof lionAvatarIds)[number];

export const lionAvatarLabels: Record<LionAvatarId, string> = {
  classic: "Classic lion",
  relaxed: "Relaxed lion",
  sunglasses: "Lion with sunglasses",
  headphones: "Lion with headphones",
  "bucket-hat": "Lion with a bucket hat",
  scarf: "Lion with a scarf",
  "round-glasses": "Lion with round glasses",
  flower: "Lion with a flower",
};

// Local design review until the collection is approved.
export function lionAvatarsEnabled() {
  return process.env.NODE_ENV === "development";
}

export function lionAvatarUrl(id: LionAvatarId) {
  return `/avatars/lions/${id}.png`;
}

export function lionAvatarId(image: string | null | undefined) {
  return lionAvatarIds.find(id => lionAvatarUrl(id) === image);
}

export function lionPortraitSource(image: string) {
  // Same picture as the PNG, about a tenth of the size. The PNG stays for share pictures and saved profiles.
  return lionAvatarId(image) ? image.replace(/\.png$/, ".webp") : image;
}

export type ProfilePortraitChange = { avatarKey?: string | null; avatarId?: LionAvatarId };
