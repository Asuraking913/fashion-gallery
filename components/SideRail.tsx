"use client";

import type { ReactElement } from "react";
import { motion } from "framer-motion";
import { CrownIcon, DropIcon, CircleIcon, ContrastIcon } from "./icons";
import { collections } from "@/lib/looks";
import { EASE, DURATION } from "@/lib/motion";

/**
 * Rail sections come straight from the collections, so the rail always matches
 * the folders under `public/looks/`. Icons are assigned by id; a collection
 * without an entry falls back to the neutral circle.
 */
const iconsById: Record<string, (props: { className?: string }) => ReactElement> = {
  summer: DropIcon,
  food: CrownIcon,
  snacks: ContrastIcon,
};

const railItems = collections.map((collection) => ({
  id: collection.id,
  label: collection.label,
  Icon: iconsById[collection.id] ?? CircleIcon,
}));

type SideRailProps = {
  activeId: string;
  onSelect: (id: string) => void;
};

export function SideRail({ activeId, onSelect }: SideRailProps) {
  return (
    <nav
      /* Vertical rail on tablet and up; below that it becomes a bottom bar
         whose five items spread evenly across the full viewport width. */
      className="relative z-30 flex shrink-0 flex-row items-center justify-around gap-0 bg-rail px-1 py-2 sm:w-[clamp(68px,7vw,88px)] sm:flex-col sm:justify-start sm:gap-0.5 sm:overflow-y-auto sm:px-0 sm:py-4"
      aria-label="Gallery sections"
    >
      {railItems.map(({ id, Icon, label }, index) => {
        const isActive = id === activeId;
        return (
          <motion.button
            key={id}
            type="button"
            onClick={() => onSelect(id)}
            /* Mobile: each item claims an equal share of the bar. sm+: back to
               a fixed width so the vertical rail stays a tidy column. */
            className="group relative flex min-w-0 flex-1 shrink-0 flex-col items-center gap-1.5 px-1 py-2 sm:w-full sm:flex-none sm:py-2"
            aria-current={isActive ? "true" : undefined}
            initial={{ opacity: 0, x: -12 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: DURATION.base, ease: EASE, delay: 0.05 * index }}
          >
            {/* Edge marker. Rides the rail's outer edge — left on the vertical
                rail, bottom on the mobile bar — so the active section reads
                even at a glance. One shared element slides between items. */}
            {isActive && (
              <motion.span
                layoutId="rail-active"
                className="absolute bottom-0 left-1/2 h-[3px] w-7 -translate-x-1/2 rounded-full bg-accent sm:left-0 sm:top-1/2 sm:h-7 sm:w-[3px] sm:-translate-x-0 sm:-translate-y-1/2"
                transition={{ type: "spring", stiffness: 380, damping: 30 }}
              />
            )}

            {/* The icon sits in its own square badge, so the fill is a
                consistent shape regardless of how wide the button stretches.
                Tap feedback lives here rather than on the button, so it can't
                drag the edge marker along with it. */}
            <motion.span
              whileTap={{ scale: 0.9 }}
              transition={{ type: "spring", stiffness: 500, damping: 30 }}
              className={`relative flex h-9 w-9 items-center justify-center rounded-[5px] transition-colors duration-200 ${
                isActive ? "bg-accent" : "bg-transparent group-hover:bg-ink/[0.07]"
              }`}
            >
              <Icon
                className={`h-[22px] w-[22px] transition-colors duration-200 ${
                  isActive ? "text-white" : "text-ink/60 group-hover:text-ink"
                }`}
              />
            </motion.span>

            <span
              className={`relative max-w-full truncate text-[9px] uppercase leading-none tracking-[0.04em] transition-colors duration-200 ${
                isActive
                  ? "font-bold text-ink"
                  : "font-semibold text-ink/55 group-hover:text-ink/80"
              }`}
            >
              {label}
            </span>
          </motion.button>
        );
      })}

    </nav>
  );
}
