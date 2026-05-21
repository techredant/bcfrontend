import { FeedList } from "@/components/feed/feed-list";
import { LevelSwitcher } from "@/components/feed/level-switcher";

export default function HomePage() {
  return (
    <>
      <header className="sticky top-0 z-20 border-b border-border bg-background/80 backdrop-blur-md">
        <h1 className="px-4 py-3 text-xl font-bold">Home</h1>
      </header>
      <LevelSwitcher />
      <FeedList />
    </>
  );
}
