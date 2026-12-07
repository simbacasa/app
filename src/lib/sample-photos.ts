/**
 * Sample photography for brand explorations ONLY (Brand Lab, Iteration 02).
 *
 * These are Unsplash photos (Unsplash License: free to use, no attribution
 * required, credited anyway), hot-linked from images.unsplash.com as Unsplash
 * asks. They stand in for real community photography until members
 * contribute their own. Every place that shows one labels it "Sample photo".
 * They are never listings and must never appear on product pages.
 */
export type SamplePhoto = {
  id: string;
  src: string;
  alt: string;
  credit: string;
  page: string;
  /** What it stands in for, in the photography brief. */
  role: "people" | "home" | "object" | "kitchen" | "moving";
};

const u = (id: string, w = 1200) =>
  `https://images.unsplash.com/${id}?fm=jpg&q=70&w=${w}&auto=format&fit=crop`;

export const SAMPLE_PHOTOS = {
  pizza: {
    id: "pizza", src: u("photo-1772724317488-b901d235d419"),
    alt: "Three friends making pizza together in a small kitchen",
    credit: "Apartment Life", page: "https://unsplash.com/photos/ehi4Kw4eL7k", role: "kitchen",
  },
  door: {
    id: "door", src: u("photo-1779107940287-3344f421a1a6"),
    alt: "An open door in a Berlin apartment, plants in the room beyond",
    credit: "Jonas Gerlach", page: "https://unsplash.com/photos/7CGyZo4RYRw", role: "home",
  },
  reading: {
    id: "reading", src: u("photo-1725582204163-46d1f246ecd6"),
    alt: "Someone sitting on the floor with a book and a cup of coffee",
    credit: "Priscilla Du Preez", page: "https://unsplash.com/photos/PuZgWp_a0Cs", role: "people",
  },
  keys: {
    id: "keys", src: u("photo-1758523671826-d7f8217ffac3"),
    alt: "Two people sitting among moving boxes, handing over a set of keys",
    credit: "Vitaly Gariev", page: "https://unsplash.com/photos/QpRjfYmGtbk", role: "moving",
  },
  boxes: {
    id: "boxes", src: u("photo-1758523670969-dd1b1254062d"),
    alt: "Two people carrying boxes into a new flat",
    credit: "Vitaly Gariev", page: "https://unsplash.com/photos/KqqKF9lDg8Q", role: "moving",
  },
  window: {
    id: "window", src: u("photo-1693946954353-2135de247103"),
    alt: "A lit window at night with rain on the glass and a plant on the sill",
    credit: "Sam Melchor", page: "https://unsplash.com/photos/eYfusaPyqV0", role: "home",
  },
  shelf: {
    id: "shelf", src: u("photo-1768430309142-632889e10e86"),
    alt: "Shelves with books, plants and small personal objects",
    credit: "Kailun Zhang", page: "https://unsplash.com/photos/2XaAuvtO5Ys", role: "object",
  },
  portrait: {
    id: "portrait", src: u("photo-1523495338267-31cbca7759e2"),
    alt: "A man standing by a white-framed window in daylight",
    credit: "Fernando (@cferdo)", page: "https://unsplash.com/photos/6x2iKGi6SPU", role: "people",
  },
} satisfies Record<string, SamplePhoto>;

export type SamplePhotoKey = keyof typeof SAMPLE_PHOTOS;
