"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useUser } from "@/providers/auth-provider";
import {
  ArrowLeft,
  Diamond,
  Eye,
  Heart,
  Loader2,
  MessageCircle,
  Package,
  Pencil,
  Plus,
  Radio,
  Zap,
} from "lucide-react";
import {
  marketLiveHubPath,
  productToMarketLive,
} from "@/lib/market-live";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { EditProductDialog } from "@/components/market/edit-product-dialog";
import { BoostListingDialog } from "@/components/market/boost-listing-dialog";
import {
  fetchMarketPlans,
  fetchSellerAnalytics,
  fetchSellerListings,
  paySellerSubscription,
  KENYA_PHONE_RE,
} from "@/lib/marketplace-api";
import {
  isListingOwner,
  isProductBoosted,
  resolveProductMediaUrl,
} from "@/lib/marketplace-utils";
import type { BoostPlan, MarketplaceProduct, SellerAnalytics } from "@/types/marketplace";

export function SellerDashboardScreen() {
  const { user } = useUser();
  const [analytics, setAnalytics] = useState<SellerAnalytics | null>(null);
  const [listings, setListings] = useState<MarketplaceProduct[]>([]);
  const [boostPlans, setBoostPlans] = useState<BoostPlan[]>([]);
  const [loading, setLoading] = useState(true);
  const [phone, setPhone] = useState("");
  const [paying, setPaying] = useState(false);
  const [editProduct, setEditProduct] = useState<MarketplaceProduct | null>(
    null,
  );
  const [boostProduct, setBoostProduct] = useState<MarketplaceProduct | null>(
    null,
  );

  const load = useCallback(async () => {
    if (!user?.id) return;
    setLoading(true);
    try {
      const [a, plans, mine] = await Promise.all([
        fetchSellerAnalytics(user.id),
        fetchMarketPlans(),
        fetchSellerListings(user.id),
      ]);
      setAnalytics(a);
      setBoostPlans(plans.boostPlans);
      setListings(mine);
    } catch {
      toast.error("Could not load seller dashboard");
    } finally {
      setLoading(false);
    }
  }, [user?.id]);

  useEffect(() => {
    void load();
  }, [load]);

  const subscribePremium = async () => {
    if (!user?.id || !KENYA_PHONE_RE.test(phone.trim())) {
      toast.error("Enter a valid M-Pesa number");
      return;
    }
    setPaying(true);
    try {
      const res = await paySellerSubscription({
        userId: user.id,
        phoneNumber: phone.trim(),
      });
      if (res.activated) {
        toast.success("Premium Seller activated for 30 days");
      } else {
        toast.message("Payment sent", {
          description: "Complete M-Pesa on your phone.",
        });
      }
      void load();
    } catch {
      toast.error("Payment failed");
    } finally {
      setPaying(false);
    }
  };

  if (loading || !analytics) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  const stats = [
    { label: "Active", value: analytics.activeListings, icon: Package },
    { label: "Views", value: analytics.totalViews, icon: Eye },
    { label: "Saved", value: analytics.totalFavorites, icon: Heart },
    { label: "Chats", value: analytics.totalChats, icon: MessageCircle },
  ];

  return (
    <div className="pb-10">
      <header className="sticky top-0 z-20 flex items-center justify-between border-b border-border bg-background/90 px-4 py-3 backdrop-blur-md">
        <Link
          href="/market"
          className="flex items-center gap-2 text-sm font-medium hover:text-primary"
        >
          <ArrowLeft className="h-4 w-4" />
          Marketplace
        </Link>
        <h1 className="text-lg font-extrabold">Seller dashboard</h1>
        <Link
          href="/market/sell"
          className="flex items-center gap-1 rounded-full bg-[#4caf50] px-3 py-1.5 text-xs font-bold text-white hover:opacity-95"
        >
          <Plus className="h-3.5 w-3.5" />
          Sell
        </Link>
      </header>

      <div className="space-y-5 p-4">
        {analytics.isPremiumSeller && (
          <div className="flex items-center gap-2 rounded-xl bg-[#FF6B00]/15 px-4 py-3">
            <Diamond className="h-5 w-5 text-[#FF6B00]" />
            <span className="font-bold text-[#FF6B00]">Premium Seller</span>
          </div>
        )}

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {stats.map(({ label, value, icon: Icon }) => (
            <div
              key={label}
              className="rounded-xl border border-border bg-card p-3"
            >
              <Icon className="mb-1 h-5 w-5 text-primary" />
              <p className="text-xl font-extrabold">{value}</p>
              <p className="text-xs text-muted-foreground">{label}</p>
            </div>
          ))}
        </div>

        <div className="rounded-xl border border-border bg-card p-4">
          <p className="font-bold">Seller rating</p>
          <p className="text-2xl font-extrabold text-emerald-600">
            {analytics.averageRating.toFixed(1)} ★
          </p>
          <p className="text-sm text-muted-foreground">
            {analytics.reviewCount} reviews
          </p>
        </div>

        <Link
          href="/market/live?startMarketLive=1"
          className="flex items-center gap-3 rounded-xl border border-[#FE2C55]/30 bg-[#FE2C55]/10 p-4 transition-colors hover:bg-[#FE2C55]/15"
        >
          <Radio className="h-6 w-6 shrink-0 text-[#FE2C55]" />
          <div className="min-w-0 flex-1">
            <p className="font-bold text-[#FE2C55]">Go live selling</p>
            <p className="text-sm text-muted-foreground">
              Stream your listings and reach buyers in real time
            </p>
          </div>
        </Link>

        <div className="rounded-xl border border-border bg-card p-4">
          <p className="font-bold">Listing quota</p>
          <p className="text-sm text-muted-foreground">
            {analytics.listingQuota.count} / {analytics.listingQuota.limit} free
            listings used
          </p>
          <p className="mt-1 text-sm text-muted-foreground">
            {analytics.boostedListings} boosted active
          </p>
        </div>

        <section>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-base font-bold">Your listings</h2>
            <button
              type="button"
              onClick={() => void load()}
              className="text-xs font-medium text-primary"
            >
              Refresh
            </button>
          </div>

          {listings.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border py-12 text-center">
              <p className="text-muted-foreground">No listings yet</p>
              <Link href="/market/sell">
                <Button className="mt-3 bg-[#4caf50] hover:bg-[#43a047]">
                  Create your first listing
                </Button>
              </Link>
            </div>
          ) : (
            <div className="space-y-3">
              {listings.map((item) => {
                const boosted = isProductBoosted(item);
                const canManage = isListingOwner(item, user?.id);
                return (
                  <div
                    key={item._id}
                    className="flex gap-3 rounded-xl border border-border bg-card p-3"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={resolveProductMediaUrl(item.media?.[0])}
                      alt=""
                      className="h-20 w-20 shrink-0 rounded-lg object-cover"
                    />
                    <div className="min-w-0 flex-1">
                      <Link
                        href={`/market/${item._id}`}
                        className="line-clamp-1 font-semibold hover:underline"
                      >
                        {item.title}
                      </Link>
                      <p className="text-sm font-bold text-emerald-600">
                        KES {item.price.toLocaleString("en-KE")}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {item.status ?? "active"} · {item.viewCount ?? 0} views
                        {boosted ? " · Promoted" : ""}
                      </p>
                      {canManage ? (
                        <div className="mt-2 flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={() => setEditProduct(item)}
                            className="inline-flex items-center gap-1 rounded-lg bg-muted px-2.5 py-1 text-xs font-semibold"
                          >
                            <Pencil className="h-3 w-3" />
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => setBoostProduct(item)}
                            className="inline-flex items-center gap-1 rounded-lg bg-[#FF6B00]/15 px-2.5 py-1 text-xs font-semibold text-[#FF6B00]"
                          >
                            <Zap className="h-3 w-3" />
                            {boosted ? "Extend" : "Boost"}
                          </button>
                          <Link
                            href={marketLiveHubPath(productToMarketLive(item))}
                            className="inline-flex items-center gap-1 rounded-lg bg-[#FE2C55]/15 px-2.5 py-1 text-xs font-semibold text-[#FE2C55]"
                          >
                            <Radio className="h-3 w-3" />
                            Go live
                          </Link>
                        </div>
                      ) : null}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <section>
          <h2 className="mb-2 text-base font-bold">Boost plans</h2>
          <p className="mb-3 text-xs text-muted-foreground">
            Boosted products rank higher until the timer expires.
          </p>
          {boostPlans.map((plan) => (
            <div
              key={plan.id}
              className="mb-2 rounded-xl border border-border bg-card p-3"
            >
              <p className="font-bold">{plan.label}</p>
              <p className="text-xs text-muted-foreground">
                KES {plan.amount} · {plan.durationDays} days
              </p>
            </div>
          ))}
        </section>

        <section className="rounded-xl border border-border bg-card p-4">
          <h2 className="font-bold">Premium Seller — KES 499 / month</h2>
          <input
            className="mt-3 w-full rounded-lg border border-border bg-background px-3 py-2.5 text-sm"
            placeholder="M-Pesa phone (07...)"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
          />
          <Button
            className="mt-3 w-full"
            disabled={paying}
            onClick={() => void subscribePremium()}
          >
            {paying ? "Processing…" : "Subscribe with M-Pesa"}
          </Button>
          <Link
            href="/settings/verification"
            className="mt-3 block text-center text-sm font-semibold text-primary hover:underline"
          >
            Get verified seller badge
          </Link>
        </section>
      </div>

      {editProduct && isListingOwner(editProduct, user?.id) ? (
        <EditProductDialog
          open={Boolean(editProduct)}
          onOpenChange={(o) => !o && setEditProduct(null)}
          product={editProduct}
          onUpdated={() => {
            setEditProduct(null);
            void load();
          }}
          onDeleted={() => {
            setEditProduct(null);
            void load();
          }}
        />
      ) : null}

      {boostProduct && isListingOwner(boostProduct, user?.id) ? (
        <BoostListingDialog
          open={Boolean(boostProduct)}
          onOpenChange={(o) => !o && setBoostProduct(null)}
          productId={boostProduct._id}
          productTitle={boostProduct.title}
          ownerUserId={boostProduct.userId}
          onSuccess={() => {
            setBoostProduct(null);
            void load();
          }}
        />
      ) : null}
    </div>
  );
}
