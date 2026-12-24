export const emailSenderName = "SimbaCasa 🦁";
const staging = "https://staging.simbacasa.com";

/** Previously queued messages can still have the old prefix. */
export function cleanEmailSubject(subject: string) {
  return subject.trim()
    .replace(/^SimbaCasa\s+🦁\s*[—–-]\s*/u, "")
    .replace(/^🦁\s*/u, "")
    .trim() || "Update";
}

export function emailArtworkOrigin() {
  // A staging build can contain artwork that has not been published to production.
  return `${process.env.BETTER_AUTH_URL?.replace(/\/$/, "") === staging ? staging : "https://simbacasa.com"}/brand/email`;
}
