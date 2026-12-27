import { createPublicSupabaseClient } from "@/lib/supabase/admin";
import { getStoreBootstrapData } from "@/lib/data/store-bootstrap";
import { CommunityClient } from "@/components/social/community-client";

export default async function ComunidadPage() {
  const pub = createPublicSupabaseClient();
  const nowIso = new Date().toISOString();

  const [bootstrap, { data: stories }, { data: posts }] = await Promise.all([
    getStoreBootstrapData(),
    pub
      .from("admin_stories")
      .select("*")
      .gt("expires_at", nowIso)
      .order("created_at", { ascending: false }),
    pub
      .from("social_posts")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(30),
  ]);

  const postIds = (posts ?? []).map((p) => p.id);
  const { data: comments } =
    postIds.length > 0
      ? await pub
          .from("post_comments")
          .select("*")
          .in("post_id", postIds)
          .order("created_at", { ascending: true })
          .limit(200)
      : { data: [] };

  const userInfo = bootstrap.user
    ? {
        id: bootstrap.user.id,
        displayName: bootstrap.user.displayName,
      }
    : null;

  return (
    <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col px-4 py-10 sm:px-6">
      <CommunityClient
        initialStories={stories ?? []}
        initialPosts={posts ?? []}
        initialComments={comments ?? []}
        user={userInfo}
      />
    </main>
  );
}
