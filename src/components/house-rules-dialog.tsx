"use client";

import { useEffect, useRef, useState } from "react";
import { LegalLanguageSelector, readLegalLanguage } from "./legal-language-selector";
import type { LegalLanguage } from "@/lib/legal-language";
import { HouseRulesContent } from "./house-rules";
import { RetroDialog } from "./v6/retro-dialog";

export function HouseRulesDialog({ onClose }: { onClose: () => void }) {
  const [locale, setLocale] = useState<LegalLanguage>("en");
  useEffect(() => setLocale(readLegalLanguage()), []);
  const de = locale === "de";
  return (
    <RetroDialog title={de ? "Hausregeln" : "House Rules"} clipboard lockScroll onClose={onClose} closeLabel={de ? "Hausregeln schließen" : "Close House Rules"}>
      <div lang={locale}>
        <div className="flex justify-end pr-12"><LegalLanguageSelector locale={locale} onChange={setLocale} /></div>
        <HouseRulesContent de={de} />
      </div>
    </RetroDialog>
  );
}

export function HouseRulesTrigger({ label = "Explore our House Rules" }: { label?: string }) {
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  return (
    <>
      <button ref={trigger} type="button" aria-haspopup="dialog" onClick={() => setOpen(true)}
              className="v6-link inline-flex min-h-11 cursor-pointer items-center font-retro text-lg text-petrol">
        {label}
      </button>
      {open && <HouseRulesDialog onClose={() => {
        setOpen(false);
        requestAnimationFrame(() => trigger.current?.focus({ preventScroll: true }));
      }} />}
    </>
  );
}
