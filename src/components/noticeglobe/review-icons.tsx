const pixels = {
  minus: ["............","............","............","..pppppppp..","..pppppppp..","............","............"],
  plus: [".....pp.....",".....pp.....",".....pp.....","..pppppppp..","..pppppppp..",".....pp.....",".....pp.....",".....pp....."],
  pause: ["..pp....pp..","..pp....pp..","..pp....pp..","..pp....pp..","..pp....pp..","..pp....pp..","..pp....pp..","..pp....pp.."],
  play: ["..pp........","..pppp......","..pppppp....","..pppppppp..","..pppppppp..","..pppppp....","..pppp......","..pp........"],
  search: ["..pppp......",".p....p.....",".p....p.....",".p....p.....",".p....p.....","..pppppp....","......ppp...",".......ppp..","........pp.."],
  reset: ["...pppp.....","..p....pp...","..p....ppp..",".......pppp.","........p...","..p.....p...","...p...p....","....ppp....."],
} as const;

const colors = { p: "#03474b" } as const;

export function ReviewIcon({ name, className }: { name: keyof typeof pixels; className?: string }) {
  const pattern = pixels[name];
  return <svg aria-hidden="true" className={className} viewBox="0 0 12 12" shapeRendering="crispEdges">
    {pattern.flatMap((row, y) => [...row].map((pixel, x) => pixel in colors
      ? <rect key={`${x}-${y}`} x={x} y={y + 1} width={1} height={1} fill={colors[pixel as keyof typeof colors]} />
      : null))}
  </svg>;
}
