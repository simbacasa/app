import { describe, expect, it } from "vitest";
import { longestStay, swapTopicId, topicFor, topicId } from "@/lib/telegram-topics";

const at = (country: string, city: string, lat: number, lng: number) => ({ country, city, lat, lng });

describe("which topic a post goes to", () => {
  it("splits Berlin by length of stay", () => {
    const berlin = at("DE", "Berlin", 52.5, 13.4);
    expect(topicFor(berlin, 30)).toBe("berlin-short");
    expect(topicFor(berlin, 92)).toBe("berlin-short");
    expect(topicFor(berlin, 120)).toBe("berlin-mid");
    expect(topicFor(berlin, 365)).toBe("berlin-long");
    expect(topicFor(at("DE", "Hamburg", 53.5, 10), 3)).toBe("germany");
  });
  it("puts places in their country's topic, and the rest in Others", () => {
    expect(topicFor(at("ES", "Palma", 39.57, 2.65), 10)).toBe("balearics");
    expect(topicFor(at("ES", "Ibiza", 38.91, 1.43), 10)).toBe("balearics");
    expect(topicFor(at("ES", "Barcelona", 41.39, 2.17), 10)).toBe("spain");
    expect(topicFor(at("ES", "Las Palmas", 28.1, -15.4), 10)).toBe("canaries");
    expect(topicFor(at("US", "New York", 40.7, -74), 10)).toBe("us-east");
    expect(topicFor(at("US", "Los Angeles", 34, -118.2), 10)).toBe("us-west");
    expect(topicFor(at("ID", "Canggu", -8.65, 115.13), 10)).toBe("bali");
    expect(topicFor(at("ID", "Jakarta", -6.2, 106.8), 10)).toBe("others");
    expect(topicFor(at("NO", "Oslo", 59.9, 10.7), 10)).toBe("nordics");
    expect(topicFor(at("JP", "Tokyo", 35.7, 139.7), 10)).toBe("others");
  });
  it("measures an offer by its longest stay still ahead", () => {
    expect(longestStay([{ startDay: 100, endDay: 130 }, { startDay: 200, endDay: 400 }], 110)).toBe(200);
    expect(longestStay([], 110)).toBe(0);
  });
});

describe("topic ids", () => {
  const env = { TELEGRAM_TOPICS: '{"berlin-short": 5, "home-swapping": 9, "nonsense": 3}', TELEGRAM_LISTINGS_TOPIC_ID: "2" };
  it("uses the place's topic, else the single listings topic", () => {
    expect(topicId("berlin-short", env)).toBe(5);
    expect(topicId("france", env)).toBe(2);
    expect(topicId("france", {})).toBeNull();
  });
  it("posts swaps twice only when Home Swapping is set", () => {
    expect(swapTopicId(env)).toBe(9);
    expect(swapTopicId({ TELEGRAM_LISTINGS_TOPIC_ID: "2" })).toBeNull();
  });
});
