import Link from "next/link";
import { postMembershipEnd } from "@/lib/listing-membership-label";
import { Notification } from "./v6/notification";

/** Tells the owner that their post is hidden, or soon will be, because their membership ended. */
export async function MembershipEndedNotice({ userId, kind, id, locale }: {
  userId: string; kind: "offer" | "search"; id: number; locale: "en" | "de";
}) {
  const end = await postMembershipEnd(userId, kind, id, locale);
  if (!end) return null;
  const de = locale === "de";
  return <Notification className="mb-6" announce="off"
    title={end.hidden ? (de ? "Nur du kannst diesen Beitrag sehen" : "Only you can see this post")
      : (de ? `Wird am ${end.on} ausgeblendet` : `Will be hidden on ${end.on}`)}
    action={<Link href={`/membership${de ? "?lang=de" : ""}`}>{de ? "Mitgliedschaft erneuern" : "Renew your membership"}</Link>}>
    {end.hidden
      ? (de ? "Deine Mitgliedschaft ist beendet. Nach einer Verlängerung ist dein Beitrag wieder für andere sichtbar."
        : "Your membership has ended. Renew it and other members can see your post again.")
      : (de ? "Deine Mitgliedschaft ist beendet. Verlängere sie, damit dein Beitrag sichtbar bleibt."
        : "Your membership has ended. Renew it to keep your post visible.")}
  </Notification>;
}
