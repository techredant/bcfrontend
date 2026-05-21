"use client";

import { useCallback, useEffect, useState } from "react";
import { apiGet } from "@/lib/api";
import { API_PUBLIC_URL } from "@/constants/api";

type Product = {
  _id: string;
  title?: string;
  price?: number;
  currency?: string;
  images?: string[];
  category?: string;
};

export default function MarketPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await apiGet<{ products?: Product[] } | Product[]>(
        "/api/products/feed?page=1&limit=24",
      );
      const list = Array.isArray(data)
        ? data
        : (data as { products?: Product[] }).products ?? [];
      setProducts(list);
    } catch (err) {
      console.error(err);
      setProducts([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <>
      <header className="sticky top-0 z-20 border-b border-border bg-background/80 backdrop-blur-md">
        <h1 className="px-4 py-3 text-xl font-bold">Market</h1>
        <p className="px-4 pb-3 text-sm text-muted-foreground">
          Marketplace listings
        </p>
      </header>
      {loading ? (
        <p className="p-8 text-center text-muted-foreground">Loading market…</p>
      ) : products.length === 0 ? (
        <p className="p-8 text-center text-muted-foreground">
          No listings yet. Open the mobile app to list a product.
        </p>
      ) : (
        <div className="grid grid-cols-2 gap-3 p-4 sm:grid-cols-3">
          {products.map((p) => (
            <article
              key={p._id}
              className="overflow-hidden rounded-xl border border-border bg-card"
            >
              {p.images?.[0] ? (
                <img
                  src={p.images[0].startsWith("http") ? p.images[0] : `${API_PUBLIC_URL}${p.images[0]}`}
                  alt=""
                  className="aspect-square w-full object-cover"
                />
              ) : (
                <div className="flex aspect-square items-center justify-center bg-muted text-xs text-muted-foreground">
                  No image
                </div>
              )}
              <div className="p-3">
                <p className="line-clamp-2 text-sm font-semibold">
                  {p.title ?? "Listing"}
                </p>
                {p.price != null && (
                  <p className="mt-1 text-sm text-primary">
                    {p.currency ?? "KES"} {p.price.toLocaleString()}
                  </p>
                )}
              </div>
            </article>
          ))}
        </div>
      )}
    </>
  );
}
