"use client";

import { Suspense } from "react";
import { Loader2 } from "lucide-react";
import { StatusViewer } from "@/components/status/status-viewer";

function ViewerFallback() {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black">
      <Loader2 className="h-8 w-8 animate-spin text-white" />
    </div>
  );
}

export default function StatusViewPage() {
  return (
    <Suspense fallback={<ViewerFallback />}>
      <StatusViewer />
    </Suspense>
  );
}
