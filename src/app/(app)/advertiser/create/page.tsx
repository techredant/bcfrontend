"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth, useUser } from "@/providers/auth-provider";
import { apiGet, apiPost } from "@/lib/api";
import type {
  AdBudgetPlan,
  AdsConfig,
  CreateCampaignResponse,
} from "@/types/ads";

export default function CreateCampaignPage() {
  const router = useRouter();
  const { getToken } = useAuth();
  const { user } = useUser();
  const [plans, setPlans] = useState<AdBudgetPlan[]>([]);
  const [planId, setPlanId] = useState("starter");
  const [form, setForm] = useState({
    name: "",
    businessName: "",
    caption: "",
    mediaUrl: "",
    ctaUrl: "",
    budget: "500",
    phone: "",
  });
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    void apiGet<AdsConfig>("/api/ads/config").then((cfg) => {
      setPlans(cfg.budgetPlans || []);
      const firstPlan = cfg.budgetPlans?.[0];
      if (firstPlan) {
        setPlanId(firstPlan.id);
        setForm((f) => ({
          ...f,
          budget: String(firstPlan.minBudget),
        }));
      }
    });
  }, []);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user?.id) return;
    const token = await getToken();
    setSubmitting(true);
    try {
      const startsAt = new Date();
      const endsAt = new Date();
      endsAt.setDate(endsAt.getDate() + 7);

      const created = await apiPost<CreateCampaignResponse>(
        "/api/advertiser/campaigns",
        {
          clerkId: user.id,
          campaign: {
            name: form.name,
            budgetTotal: Number(form.budget),
            planId,
            startsAt: startsAt.toISOString(),
            endsAt: endsAt.toISOString(),
            targeting: { countries: ["Kenya"] },
          },
          creative: {
            businessName: form.businessName,
            caption: form.caption,
            mediaType: "image",
            media: [{ url: form.mediaUrl, type: "image" }],
            ctaType: "learn_more",
            ctaUrl: form.ctaUrl || undefined,
          },
        },
        token,
      );

      await apiPost(
        `/api/advertiser/campaigns/${created.campaign._id}/pay`,
        {
          clerkId: user.id,
          method: "mpesa",
          phoneNumber: form.phone,
        },
        token,
      );

      router.push(`/advertiser/${created.campaign._id}`);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-lg px-4 py-8">
      <h1 className="mb-6 text-2xl font-bold">Create ad campaign</h1>
      <form onSubmit={submit} className="space-y-4">
        <div className="flex flex-wrap gap-2">
          {plans.map((p) => (
            <button
              key={p.id}
              type="button"
              className={`rounded-lg px-3 py-2 text-sm font-medium ${
                planId === p.id
                  ? "bg-primary text-primary-foreground"
                  : "bg-muted"
              }`}
              onClick={() => {
                setPlanId(p.id);
                setForm((f) => ({ ...f, budget: String(p.minBudget) }));
              }}
            >
              {p.name}
            </button>
          ))}
        </div>
        {[
          ["Campaign name", "name"],
          ["Business name", "businessName"],
          ["Caption", "caption"],
          ["Image URL", "mediaUrl"],
          ["CTA URL", "ctaUrl"],
          ["Budget KES", "budget"],
          ["M-Pesa phone", "phone"],
        ].map(([label, key]) => (
          <div key={key}>
            <label className="mb-1 block text-sm text-muted-foreground">
              {label}
            </label>
            <input
              className="w-full rounded-xl border border-border bg-background px-3 py-2"
              value={form[key as keyof typeof form]}
              onChange={(e) =>
                setForm((f) => ({ ...f, [key]: e.target.value }))
              }
              required={key !== "ctaUrl"}
            />
          </div>
        ))}
        <button
          type="submit"
          disabled={submitting}
          className="w-full rounded-xl bg-primary py-3 font-semibold text-primary-foreground disabled:opacity-60"
        >
          {submitting ? "Creating…" : "Create & pay with M-Pesa"}
        </button>
      </form>
    </div>
  );
}
