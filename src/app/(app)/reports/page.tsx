"use client";

import { useCallback, useEffect, useState } from "react";
import { Flag } from "lucide-react";
import { useAuth } from "@/providers/auth-provider";
import { apiGet } from "@/lib/api";

type ReportRow = {
  reportId: string;
  reason?: string;
  publicStatus?: string;
  createdAt?: string;
};

type ReportsResponse = {
  reports?: ReportRow[];
  total?: number;
};

export default function MyReportsPage() {
  const { getToken } = useAuth();
  const [reports, setReports] = useState<ReportRow[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const token = await getToken();
      const data = await apiGet<ReportsResponse>("/api/reports/mine?limit=50", token);
      setReports(data.reports ?? []);
    } catch (err) {
      console.error(err);
      setReports([]);
    } finally {
      setLoading(false);
    }
  }, [getToken]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <>
      <header className="sticky top-0 z-20 border-b border-border bg-background/80 px-4 py-3 backdrop-blur-md">
        <div className="flex items-center gap-2">
          <Flag className="h-5 w-5" />
          <div>
            <h1 className="text-xl font-bold">My reports</h1>
            <p className="text-sm text-muted-foreground">Posts you have reported</p>
          </div>
        </div>
      </header>
      {loading ? (
        <p className="p-8 text-sm text-muted-foreground">Loading…</p>
      ) : reports.length === 0 ? (
        <p className="p-8 text-center text-sm text-muted-foreground">You have not filed a report yet.</p>
      ) : (
        <ul className="divide-y divide-border">
          {reports.map((report) => (
            <li key={report.reportId} className="px-4 py-3">
              <p className="font-semibold capitalize">{report.reason || "Report"}</p>
              <p className="text-xs capitalize text-muted-foreground">
                {(report.publicStatus || "pending").replace(/_/g, " ")}
                {report.createdAt ? ` · ${new Date(report.createdAt).toLocaleString()}` : ""}
              </p>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
