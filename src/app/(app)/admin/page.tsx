"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { Users, ShieldCheck, Activity } from "lucide-react";

export default function AdminOverviewPage() {
  const [data, setData] = useState<Record<string, number> | null>(null);

  useEffect(() => {
    void api
      .get("/api/dashboard/overview")
      .then((res) => setData(res.data.stats ?? res.data))
      .catch(console.error);
  }, []);

  const stats = [
    {
      label: "Total users",
      value: data?.totalUsers ?? "—",
      icon: Users,
    },
    {
      label: "Verified",
      value: data?.verifiedUsers ?? "—",
      icon: ShieldCheck,
    },
    {
      label: "Politicians",
      value: data?.politicians ?? "—",
      icon: Activity,
    },
  ];

  return (
    <div className="p-6">
      <h1 className="text-2xl font-bold">Platform overview</h1>
      <p className="mt-1 text-sm text-muted-foreground">
        Reuses `/api/dashboard/overview` from the existing backend
      </p>
      <div className="mt-6 grid gap-4 sm:grid-cols-3">
        {stats.map(({ label, value, icon: Icon }) => (
          <div
            key={label}
            className="rounded-2xl border border-border bg-card p-5"
          >
            <Icon className="mb-2 h-6 w-6 text-primary" />
            <p className="text-3xl font-bold">{value}</p>
            <p className="text-sm text-muted-foreground">{label}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
