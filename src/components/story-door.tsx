import styles from "./homepage-story.module.css";

/** What the window at the door says, on the homepage, on an invitation and at the end of the About page. */
export function doorWords({ invited, inviter, twoWays, needsInvitation, message }: {
  invited: boolean; inviter?: string | null; twoWays: boolean; needsInvitation: boolean; message?: string;
}) {
  if (invited) return { title: "Come on in.", lead: `${inviter ? `${inviter}’s` : "Your"} invitation got you here. Connect through Telegram and apply to join SimbaCasa.` };
  if (twoWays) return { title: "There are two ways in." };
  if (needsInvitation) return { title: "Know someone in the\u00a0community?", lead: "Ask them to invite you." };
  return { title: "You’re nearly home.", lead: message };
}

export function TwoWaysIn() {
  return <ul className={styles.ways}>
    <li><strong>Know a member?</strong> Ask them to invite you.</li>
    <li><strong>Already in our Telegram group?</strong> You can apply right away.</li>
  </ul>;
}
