import { LoadingScreen } from "./loading-screen";

/** The root layout stays mounted during in-app navigation, so this plays once. */
export function InitialLoading() {
  return <div className="site-opening"><LoadingScreen /></div>;
}
