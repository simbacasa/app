import { permanentRedirect } from "next/navigation";

/** Home searches now live in Explore, on the People tab. Old links land there. */
export default function MemberSearchesPage() {
  permanentRedirect("/search?tab=people");
}
