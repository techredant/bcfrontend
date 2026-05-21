"use client";

import { useEffect, useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import { MARKET_CATEGORIES } from "@/lib/marketplace-api";
import { Button } from "@/components/ui/button";
import type {
  ProductCondition,
  ProductFilters,
  SortOption,
} from "@/types/marketplace";

const SORT_OPTIONS: { id: SortOption; label: string }[] = [
  { id: "relevance", label: "Recommended" },
  { id: "newest", label: "Newest" },
  { id: "popular", label: "Most popular" },
  { id: "price_asc", label: "Price: Low to High" },
  { id: "price_desc", label: "Price: High to Low" },
];

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  filters: ProductFilters;
  onApply: (f: ProductFilters) => void;
};

function Chip({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={[
        "rounded-full px-3.5 py-2 text-xs font-medium transition-colors",
        active
          ? "bg-primary text-primary-foreground"
          : "bg-muted text-foreground hover:bg-muted/80",
      ].join(" ")}
    >
      {children}
    </button>
  );
}

export function MarketFilterDialog({
  open,
  onOpenChange,
  filters,
  onApply,
}: Props) {
  const [local, setLocal] = useState<ProductFilters>(filters);

  useEffect(() => {
    if (open) setLocal(filters);
  }, [open, filters]);

  const reset = () => {
    onApply({
      sort: "relevance",
      category: null,
      condition: null,
      minPrice: "",
      maxPrice: "",
      verifiedOnly: false,
    });
    onOpenChange(false);
  };

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0" />
        <Dialog.Content className="fixed left-1/2 top-1/2 z-50 flex max-h-[min(85vh,720px)] w-[calc(100%-2rem)] max-w-lg -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-2xl outline-none data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95">
          <div className="flex shrink-0 items-center justify-between border-b border-border px-5 py-4">
            <Dialog.Title className="text-lg font-extrabold">
              Filters
            </Dialog.Title>
            <Dialog.Close asChild>
              <Button variant="ghost" size="icon" aria-label="Close filters">
                <X className="h-5 w-5" />
              </Button>
            </Dialog.Close>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">
            <p className="mb-2 text-xs font-semibold text-muted-foreground">
              Sort by
            </p>
            <div className="flex flex-wrap gap-2">
              {SORT_OPTIONS.map((opt) => (
                <Chip
                  key={opt.id}
                  active={local.sort === opt.id}
                  onClick={() => setLocal((p) => ({ ...p, sort: opt.id }))}
                >
                  {opt.label}
                </Chip>
              ))}
            </div>

            <p className="mb-2 mt-4 text-xs font-semibold text-muted-foreground">
              Price (KES)
            </p>
            <div className="flex items-center gap-2">
              <input
                type="number"
                placeholder="Min"
                value={local.minPrice || ""}
                onChange={(e) =>
                  setLocal((p) => ({ ...p, minPrice: e.target.value }))
                }
                className="flex-1 rounded-xl border border-border bg-background px-3 py-2.5 text-sm outline-none focus:ring-2 focus:ring-primary/30"
              />
              <span className="text-muted-foreground">—</span>
              <input
                type="number"
                placeholder="Max"
                value={local.maxPrice || ""}
                onChange={(e) =>
                  setLocal((p) => ({ ...p, maxPrice: e.target.value }))
                }
                className="flex-1 rounded-xl border border-border bg-background px-3 py-2.5 text-sm outline-none focus:ring-2 focus:ring-primary/30"
              />
            </div>

            <p className="mb-2 mt-4 text-xs font-semibold text-muted-foreground">
              Condition
            </p>
            <div className="flex flex-wrap gap-2">
              {(["new", "used"] as ProductCondition[]).map((c) => (
                <Chip
                  key={c}
                  active={local.condition === c}
                  onClick={() =>
                    setLocal((p) => ({
                      ...p,
                      condition: p.condition === c ? null : c,
                    }))
                  }
                >
                  <span className="capitalize">{c}</span>
                </Chip>
              ))}
            </div>

            <p className="mb-2 mt-4 text-xs font-semibold text-muted-foreground">
              Category
            </p>
            <div className="flex flex-wrap gap-2">
              {MARKET_CATEGORIES.map((cat) => (
                <Chip
                  key={cat}
                  active={local.category === cat}
                  onClick={() =>
                    setLocal((p) => ({
                      ...p,
                      category: p.category === cat ? null : cat,
                    }))
                  }
                >
                  {cat}
                </Chip>
              ))}
            </div>

            <label className="mt-5 flex items-center justify-between gap-4">
              <span className="text-sm font-semibold">
                Verified sellers only
              </span>
              <input
                type="checkbox"
                checked={!!local.verifiedOnly}
                onChange={(e) =>
                  setLocal((p) => ({ ...p, verifiedOnly: e.target.checked }))
                }
                className="h-5 w-5 rounded border-border accent-primary"
              />
            </label>
          </div>

          <div className="flex shrink-0 gap-3 border-t border-border px-5 py-4">
            <Button type="button" variant="outline" className="flex-1" onClick={reset}>
              Reset
            </Button>
            <Button
              type="button"
              className="flex-1"
              onClick={() => {
                onApply(local);
                onOpenChange(false);
              }}
            >
              Apply
            </Button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
