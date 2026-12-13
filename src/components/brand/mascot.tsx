type MascotPose = "stand" | "walk" | "trot" | "run" | "jump" | "sit" | "tail";

export function Mascot({ pose = "stand", facing = "right", rays, className = "" }: {
  pose?: MascotPose;
  facing?: "left" | "right";
  rays?: "full" | "soft" | "stars";
  className?: string;
}) {
  return (
    <span className={`simba-mascot ${className}`} data-pose={pose} data-facing={facing} aria-hidden="true">
      {rays && (
        <svg className="simba-rays" data-strength={rays} viewBox="0 0 56 34" shapeRendering="crispEdges">
          {rays === "stars" ? (
            <path d="M12 5h1v2h2v1h-2v2h-1V8h-2V7h2zm31 2h2v2h-2zm7 16h1v2h2v1h-2v2h-1v-2h-2v-1h2zM7 25h2v2H7zm29 5h1v1h-1z" />
          ) : <>
          <path d="M27 1h2v5h-2zM46 4h3v2h-2v2h-3V6h2zM50 15h6v2h-6zM46 27h3v2h2v2h-3v-2h-2zM26 29h2v5h-2zM8 28h3v2H9v2H6v-2h2zM0 16h6v2H0zM6 4h3v2h2v2H8V6H6z" />
          <path d="M15 1h2v3h2v2h-2V4h-2zM37 1h2v3h-2v2h-2V4h2zM51 9h4v2h-4zM52 22h3v2h-3zM36 28h2v3h2v2h-2v-2h-2zM17 28h2v2h-2v3h-2v-3h2zM1 22h4v2H1zM2 9h4v2H2z" />
          </>}
        </svg>
      )}
      <span className="simba-mascot-sprite" />
    </span>
  );
}
