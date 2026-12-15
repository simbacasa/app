export function marketplaceOnboardingHref(path: string, de = false): string {
  const params = new URLSearchParams({ next: path });
  if (de) params.set("lang", "de");
  return `/join?${params}`;
}
