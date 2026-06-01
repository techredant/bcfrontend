"use client";

import { useFeed } from "@/hooks/useFeed";
import { PostCard } from "@/components/feed/post-card";
import { LevelSwitcher } from "@/components/feed/level-switcher";
import { FeedPostSkeletonList } from "@/components/feed/feed-post-skeleton";

export default function ExplorePage() {
  const { posts, loadingPosts } = useFeed();

  return (
    <>
      <header className="sticky top-0 z-20 border-b border-border bg-background/80 backdrop-blur-md">
        <h1 className="px-4 py-3 text-xl font-bold">Explore</h1>
      </header>
      <LevelSwitcher />
      {loadingPosts && posts.length === 0 ? (
        <FeedPostSkeletonList />
      ) : (
        posts.map((post) => (
          <PostCard key={post._id} post={post} allPosts={posts} />
        ))
      )}
    </>
  );
}
