/** Where this browser tab keeps "Yes, it took place" until the review is sent. */
const answerKey = (viewerId: string, arrangement: string) => `experience-draft:${viewerId}:${arrangement}:stay-happened`;

export function saidStayHappened(viewerId: string, arrangement: string) {
  try { return sessionStorage.getItem(answerKey(viewerId, arrangement)) === "yes"; } catch { return false; }
}

/** The form also works without browser storage. Then we only ask once more. */
export function rememberStayHappened(viewerId: string, arrangement: string, happened: boolean) {
  try {
    if (happened) sessionStorage.setItem(answerKey(viewerId, arrangement), "yes");
    else sessionStorage.removeItem(answerKey(viewerId, arrangement));
  } catch { /* see above */ }
}
