"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { readPublishingDraft } from "@/lib/membership-draft";

export function ReturnToPublishingDraft({ german }: { german: boolean }) {
  const [path, setPath] = useState<string | null>(null);
  useEffect(() => { setPath(readPublishingDraft()?.path ?? null); }, []);
  return path && <Link href={path} className="btn btn-primary mt-4">
    {german ? "Zurück zu deinem Entwurf" : "Return to your draft"}
  </Link>;
}
