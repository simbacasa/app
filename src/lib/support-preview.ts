export function supportPreviewEnabled() {
  const { APP_ENV, NODE_ENV, VERCEL_ENV, VERCEL_TARGET_ENV } = process.env;
  return (NODE_ENV === "development" && !APP_ENV && !VERCEL_ENV)
    || (APP_ENV === "staging" && VERCEL_ENV === "preview" && VERCEL_TARGET_ENV !== "production");
}
