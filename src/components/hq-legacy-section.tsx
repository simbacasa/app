"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

export function HqLegacySection() {
  const router = useRouter();

  useEffect(() => {
    function restoreSection() {
      const url = new URL(window.location.href);
      if (url.pathname !== "/admin" || url.searchParams.has("view")) return;
      const section = url.hash.slice(1);
      const view = section === "applications" || section.startsWith("application-") ? "applications"
        : section === "verification" || section === "manual-id-checks" ? "verification"
        : section === "reports" || section === "stay-feedback" || section.startsWith("feedback-") ? "reports"
        : section === "members" || section === "member-detail" || section.startsWith("safety-flag-") ? "members"
        : null;
      if (!view) return;
      url.searchParams.set("view", view);
      if (section === "stay-feedback" || section.startsWith("feedback-")) url.searchParams.set("supportTab", "stays");
      router.replace(url.pathname + url.search + url.hash);
    }
    restoreSection();
    window.addEventListener("hashchange", restoreSection);
    return () => window.removeEventListener("hashchange", restoreSection);
  }, [router]);

  return null;
}
