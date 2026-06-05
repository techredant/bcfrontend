"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useAuth, useUser } from "@/providers/auth-provider";
import { Megaphone, Plus } from "lucide-react";
import { apiGet } from "@/lib/api";
import type { AdCampaign, AdvertiserSummary } from "@/types/ads";

export default function AdvertiserPage() {
  const { getToken } = useAuth();
  const { user } = useUser();
  const [campaigns, setCampaigns] = useState<AdCampaign[]>([]);
  const [summary, setSummary] = useState<AdvertiserSummary | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!user?.id) return;
    const token = await getToken();
    setLoading(true);
    try {
      const [profile, list] = await Promise.all([
        apiGet<{ summary?: AdvertiserSummary }>(
          `/api/advertiser/profile/${user.id}`,
          token,
        ),
        apiGet<AdCampaign[]>(`/api/advertiser/campaigns/${user.id}`, token),
      ]);
      setSummary(profile.summary ?? null);
      setCampaigns(Array.isArray(list) ? (list as AdCampaign[]) : []);
    } finally {
      setLoading(false);
    }
  }, [user?.id, getToken]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <div className="mx-auto max-w-3xl px-4 py-8">
      <div className="mb-8 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Megaphone className="h-8 w-8 text-primary" />
          <h1 className="text-2xl font-bold">Ad Manager</h1>
        </div>
        <Link
          href="/advertiser/create"
          className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground"
        >
          <Plus className="h-4 w-4" />
          New campaign
        </Link>
      </div>

      {loading ? (
        <p className="text-muted-foreground">Loading…</p>
      ) : (
        <>
          <div className="mb-8 grid grid-cols-3 gap-4">
            <div className="rounded-2xl border border-border bg-card p-4">
              <p className="text-2xl font-bold">{summary?.activeCampaigns ?? 0}</p>
              <p className="text-sm text-muted-foreground">Active campaigns</p>
            </div>
            <div className="rounded-2xl border border-border bg-card p-4">
              <p className="text-2xl font-bold">
                KES {(summary?.totalSpend ?? 0).toLocaleString()}
              </p>
              <p className="text-sm text-muted-foreground">Total spend</p>
            </div>
            <div className="rounded-2xl border border-border bg-card p-4">
              <p className="text-2xl font-bold">{campaigns.length}</p>
              <p className="text-sm text-muted-foreground">All campaigns</p>
            </div>
          </div>

          <h2 className="mb-4 text-lg font-semibold">Campaigns</h2>
          {campaigns.length === 0 ? (
            <p className="text-muted-foreground">
              No campaigns yet. Promote your business in the community feed.
            </p>
          ) : (
            <ul className="space-y-3">
              {campaigns.map((c) => (
                <li key={c._id}>
                  <Link
                    href={`/advertiser/${c._id}`}
                    className="block rounded-2xl border border-border bg-card p-4 transition-colors hover:bg-muted/40"
                  >
                    <div className="flex justify-between">
                      <span className="font-semibold">{c.name}</span>
                      <span className="text-xs capitalize text-muted-foreground">
                        {c.status?.replace("_", " ")}
                      </span>
                    </div>
                    <p className="mt-1 text-sm text-muted-foreground">
                      KES {c.budgetTotal?.toLocaleString()} budget ·{" "}
                      {c.impressionsDelivered ?? 0} impressions
                    </p>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </div>
  );
}
