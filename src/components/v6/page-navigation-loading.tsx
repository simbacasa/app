"use client";

import Link, { useLinkStatus } from "next/link";
import { createContext, useContext, useEffect, useLayoutEffect, useRef, useState, type ComponentProps, type Dispatch, type ReactNode, type SetStateAction } from "react";
import { createPortal } from "react-dom";
import { LoadingScreen } from "./loading-screen";

const PageNavigationContext = createContext<Dispatch<SetStateAction<number>> | null>(null);

export function usePageNavigationLoading(pending: boolean) {
  const updateCount = useContext(PageNavigationContext);
  useEffect(() => {
    if (!pending || !updateCount) return;
    updateCount(count => count + 1);
    return () => updateCount(count => count - 1);
  }, [pending, updateCount]);
}

function PageLoadingDialog() {
  const dialog = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, []);
  return createPortal(
    <dialog ref={dialog} aria-label="Loading page" className="page-loading-dialog" onCancel={event => event.preventDefault()}>
      <LoadingScreen />
    </dialog>,
    document.body,
  );
}

// Observe navigation outside the route tree so Next can keep the current page
// visible until the next page commits.
export function PageNavigationLoading({ children }: { children: ReactNode }) {
  const [count, setCount] = useState(0);
  const pending = count > 0;
  const [elapsed, setElapsed] = useState(false);

  useEffect(() => {
    if (!pending) {
      setElapsed(false);
      return;
    }
    const timer = window.setTimeout(() => setElapsed(true), 300);
    return () => window.clearTimeout(timer);
  }, [pending]);

  return (
    <PageNavigationContext.Provider value={setCount}>
      {children}
      {pending && elapsed && <PageLoadingDialog />}
    </PageNavigationContext.Provider>
  );
}

function LinkLoadingStatus() {
  const { pending } = useLinkStatus();
  usePageNavigationLoading(pending);
  // A card keeps its photo and title lifted until its post opens.
  return pending ? <span hidden data-opening /> : null;
}

export function PageLink({ children, ...props }: ComponentProps<typeof Link>) {
  return <Link {...props}>{children}<LinkLoadingStatus /></Link>;
}
