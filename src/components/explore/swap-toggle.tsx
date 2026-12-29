"use client";

import { useExploreNavigate } from "@/components/explore/updates";
import { PixelIcon } from "@/components/brand/v2/analog";

export function SwapToggle({ active, href, label }: { active: boolean; href: string; label: string }) {
  const navigate = useExploreNavigate();
  return <button type="button" role="switch" aria-checked={active} className="explore-swap"
    onClick={() => navigate(href)}>
    <PixelIcon name="swap" size={16} />
    <span>{label}</span>
    <span aria-hidden="true" className="retro-switch-track"><span /></span>
  </button>;
}
