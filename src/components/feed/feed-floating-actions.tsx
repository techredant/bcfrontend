"use client";

import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { FiMap, FiMessageCircle, FiMoreVertical } from "react-icons/fi";
import { IoHomeOutline, IoMicCircleOutline, IoRadioOutline } from "react-icons/io5";
import { FaFlag, FaMapPin, FaRobot } from "react-icons/fa";
import { cn } from "@/lib/utils";
import { isPersonalAccount, hasKenyaFeedLevels, hasEacFeedLevels } from "@/lib/onboarding";
import { eacLabels } from "@/lib/eac-geo";
import { useUserStore } from "@/stores/userStore";
import type { Level } from "@/types/user";

type FeedActionKey =
  | "home"
  | "county"
  | "constituency"
  | "ward"
  | "admin1"
  | "admin2"
  | "admin3"
  | "chat"
  | "ai"
  | "live"
  | "audio";

type FeedAction = {
  key: FeedActionKey;
  label: string;
  icon: ReactNode;
  show: boolean;
};

const SCROLL_TOP_THRESHOLD = 400;

function getAiChannelId(clerkId: string) {
  return `ai-assistant-${clerkId}`;
}

export function FeedFloatingActions() {
  const router = useRouter();
  const userDetails = useUserStore((s) => s.userDetails);
  const setCurrentLevel = useUserStore((s) => s.setCurrentLevel);
  const [open, setOpen] = useState(false);
  const [showScrollTop, setShowScrollTop] = useState(false);

  const showKenyaLevels =
    isPersonalAccount(userDetails?.accountType) &&
    hasKenyaFeedLevels(userDetails?.country);
  const showEacLevels =
    isPersonalAccount(userDetails?.accountType) &&
    hasEacFeedLevels(userDetails?.country);
  const eac = eacLabels(userDetails?.country);

  useEffect(() => {
    const onScroll = () => {
      setShowScrollTop(window.scrollY > SCROLL_TOP_THRESHOLD);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open]);

  const levelFor = useCallback(
    (type: FeedActionKey): Level | null => {
      if (!userDetails) return null;
      switch (type) {
        case "home":
          return userDetails.home
            ? { type: "home", value: userDetails.home }
            : { type: "home", value: "home" };
        case "county":
          return userDetails.county
            ? { type: "county", value: userDetails.county }
            : null;
        case "constituency":
          return userDetails.constituency
            ? { type: "constituency", value: userDetails.constituency }
            : null;
        case "ward":
          return userDetails.ward
            ? { type: "ward", value: userDetails.ward }
            : null;
        case "admin1":
          return userDetails.county
            ? { type: "admin1", value: userDetails.county }
            : null;
        case "admin2":
          return userDetails.constituency
            ? { type: "admin2", value: userDetails.constituency }
            : null;
        case "admin3":
          return userDetails.ward
            ? { type: "admin3", value: userDetails.ward }
            : null;
        default:
          return null;
      }
    },
    [userDetails],
  );

  const selectAction = useCallback(
    (key: FeedActionKey) => {
      setOpen(false);

      if (key === "chat") {
        router.push("/messages");
        return;
      }

      if (key === "ai") {
        const clerkId = userDetails?.clerkId;
        if (clerkId) {
          router.push(`/messages/${encodeURIComponent(getAiChannelId(clerkId))}`);
        }
        return;
      }

      if (key === "live") {
        router.push("/live");
        return;
      }

      if (key === "audio") {
        router.push("/spaces");
        return;
      }

      const level = levelFor(key);
      if (level) {
        setCurrentLevel(level);
        window.scrollTo({ top: 0, behavior: "smooth" });
      }
    },
    [levelFor, router, setCurrentLevel, userDetails?.clerkId],
  );

  const scrollToTop = useCallback(() => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, []);

  const actions = useMemo<FeedAction[]>(() => {
    const raw: FeedAction[] = [
      {
        key: "home",
        label: "Home",
        icon: <IoHomeOutline size={18} className="shrink-0 text-white" />,
        show: true,
      },
      {
        key: "county",
        label: "County",
        icon: <FiMap size={18} className="shrink-0 text-white" />,
        show: showKenyaLevels,
      },
      {
        key: "constituency",
        label: "Constituency",
        icon: <FaFlag size={15} className="shrink-0 text-white" />,
        show: showKenyaLevels,
      },
      {
        key: "ward",
        label: "Ward",
        icon: <FaMapPin size={15} className="shrink-0 text-white" />,
        show: showKenyaLevels,
      },
      {
        key: "admin1",
        label: eac?.admin1 ?? "Area",
        icon: <FiMap size={18} className="shrink-0 text-white" />,
        show: showEacLevels,
      },
      {
        key: "admin2",
        label: eac?.admin2 ?? "Area",
        icon: <FaFlag size={15} className="shrink-0 text-white" />,
        show: showEacLevels,
      },
      {
        key: "admin3",
        label: eac?.admin3 ?? "Area",
        icon: <FaMapPin size={15} className="shrink-0 text-white" />,
        show: showEacLevels,
      },
      {
        key: "chat",
        label: "Chat",
        icon: <FiMessageCircle size={18} className="shrink-0 text-white" />,
        show: true,
      },
      {
        key: "ai",
        label: "Chat AI",
        icon: <FaRobot size={15} className="shrink-0 text-white" />,
        show: true,
      },
      {
        key: "live",
        label: "Go Live",
        icon: <IoRadioOutline size={16} className="shrink-0 text-white" />,
        show: true,
      },
      {
        key: "audio",
        label: "Join Audio",
        icon: <IoMicCircleOutline size={20} className="shrink-0 text-white" />,
        show: true,
      },
    ];

    return raw.filter((action) => action.show);
  }, [eac?.admin1, eac?.admin2, eac?.admin3, showEacLevels, showKenyaLevels]);

  return (
    <>
      <AnimatePresence>
        {open ? (
          <motion.button
            key="fab-overlay"
            type="button"
            aria-label="Close menu"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 z-30 bg-black/35"
            onClick={() => setOpen(false)}
          />
        ) : null}
      </AnimatePresence>

      <div className="pointer-events-none fixed inset-x-0 bottom-0 z-40">
        <div className="mx-auto flex w-full max-w-[600px] flex-col items-end gap-3 px-4 pb-6">
          <AnimatePresence>
            {showScrollTop ? (
              <motion.button
                key="scroll-top"
                type="button"
                initial={{ opacity: 0, y: 8, scale: 0.92 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 8, scale: 0.92 }}
                transition={{ duration: 0.2 }}
                onClick={scrollToTop}
                className="pointer-events-auto rounded-full bg-[#1F2937] px-4 py-3 text-sm font-bold text-white shadow-lg"
              >
                ↑ Top
              </motion.button>
            ) : null}
          </AnimatePresence>

          <div className="pointer-events-auto flex flex-col items-end gap-2.5">
            <AnimatePresence>
              {open
                ? actions.map((action, index) => (
                    <motion.button
                      key={action.key}
                      type="button"
                      initial={{ opacity: 0, y: 16, scale: 0.85 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: 16, scale: 0.85 }}
                      transition={{ duration: 0.2, delay: index * 0.03 }}
                      onClick={() => selectAction(action.key)}
                      className="flex items-center gap-2 rounded-full bg-[#1F2937] py-2.5 pl-3.5 pr-4 text-xs font-semibold text-white shadow-lg"
                    >
                      {action.icon}
                      {action.label}
                    </motion.button>
                  ))
                : null}
            </AnimatePresence>

            <button
              type="button"
              aria-label={open ? "Close feed menu" : "Open feed menu"}
              aria-expanded={open}
              onClick={() => setOpen((prev) => !prev)}
              className={cn(
                "flex h-[50px] w-[50px] items-center justify-center rounded-full bg-[#1F2937] text-white shadow-lg transition-transform hover:bg-[#374151]",
                open && "rotate-90",
              )}
            >
              <FiMoreVertical size={24} />
            </button>
          </div>
        </div>
      </div>
    </>
  );
}
