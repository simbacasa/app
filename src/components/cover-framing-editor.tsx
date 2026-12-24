"use client";

import { useRef, useState } from "react";
import { coverPosition, type CoverFraming } from "@/lib/property-details";
import { RetroDialog } from "./v6/retro-dialog";

const centred = { x: 50, y: 50 };
const clamp = (value: number) => Math.min(100, Math.max(0, Math.round(value)));

export function CoverFramingEditor({ src, framing, de, onClose, onSave }: {
  src: string;
  de?: boolean;
  framing?: CoverFraming | null;
  onClose: () => void;
  onSave: (value: CoverFraming | null) => void;
}) {
  const [position, setPosition] = useState(framing ?? centred);
  const image = useRef<HTMLImageElement>(null);
  const drag = useRef<{ id: number; x: number; y: number; start: CoverFraming; overflowX: number; overflowY: number } | null>(null);

  return <RetroDialog title={de ? "Ausschnitt anpassen" : "Adjust framing"} onClose={onClose} compactFrame compactFooter
    footer={<div className="flex flex-wrap justify-between gap-2">
      <button type="button" className="btn btn-secondary" onClick={() => setPosition(centred)}>{de ? "Zurücksetzen" : "Reset"}</button>
      <div className="flex flex-wrap gap-2">
        <button type="button" className="btn btn-secondary" onClick={onClose}>{de ? "Abbrechen" : "Cancel"}</button>
        <button type="button" className="btn btn-primary" onClick={() =>
          onSave(position.x === 50 && position.y === 50 ? null : position)}>{de ? "Ausschnitt speichern" : "Save framing"}</button>
      </div>
    </div>}>
    <p className="mb-2 text-sm">{de ? "Ziehe das Foto, um den Ausschnitt anzupassen." : "Drag the photograph to adjust its framing."}</p>
    <div role="group" aria-label={de ? "Passe den Ausschnitt mit den Pfeiltasten an." : "Cover framing. Use the arrow keys to reposition the photograph."} tabIndex={0}
      className="mx-auto aspect-[4/3] w-full max-w-md touch-none cursor-grab overflow-hidden border border-petrol active:cursor-grabbing"
      onPointerDown={event => {
        const photo = image.current;
        if (event.button !== 0 || !event.isPrimary || !photo?.naturalWidth || !photo.naturalHeight) return;
        const { width, height } = event.currentTarget.getBoundingClientRect();
        const scale = Math.max(width / photo.naturalWidth, height / photo.naturalHeight);
        drag.current = { id: event.pointerId, x: event.clientX, y: event.clientY, start: position,
          overflowX: photo.naturalWidth * scale - width, overflowY: photo.naturalHeight * scale - height };
        event.currentTarget.setPointerCapture(event.pointerId);
      }}
      onPointerMove={event => {
        const start = drag.current;
        if (!start || start.id !== event.pointerId) return;
        setPosition({
          x: start.overflowX > 1 ? clamp(start.start.x - (event.clientX - start.x) * 100 / start.overflowX) : start.start.x,
          y: start.overflowY > 1 ? clamp(start.start.y - (event.clientY - start.y) * 100 / start.overflowY) : start.start.y,
        });
      }}
      onLostPointerCapture={() => { drag.current = null; }}
      onKeyDown={event => {
        const directions: Record<string, [number, number]> = { ArrowLeft: [1, 0], ArrowRight: [-1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] };
        const delta = directions[event.key];
        if (!delta) return;
        event.preventDefault();
        setPosition(previous => ({ x: clamp(previous.x + delta[0] * 5), y: clamp(previous.y + delta[1] * 5) }));
      }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img ref={image} alt={de ? "Vorschau des Titelbilds" : "Cover photograph preview"} src={src} draggable={false}
        className="block h-full w-full select-none object-cover" style={{ objectPosition: coverPosition(position) }} />
    </div>
  </RetroDialog>;
}
