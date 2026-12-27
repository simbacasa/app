"use client";

import { useEffect } from "react";
import { trackHostedIdentityFinished } from "@/lib/launch-analytics";

/** Shown once Didit or Stripe has everything it needs from the applicant. */
export function HostedIdentityFinished() {
  useEffect(trackHostedIdentityFinished, []);
  return null;
}
