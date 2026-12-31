import { Notification } from "@/components/v6/notification";
import { isHostedStaging } from "@/lib/membership-contract";

/** Testers on staging see the same ID check as real applicants, so it has to say that it's only practice. Never on the live site. */
export function PracticeIdNote({ de }: { de: boolean }) {
  if (!isHostedStaging()) return null;
  return <Notification announce="off" className="text-left">
    {de ? "Das ist nur eine Übungsrunde. Bitte nutze nicht deinen echten Ausweis." : "This is a practice round. Please don’t use your real ID."}
  </Notification>;
}
