import { notFound } from "next/navigation";
import { LivingNoticeGlobeReview } from "@/components/noticeglobe/living-review";
import { HomeRow } from "@/components/v6/home-row";
import { PersonRow } from "@/components/v6/person-row";

function sampleCards(locale: "en" | "de") {
  const member = { id: "sample", name: "Mira", image: "/samples/portrait-street.jpg", idChecked: true, contactable: false };
  return {
    home: [<HomeRow key="sample-home" locale={locale} discovery previewOnly homepageHost={member} home={{
      id: 1, title: locale === "de" ? "Eine sonnige Wohnung am Park" : "A sunny flat near the park",
      area: "Berlin", roomType: "shared", coverPhotoKey: "samples/homes/altbau-main.jpg",
      blocks: [{ startDay: 20700, endDay: 20714 }], tentativeDays: [], currency: "EUR", createdAt: 0,
      pricePerNightCents: 5000, priceNightCents: 5000, priceWeekCents: null, priceMonthCents: null,
    }} />],
    search: [<PersonRow key="sample-search" locale={locale} discovery homepage previewOnly member={member}
      viewer={{ memberStatus: "member", isBanned: false }} request={{
        id: 2, city: "Berlin", areas: [], checkIn: 20700, checkOut: 20714,
        requestedPeriods: null, coveredPeriods: null, datesFlexible: false, roomType: "either",
        maxBudgetCents: 90000, budgetPeriod: "month", currency: "EUR",
      }} />],
  };
}

export default function LivingNoticeGlobePage() {
  if (process.env.NODE_ENV !== "development") notFound();
  return <LivingNoticeGlobeReview sampleCards={{ en: sampleCards("en"), de: sampleCards("de") }} />;
}
