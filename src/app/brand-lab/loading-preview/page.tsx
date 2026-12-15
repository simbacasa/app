import { notFound } from "next/navigation";
import { LoadingScreen } from "@/components/v6/loading-screen";

export default function LoadingPreview() {
  if (process.env.NODE_ENV !== "development") notFound();
  return <LoadingScreen opening />;
}
