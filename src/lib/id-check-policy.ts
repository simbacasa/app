export const ID_PHOTO_RETENTION_DAYS = 28;
export const MAX_ID_PHOTO_MB = 2;
export const MAX_ID_PHOTO_BYTES = MAX_ID_PHOTO_MB * 1024 * 1024;

export function idPhotoCutoff(now = new Date()): Date {
  return new Date(now.getTime() - ID_PHOTO_RETENTION_DAYS * 86_400_000);
}
