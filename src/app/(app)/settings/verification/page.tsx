"use client";

import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/providers/auth-provider";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { apiGet, apiPost } from "@/lib/api";
import { Button } from "@/components/ui/button";

type VerificationPlan = {
  type: string;
  label: string;
  meaning?: string;
  description?: string;
  currency?: string;
  amount?: number;
  displayUsd?: number;
  features?: string[];
  requirements?: string[];
};

type PaymentInstructions = {
  bankName?: string;
  paybill?: string;
  accountNumber?: string;
  amount?: number;
  currency?: string;
  reference?: string;
  message?: string;
};

type VerificationApplication = {
  applicationId?: string;
  _id?: string;
  status?: string;
  paymentStatus?: string;
  paymentReference?: string;
  submittedTransactionRef?: string;
  paymentClarification?: string;
  paymentInstructions?: PaymentInstructions | null;
  amount?: number;
  currency?: string;
  paymentMethod?: string;
};

type VerificationStatus = {
  status?: string;
  isVerified?: boolean;
  verificationType?: string;
  verificationStatus?: string;
  canApply?: boolean;
  activeRequest?: VerificationApplication | null;
};

function formatMoney(amount?: number, currency = "KES") {
  if (amount == null) return `${currency} —`;
  return `${currency} ${Number(amount).toLocaleString()}`;
}

export default function VerificationSettingsPage() {
  const { userId, getToken } = useAuth();
  const [status, setStatus] = useState<VerificationStatus | null>(null);
  const [plans, setPlans] = useState<VerificationPlan[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    if (!userId) return;
    setLoading(true);
    try {
      const token = await getToken();
      const [s, p] = await Promise.all([
        apiGet<VerificationStatus>("/api/verification/me", token),
        apiGet<{ plans?: VerificationPlan[] }>("/api/verification/plans", token),
      ]);
      setStatus(s);
      setPlans(p.plans ?? []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [userId, getToken]);

  useEffect(() => {
    void load();
  }, [load]);

  const request = status?.activeRequest;
  const instructions = request?.paymentInstructions;
  const showImBank =
    request?.status === "pending_payment" &&
    (request.paymentMethod === "im_bank" || Boolean(instructions));

  const apply = async (planType: string) => {
    setBusy(true);
    setError("");
    try {
      const token = await getToken();
      await apiPost(
        "/api/verification/apply",
        {
          clerkId: userId,
          verificationType: planType,
          legalName: "Member",
          reason: "Requesting Broadcast verification for this authentic account.",
        },
        token,
      );
      setMessage("");
      await load();
    } catch (err: unknown) {
      setError(
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
          "Unable to start application",
      );
    } finally {
      setBusy(false);
    }
  };

  const submitPayment = async () => {
    const applicationId = request?.applicationId || request?._id;
    if (!applicationId) {
      setError("Application not found");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const token = await getToken();
      const res = await apiPost<{ message?: string }>(
        "/api/verification/payment/submit-reference",
        { applicationId },
        token,
      );
      setMessage(
        res.message ||
          "Payment submitted. Your payment will be reviewed before your verification application proceeds.",
      );
      await load();
    } catch (err: unknown) {
      setError(
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
          "Unable to submit payment",
      );
    } finally {
      setBusy(false);
    }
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
          Verification confirms who an account is after review. Paying the fee does
          not buy fame, followers, or a verified badge. Kenya payments use I&M Bank
          PayBill and are reviewed by Broadcast — they are not confirmed automatically.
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
                  : request?.paymentStatus === "payment_submitted"
                    ? "Payment submitted for review"
                    : request?.status ?? status?.verificationStatus ?? "Not verified"}
              </span>
            </p>
            {error ? <p className="text-sm text-destructive">{error}</p> : null}
            {message ? <p className="text-sm text-foreground">{message}</p> : null}
            {request?.paymentClarification ? (
              <p className="text-sm text-amber-700">{request.paymentClarification}</p>
            ) : null}

            {showImBank && (
              <div className="space-y-3 rounded-xl border border-border p-4">
                <h2 className="text-lg font-bold">Pay for Verification</h2>
                <p className="font-semibold">{instructions?.bankName || "I&M Bank"}</p>
                <p className="text-sm text-muted-foreground">
                  {instructions?.message ||
                    "Pay using these details. Use the BroadCast reference when you pay, then tap I've made the payment. Broadcast matches the PayBill payment to that reference — it is not confirmed automatically."}
                </p>
                <dl className="space-y-2 text-sm">
                  <div>
                    <dt className="text-muted-foreground">PayBill</dt>
                    <dd className="text-lg font-semibold">{instructions?.paybill}</dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">Account Number</dt>
                    <dd className="text-lg font-semibold">{instructions?.accountNumber}</dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">Verification Fee</dt>
                    <dd className="text-lg font-semibold">
                      {formatMoney(
                        instructions?.amount ?? request.amount,
                        instructions?.currency ?? request.currency ?? "KES",
                      )}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">Reference</dt>
                    <dd className="text-lg font-semibold">
                      {instructions?.reference || request.paymentReference}
                    </dd>
                  </div>
                </dl>
                <Button disabled={busy} onClick={() => void submitPayment()}>
                  I&apos;ve made the payment
                </Button>
              </div>
            )}

            {request?.paymentStatus === "payment_submitted" && (
              <p className="text-sm">
                Payment submitted. Your payment will be reviewed before your
                verification application proceeds.
              </p>
            )}

            {status?.canApply !== false && !request && (
              <div className="space-y-3">
                {plans.map((plan) => (
                  <div key={plan.type} className="rounded-xl border border-border p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="font-semibold">{plan.label}</p>
                        <p className="mt-1 text-sm text-muted-foreground">
                          {plan.meaning || plan.description}
                        </p>
                        <p className="mt-2 text-sm font-medium">
                          {formatMoney(plan.amount, plan.currency ?? "KES")}
                        </p>
                      </div>
                      <Button
                        size="sm"
                        disabled={busy || status?.isVerified}
                        onClick={() => void apply(plan.type)}
                      >
                        Apply
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </>
  );
}
