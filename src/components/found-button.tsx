import Image from "next/image";

/** The one step on an active post that says it worked out. This is how most stays get recorded, so it stays in sight. */
export function FoundButton({ label, disabled, onClick }: { label: string; disabled: boolean; onClick: () => void }) {
  return <button type="button" disabled={disabled} onClick={onClick}
    className="btn btn-secondary mt-2 w-full !border-petrol !bg-petrol-tint !text-petrol sm:w-auto">
    <Image src="/landing/community-key.png" alt="" width={24} height={24} unoptimized className="size-6 object-contain [image-rendering:pixelated]" />{label}
  </button>;
}
