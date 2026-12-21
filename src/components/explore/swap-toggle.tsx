"use client";

import { useRouter } from "next/navigation";
import { PixelIcon } from "@/components/brand/v2/analog";

export function SwapToggle({ active, href, label }: { active: boolean; href: string; label: string }) {
  const router = useRouter();
  return <button type="button" role="switch" aria-checked={active} className="explore-swap"
    onClick={() => router.push(href, { scroll: false })}>
    <PixelIcon name="swap" size={16} />
    <span>{label}</span>
    <span aria-hidden="true" className="explore-swap-track"><span /></span>
  </button>;
}
