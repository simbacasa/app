import type { ReactNode } from "react";
import { ListingInfoIcon } from "@/components/listing-info-icon";
import { houseNoteKinds, noteTitle, type HouseNote } from "@/lib/house-notes";
import styles from "./house-guide.module.css";

/** The notes hang on a fridge. The words around it always say "house guide". */
export function Fridge({ label, children }: { label: string; children: ReactNode }) {
  return <div className={styles.fridge}>
    <div className={styles.top}><span className="font-retro text-xl leading-none text-petrol-deep">{label}</span></div>
    <div className={styles.door}><div className={styles.notes}>{children}</div></div>
    <div className={styles.feet} aria-hidden="true" />
  </div>;
}

export const noteClass = (note: HouseNote) =>
  [styles.note, styles[houseNoteKinds[note.kind].paper], note.text.length > 90 && styles.wide].filter(Boolean).join(" ");

export function NoteText({ note }: { note: HouseNote }) {
  return <>
    <span className="mb-1 flex items-center gap-1.5 font-display text-lg leading-tight text-petrol">
      <ListingInfoIcon name={houseNoteKinds[note.kind].icon} className="size-5 shrink-0" />{noteTitle(note)}
    </span>
    <span className="block whitespace-pre-wrap">{note.text}</span>
  </>;
}
