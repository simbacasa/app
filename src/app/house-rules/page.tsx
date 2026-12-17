import { HouseRulesContent } from "@/components/house-rules";
import { Clipboard } from "@/components/v6/clipboard";

export const metadata = { title: "House Rules · SimbaCasa" };

export default function HouseRulesPage() {
  return (
    <section aria-label="House Rules" className="mx-auto my-6 w-[calc(100%-1.5rem)] max-w-xl sm:my-10">
      <Clipboard>
        <HouseRulesContent standalone />
      </Clipboard>
    </section>
  );
}
