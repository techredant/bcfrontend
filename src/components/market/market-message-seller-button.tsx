"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useChatContext } from "stream-chat-react";
import { Loader2, MessageCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { startDirectChat } from "@/lib/start-chat";
import { resolveProductMediaUrl } from "@/lib/marketplace-utils";
import { trackChatStarted } from "@/lib/marketplace-api";
import type { MarketplaceProduct } from "@/types/marketplace";

type Props = {
  product: MarketplaceProduct;
};

export function MarketMessageSellerButton({ product }: Props) {
  const { client } = useChatContext();
  const router = useRouter();
  const [chatLoading, setChatLoading] = useState(false);

  const messageSeller = async () => {
    if (!client?.userID || !product?.userId || !product.seller) return;
    setChatLoading(true);
    try {
      const channelId = await startDirectChat(client, client.userID, {
        clerkId: product.userId,
        nickName: product.seller.name,
        image: product.seller.image,
      });
      const channel = client.channel("messaging", channelId);
      await channel.watch();
      const imageUrl = resolveProductMediaUrl(product.media?.[0]);
      await channel.sendMessage({
        text: `Hi, I'm interested in "${product.title}" (KES ${product.price.toLocaleString("en-KE")})`,
        ...({
          productId: product._id,
          product: {
            id: product._id,
            title: product.title,
            price: product.price,
            image: imageUrl,
            category: product.category,
          },
        } as Record<string, unknown>),
        attachments: [
          {
            type: "image",
            image_url: imageUrl,
            ...({
              productId: product._id,
              title: product.title,
              price: product.price,
            } as Record<string, unknown>),
          },
        ],
      });
      await trackChatStarted(product._id);
      router.push(`/messages/${channelId}`);
    } catch (err) {
      console.error(err);
    } finally {
      setChatLoading(false);
    }
  };

  return (
    <Button
      className="w-full gap-2"
      size="lg"
      onClick={() => void messageSeller()}
      disabled={chatLoading || !client}
    >
      {chatLoading ? (
        <Loader2 className="h-4 w-4 animate-spin" />
      ) : (
        <MessageCircle className="h-4 w-4" />
      )}
      Message seller
    </Button>
  );
}
