"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@/providers/auth-provider";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { apiGet, apiPost } from "@/lib/api";
import { Button } from "@/components/ui/button";

type VerificationStatus = {
  status?: string;
  plan?: string;
  isVerified?: boolean;
};

export default function VerificationSettingsPage() {
  const { userId, getToken } = useAuth();
  const [status, setStatus] = useState<VerificationStatus | null>(null);
  const [plans, setPlans] = useState<{ id: string; name: string; price: number }[]>(
    [],
  );
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!userId) return;
    const load = async () => {
      try {
        const token = await getToken();
        const [s, p] = await Promise.all([
          apiGet<VerificationStatus>(
            `/api/verification/status/${userId}`,
            token,
          ),
          apiGet<{ plans?: { id: string; name: string; price: number }[] }>(
            "/api/verification/plans",
            token,
          ),
        ]);
        setStatus(s);
        setPlans(p.plans ?? []);
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };
    void load();
  }, [userId, getToken]);

  const apply = async (planId: string) => {
    const token = await getToken();
    await apiPost(
      "/api/verification/apply",
      { clerkId: userId, planId, type: "personal" },
      token,
    );
    alert("Application submitted — complete payment on mobile if required.");
  };

  return (
    <>
      <header className="flex items-center gap-2 border-b border-border px-2 py-2">
        <Link href="/settings">
          <Button variant="ghost" size="icon">
            <ArrowLeft className="h-5 w-5" />
          </Button>
        </Link>
        <h1 className="text-xl font-bold">Verification</h1>
      </header>
      <div className="p-4">
        {loading ? (
          <p className="text-muted-foreground">Loading…</p>
        ) : (
          <>
            <p className="mb-4 text-sm text-muted-foreground">
              Status:{" "}
              <span className="font-semibold text-foreground">
                {status?.isVerified
                  ? "Verified"
                  : status?.status ?? "Not verified"}
              </span>
            </p>
            <div className="space-y-3">
              {plans.map((plan) => (
                <div
                  key={plan.id}
                  className="flex items-center justify-between rounded-xl border border-border p-4"
                >
                  <div>
                    <p className="font-semibold">{plan.name}</p>
                    <p className="text-sm text-muted-foreground">
                      KES {plan.price}
                    </p>
                  </div>
                  <Button size="sm" onClick={() => apply(plan.id)}>
                    Apply
                  </Button>
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    </>
  );
}
