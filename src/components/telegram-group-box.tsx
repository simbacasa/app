"use client";

import { useEffect, useState } from "react";
import { Notification } from "@/components/v6/notification";
import { TelegramIcon } from "@/components/v6/telegram-icon";

const CHECK_EVERY_MS = 3_000;
const CHECKS = 40;

/** After the button is pressed, this looks for the new member in the group and says so, without a reload. */
export function TelegramGroupBox({ link }: { link: string }) {
  const [step, setStep] = useState<"invited" | "asking" | "joined">("invited");

  useEffect(() => {
    if (step !== "asking") return;
    let left = CHECKS;
    let busy = false;
    let stopped = false;
    const check = async () => {
      if (document.hidden || busy || left <= 0) return;
      busy = true;
      left -= 1;
      try {
        const response = await fetch("/api/telegram-group", { cache: "no-store" });
        if (response.ok && (await response.json()).joined && !stopped) setStep("joined");
      } catch {
        // The next check tries again.
      }
      busy = false;
    };
    const returned = () => { left = CHECKS; void check(); };
    const timer = setInterval(() => void check(), CHECK_EVERY_MS);
    // Telegram on a computer covers the page without hiding it, so focus counts as coming back too.
    window.addEventListener("focus", returned);
    document.addEventListener("visibilitychange", returned);
    return () => {
      stopped = true;
      clearInterval(timer);
      window.removeEventListener("focus", returned);
      document.removeEventListener("visibilitychange", returned);
    };
  }, [step]);

  if (step === "joined") return <Notification tone="success" title="You’re in our Telegram group.">
    <p>Lovely to have you there!</p>
  </Notification>;
  return <Notification tone="action" announce={step === "invited" ? "off" : "polite"} title="Come and join our Telegram group.">
    <p>{step === "asking" ? "Send your request in Telegram. We’ll let you in and this updates by itself."
      : "New homes and searches are posted there as they come in. Just send a request to join and we’ll let you in right away."}</p>
    <a href={link} target="_blank" rel="noopener noreferrer" className="btn btn-primary mt-3 gap-2" onClick={() => setStep("asking")}><TelegramIcon />Join the Telegram group</a>
  </Notification>;
}
