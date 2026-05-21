"use client";

import { useEffect, useState } from "react";
import { Heart } from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";

type Bubble = {
  id: number;
  drift: number;
  scale: number;
  delay: number;
};

export function LikeBubbles({ burstKey }: { burstKey: number }) {
  const [bubbles, setBubbles] = useState<Bubble[]>([]);

  useEffect(() => {
    if (burstKey === 0) return;

    const spawned: Bubble[] = Array.from({ length: 6 }, (_, i) => ({
      id: burstKey * 100 + i,
      drift: (Math.random() - 0.5) * 56,
      scale: 0.65 + Math.random() * 0.5,
      delay: i * 0.04,
    }));

    setBubbles((prev) => [...prev, ...spawned]);

    const timer = setTimeout(() => {
      setBubbles((prev) =>
        prev.filter((b) => !spawned.some((s) => s.id === b.id)),
      );
    }, 900);

    return () => clearTimeout(timer);
  }, [burstKey]);

  return (
    <span
      className="pointer-events-none absolute inset-0 overflow-visible"
      aria-hidden
    >
      <AnimatePresence>
        {bubbles.map((b) => (
          <motion.span
            key={b.id}
            className="absolute left-1/2 top-1/2 text-rose-500"
            initial={{ opacity: 0, y: 0, x: "-50%", scale: 0.3 }}
            animate={{
              opacity: [0, 1, 1, 0],
              y: [0, -12, -52, -72],
              x: `calc(-50% + ${b.drift}px)`,
              scale: [0.3, b.scale, b.scale * 1.1, b.scale * 0.8],
            }}
            exit={{ opacity: 0 }}
            transition={{
              duration: 0.75,
              delay: b.delay,
              ease: "easeOut",
            }}
          >
            <Heart className="h-4 w-4 fill-current drop-shadow-sm" />
          </motion.span>
        ))}
      </AnimatePresence>
    </span>
  );
}
