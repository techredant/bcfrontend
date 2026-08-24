"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ShieldAlert } from "lucide-react";
import { useAuth } from "@/providers/auth-provider";
import { apiGet, apiPost } from "@/lib/api";
import { Button } from "@/components/ui/button";

type HistoryItem = {
  moderationId: string;
  postId?: string | null;
  action: string;
  reason: string;
  category: string;
  status: string;
  appealStatus: string;
  createdAt: string;
  userMessage?: string;
  relatedContentType?: string | null;
  relatedContentId?: string | null;
  contentSource?: string | null;
  warningId?: string | null;
  postSnapshot?: { caption?: string; postId?: string } | null;
};

type MeResponse = {
  standing: string;
  accountStatus: string;
  warningCount: number;
  strikeCount: number;
  items: HistoryItem[];
};

function whereLabel(item: HistoryItem): string {
  if (item.contentSource) return item.contentSource;
  switch (String(item.relatedContentType || "").toLowerCase()) {
    case "post":
      return "Post";
    case "product":
    case "market":
      return "Marketplace listing";
    case "status":
      return "Status";
    case "livestream":
    case "live":
      return "Livestream";
    case "comment":
      return "Comment";
    case "account":
    case "user":
      return "Account";
    default:
      return item.postId ? "Post" : "Account";
  }
}

export default function SettingsModerationPage() {
  const { getToken } = useAuth();
  const [data, setData] = useState<MeResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [appealId, setAppealId] = useState<string | null>(null);
  const [appealReason, setAppealReason] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const load = useCallback(async () => {
    try {
      setLoading(true);
      setError("");
      const token = await getToken();
      const res = await apiGet<MeResponse>("/api/moderation/me", token);
      setData(res);
    } catch (err) {
      console.error(err);
      setError("Could not load account status.");
      setData(null);
    } finally {
      setLoading(false);
    }
  }, [getToken]);

  useEffect(() => {
    void load();
  }, [load]);

  const submitAppeal = async (moderationId: string) => {
    if (!moderationId || !appealReason.trim()) return;
    setSubmitting(true);
    try {
      const token = await getToken();
      await apiPost(
        `/api/moderation/${moderationId}/appeal`,
        { reason: appealReason },
        token,
      );
      setAppealId(null);
      setAppealReason("");
      await load();
    } catch (err) {
      console.error(err);
      setError("Appeal failed. It may not be eligible.");
    } finally {
      setSubmitting(false);
    }
  };

  const standingLabel =
    data?.standing === "good"
      ? "Good standing"
      : (data?.accountStatus || data?.standing || "—").replace(/_/g, " ");

  return (
    <>
      <header className="sticky top-0 z-20 flex items-center gap-3 border-b border-border bg-background/80 px-4 py-3 backdrop-blur-md">
        <Link href="/settings" className="rounded-full p-1 hover:bg-muted">
          <ArrowLeft className="h-5 w-5" />
        </Link>
        <h1 className="text-xl font-bold">Account Status</h1>
      </header>

      <div className="space-y-6 p-4">
        {error ? (
          <p className="rounded-xl border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
            {error}
          </p>
        ) : null}

        <section className="rounded-xl border border-border p-4">
          <div className="flex items-start gap-3">
            <ShieldAlert className="mt-0.5 h-5 w-5 text-muted-foreground" />
            <div>
              <p className="text-sm text-muted-foreground">Account status</p>
              <p className="text-lg font-semibold capitalize">{standingLabel}</p>
              <p className="mt-1 text-xs text-muted-foreground">
                Strike and warning details are private to you and moderators.
                They are never shown on your public profile.
              </p>
            </div>
          </div>
        </section>

        <section className="space-y-3">
          <h2 className="text-sm font-semibold text-muted-foreground">
            Moderation history
          </h2>
          {loading ? (
            <p className="text-sm text-muted-foreground">Loading…</p>
          ) : !data?.items?.length ? (
            <p className="text-sm text-muted-foreground">
              No moderation actions on your account.
            </p>
          ) : (
            <ul className="space-y-3">
              {data.items.map((item) => {
                const where = whereLabel(item);
                const isAppealing = appealId === item.moderationId;
                return (
                  <li
                    key={item.moderationId}
                    className="rounded-xl border border-border p-4 space-y-1"
                  >
                    <p className="font-semibold">
                      {item.action === "warn" || item.action === "warn_content"
                        ? "Content warning"
                        : item.action.replace(/_/g, " ")}
                    </p>
                    <p className="text-sm font-medium text-primary">
                      Where: {where}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {item.createdAt
                        ? new Date(item.createdAt).toLocaleString()
                        : "—"}
                    </p>
                    <p className="text-sm">
                      Reason: {item.reason || item.userMessage || "—"}
                    </p>
                    {item.category ? (
                      <p className="text-sm text-muted-foreground capitalize">
                        Category: {item.category}
                      </p>
                    ) : null}
                    <p className="text-sm capitalize">
                      Action: {item.action.replace(/_/g, " ")} · Status:{" "}
                      {item.status}
                    </p>
                    <div className="mt-3 flex flex-wrap gap-2">
                      {item.postId ? (
                        <Link
                          href={`/post/${item.postId}`}
                          className="text-sm font-medium text-primary hover:underline"
                        >
                          View post
                        </Link>
                      ) : null}
                      {item.appealStatus === "eligible" && !isAppealing ? (
                        <button
                          type="button"
                          className="text-sm font-medium text-primary hover:underline"
                          onClick={() => {
                            setAppealId(item.moderationId);
                            setAppealReason("");
                          }}
                        >
                          Appeal this warning
                        </button>
                      ) : null}
                      {item.appealStatus === "pending" ? (
                        <span className="text-sm text-muted-foreground">
                          Appeal pending for this warning
                        </span>
                      ) : null}
                      {item.appealStatus === "approved" ? (
                        <span className="text-sm text-emerald-600">
                          Appeal approved
                        </span>
                      ) : null}
                      {item.appealStatus === "rejected" ? (
                        <span className="text-sm text-muted-foreground">
                          Appeal not approved
                        </span>
                      ) : null}
                    </div>

                    {isAppealing ? (
                      <div className="mt-3 space-y-3 rounded-lg border border-border bg-muted/30 p-3">
                        <p className="text-sm font-semibold">
                          Appeal · {where}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          This appeal applies only to this warning.
                        </p>
                        <textarea
                          className="min-h-24 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm"
                          placeholder="Explain why this warning should be reviewed…"
                          value={appealReason}
                          onChange={(e) => setAppealReason(e.target.value)}
                        />
                        <div className="flex gap-2">
                          <Button
                            type="button"
                            disabled={submitting || !appealReason.trim()}
                            onClick={() => void submitAppeal(item.moderationId)}
                          >
                            {submitting ? "Submitting…" : "Submit appeal"}
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            onClick={() => {
                              setAppealId(null);
                              setAppealReason("");
                            }}
                          >
                            Cancel
                          </Button>
                        </div>
                      </div>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>
    </>
  );
}
