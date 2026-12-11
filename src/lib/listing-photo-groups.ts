/** Group photo keys from a query ordered by listing and display position. */
export function listingPhotoGroups(rows: { listingId: number; key: string }[]) {
  const groups = new Map<number, string[]>();
  for (const { listingId, key } of rows) {
    const photos = groups.get(listingId);
    if (photos) photos.push(key);
    else groups.set(listingId, [key]);
  }
  return groups;
}
