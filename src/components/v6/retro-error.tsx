import type { ReactNode } from "react";
import { Notification } from "./notification";

export function RetroError({
  children, title, action, className,
}: {
  children: ReactNode;
  title?: string;
  action?: ReactNode;
  className?: string;
}) {
  return <Notification tone="error" title={title} action={action} className={className}>{children}</Notification>;
}
