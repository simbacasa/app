"use client";

import { Suspense, useEffect, useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { LoadingScreen } from "./loading-screen";

function InitialContent({ children, onReady }: { children: ReactNode; onReady: (ready: boolean) => void }) {
  useEffect(() => onReady(true), [onReady]);
  return children;
}

/** The root stays mounted on in-app navigation, so the opening screen only plays on a full load. */
export function InitialLoading({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const opening = !ready;
  const path = usePathname();
  const hq = path === "/admin" || path?.startsWith("/admin/");

  return (
    <>
      {opening && <LoadingScreen opening hq={hq} />}
      <div inert={opening} className="contents">
        <Suspense fallback={null}>
          <InitialContent onReady={setReady}>{children}</InitialContent>
        </Suspense>
      </div>
    </>
  );
}
