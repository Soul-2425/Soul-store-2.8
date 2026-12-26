"use client";

import { useEffect, useState } from "react";
import { Heart, MessageCircle, Send, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { ActionButton } from "@/components/ui/action-button";
import type { Database } from "@/lib/types/database.types";

type StoryRow = Database["public"]["Tables"]["admin_stories"]["Row"];
type PostRow = Database["public"]["Tables"]["social_posts"]["Row"];
type CommentRow = Database["public"]["Tables"]["post_comments"]["Row"];

export function CommunityClient({
  initialStories,
  initialPosts,
  initialComments,
  user,
}: {
  initialStories: StoryRow[];
  initialPosts: PostRow[];
  initialComments: CommentRow[];
  user: { id: string; displayName: string } | null;
}) {
  const [posts, setPosts] = useState<PostRow[]>(initialPosts);
  const [comments, setComments] = useState<CommentRow[]>(initialComments);
  const [drafts, setDrafts] = useState<Record<string, string>>({});

  useEffect(() => {
    const supabase = createClient();
    const channel = supabase
      .channel("soul-community-realtime")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "social_posts" },
        (payload) => {
          if (payload.eventType === "INSERT") {
            setPosts((prev) => [payload.new as PostRow, ...prev]);
          } else if (payload.eventType === "UPDATE") {
            const updated = payload.new as PostRow;
            setPosts((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
          }
        }
      )
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "post_comments" },
        (payload) => {
          setComments((prev) => [...prev, payload.new as CommentRow]);
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  const handleLike = async (postId: string) => {
    if (!user) {
      toast.error("Inicia sesión para dar Me Gusta.");
      return;
    }
    const post = posts.find((p) => p.id === postId);
    const supabase = createClient();
    const { error } = await supabase.from("post_likes").insert({
      post_id: postId,
      user_id: user.id,
      user_name: user.displayName,
    });
    if (error) {
      // Si ya dio like, lo quita (toggle)
      await supabase
        .from("post_likes")
        .delete()
        .eq("post_id", postId)
        .eq("user_id", user.id);
    } else {
      fetch("/api/notifications/event", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "SOCIAL_LIKE",
          postId,
          actorName: user.displayName,
          productName: post?.product_name,
        }),
      }).catch(() => {});
    }
  };

  const handleComment = async (postId: string) => {
    if (!user) {
      toast.error("Inicia sesión para comentar.");
      return;
    }
    const content = (drafts[postId] ?? "").trim();
    if (!content) return;
    const post = posts.find((p) => p.id === postId);
    const supabase = createClient();
    const { error } = await supabase.from("post_comments").insert({
      post_id: postId,
      user_id: user.id,
      user_name: user.displayName,
      content,
    });
    if (error) {
      toast.error(error.message);
      return;
    }
    setDrafts((prev) => ({ ...prev, [postId]: "" }));
    fetch("/api/notifications/event", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        type: "SOCIAL_COMMENT",
        postId,
        actorName: user.displayName,
        comment: content,
        productName: post?.product_name,
      }),
    }).catch(() => {});
  };

  return (
    <div className="space-y-8">
      {/* Barra Superior de Historias 24h */}
      <section className="border border-[var(--border-hairline)] bg-[var(--surface-elevated)] p-5">
        <div className="mb-3 flex items-center justify-between">
          <span className="font-mono text-xs uppercase tracking-widest text-[var(--accent-pink)]">
            Historias Oficiales (24h)
          </span>
          <span className="font-mono text-xs text-[var(--ink-muted)] tabular-nums">
            {initialStories.length} activas
          </span>
        </div>
        {initialStories.length > 0 ? (
          <div className="flex gap-4 overflow-x-auto pb-2">
            {initialStories.map((story) => (
              <div
                key={story.id}
                className="flex min-w-[140px] flex-col items-center gap-2 border border-[var(--accent-pink)] bg-[var(--surface-base)] p-3 text-center"
              >
                <span className="inline-flex h-12 w-12 items-center justify-center rounded-full border-2 border-[var(--accent-yellow)] bg-[var(--accent-primary)] font-[var(--font-display)] text-lg font-bold">
                  {story.admin_name.slice(0, 1).toUpperCase()}
                </span>
                <span className="text-xs font-semibold text-[var(--ink-primary)]">
                  {story.admin_name}
                </span>
                {story.caption && (
                  <p className="line-clamp-2 text-[11px] text-[var(--ink-muted)]">
                    {story.caption}
                  </p>
                )}
              </div>
            ))}
          </div>
        ) : (
          <p className="font-mono text-xs text-[var(--ink-muted)]">
            Sin historias activas en las últimas 24 horas.
          </p>
        )}
      </section>

      {/* Feed de Entregas Exitosas */}
      <section className="space-y-4">
        <div className="flex items-center gap-2">
          <Sparkles className="h-5 w-5 text-[var(--accent-yellow)]" />
          <h1 className="font-[var(--font-display)] text-3xl font-bold text-[var(--ink-primary)]">
            Comunidad Soul Store
          </h1>
        </div>

        {posts.length > 0 ? (
          <div className="grid gap-5 md:grid-cols-2">
            {posts.map((post) => {
              const postComments = comments.filter((c) => c.post_id === post.id);
              return (
                <article
                  key={post.id}
                  className="flex flex-col justify-between border border-[var(--border-hairline)] bg-[var(--surface-elevated)] p-5"
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs text-[var(--accent-yellow)]">
                        {post.order_number}
                      </span>
                      <span className="bg-[var(--accent-primary)] px-2 py-0.5 font-mono text-[10px] font-bold uppercase text-[var(--ink-primary)]">
                        {post.delivery_badge || "Entrega Verificada"}
                      </span>
                    </div>
                    <h2 className="font-[var(--font-display)] text-xl font-bold text-[var(--ink-primary)]">
                      {post.product_name}
                    </h2>
                    <p className="text-xs text-[var(--ink-muted)]">
                      Entregado a <strong className="text-[var(--ink-primary)]">{post.customer_display_name}</strong>
                    </p>
                  </div>

                  <div className="mt-4 space-y-3 border-t border-[var(--border-hairline)] pt-3">
                    <div className="flex items-center gap-4 text-xs">
                      <button
                        type="button"
                        onClick={() => handleLike(post.id)}
                        className="inline-flex items-center gap-1.5 font-mono text-[var(--accent-pink)] hover:underline"
                      >
                        <Heart className="h-4 w-4" />
                        <span className="tabular-nums">{post.likes_count}</span>
                      </button>
                      <span className="inline-flex items-center gap-1.5 font-mono text-[var(--ink-muted)]">
                        <MessageCircle className="h-4 w-4" />
                        <span className="tabular-nums">{post.comments_count}</span>
                      </span>
                    </div>

                    {postComments.length > 0 && (
                      <div className="max-h-32 space-y-1.5 overflow-y-auto border border-[var(--border-hairline)] bg-[var(--surface-base)] p-2.5 text-xs">
                        {postComments.map((c) => (
                          <p key={c.id}>
                            <strong className="text-[var(--accent-yellow)]">{c.user_name}: </strong>
                            <span className="text-[var(--ink-primary)]">{c.content}</span>
                          </p>
                        ))}
                      </div>
                    )}

                    <div className="flex gap-2">
                      <input
                        value={drafts[post.id] ?? ""}
                        onChange={(e) =>
                          setDrafts((prev) => ({ ...prev, [post.id]: e.target.value }))
                        }
                        placeholder="Escribe un comentario..."
                        className="flex-1 rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--surface-base)] px-3 py-1.5 text-xs text-[var(--ink-primary)]"
                      />
                      <ActionButton
                        variant="hairline"
                        className="px-3 py-1.5 text-xs"
                        onClick={() => handleComment(post.id)}
                      >
                        <Send className="h-3.5 w-3.5" />
                      </ActionButton>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <div className="border border-dashed border-[var(--border-hairline)] bg-[var(--surface-elevated)] p-10 text-center font-mono text-xs text-[var(--ink-muted)]">
            Las entregas exitosas aparecerán aquí automáticamente en tiempo real al completarse un pedido.
          </div>
        )}
      </section>
    </div>
  );
}
