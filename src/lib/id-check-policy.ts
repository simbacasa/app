/**
 * ID photos: one generous size limit, and no automatic expiry.
 * Why so few rules: docs/DECISIONS.md ("Fewer rules").
 */
/** Only stops absurd uploads. The form already shrinks photos to 1600 px (usually under 1 MB). */
export const MAX_ID_PHOTO_MB = 10;
export const MAX_ID_PHOTO_BYTES = MAX_ID_PHOTO_MB * 1024 * 1024;
