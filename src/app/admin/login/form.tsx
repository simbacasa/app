"use client";

import { FieldWarning } from "@/components/v6/field-warning";
import { useActionState, useState } from "react";
import { signInHq } from "./actions";

export function HqLoginForm() {
  const [shown, show] = useState(false);
  const [error, submit, pending] = useActionState(signInHq, null);
  return <form action={submit} className="space-y-4">
    <div>
      <label htmlFor="hq-email" className="label">Email address</label>
      <input id="hq-email" name="email" type="email" autoComplete="username" className="field" maxLength={254} required />
    </div>
    <div>
      <label htmlFor="hq-password" className="label">Password</label>
      <div className="flex items-start gap-2">
        <input id="hq-password" name="password" type={shown ? "text" : "password"} autoComplete="current-password" className="field" required maxLength={256} />
        <button type="button" className="btn btn-secondary shrink-0" aria-controls="hq-password" onClick={() => show(!shown)}>{shown ? "Hide" : "Show"}</button>
      </div>
    </div>
    {error && <FieldWarning>{error}</FieldWarning>}
    <button className="btn btn-primary w-full" disabled={pending}>{pending ? "Signing in…" : "Sign in"}</button>
    <details className="text-sm text-ink-muted">
      <summary className="cursor-pointer">Need to reset your test password?</summary>
      <p className="mt-2">Ask the operator of this test environment to reset it privately. A reset signs out all existing HQ sessions for the account.</p>
    </details>
  </form>;
}
