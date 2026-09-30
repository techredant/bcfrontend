"use client";

import { useCallback, useEffect, useState } from "react";

type ProviderSummary = {
  status?: string;
  riskLevel?: string;
  primaryCategory?: string;
  highestRiskScore?: number;
  reasons?: string[];
};

type ModerationCase = {
  _id: string;
  targetType?: string;
  targetId?: string;
  authorId?: string;
  text?: string;
  mediaUrls?: string[];
  resultStatus?: string;
  action?: string;
  severity?: number;
  agreement?: string;
  engineReason?: string;
  finalDecision?: string;
  providers?: Record<string, ProviderSummary>;
  createdAt?: string;
  reasons?: string[];
};

const API_BASE =
  process.env.NEXT_PUBLIC_API_BASE_URL?.replace(/\/$/, "") ||
  "https://castapi-production.up.railway.app";

function authHeaders(): HeadersInit {
  if (typeof window === "undefined") return {};
  const key =
    window.localStorage.getItem("ADMIN_API_KEY") ||
    process.env.NEXT_PUBLIC_ADMIN_API_KEY ||
    "";
  return key ? { "x-admin-key": key, Authorization: `Bearer ${key}` } : {};
}

export default function AdminModerationPage() {
  const [cases, setCases] = useState<ModerationCase[]>([]);
  const [metrics, setMetrics] = useState<Record<string, number> | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`${API_BASE}/api/ai/moderation/queue?limit=40`, {
        headers: { ...authHeaders() },
        cache: "no-store",
      });
      if (!res.ok) {
        throw new Error(`Queue failed (${res.status}). Set ADMIN_API_KEY.`);
      }
      const data = await res.json();
      setCases(Array.isArray(data.cases) ? data.cases : []);
      setMetrics(data.metrics || null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load queue");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function decide(id: string, action: "allow" | "block") {
    setBusyId(id);
    try {
      const res = await fetch(
        `${API_BASE}/api/ai/moderation/${id}/${action === "allow" ? "approve" : "reject"}`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            ...authHeaders(),
          },
          body: JSON.stringify({}),
        },
      );
      if (!res.ok) throw new Error(`Action failed (${res.status})`);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Action failed");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="p-6 space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Content moderation</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Dual-provider review queue (AWS Rekognition + Sightengine). Auto
          BLOCK only when providers agree on clear NSFW; disagreements stay here.
        </p>
      </div>

      {metrics && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-sm">
          <Metric label="Total" value={metrics.total} />
          <Metric label="Allowed" value={metrics.allowed} />
          <Metric label="Reviewed" value={metrics.reviewed} />
          <Metric label="Blocked" value={metrics.blocked} />
          <Metric label="Disagreements" value={metrics.disagreement} />
          <Metric label="Admin approve" value={metrics.adminApprovals} />
          <Metric label="Admin reject" value={metrics.adminRejections} />
          <Metric
            label="FP proxy"
            value={metrics.falsePositiveProxy}
          />
        </div>
      )}

      {error && (
        <p className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-md px-3 py-2">
          {error}
        </p>
      )}

      {loading ? (
        <p className="text-sm text-muted-foreground">Loading queue…</p>
      ) : cases.length === 0 ? (
        <p className="text-sm text-muted-foreground">No open review cases.</p>
      ) : (
        <ul className="space-y-4">
          {cases.map((c) => (
            <li
              key={c._id}
              className="border rounded-lg p-4 bg-card space-y-3"
            >
              <div className="flex flex-wrap gap-2 text-xs text-muted-foreground">
                <span>Post/target: {c.targetId}</span>
                <span>·</span>
                <span>User: {c.authorId || "—"}</span>
                <span>·</span>
                <span>{c.targetType}</span>
                <span>·</span>
                <span>{c.createdAt ? new Date(c.createdAt).toLocaleString() : ""}</span>
              </div>

              {c.mediaUrls?.[0] && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={c.mediaUrls[0]}
                  alt=""
                  className="max-h-48 rounded-md object-contain bg-muted"
                />
              )}

              <div className="grid md:grid-cols-2 gap-3 text-sm">
                <ProviderCard
                  title="AWS Rekognition"
                  data={c.providers?.["aws-rekognition"]}
                />
                <ProviderCard
                  title="Sightengine"
                  data={c.providers?.sightengine}
                />
              </div>

              <div className="text-sm space-y-1">
                <p>
                  <span className="font-semibold">Agreement:</span>{" "}
                  {c.agreement || "—"}
                </p>
                <p>
                  <span className="font-semibold">Final:</span>{" "}
                  {c.finalDecision || c.resultStatus || c.action}
                </p>
                <p className="text-muted-foreground">
                  {c.engineReason || c.reasons?.slice(0, 3).join(", ")}
                </p>
              </div>

              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={busyId === c._id}
                  onClick={() => decide(c._id, "allow")}
                  className="px-3 py-1.5 rounded-md bg-emerald-600 text-white text-sm disabled:opacity-50"
                >
                  Approve
                </button>
                <button
                  type="button"
                  disabled={busyId === c._id}
                  onClick={() => decide(c._id, "block")}
                  className="px-3 py-1.5 rounded-md bg-red-600 text-white text-sm disabled:opacity-50"
                >
                  Reject
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function Metric({ label, value }: { label: string; value?: number }) {
  return (
    <div className="rounded-md border px-3 py-2">
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className="font-semibold">{value ?? 0}</div>
    </div>
  );
}

function ProviderCard({
  title,
  data,
}: {
  title: string;
  data?: ProviderSummary;
}) {
  return (
    <div className="rounded-md border p-3 bg-background">
      <div className="font-semibold text-sm mb-1">{title}</div>
      {!data ? (
        <p className="text-xs text-muted-foreground">No result</p>
      ) : (
        <ul className="text-xs space-y-0.5">
          <li>Status: {data.status}</li>
          <li>Risk: {data.riskLevel}</li>
          <li>Category: {data.primaryCategory}</li>
          <li>
            Score:{" "}
            {typeof data.highestRiskScore === "number"
              ? data.highestRiskScore.toFixed(2)
              : "—"}
          </li>
          {data.reasons?.length ? (
            <li>Reasons: {data.reasons.slice(0, 4).join(", ")}</li>
          ) : null}
        </ul>
      )}
    </div>
  );
}
