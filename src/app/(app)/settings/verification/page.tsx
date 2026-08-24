"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@/providers/auth-provider";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { apiGet, apiPost } from "@/lib/api";
import { Button } from "@/components/ui/button";

type PlanPricing = {
  amount?: number;
  maxAmount?: number;
  displayUsd?: number;
  displayUsdMax?: number;
  durationDays?: number;
};

type VerificationPlan = {
  type: string;
  label: string;
  meaning?: string;
  description?: string;
  currency?: string;
  amount?: number;
  maxAmount?: number;
  displayUsd?: number;
  displayUsdMax?: number;
  features?: string[];
  requirements?: string[];
  pricing?: Record<string, PlanPricing>;
};

type VerificationStatus = {
  status?: string;
  plan?: string;
  isVerified?: boolean;
  verificationType?: string;
  canApply?: boolean;
};

function formatMoney(
  amount?: number,
  maxAmount?: number,
  currency = "KES",
  displayUsd?: number,
  displayUsdMax?: number,
) {
  if (!amount || amount <= 0) return `${currency} —`;
  const primary =
    maxAmount != null
      ? `${currency} ${amount.toLocaleString()}–${maxAmount.toLocaleString()}`
      : `${currency} ${amount.toLocaleString()}`;
  if (!displayUsd) return primary;
  const usd =
    displayUsdMax != null
      ? `≈ $${displayUsd.toLocaleString()}–${displayUsdMax.toLocaleString()} USD`
      : `≈ $${displayUsd.toLocaleString()} USD`;
  return `${primary} · ${usd}`;
}

export default function VerificationSettingsPage() {
  const { userId, getToken } = useAuth();
  const [status, setStatus] = useState<VerificationStatus | null>(null);
  const [plans, setPlans] = useState<VerificationPlan[]>([]);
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
          apiGet<{ plans?: VerificationPlan[] }>(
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

  const apply = async (planType: string) => {
    const token = await getToken();
    await apiPost(
      "/api/verification/apply",
      {
        clerkId: userId,
        verificationType: planType,
        billingCycle: "yearly",
        type: planType,
      },
      token,
    );
    alert(
      "Continue verification in the Broadcast app to complete identity details and pay with M-Pesa (KES) or card (USD).",
    );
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
      <div className="space-y-4 p-4">
        <p className="text-sm text-muted-foreground">
          Verification confirms who an account is after review. It does not buy
          fame, followers, or preferential feed ranking.
        </p>
        {loading ? (
          <p className="text-muted-foreground">Loading…</p>
        ) : (
          <>
            <p className="text-sm text-muted-foreground">
              Status:{" "}
              <span className="font-semibold text-foreground">
                {status?.isVerified
                  ? `Verified${status.verificationType ? ` (${status.verificationType})` : ""}`
                  : status?.status ?? "Not verified"}
              </span>
            </p>
            <p className="text-xs text-muted-foreground">
              Kenya: pay with M-Pesa (KES). Elsewhere: pay by card in USD via
              Stripe. Complete the full application in the Broadcast app —
              identity details and payment are handled there.
            </p>
            <div className="space-y-3">
              {plans.map((plan) => {
                const yearly = plan.pricing?.yearly;
                return (
                  <div
                    key={plan.type}
                    className="rounded-xl border border-border p-4"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="font-semibold">{plan.label}</p>
                        <p className="mt-1 text-sm text-muted-foreground">
                          {plan.meaning || plan.description}
                        </p>
                        <p className="mt-2 text-sm font-medium">
                          {formatMoney(
                            yearly?.amount ?? plan.amount,
                            yearly?.maxAmount ?? plan.maxAmount,
                            plan.currency ?? "KES",
                            yearly?.displayUsd ?? plan.displayUsd,
                            yearly?.displayUsdMax ?? plan.displayUsdMax,
                          )}
                          /yr
                        </p>
                      </div>
                      <Button
                        size="sm"
                        disabled={status?.isVerified || status?.canApply === false}
                        onClick={() => apply(plan.type)}
                      >
                        Apply
                      </Button>
                    </div>
                    {plan.requirements && plan.requirements.length > 0 ? (
                      <ul className="mt-3 list-disc space-y-1 pl-5 text-xs text-muted-foreground">
                        {plan.requirements.map((item) => (
                          <li key={item}>{item}</li>
                        ))}
                      </ul>
                    ) : null}
                  </div>
                );
              })}
            </div>
          </>
        )}
      </div>
    </>
  );
}
