"use client";

import Image from "next/image";
import { useState } from "react";
import content from "./content.json";
import styles from "./guide.module.css";

type Language = keyof typeof content;
type Role = "host" | "guest";
const roles = ["host", "guest"] as const;
const fieldGroups = [[0, 1, 2], [3, 4, 5, 6, 7], [8, 9]];

export function Checklist({ language }: { language: Language }) {
  const guide = content[language];
  const [role, setRole] = useState<Role>("host");
  const [checked, setChecked] = useState<Record<Role, number[]>>({ host: [], guest: [] });
  const [expanded, setExpanded] = useState<Record<Role, number[]>>({ host: [], guest: [] });
  const items = guide.checklists[role];
  const count = checked[role].length;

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

  return <section className={styles.checklist} aria-labelledby="safe-home-checklist">
    <h2 id="safe-home-checklist" className="v6-h1">{guide.check}</h2>
    <div className={styles.roles}>
      {roles.map(option => <button key={option} type="button" className={styles.role} aria-pressed={option === role}
        onClick={() => setRole(option)}>
        <Image alt="" src={`/safe-home-sharing/${option}.png`} width={216} height={108} unoptimized />
        <strong>{guide[option]}</strong>
        <span>{option === "host" ? guide.hostdesc : guide.guestdesc}</span>
      </button>)}
    </div>

    <div className={styles.checkpanel}>
      <div className="flex items-center justify-between gap-3">
        <h3 className="v6-h2">{role === "host" ? guide.readyhost : guide.readyguest}</h3>
        <span className="shrink-0 font-retro text-lg" aria-live="polite">{count} / {items.length}</span>
      </div>
      <progress className={styles.progress} aria-label={guide.check} value={count} max={items.length} />
      {items.map(({ title, summary, detail }, index) => {
        const open = expanded[role].includes(index);
        const detailId = `safe-home-${role}-${index}`;
        return <div key={detailId} className={styles.checkrow}>
          <label>
            <input type="checkbox" checked={checked[role].includes(index)}
              onChange={event => {
                const marked = event.target.checked;
                setChecked(previous => ({
                  ...previous, [role]: marked ? [...previous[role], index] : previous[role].filter(item => item !== index),
                }));
              }} />
            <span><strong>{title}</strong><span>{summary}</span></span>
          </label>
          <button type="button" className={styles.detailToggle} aria-expanded={open} aria-controls={detailId}
            aria-label={`${open ? guide.hidedetails : guide.showdetails}: ${title}`}
            onClick={() => setExpanded(previous => ({
              ...previous, [role]: open ? previous[role].filter(item => item !== index) : [...previous[role], index],
            }))}>{open ? "−" : "+"}</button>
          <p id={detailId} className={styles.checkdetail} hidden={!open}>{detail}</p>
        </div>;
      })}
      <div role="status">
        {count === items.length && <div className="flex items-center gap-3 py-2 font-display text-lg">
          <Image alt="" src="/safe-home-sharing/complete.png" width={216} height={108} unoptimized className="h-auto w-[60px] [image-rendering:pixelated]" />
          {guide.complete}
        </div>}
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <button type="button" onClick={downloadChecklist} className="btn btn-primary">{guide.copy}</button>
        <button type="button" onClick={() => setChecked(previous => ({ ...previous, [role]: [] }))}
          className="v6-link inline-flex min-h-11 items-center px-2 text-sm">{guide.reset}</button>
      </div>
    </div>
  </section>;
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
