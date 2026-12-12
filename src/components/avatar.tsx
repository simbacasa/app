/** A member photograph with a print edge, or an initial in the same frame. */
export function Avatar({
  name, image, size = 40,
}: {
  name: string | null;
  image: string | null;
  /** Use fill inside an existing Polaroid, or portrait for a standalone card photo. */
  size?: number | "fill" | "portrait" | "profile";
}) {
  const initial = name?.trim().charAt(0).toUpperCase() || "?";
  const fill = size === "fill";
  const portrait = size === "portrait";
  const tiny = typeof size === "number" && size < 32;
  const profile = size === "profile";
  const large = profile || portrait || (typeof size === "number" && size >= 72);
  const frame = fill ? "size-full" : profile
    ? "w-full border border-line bg-paper px-[7px] pt-[7px] pb-3.5 shadow-sm sm:px-2 sm:pt-2 sm:pb-4 lg:px-2.5 lg:pt-2.5 lg:pb-5" : tiny
    ? "border border-line bg-paper p-px"
    : large
      ? "border border-line bg-[#FFFCF6] px-1 pt-1 pb-2.5 shadow-sm"
      : "border border-line bg-[#FFFCF6] px-[2px] pt-[2px] pb-[6px] shadow-sm";

  return (
    <span aria-hidden="true"
          className={`block shrink-0 align-middle ${frame} ${portrait ? "w-full sm:w-44" : ""}`}
          style={typeof size === "number" ? { width: size, fontSize: Math.round(size * 0.39) } : undefined}>
      {image ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={image} alt="" className="block aspect-square w-full bg-paper object-cover" loading={typeof size === "string" ? "lazy" : undefined} />
      ) : profile ? (
        <span className="grid aspect-square w-full place-items-center bg-[#f3e8d0]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img alt="" src="/icons/profile-placeholder.png" className="w-[78%] [image-rendering:pixelated]" />
        </span>
      ) : (
        <span className={`grid aspect-square w-full place-items-center bg-accent-soft font-medium text-accent-ink ${typeof size === "string" ? "text-4xl" : ""}`}>
          {initial}
        </span>
      )}
    </span>
  );
}
