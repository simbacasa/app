"use client";

import Image from "next/image";
import { RetroDialog } from "./v6/retro-dialog";

export function UnsavedChanges({ kind, de = false, onKeep, onDiscard, onSave }: {
  kind: "profile" | "post";
  de?: boolean;
  onKeep: () => void;
  onDiscard: () => void;
  onSave?: () => void;
}) {
  const title = de ? "Ungespeicherte Änderungen" : "Unsaved changes";
  return <RetroDialog title={title} onClose={onKeep} framed compactFrame seafoam
    closeLabel={de ? "Weiter bearbeiten" : "Keep editing"}
    titleIcon={<Image src="/icons/navigation/post.png" alt="" width={24} height={24} className="[image-rendering:pixelated]" unoptimized />}
    footer={<div className="flex flex-wrap items-center gap-2">
      {onSave && <button className="btn btn-primary" type="button" onClick={onSave}>{de ? "Speichern und schließen" : "Save & close"}</button>}
      <button className="btn btn-secondary" type="button" onClick={onKeep}>{de ? "Weiter bearbeiten" : "Keep editing"}</button>
      <button className="min-h-11 font-retro text-lg text-[#874c31] underline underline-offset-2" type="button" onClick={onDiscard}>
        {de ? "Änderungen verwerfen" : "Discard changes"}
      </button>
    </div>}>
    <h3 className="v6-h2 text-petrol">{onSave ? de ? "Änderungen speichern?" : "Save your changes?" : de ? "Entwurf verwerfen?" : "Discard this draft?"}</h3>
    <p className="mt-2 text-sm text-ink-muted">{kind === "profile"
      ? de ? "Du hast dein Profil geändert. Möchtest du deine Änderungen vor dem Schließen speichern?"
        : "You've made some changes to your profile. Would you like to save them before leaving?"
      : onSave ? de ? "Möchtest du deine Änderungen am Beitrag vor dem Schließen speichern?" : "Would you like to save your changes to this post before leaving?"
        : de ? "Deine Eingaben gehen verloren, wenn du den Entwurf schließt." : "Closing this draft will discard the details you’ve entered."}</p>
  </RetroDialog>;
}
