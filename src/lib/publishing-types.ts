export type PublishingKind = "search" | "offer";

export type PublishingEntry =
  | { redirect: string }
  | { limit: { title: string; message: string } }
  | { ready: { path: string; aiEnabled: boolean; ownPlaces: { id: number; title: string; city: string }[] } };
