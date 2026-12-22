/** Shared by the application, generated sharing images and transactional email. */
export type PostCategory = "offer" | "search";

export const signatureTeal = "#A8CCC2";

export const postCategoryColour = {
  offer: "#B1CEDD",
  search: "#E7C3A8",
  ink: "#064D4C",
} as const;

export const postCategoryProperties = {
  "--signature-teal": signatureTeal,
  "--post-offer": postCategoryColour.offer,
  "--post-search": postCategoryColour.search,
  "--post-accent-ink": postCategoryColour.ink,
};
