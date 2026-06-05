"use client";

import { useEffect, useState } from "react";
import { useUser } from "@/providers/auth-provider";
import * as Dialog from "@radix-ui/react-dialog";
import { Loader2, X, Zap } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  fetchMarketPlans,
  KENYA_PHONE_RE,
  payBoost,
} from "@/lib/marketplace-api";
import type { BoostPlan } from "@/types/marketplace";
import { cn } from "@/lib/utils";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  productId: string;
  productTitle: string;
  /** Listing owner's Clerk id — must match signed-in user */
  ownerUserId: string;
  onSuccess?: () => void;
};

export function BoostListingDialog({
  open,
  onOpenChange,
  productId,
  productTitle,
  ownerUserId,
  onSuccess,
}: Props) {
  const { user } = useUser();
  const isOwner = Boolean(user?.id && user.id === ownerUserId);
  const [plans, setPlans] = useState<BoostPlan[]>([]);
  const [selectedPlan, setSelectedPlan] = useState<string | null>(null);
  const [phone, setPhone] = useState("");
  const [loading, setLoading] = useState(false);
  const [loadingPlans, setLoadingPlans] = useState(true);

  useEffect(() => {
    if (!open) return;
    if (!isOwner) {
      toast.error("Only the listing owner can boost this product");
      onOpenChange(false);
    }
  }, [open, isOwner, onOpenChange]);

  useEffect(() => {
    if (!open || !isOwner) return;
    setLoadingPlans(true);
    void fetchMarketPlans()
      .then((data) => {
        setPlans(data.boostPlans);
        setSelectedPlan(data.boostPlans[0]?.id ?? null);
      })
      .catch(() => toast.error("Could not load boost plans"))
      .finally(() => setLoadingPlans(false));
  }, [open, isOwner]);

  const handlePay = async () => {
    if (!user?.id || !isOwner) {
      toast.error("Only the listing owner can boost this product");
      return;
    }
    if (!selectedPlan) {
      toast.error("Select a boost plan");
      return;
    }
    if (!KENYA_PHONE_RE.test(phone.trim())) {
      toast.error("Enter a valid M-Pesa number");
      return;
    }

    setLoading(true);
    try {
      const res = await payBoost({
        productId,
        userId: user.id,
        planId: selectedPlan,
        phoneNumber: phone.trim(),
      });
      if (res.activated) {
        toast.success("Boost active — your listing is promoted");
        onSuccess?.();
        onOpenChange(false);
      } else {
        toast.message("Payment sent", {
          description: "Complete M-Pesa on your phone.",
        });
        onOpenChange(false);
      }
    } catch {
      toast.error("Payment failed");
    } finally {
      setLoading(false);
    }
  };

  if (!isOwner) return null;

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/50" />
        <Dialog.Content className="fixed left-1/2 top-1/2 z-50 max-h-[90vh] w-full max-w-md -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-2xl border border-border bg-card p-5 shadow-xl">
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Zap className="h-5 w-5 text-[#FF6B00]" />
              <Dialog.Title className="text-lg font-extrabold">
                Boost listing
              </Dialog.Title>
            </div>
            <Dialog.Close className="rounded-full p-1 hover:bg-muted">
              <X className="h-5 w-5" />
            </Dialog.Close>
          </div>

          <p className="font-semibold">{productTitle}</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Boosted listings appear in Promoted and rank higher until the timer
            expires.
          </p>

          {loadingPlans ? (
            <div className="flex justify-center py-10">
              <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
            </div>
          ) : (
            <div className="mt-4 space-y-2">
              {plans.map((plan) => {
                const selected = selectedPlan === plan.id;
                return (
                  <button
                    key={plan.id}
                    type="button"
                    onClick={() => setSelectedPlan(plan.id)}
                    className={cn(
                      "flex w-full items-center justify-between rounded-xl border-2 p-3 text-left transition-colors",
                      selected
                        ? "border-primary bg-primary/10"
                        : "border-border hover:bg-muted/40",
                    )}
                  >
                    <div>
                      <p className="font-bold">{plan.label}</p>
                      <p className="text-xs text-muted-foreground">
                        {plan.durationDays} days · higher visibility
                      </p>
                    </div>
                    <p className="font-extrabold text-primary">
                      KES {plan.amount}
                    </p>
                  </button>
                );
              })}

              <label className="mt-4 block text-sm font-semibold">
                M-Pesa phone number
              </label>
              <input
                className="w-full rounded-lg border border-border bg-background px-3 py-2.5 text-sm"
                placeholder="07XX XXX XXX"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
              />
            </div>
          )}

          <Button
            className="mt-5 w-full"
            size="lg"
            disabled={loading || loadingPlans}
            onClick={() => void handlePay()}
          >
            {loading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              "Pay with M-Pesa"
            )}
          </Button>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
