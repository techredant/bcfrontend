"use client";

import { startTransition, useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { Loader2 } from "lucide-react";
import { isFeedSessionPath } from "@/lib/feed-session-routes";

const CLEAR_DELAY_MS = 180;
const FAILSAFE_TIMEOUT_MS = 8000;

/** Avoid setState during history.pushState/replaceState (runs inside React commit). */
function deferStateUpdate(update: () => void) {
  queueMicrotask(() => {
    startTransition(update);
  });
}

function isModifiedClick(event: MouseEvent) {
  return event.metaKey || event.ctrlKey || event.shiftKey || event.altKey;
}

function isInternalNavigation(url: URL) {
  return url.origin === window.location.origin;
}

function isSameLocation(url: URL) {
  return (
    url.pathname === window.location.pathname &&
    url.search === window.location.search &&
    url.hash === window.location.hash
  );
}

function shouldTrackAnchor(anchor: HTMLAnchorElement, event: MouseEvent) {
  if (event.defaultPrevented || event.button !== 0 || isModifiedClick(event)) {
    return false;
  }
  if (anchor.target && anchor.target !== "_self") return false;
  if (anchor.hasAttribute("download")) return false;

  const rawHref = anchor.getAttribute("href");
  if (!rawHref || rawHref === "#") return false;

  const url = new URL(rawHref, window.location.href);
  if (!isInternalNavigation(url)) return false;
  if (isSameLocation(url)) return false;
  if (isFeedSessionPath(url.pathname)) return false;
  return true;
}

export function NavigationLoadingProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [routeKey, setRouteKey] = useState(pathname);
  const [loading, setLoading] = useState(false);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const clearRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingRef = useRef(false);

  const startLoading = () => {
    if (pendingRef.current) return;
    pendingRef.current = true;
    deferStateUpdate(() => setLoading(true));

    if (timeoutRef.current) clearTimeout(timeoutRef.current);
    timeoutRef.current = setTimeout(() => {
      pendingRef.current = false;
      setLoading(false);
    }, FAILSAFE_TIMEOUT_MS);
  };

  useEffect(() => {
    setRouteKey(`${pathname}${window.location.search}`);
  }, [pathname]);

  useEffect(() => {
    if (clearRef.current) clearTimeout(clearRef.current);
    clearRef.current = setTimeout(() => {
      pendingRef.current = false;
      setLoading(false);
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
    }, CLEAR_DELAY_MS);

    return () => {
      if (clearRef.current) clearTimeout(clearRef.current);
    };
  }, [routeKey]);

  useEffect(() => {
    const handleClick = (event: MouseEvent) => {
      const target = event.target;
      if (!(target instanceof Element)) return;

      if (pendingRef.current) {
        event.preventDefault();
        event.stopPropagation();
        return;
      }

      const anchor = target.closest("a[href]");
      if (!(anchor instanceof HTMLAnchorElement)) return;
      if (shouldTrackAnchor(anchor, event)) startLoading();
    };

    document.addEventListener("click", handleClick, true);
    return () => document.removeEventListener("click", handleClick, true);
  }, []);

  useEffect(() => {
    const originalPushState = window.history.pushState;
    const originalReplaceState = window.history.replaceState;
    const notifyLocationChange = () => {
      window.dispatchEvent(new Event("broadcast-location-change"));
    };

    const maybeStartLoading = (url?: string | URL | null) => {
      if (!url) return;
      const nextUrl = new URL(String(url), window.location.href);
      if (
        isInternalNavigation(nextUrl) &&
        !isSameLocation(nextUrl) &&
        !isFeedSessionPath(nextUrl.pathname)
      ) {
        startLoading();
      }
    };

    window.history.pushState = function pushState(data, unused, url) {
      maybeStartLoading(url);
      const result = originalPushState.apply(this, [data, unused, url]);
      notifyLocationChange();
      return result;
    };

    window.history.replaceState = function replaceState(data, unused, url) {
      maybeStartLoading(url);
      const result = originalReplaceState.apply(this, [data, unused, url]);
      notifyLocationChange();
      return result;
    };

    const handleLocationChange = () => {
      deferStateUpdate(() => {
        setRouteKey(`${window.location.pathname}${window.location.search}`);
      });
    };

    window.addEventListener("popstate", handleLocationChange);
    window.addEventListener("broadcast-location-change", handleLocationChange);

    return () => {
      window.history.pushState = originalPushState;
      window.history.replaceState = originalReplaceState;
      window.removeEventListener("popstate", handleLocationChange);
      window.removeEventListener("broadcast-location-change", handleLocationChange);
    };
  }, []);

  return (
    <>
      {children}
      {loading ? (
        <div
          className="fixed inset-0 z-200 cursor-progress bg-transparent"
          aria-live="polite"
          aria-busy="true"
        >
          <div className="fixed left-0 right-0 top-0 h-0.5 overflow-hidden bg-primary/20">
            <div className="h-full w-1/3 animate-[navigation-loading_1s_ease-in-out_infinite] rounded-full bg-primary" />
          </div>
          <div className="fixed right-4 top-4 flex items-center gap-2 rounded-full border border-border bg-background/95 px-3 py-2 text-sm font-semibold text-foreground shadow-lg backdrop-blur">
            <Loader2 className="h-4 w-4 animate-spin" />
            Loading
          </div>
        </div>
      ) : null}
    </>
  );
}
