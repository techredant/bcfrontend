"use client";

import * as Dialog from "@radix-ui/react-dialog";
import { Loader2, X } from "lucide-react";
import { Button } from "@/components/ui/button";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  categoryLabel: string;
  streamTitle: string;
  onStreamTitleChange: (value: string) => void;
  onSubmit: () => void | Promise<void>;
  submitting?: boolean;
};

export function CreateLivestreamSheet({
  open,
  onOpenChange,
  categoryLabel,
  streamTitle,
  onStreamTitleChange,
  onSubmit,
  submitting = false,
}: Props) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm" />
        <Dialog.Content className="fixed bottom-0 left-1/2 z-50 w-full max-w-[600px] -translate-x-1/2 rounded-t-2xl border border-border bg-card p-6 shadow-xl outline-none">
          <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-muted" />
          <div className="mb-4 flex items-center justify-between">
            <Dialog.Title className="text-lg font-extrabold">
              Create livestream
            </Dialog.Title>
            <Dialog.Close asChild>
              <button
                type="button"
                className="rounded-full p-1 hover:bg-muted"
                aria-label="Close"
              >
                <X className="h-5 w-5" />
              </button>
            </Dialog.Close>
          </div>
          <p className="mb-3 text-sm text-muted-foreground">
            Category:{" "}
            <span className="font-semibold text-foreground">{categoryLabel}</span>
          </p>
          <input
            type="text"
            placeholder="Stream title"
            value={streamTitle}
            onChange={(e) => onStreamTitleChange(e.target.value)}
            maxLength={60}
            className="mb-4 w-full rounded-xl border border-border bg-background px-4 py-3 text-sm outline-none ring-primary/30 focus:ring-2"
            onKeyDown={(e) => {
              if (e.key === "Enter") void onSubmit();
            }}
          />
          <Button
            className="w-full rounded-xl bg-gradient-to-r from-[#7B2FF7] to-[#FE2C55] font-bold hover:opacity-90"
            disabled={submitting}
            onClick={() => void onSubmit()}
          >
            {submitting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              "Go live"
            )}
          </Button>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
