const subjectPrefix = "SimbaCasa 🦁 — ";
const staging = "https://staging.simbacasa.com";

export function brandedEmailSubject(subject: string) {
  if (subject.startsWith(subjectPrefix)) return subject;
  const label = subject.trim()
    .replace(/^🦁\s*/u, "")
    .replace(/\s+(?:to|from|bei|von|für) SimbaCasa(?=[.!?]?$)/giu, "")
    .replace(/\bSimbaCasa(?:[- ]+|$)/giu, "")
    .trim();
  return subjectPrefix + (label ? label[0].toUpperCase() + label.slice(1) : "Update");
}

export function emailArtworkOrigin() {
  // A staging build can contain artwork that has not been published to production.
  return `${process.env.BETTER_AUTH_URL?.replace(/\/$/, "") === staging ? staging : "https://simbacasa.com"}/brand/email`;
}
