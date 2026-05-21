"use client";

export default function AdminModerationPage() {
  return (
    <div className="p-6">
      <h1 className="text-2xl font-bold">Content moderation</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        Reports and post moderation — wire to marketplace `/api/marketplace/report`
        and future moderation endpoints on the existing API.
      </p>
    </div>
  );
}
