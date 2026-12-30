import { readSavedPostKey } from "@/lib/saved-post-key";
import { savePost, unsavePost } from "@/lib/saved-posts";
import { authErrorResponse, requireActivatedMember } from "@/lib/session";

/** Put a post on the member's own list, or take it off. */
export async function PUT(request: Request) {
  try {
    const user = await requireActivatedMember();
    const body = await request.json().catch(() => null) as { post?: unknown; saved?: unknown } | null;
    const post = readSavedPostKey(body?.post);
    if (!post || typeof body?.saved !== "boolean") return Response.json({ error: "Choose a post." }, { status: 400 });
    if (!body.saved) await unsavePost(user.id, post);
    else if (post.kind === "removed" || !await savePost(user.id, post.kind, post.id)) {
      return Response.json({ error: "This post isn’t available right now." }, { status: 404 });
    }
    return Response.json({ saved: body.saved });
  } catch (error) {
    return authErrorResponse(error) ?? Response.json({ error: "Couldn’t change your list. Please try again." }, { status: 500 });
  }
}
