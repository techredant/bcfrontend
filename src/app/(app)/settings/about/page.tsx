import Link from "next/link";

export default function AboutPage() {
  return (
    <div className="p-4">
      <Link href="/settings" className="text-sm font-semibold text-primary">
        Back to settings
      </Link>
      <h1 className="mt-3 text-2xl font-bold">About Broadcast</h1>
      <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
        Broadcast is civic media for every ward: posts, conversations, news clusters, live rooms, and verified voices.
      </p>
    </div>
  );
}
