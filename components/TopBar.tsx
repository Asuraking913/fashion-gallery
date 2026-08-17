"use client";

import { motion } from "framer-motion";
import { collections, stats } from "@/lib/looks";
import { EASE, DURATION } from "@/lib/motion";
import { ChevronIcon, CommentIcon, HeartIcon, EyeIcon } from "./icons";

const statIcons = {
  comments: CommentIcon,
  likes: HeartIcon,
  views: EyeIcon,
} as const;

type TopBarProps = {
  activeCollection: string;
  onSelectCollection: (id: string) => void;
};

export function TopBar({ activeCollection, onSelectCollection }: TopBarProps) {
  return (
    <header className="relative z-30 px-[clamp(14px,4vw,44px)] pt-[clamp(14px,2.5vh,22px)]">
      <div className="flex items-start justify-between gap-4">
        {/* Collection switcher. Scrolls rather than wraps once the viewport
            can't hold every collection. */}
        <nav className="hide-scrollbar flex min-w-0 flex-1 items-center gap-[clamp(14px,3vw,42px)] overflow-x-auto">
          {collections.map((collection, index) => {
            const isActive = collection.id === activeCollection;
            return (
              <motion.button
                key={collection.id}
                type="button"
                onClick={() => onSelectCollection(collection.id)}
                className="group relative flex shrink-0 items-center gap-1.5 pb-1 text-[clamp(13px,1.4vw,15px)] font-medium text-ink"
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: isActive ? 1 : 0.6, y: 0 }}
                transition={{ duration: DURATION.base, ease: EASE, delay: index * 0.06 }}
                whileHover={{ opacity: 1 }}
              >
                {collection.label}
                <ChevronIcon className="h-3.5 w-3.5" />
                {isActive && (
                  <motion.span
                    layoutId="nav-underline"
                    className="absolute inset-x-0 bottom-0 h-[2px] rounded-full bg-ink"
                    transition={{ type: "spring", stiffness: 380, damping: 32 }}
                  />
                )}
              </motion.button>
            );
          })}
        </nav>
      </div>

      {/* Engagement stats */}
      <motion.div
        className="mt-2 flex items-center justify-start gap-4 text-[clamp(11px,1.2vw,12px)] text-ink/60 sm:justify-center sm:gap-5"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: DURATION.slow, ease: EASE, delay: 0.35 }}
      >
        {stats.map(({ key, value }) => {
          const Icon = statIcons[key];
          return (
            <span key={key} className="flex items-center gap-1.5">
              <Icon className="h-3.5 w-3.5" />
              {value}
            </span>
          );
        })}
      </motion.div>
    </header>
  );
}
