"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { formatRange, toDayNumber } from "@/lib/dates";
import { claimNote } from "@/lib/stay-claim-copy";
import { KeysScene } from "./keys-scene";
import { HomePicker, MemberPicker, type Choice } from "./member-picker";
import { datesReady, StayDateFields, type StayDates } from "./stay-date-fields";
import { RetroDialog } from "./v6/retro-dialog";
import { RetroError } from "./v6/retro-error";

/** "Did you find someone?", once the dates of a post have passed. */
export function OutcomeWindow({ id, kind, title, city, dates, saidNo, sayNo }: {
  id: string; kind: "offer" | "search"; title: string; city: string; dates: StayDates;
  saidNo: boolean;
  /** They pressed "No" in the message. */
  sayNo: boolean;
}) {
  const router = useRouter();
  const [step, setStep] = useState<"ask" | "who" | "no" | "done">(saidNo ? "no" : "ask");
  const [choice, setChoice] = useState<Choice | null>(null);
  const [period, setPeriod] = useState(dates);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [note, setNote] = useState("");
  const leave = () => { router.push("/my-posts"); router.refresh(); };

  async function send(body: object, next: "no" | "done") {
    setBusy(true); setError("");
    try {
      const response = await fetch(`/api/found/${id}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const result = response.status === 204 ? null : await response.json().catch(() => null);
      if (!response.ok) { setError(result?.error ?? "That didn’t go through. Try again."); return; }
      if (result?.claim) setNote(claimNote(result.claim));
      setStep(next);
    } catch { setError("That didn’t go through. Try again."); } finally { setBusy(false); }
  }
  const answered = useRef(false);
  useEffect(() => {
    if (!sayNo || saidNo || answered.current) return;
    answered.current = true;
    void send({ answer: "no" }, "no");
  });

  const outside = choice?.kind === "outside";
  const needsDates = kind === "offer" || choice?.kind === "member";
  const save = () => void send(kind === "offer" ? { guest: choice, ...period } : outside ? { home: "outside" } : { home: choice?.kind === "member" ? choice.id : null, ...period }, "done");
  const range = formatRange(toDayNumber(dates.startsOn), toDayNumber(dates.endsOn));

  return <RetroDialog title={kind === "offer" ? "Your home" : "Your search"} onClose={leave} busy={busy} writing={step === "who"} topAction onBack={step === "who" ? () => { setError(""); setStep("ask"); } : undefined} page lockScroll footer={<div className="btn-row">
    {step === "ask" ? <>
      <button type="button" className="btn btn-secondary" disabled={busy} onClick={() => void send({ answer: "no" }, "no")}>Not this time</button>
      <button type="button" className="btn btn-primary" disabled={busy} onClick={() => setStep("who")}>Yes, I did</button>
    </> : step === "who" ? <>
      <button type="button" className="btn btn-secondary" disabled={busy} onClick={() => { setError(""); setStep("ask"); }}>Back</button>
      <button type="button" className="btn btn-primary" disabled={busy || !choice || (needsDates && !datesReady(period))} onClick={save}>{busy ? "Saving…" : "Save"}</button>
    </> : <button type="button" className="btn btn-primary" onClick={leave}>My Posts</button>}
  </div>}>
    {step === "ask" ? <div className="space-y-3">
      <h1 className="v6-h2 text-petrol">{kind === "offer" ? "Did you find someone?" : "Did you find a home?"}</h1>
      <p>{kind === "offer" ? <>The dates of “{title}” have passed: {range}.</> : <>The dates of your search in {city} have passed: {range}.</>}</p>
    </div> : step === "who" ? <div className="space-y-3">
      <KeysScene picked={choice !== null} />
      <h1 className="v6-h2 text-petrol">{kind === "offer" ? "Who stayed with you?" : "How lovely! Where did you stay?"}</h1>
      {kind === "offer" ? <MemberPicker searchUrl={`/api/found/${id}?q=`} suggested={[]} suggestedTitle="" choice={choice} onChoose={setChoice} />
        : <HomePicker choice={choice} onChoose={setChoice} />}
      {needsDates && <StayDateFields value={period} onChange={setPeriod} />}
      {choice?.kind === "member" && <p className="text-sm">{kind === "offer" ? "We’ll let them know. Then you can both write a review."
        : "We’ll ask them to confirm it. Then you can both write a review."}</p>}
    </div> : <div className="space-y-3" role="status">
      <h1 className="v6-h2 text-petrol">{step === "no" ? "Thanks for telling us." : "Wonderful!"}</h1>
      <p>{step === "no" ? "Better luck next time. You can post new dates whenever you like."
        : note || "One more connection that makes the world feel a little more like home."}</p>
      {step === "no" && <button type="button" className="v6-link action-text min-h-11 text-sm" onClick={() => setStep("who")}>{kind === "offer" ? "Someone did stay" : "I did find a home"}</button>}
    </div>}
    {error && <RetroError className="mt-3">{error}</RetroError>}
  </RetroDialog>;
}
