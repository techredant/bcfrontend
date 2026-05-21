"use client";

import { useEffect, useState } from "react";
import { API_PUBLIC_URL, ADMIN_API_KEY } from "@/constants/api";
import { Button } from "@/components/ui/button";

type Request = {
  _id: string;
  clerkId: string;
  status: string;
  type?: string;
};

export default function AdminVerificationPage() {
  const [requests, setRequests] = useState<Request[]>([]);

  useEffect(() => {
    if (!ADMIN_API_KEY) return;
    void fetch(`${API_PUBLIC_URL}/api/verification/admin/requests`, {
      headers: { "x-admin-key": ADMIN_API_KEY },
    })
      .then((r) => r.json())
      .then((d) => setRequests(d.requests ?? []))
      .catch(console.error);
  }, []);

  const approve = async (id: string) => {
    await fetch(`${API_PUBLIC_URL}/api/verification/admin/approve/${id}`, {
      method: "POST",
      headers: { "x-admin-key": ADMIN_API_KEY },
    });
    setRequests((r) => r.filter((x) => x._id !== id));
  };

  return (
    <div className="p-6">
      <h1 className="text-2xl font-bold">Verification approvals</h1>
      {!ADMIN_API_KEY && (
        <p className="mt-2 text-sm text-amber-500">
          Set NEXT_PUBLIC_ADMIN_API_KEY to load requests.
        </p>
      )}
      <ul className="mt-4 space-y-2">
        {requests.map((req) => (
          <li
            key={req._id}
            className="flex items-center justify-between rounded-xl border border-border p-4"
          >
            <div>
              <p className="font-semibold">{req.clerkId}</p>
              <p className="text-sm text-muted-foreground">
                {req.status} · {req.type}
              </p>
            </div>
            <Button size="sm" onClick={() => approve(req._id)}>
              Approve
            </Button>
          </li>
        ))}
      </ul>
    </div>
  );
}
