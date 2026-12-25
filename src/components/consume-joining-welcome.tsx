"use client";

import { useEffect } from "react";
import { joiningActivationPath, joiningWelcomeCookie } from "@/lib/onboarding-return";

export function ConsumeJoiningWelcome() {
  useEffect(() => {
    document.cookie = `${joiningWelcomeCookie}=; Max-Age=0; Path=${joiningActivationPath}; SameSite=Lax`;
  }, []);
  return null;
}
