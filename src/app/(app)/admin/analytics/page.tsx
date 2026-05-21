"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/api";

export default function AdminAnalyticsPage() {
  const [overview, setOverview] = useState<Record<string, unknown> | null>(null);

  useEffect(() => {
    void api
      .get("/api/dashboard/overview")
      .then((res) => setOverview(res.data))
      .catch(console.error);
  }, []);

  return (
    <div className="p-6">
      <h1 className="text-2xl font-bold">Analytics</h1>
      <pre className="mt-4 overflow-auto rounded-xl border border-border bg-card p-4 text-xs">
        {JSON.stringify(overview, null, 2)}
      </pre>
    </div>
  );
}
