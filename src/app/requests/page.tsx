import { permanentRedirect } from "next/navigation";

/** Home searches now live at Explore → People looking. Old links land there. */
export default function MemberSearchesPage() {
  permanentRedirect("/explore?tab=people");
}
