import { analyticsFrame } from "@/lib/analytics-frame";
import { productionAnalyticsId } from "@/lib/site-analytics";

export function GET(request: Request) {
  return analyticsFrame(productionAnalyticsId(new URL(request.url).hostname));
}
