"use client";

import Link from "next/link";
import { Loader2 } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { fetchSellerListings } from "@/lib/marketplace-api";
import { resolveProductMediaUrl } from "@/lib/marketplace-utils";
import type { MarketplaceProduct } from "@/types/marketplace";

type Props = {
  hostUserId: string;
  featuredProductId?: string;
};

export function MarketLiveProductRail({
  hostUserId,
  featuredProductId,
}: Props) {
  const [products, setProducts] = useState<MarketplaceProduct[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!hostUserId) return;
    setLoading(true);
    try {
      const list = await fetchSellerListings(hostUserId, 12);
      const sorted = [...list].sort((a, b) => {
        if (a._id === featuredProductId) return -1;
        if (b._id === featuredProductId) return 1;
        return 0;
      });
      setProducts(sorted);
    } catch {
      setProducts([]);
    } finally {
      setLoading(false);
    }
  }, [featuredProductId, hostUserId]);

  useEffect(() => {
    void load();
  }, [load]);

  if (loading) {
    return (
      <div className="mb-4 flex justify-center py-2">
        <Loader2 className="h-5 w-5 animate-spin text-white/70" />
      </div>
    );
  }

  if (products.length === 0) return null;

  return (
    <div className="mb-4 rounded-2xl border border-white/10 bg-black/80 p-3 backdrop-blur-md">
      <p className="mb-2 px-1 text-[11px] font-bold uppercase tracking-wide text-white/60">
        Shop this live
      </p>
      <div className="flex gap-2.5 overflow-x-auto pb-1 scrollbar-none">
        {products.map((item) => {
          const featured = item._id === featuredProductId;
          return (
            <Link
              key={item._id}
              href={`/market/${item._id}`}
              className={[
                "relative w-[132px] shrink-0 overflow-hidden rounded-xl border bg-white/5",
                featured ? "border-[#FE2C55] border-2" : "border-white/10",
              ].join(" ")}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={resolveProductMediaUrl(item.media?.[0])}
                alt={item.title}
                className="h-[88px] w-full object-cover"
              />
              <span className="absolute left-2 top-2 rounded-lg bg-black/70 px-2 py-0.5 text-[11px] font-extrabold text-emerald-400">
                KES {item.price.toLocaleString("en-KE")}
              </span>
              {featured && (
                <span className="absolute right-2 top-2 rounded-md bg-[#FE2C55] px-1.5 py-0.5 text-[9px] font-extrabold text-white">
                  LIVE
                </span>
              )}
              <p className="line-clamp-2 px-2 py-2 text-[11px] font-semibold leading-snug text-white">
                {item.title}
              </p>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
