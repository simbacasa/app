import { FieldWarning } from "@/components/v6/field-warning";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ApplicationNotice } from "@/components/application-notice";
import { Notification } from "@/components/v6/notification";
import { RetroError } from "@/components/v6/retro-error";

export default function NotificationReview() {
  if (process.env.NODE_ENV !== "development") notFound();

  return <div className="notification-review mx-auto max-w-3xl space-y-7 px-4 py-8 sm:px-6">
    <h1 className="v6-h1 text-petrol">Notification design review</h1>
    <section className="space-y-3" aria-labelledby="notification-types">
      <h2 id="notification-types" className="v6-h2 text-petrol">Four notification categories</h2>
      <ApplicationNotice notice="application-review" />
      <Notification tone="success" title="Your home is out there!" announce="off"
        action={<Link href="/my-listings">My Posts <span aria-hidden="true">›</span></Link>} />
      <Notification tone="action" title="Is your home still available?" announce="off">
        Please confirm that your home is still available.
      </Notification>
      <Notification tone="error" title="A little hiccup." announce="off">Please try again.</Notification>
    </section>
    <section className="space-y-3" aria-labelledby="platform-feedback">
      <h2 id="platform-feedback" className="v6-h2 text-petrol">Examples from SimbaCasa screens</h2>
      <RetroError title="ID check unsuccessful">The admins couldn’t confirm your ID from the last photos. You can send new ones.</RetroError>
      <Notification tone="action" announce="off">Your payment failed. Posting is still free during our launch.</Notification>
      <Notification tone="success" announce="off">Notification preference saved.</Notification>
      <Notification icon="post" announce="off">Publishing your post…</Notification>
      <div>
        <label className="label" htmlFor="notification-review-date">Move-out date</label>
        <input id="notification-review-date" className="field" placeholder="DD/MM/YYYY"
          aria-invalid="true" aria-describedby="notification-review-date-error" />
        <FieldWarning id="notification-review-date-error" announce={false}>
          Move-out needs to be after move-in.
        </FieldWarning>
      </div>
    </section>
    <section className="space-y-3" aria-labelledby="german-feedback" lang="de">
      <h2 id="german-feedback" className="v6-h2 text-petrol">Beispiel auf Deutsch</h2>
      <ApplicationNotice notice="application-review" locale="de" />
    </section>
  </div>;
}
