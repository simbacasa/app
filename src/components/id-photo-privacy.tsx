import { ID_PHOTO_RETENTION_DAYS } from "@/lib/id-check-policy";

export function IdPhotoPrivacy() {
  return (
    <>
      <p>
        We use your ID photo and selfie to check your identity. We store the photos privately.
        Only SimbaCasa admins can open them for review, and we log who opened them and when.
      </p>
      <p>
        We delete both photos after review. If your submission is still waiting after {ID_PHOTO_RETENTION_DAYS} days,
        it expires and the photos are removed by our daily cleanup. We also arrange deletion of any remaining photos
        if you delete your account.
      </p>
      <p>
        We record the result of your check, when it was reviewed and who reviewed it. This record and the access log
        are separate from the photos.
      </p>
    </>
  );
}
