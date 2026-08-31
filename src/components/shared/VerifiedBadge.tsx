import { BadgeCheck } from "lucide-react";
import { cn } from "@/lib/utils";

const TYPE_CLASS: Record<string, string> = {
  creator: "text-violet-500",
  business: "text-amber-500",
  organization: "text-teal-500",
  official: "text-red-500",
  government: "text-red-500",
  individual: "text-sky-500",
  personal: "text-sky-500",
  verified: "text-sky-500",
};

function canonicalType(type?: string | null) {
  const t = String(type || "").toLowerCase();
  if (t === "personal") return "individual";
  if (t === "government") return "official";
  return t;
}

export function VerifiedBadge({
  className,
  size = 16,
  verificationType,
}: {
  className?: string;
  size?: number;
  verificationType?: string | null;
}) {
  const kind = canonicalType(verificationType);
  const label =
    kind === "creator"
      ? "Verified creator"
      : kind === "business"
        ? "Verified business"
        : kind === "organization"
          ? "Verified organization"
          : kind === "official"
            ? "Verified official account"
            : "Verified account";
  return (
    <BadgeCheck
      className={cn("shrink-0", TYPE_CLASS[kind] || "text-sky-500", className)}
      size={size}
      aria-label={label}
    />
  );
}
