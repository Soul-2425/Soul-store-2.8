import { createServerSupabaseClient } from "@/lib/supabase/server";
import { CommunityClient } from "@/components/social/community-client";

export default async function ComunidadPage() {
  const supabase = await createServerSupabaseClient();
  const nowIso = new Date().toISOString();

  const [
    { data: stories },
    { data: posts },
    { data: comments },
    {
      data: { user },
    },
  ] = await Promise.all([
    supabase
      .from("admin_stories")
      .select("*")
      .gt("expires_at", nowIso)
      .order("created_at", { ascending: false }),
    supabase
      .from("social_posts")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(30),
    supabase
      .from("post_comments")
      .select("*")
      .order("created_at", { ascending: true })
      .limit(150),
    supabase.auth.getUser(),
  ]);

  let userInfo: { id: string; displayName: string } | null = null;
  if (user) {
    const { data: profile } = await supabase
      .from("user_profiles")
      .select("display_name")
      .eq("user_id", user.id)
      .maybeSingle();
    userInfo = {
      id: user.id,
      displayName: profile?.display_name ?? user.email?.split("@")[0] ?? "Usuario",
    };
  }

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
