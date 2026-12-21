export const PROFILE_BIO_MAX = 500;
export const PROFILE_ANSWER_MAX = 200;
export const PROFILE_BIO_LIMIT_MESSAGE = "Keep your introduction to 500 characters or fewer.";
export const PROFILE_ANSWER_LIMIT_MESSAGE = "Keep each answer to 200 characters or fewer.";

const characters = new Intl.Segmenter(undefined, { granularity: "grapheme" });

export function profileTextLength(text: string) {
  return Array.from(characters.segment(text.trim())).length;
}
