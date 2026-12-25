import { LoadingScreen } from "./loading-screen";

export function NavigationLoading({ label }: { label: string }) {
  return <LoadingScreen label={label} />;
}
