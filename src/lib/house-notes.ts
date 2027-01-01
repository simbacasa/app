import { z } from "zod";

/** What a host can write a note about. The title is a start and can be changed. */
export const houseNoteKinds = {
  arriving: { title: "Arriving", icon: "home-type", example: "Ring at Ayşe’s on the 2nd floor. She has the key.", paper: "plain" },
  animals: { title: "Pets", icon: "paw", example: "Half a tin at 8 and at 7. Miso pretends that nobody fed him.", paper: "butter" },
  plants: { title: "Plants", icon: "garden", example: "Once a week. The fern, twice.", paper: "blue" },
  heating: { title: "Heating", icon: "utilities", example: "Turn the knob until it clicks.", paper: "peach" },
  kitchen: { title: "Kitchen", icon: "dishwasher", example: "The left hob is the good one.", paper: "plain" },
  bins: { title: "Bins", icon: "document", example: "Paper on Tuesday. The rest is in the courtyard.", paper: "plain" },
  corner: { title: "Our corner", icon: "location", example: "Coffee at the kiosk downstairs. Sunset from the bridge.", paper: "butter" },
  own: { title: "", icon: "preferences", example: "Anything else that helps.", paper: "blue" },
} as const;
export type HouseNoteKind = keyof typeof houseNoteKinds;
export const houseNoteKindList = Object.keys(houseNoteKinds) as HouseNoteKind[];

export const NOTE_TITLE_MAX = 40;
export const NOTE_TEXT_MAX = 500;
export const NOTES_MAX = 20;
export const GUEST_NOTE_MAX = 500;

export const houseNotesSchema = z.array(z.object({
  kind: z.enum(houseNoteKindList as [HouseNoteKind, ...HouseNoteKind[]]),
  title: z.string().trim().max(NOTE_TITLE_MAX),
  text: z.string().trim().min(1).max(NOTE_TEXT_MAX),
})).max(NOTES_MAX);
export type HouseNote = z.infer<typeof houseNotesSchema>[number];

export const noteTitle = (note: Pick<HouseNote, "kind" | "title">) => note.title.trim() || houseNoteKinds[note.kind].title || "Good to know";

/** To paste into Telegram or an email. */
export function houseGuideText(heading: string, notes: HouseNote[]) {
  return [heading, ...notes.map(note => `${noteTitle(note)}\n${note.text}`)].join("\n\n");
}

/** Kinds that fit this home first, without the ones that are already there. */
export function suggestedKinds(notes: Pick<HouseNote, "kind">[], care: readonly string[] = []): HouseNoteKind[] {
  const fits = (kind: HouseNoteKind) => kind === "animals" ? care.some(key => key !== "plants") : kind === "plants" && care.includes("plants");
  return houseNoteKindList.filter(kind => kind === "own" || !notes.some(note => note.kind === kind))
    .toSorted((a, b) => Number(fits(b)) - Number(fits(a)));
}
