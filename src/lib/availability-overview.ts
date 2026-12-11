import { fromDayNumber } from "@/lib/dates";
import type { Block } from "@/lib/matching";

export function availabilityOverview(blocks: Block[], flexibleDays: number[]) {
  const flexible = new Set(flexibleDays);
  const available = new Set<number>();
  for (const { startDay, endDay } of blocks) {
    for (let day = startDay; day < endDay; day++) available.add(day);
  }

  const ranges: { start: number; last: number; maybe: boolean }[] = [];
  const months = new Set<string>();
  for (const day of [...available].sort((a, b) => a - b)) {
    months.add(fromDayNumber(day).slice(0, 7));
    const maybe = flexible.has(day);
    const previous = ranges.at(-1);
    if (previous && day === previous.last + 1 && maybe === previous.maybe) {
      previous.last = day;
    } else {
      ranges.push({ start: day, last: day, maybe });
    }
  }

  return { available, flexible, ranges, months: [...months] };
}
