"use client";

import { memo } from "react";
import { motion } from "framer-motion";
import Image from "next/image";
import type { Look } from "@/lib/looks";
import { EASE, DURATION, useReducedMotion } from "@/lib/motion";
import { useTilt } from "@/lib/useTilt";

type LookCardProps = {
  look: Look;
  index: number;
  /** Marks the look the pointer is over so siblings can recede. */
  isActive: boolean;
  isDimmed: boolean;
  onHover: (id: string | null) => void;
};

/**
 * A single look in the stage.
 *
 * memo() matters here: the carousel re-renders on every hover change, and
 * without it all cards would re-render to update the one that changed. The
 * comparator below keeps that to the two cards whose state actually moved.
 */
function LookCardBase({ look, index, isActive, isDimmed, onHover }: LookCardProps) {
  const reduced = useReducedMotion();
  const tiltRef = useTilt<HTMLDivElement>({ disabled: reduced });

  return (
    <motion.article
      /* Width = an equal share of the track left over once the leading spacer,
         the gap that follows it, and the gaps between the cards themselves are
         all removed — so three land fully in view while the rail rests at
         scrollLeft 0. On phones two fill the width instead. */
      className="gpu relative flex h-full w-[calc((100cqw-var(--pad)-var(--gap)*2)/2)] shrink-0 snap-start flex-col justify-end sm:w-[calc((100cqw-var(--pad)-var(--gap)*3)/3)]"
      onHoverStart={() => onHover(look.id)}
      onHoverEnd={() => onHover(null)}
      initial={{ opacity: 0, y: 34 }}
      animate={{
        opacity: isDimmed ? 0.55 : 1,
        y: 0,
      }}
      transition={{
        opacity: { duration: DURATION.fast, ease: EASE },
        // Stagger only on the entrance; hover must not inherit the delay.
        y: { duration: DURATION.base, ease: EASE, delay: index * 0.07 },
      }}
    >
      {/* Perspective lives on the parent so the child's rotation reads as depth
          rather than a flat skew. */}
      <div className="[perspective:900px]">
        {/* Tinted ground, sampled from the image itself so each card echoes its
            own look rather than sharing one arbitrary colour. The figure is
            inset and object-contain'd, so it stands *in* the card instead of
            being cropped by it — the whole point of removing the background.

            --tilt-* / --glow-* are written by useTilt straight to this node on
            each animation frame, so pointer movement never re-renders React. */}
        <div
          ref={tiltRef}
          className="gpu relative w-full overflow-hidden rounded-xl transition-shadow duration-300 [transform:rotateX(var(--tilt-x,0deg))_rotateY(var(--tilt-y,0deg))] [transform-style:preserve-3d]"
          style={{
            backgroundColor: look.tint,
            boxShadow: isActive
              ? "0 18px 40px -18px rgba(20,22,26,0.35)"
              : "0 6px 18px -12px rgba(20,22,26,0.25)",
          }}
        >
          <motion.div
            className="gpu relative h-[min(60vh,520px)] w-full origin-bottom"
            animate={{ scale: isActive ? 1.04 : 1 }}
            transition={{ duration: 0.7, ease: EASE }}
          >
            {/* Inset rather than padding: a `fill` image resolves against the
                padding box, so padding alone would not breathe around it. */}
            <Image
              src={look.image}
              alt={look.name}
              fill
              /* Card is ~1/3 of the stage on desktop, ~1/2 on phones. */
              sizes="(max-width: 640px) 45vw, (max-width: 1024px) 30vw, 24vw"
              className="object-contain object-bottom !inset-x-[7%] !bottom-0 !top-[6%] !w-[86%]"
              priority={index < 3}
            />
          </motion.div>

          {/* Soft highlight tracking the cursor. Screen blend keeps it a lift
              in brightness rather than a white film over the figure. */}
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0 mix-blend-screen"
            style={{
              opacity: "var(--glow-opacity, 0)",
              background:
                "radial-gradient(circle at var(--glow-x,50%) var(--glow-y,50%), rgba(255,255,255,0.55) 0%, rgba(255,255,255,0) 55%)",
            }}
          />
        </div>
      </div>

      <motion.div
        className="mt-5 px-1 sm:mt-6"
        animate={{ y: isActive ? -3 : 0 }}
        transition={{ duration: DURATION.fast, ease: EASE }}
      >
        <h3 className="truncate text-[clamp(10px,1.1vw,12px)] font-extrabold uppercase italic leading-tight tracking-wide text-ink/80">
          {look.name}
        </h3>
      </motion.div>
    </motion.article>
  );
}

export const LookCard = memo(LookCardBase, (prev, next) => {
  return (
    prev.look.id === next.look.id &&
    prev.isActive === next.isActive &&
    prev.isDimmed === next.isDimmed
  );
});
