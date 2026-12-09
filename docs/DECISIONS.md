# Decisions

Product decisions that code must follow, and why. Read this before adding a
rule, a limit, an expiry, a safeguard or a new level of access. If a change
would contradict an entry here, ask Ezequiel or Boris first instead of
building it.

## Fewer rules (Ezequiel, 8 Dec 2026)

**We are not maximising security. We want the fewest rules that let us
operate well.** Every rule is something members trip over, something to
explain, and something that can go wrong. Add one only when there is a real
problem it solves, not a theoretical one. Being careful with our own data does
not mean being exaggerated about it.

Applied so far:

- **No automatic expiry of ID photos.** Admins look at submissions often and
  the photos are deleted as soon as an admin decides. A job that deletes
  photos on a timer adds nothing, and it can go wrong and delete something we
  still wanted to look at. (A 14-day and then a 28-day expiry were both
  removed.)
- **A generous ID photo size limit (10 MB), and one compression pass.** The
  form shrinks photos to 1600 px, which is enough to read an ID and usually
  under 1 MB. The photos are deleted right after review and storage is cheap,
  so a tight limit (2 or 5 MB, with several compression passes) only causes
  failed uploads.
- **Posts stay up until their dates pass, also when a membership ends.**
  Pausing offers when a membership ended would bother members and add ways
  for things to break (paused posts, Telegram posts removed, renewing and
  "putting it back up") for a problem we don't have. Without a membership a
  member just can't post new things or change existing ones.
  See `docs/PAID_PUBLISHING.md`.

What stays, because it costs members nothing: ID photos in their own private
bucket, admins reading them only through the site with each view logged,
upload keys tied to the uploader.

## Who sees what (Ezequiel, 9 Dec 2026)

Three levels, in `src/lib/access.ts`:

| Who | Sees |
|---|---|
| Not signed in | No posts. Sign in with Telegram first. |
| Signed in with Telegram | Whole posts: photos, description, note, approximate location. Not who posted them, no contact. |
| Approved member (or admin) | Also the names and photos of the people, and getting in touch. |

Why: we don't want posts to turn up elsewhere on the internet. A Telegram
sign-in keeps them away from search engines, link previews and archives,
which is how that usually happens, and we know who is looking. Anyone can make
a Telegram account, so it doesn't stop someone determined to copy posts, but
the listing basics already go to the Telegram group anyway. Requiring
approval just to look would make newcomers wait for nothing.
The street address and Telegram handles never show on a post, at any level.
