import { analyticsFrame } from "@/lib/analytics-frame";

export function GET() {
  return analyticsFrame(null, process.env.NODE_ENV === "development");
}
