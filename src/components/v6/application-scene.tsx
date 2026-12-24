const scenes = ["invitation", "application", "email", "identity", "submitted", "waiting"] as const;

export type ApplicationSceneName = typeof scenes[number];

export function ApplicationScene({ scene, wide = false }: { scene: ApplicationSceneName; wide?: boolean }) {
  const artwork = `/brand/application-journey/${scene}`;
  return (
    <picture className={`mx-auto mt-2 block ${wide ? "w-full max-w-[336px]" : "w-[calc(100%-2rem)] max-w-[270px]"}`} data-application-scene={scene}>
      <source media="(prefers-reduced-motion: no-preference)" srcSet={`${artwork}.png`} />
      {/* Use the original APNG and its poster without image transformation. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={`${artwork}-poster.png`} alt="" width={270} height={90} fetchPriority={wide ? "high" : "auto"}
        className="block h-auto w-full [image-rendering:pixelated]" />
    </picture>
  );
}
