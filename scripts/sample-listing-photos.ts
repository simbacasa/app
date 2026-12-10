/** Four views of the same fictional home. These galleries are for demo listings. */
export function sampleListingPhotos(title: string, roomType: "shared" | "whole_flat"): string[] {
  const gallery = roomType === "shared" ? "shared" : /studio|compact/i.test(title) ? "studio" : "altbau";
  return ["main", "second", "kitchen", "bath"].map((view) => `samples/homes/${gallery}-${view}.jpg`);
}
