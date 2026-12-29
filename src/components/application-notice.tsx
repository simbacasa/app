import { eligibleForActivation } from "@/lib/community-activation-policy";
import { PageLink as Link } from "@/components/v6/page-navigation-loading";
import type { User } from "@/db/schema";
import { Notification } from "@/components/v6/notification";

export function applicationNotice(user: User | null) {
  if (!user || user.isBanned) return null;
  if (eligibleForActivation(user)) return "activation";
  if (user.memberStatus === "rejected") return "rejected";
  if (user.idCheckStatus === "submitted" ||
      (user.memberStatus === "pending" && user.joinRequestedAt && user.idCheckStatus !== "rejected")) {
    return "application-review";
  }
  return null;
}

export function ApplicationNotice({ notice, href = "/join", locale = "en" }: {
  notice: NonNullable<ReturnType<typeof applicationNotice>>;
  href?: string;
  locale?: "en" | "de";
}) {
  const de = locale === "de";
  if (notice === "activation") {
    return <Notification announce="off" action={<Link href={de ? "/join/activate?lang=de" : "/join/activate"}>
      {de ? "Profil aktivieren" : "Activate my profile"} <span aria-hidden="true">›</span>
    </Link>}>
      {de ? "Dein Aufnahmeantrag wurde angenommen. Aktiviere jetzt dein Profil." : "Your application was approved. Activate your profile now."}
    </Notification>;
  }
  if (notice === "rejected") {
    return <Notification tone="error" announce="off">
      {de ? "Dein Aufnahmeantrag wurde abgelehnt." : "Your request to join wasn’t approved."}
    </Notification>;
  }
  return <Notification icon="transmission" announce="off" action={
    <Link href={href}>{de ? "Status ansehen" : "View application status"} <span aria-hidden="true">›</span></Link>
  }>
    <strong>{de ? "Jetzt sind wir dran!" : "Over to us!"}</strong>{" "}
    {de ? "Wir prüfen deinen Antrag." : "Your application is under review."}
  </Notification>;
}
