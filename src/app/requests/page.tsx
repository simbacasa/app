import { permanentRedirect } from "next/navigation";

/** Home searches now live at /search/people. Old links land there. */
export default function MemberSearchesPage() {
  permanentRedirect("/search/people");
}
