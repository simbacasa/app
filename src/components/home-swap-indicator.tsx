import { PixelIcon } from "@/components/brand/v2/analog";

export function HomeSwapIndicator({ locale = "en" }: { locale?: "en" | "de" }) {
  return <span className="inline-flex items-center gap-1 text-sm text-petrol">
    <PixelIcon name="swap" size={14} />
    {locale === "de" ? "Offen für Wohnungstausch" : "Open to a home swap"}
  </span>;
}
