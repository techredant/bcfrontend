"use client";

import { use } from "react";
import { useSearchParams } from "next/navigation";
import { LiveViewer } from "@/components/live/live-viewer";

export default function LiveCallPage({
  params,
}: {
  params: Promise<{ callId: string }>;
}) {
  const { callId } = use(params);
  const searchParams = useSearchParams();
  const isHost = searchParams.get("host") === "true";
  const isMarket = searchParams.get("market") === "1";

  const marketProduct = isMarket
    ? {
        productId: searchParams.get("productId") ?? "",
        title: searchParams.get("productTitle") ?? "Market Live",
        price: Number(searchParams.get("productPrice")) || 0,
        image: searchParams.get("productImage") ?? undefined,
      }
    : null;

  const resolvedMarketProduct =
    marketProduct?.productId ? marketProduct : null;

  return (
    <LiveViewer
      callId={callId}
      isHost={isHost}
      variant={isMarket ? "market" : "community"}
      marketProduct={resolvedMarketProduct}
    />
  );
}
