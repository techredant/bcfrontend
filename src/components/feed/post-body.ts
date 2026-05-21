import type { Post } from "@/types/post";

export function getPostBody(post: Post): string {
  const caption = post.caption as string | undefined;
  const text = post.text as string | undefined;
  return (caption ?? text ?? "").trim();
}
