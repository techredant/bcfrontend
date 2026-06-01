import type { Post } from "@/types/post";

export function getPostBody(post: Post): string {
  const quote = post.quote as string | undefined;
  const caption = post.caption as string | undefined;
  const text = post.text as string | undefined;
  return (quote ?? caption ?? text ?? "").trim();
}

export function getOriginalStatement(post: Post): string {
  const caption = post.caption as string | undefined;
  const text = post.text as string | undefined;
  return (caption ?? text ?? "").trim();
}
