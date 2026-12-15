import { notFound } from "next/navigation";
import { ScreenTypeReview } from "./review";

export default async function ScreenTypePage({ searchParams }: {
  searchParams: Promise<{ screen?: string; variation?: string; selection?: string }>;
}) {
  if (process.env.NODE_ENV !== "development") notFound();
  const { screen, variation, selection } = await searchParams;
  return <ScreenTypeReview screen={screen} variation={variation} selection={selection} />;
}
