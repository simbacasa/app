"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { AccordionSummary } from "@/components/v6/accordion-summary";
import content from "./content.json";
import styles from "./guide.module.css";

type Language = keyof typeof content;
type Role = "host" | "guest";
type ChecklistProgress = Record<Role, number[]>;
const progressKey = "simbacasa:home-sharing-checklist";
const roles = ["host", "guest"] as const;
const fieldGroups = [[0, 1, 2], [3, 4, 5, 6, 7], [8, 9]];

export function GuideDeepLinks() {
  useEffect(() => {
    function revealLinkedSection() {
      const target = document.getElementById(window.location.hash.slice(1));
      if (!target?.closest("#home-sharing-guide")) return;

      let opened = false;
      for (let section = target.closest("details"); section; section = section.parentElement?.closest("details") ?? null) {
        if (section.open) continue;
        section.open = true;
        opened = true;
      }
      if (opened) target.scrollIntoView();
    }

    revealLinkedSection();
    window.addEventListener("hashchange", revealLinkedSection);
    return () => window.removeEventListener("hashchange", revealLinkedSection);
  }, []);

  return null;
}

export function Checklist({ language }: { language: Language }) {
  const guide = content[language];
  const [interactive, setInteractive] = useState(false);
  const [role, setRole] = useState<Role>("host");
  const [checked, setChecked] = useState<ChecklistProgress>({ host: [], guest: [] });
  const items = guide.checklists[role];
  const count = checked[role].length;

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(progressKey) ?? "null");
      if (saved && typeof saved === "object") {
        const valid = (role: Role) => Array.isArray(saved[role])
          ? [...new Set<number>(saved[role].filter((index: unknown) =>
            typeof index === "number" && Number.isInteger(index) && index >= 0 && index < guide.checklists[role].length))]
          : [];
        setChecked({ host: valid("host"), guest: valid("guest") });
      }
    } catch { /* The checklist also works without browser storage. */ }

  }, [guide]);

  function updateProgress(indices: number[]) {
    const next = { ...checked, [role]: indices };
    setChecked(next);
    try { localStorage.setItem(progressKey, JSON.stringify(next)); }
    catch { /* Retain progress in this visit when storage is unavailable. */ }
  }

  function downloadChecklist() {
    const lines = items.map(({ title, detail }, index) =>
      `${checked[role].includes(index) ? "[x]" : "[ ]"} ${title}\n${detail}`);
    const url = URL.createObjectURL(new Blob([[guide.title, guide[role], ...lines].join("\n\n")], {
      type: "text/plain;charset=utf-8",
    }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `SimbaCasa-${role}-checklist-${language}.txt`;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return <details id="safe-home-checklist" open className={`${styles.checklist} ${styles.accordion}`}>
    <AccordionSummary>{guide.check}</AccordionSummary>
    <div className={styles.checklistTool}>
      <div className={styles.roles}>
        {roles.map(option => <button key={option} type="button" className={styles.role}
          data-post-accent={option === "host" ? "offer" : "search"} aria-pressed={option === role}
          onClick={() => setRole(option)}>
          <Image alt="" src={`/safe-home-sharing/${option}.png`} width={216} height={108} unoptimized />
          <strong>{guide[option]}</strong>
          <span>{option === "host" ? guide.hostdesc : guide.guestdesc}</span>
        </button>)}
      </div>

      <button type="button" className="v6-link mt-2 inline-flex min-h-11 items-center text-sm"
        onClick={() => setInteractive(!interactive)}>
        {interactive ? guide.hideCheckboxes : guide.useChecklist}
      </button>
      <div className={styles.checkpanel}>
        <div className="flex items-center justify-between gap-3">
          <h3 className="v6-h2">{role === "host" ? guide.readyhost : guide.readyguest}</h3>
          {interactive && <span className="shrink-0 font-retro text-lg" aria-live="polite">{count} / {items.length}</span>}
        </div>
        {interactive && <progress className={styles.progress} aria-label={guide.check} value={count} max={items.length} />}
        {items.map(({ title, summary, detail }, index) => {
          const titleId = `safe-home-${role}-${index}-title`;
          const marked = checked[role].includes(index);
          return <div key={titleId} className={styles.checkrow}>
            {interactive && <label className={styles.checkmark}>
              <input type="checkbox" checked={marked} aria-labelledby={titleId}
                onChange={event => updateProgress(event.target.checked
                  ? [...checked[role], index] : checked[role].filter(item => item !== index))} />
            </label>}
            <details id={role === "host" && index === 0 ? "safe-home-permission" : undefined}>
              <AccordionSummary>
                <strong id={titleId}>{title}</strong>
                <span className={styles.itemSummary}>{summary}</span>
              </AccordionSummary>
              <p className={styles.checkdetail}>{detail}</p>
            </details>
          </div>;
        })}
        <div role="status">
          {interactive && count === items.length && <div className="flex items-center gap-3 py-2 font-display text-lg">
            <Image alt="" src="/safe-home-sharing/complete.png" width={216} height={108} unoptimized className="h-auto w-[60px] [image-rendering:pixelated]" />
            {guide.complete}
          </div>}
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <button type="button" onClick={downloadChecklist} className="btn btn-primary">{guide.copy}</button>
          {interactive && <button type="button" onClick={() => updateProgress([])}
            className="v6-link inline-flex min-h-11 items-center px-2 text-sm">{guide.reset}</button>}
        </div>
      </div>
    </div>
  </details>;
}

export function HandoverRecord({ language }: { language: Language }) {
  const guide = content[language];
  const [values, setValues] = useState<Record<number, string>>({});
  return <div className={styles.record}>
    <p>{guide.handintro}</p>
    {fieldGroups.map((indices, group) => <fieldset key={group} className={styles.recordGroup}>
      <legend>{guide.handgroups[group]}</legend>
      <div className={styles.fields}>
        {indices.map(index => <label key={index}>
          {guide.fields[index]}
          <textarea className="field mt-1" rows={[0, 1, 2, 6, 7].includes(index) ? 1 : 3}
            value={values[index] ?? ""} onChange={event => {
              const value = event.target.value;
              setValues(previous => ({ ...previous, [index]: value }));
            }} />
          <span className={styles.printValue}>{values[index]}</span>
        </label>)}
      </div>
    </fieldset>)}
    <div className={`${styles.recordActions} mt-5 flex flex-wrap gap-2`}>
      <a className="btn btn-primary" download href={`/safe-home-sharing/SimbaCasa-Handover-Record-${language.toUpperCase()}.pdf`}>{guide.blank}</a>
      <button type="button" className="btn btn-secondary" onClick={() => window.print()}>{guide.print}</button>
    </div>
  </div>;
}
