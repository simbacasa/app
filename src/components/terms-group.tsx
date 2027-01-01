import type { ReactNode } from "react";
import { ListingInfoIcon } from "@/components/listing-info-icon";
import styles from "@/components/listing-spread.module.css";

/** One part of the box beside a home: its icon on the left, everything about it lined up on the right. */
export function TermsGroup({ icon, children }: { icon: "money" | "dates" | "swap"; children: ReactNode }) {
  return (
    <div className="flex items-start gap-2">
      <ListingInfoIcon name={icon} className={styles.termsIcon} />
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}
