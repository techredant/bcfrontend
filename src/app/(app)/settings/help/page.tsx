import Link from "next/link";

export default function HelpPage() {
  return (
    <div className="p-4">
      <Link href="/settings" className="text-sm font-semibold text-primary">
        Back to settings
      </Link>
      <h1 className="mt-3 text-2xl font-bold">Help</h1>
      <div className="mt-4 space-y-3 text-sm leading-relaxed text-muted-foreground">
        <p>Broadcast is a civic feed. Posts stay in the level you choose: national, county, constituency, or ward.</p>
        <p>Status updates last 24 hours. Public stories are visible to anyone. Followers stories are limited to people who follow you.</p>
        <p>Use Report on a post or status if something breaks the community guidelines. You can review what you filed under My Reports.</p>
        <p>Verification confirms an account. A festive prompt only opens that flow. It does not grant a badge.</p>
      </div>
    </div>
  );
}
