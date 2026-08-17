"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import gsap from "gsap";
import type { Collection } from "@/lib/looks";
import { EASE, DURATION, useReducedMotion } from "@/lib/motion";
import { LookCard } from "./LookCard";
import { ArrowIcon } from "./icons";

type LookStageProps = {
  collection: Collection;
  /** Bumped by the parent on every collection change to retrigger presence. */
  transitionKey: string;
  /** Oversized word behind the looks — driven by the selected rail section. */
  wordmark: string;
};

/**
 * The horizontally-scrolling look rail plus the oversized wordmark behind it.
 *
 * Performance shape of this component:
 *
 *  1. Scroll position is never stored in React state. Putting it there would
 *     re-render six cards per frame at 60fps. Instead the scroll container is
 *     read in a rAF loop and the wordmark's transform is written directly to
 *     the DOM node via gsap.quickSetter, which bypasses React entirely.
 *
 *  2. The rAF loop is driven by gsap.ticker rather than a bare
 *     requestAnimationFrame, so it shares one frame callback with every other
 *     GSAP animation on the page instead of competing for its own.
 *
 *  3. The loop only writes when the scroll value actually changed, so an idle
 *     stage costs a single float comparison per frame.
 */
export function LookStage({ collection, transitionKey, wordmark }: LookStageProps) {
  const scrollerRef = useRef<HTMLDivElement>(null);
  const wordmarkRef = useRef<HTMLDivElement>(null);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [atStart, setAtStart] = useState(true);
  const [atEnd, setAtEnd] = useState(false);
  const reduced = useReducedMotion();

  // Hover handler is passed to six memoized children; a stable identity keeps
  // their memo comparison from being defeated by a new function each render.
  const handleHover = useCallback((id: string | null) => setHoveredId(id), []);

  useEffect(() => {
    const scroller = scrollerRef.current;
    const wordmark = wordmarkRef.current;
    if (!scroller || !wordmark || reduced) return;

    // quickSetter caches the property lookup — meaningfully cheaper than
    // gsap.set() when called every frame.
    const setX = gsap.quickSetter(wordmark, "x", "px");
    let last = -1;

    const tick = () => {
      const current = scroller.scrollLeft;
      if (current === last) return;
      last = current;
      // Wordmark drifts at ~28% of rail speed for depth.
      setX(-current * 0.28);
    };

    gsap.ticker.add(tick);
    return () => gsap.ticker.remove(tick);
  }, [reduced]);

  // Drag-to-scroll with release inertia.
  //
  // The naive version — writing scrollLeft straight from each pointermove —
  // reads as jerky for three reasons, all fixed here:
  //
  //   1. Pointer events fire at device rate, not frame rate. Writing on every
  //      event means several scroll writes per frame (wasted) or a gap between
  //      frames (visible stutter). Position is now recorded on the event and
  //      *applied* once per frame from the GSAP ticker.
  //   2. Releasing the mouse stopped the rail dead. Velocity is tracked over
  //      the last few frames and glides out with an eased tween on release.
  //   3. CSS scroll-snap fought the drag mid-gesture. Snap is disabled while
  //      a drag or glide is in flight, then restored.
  useEffect(() => {
    const scroller = scrollerRef.current;
    if (!scroller) return;

    let dragging = false;
    let startX = 0;
    let startScroll = 0;
    let targetScroll = 0;
    let velocity = 0;
    let lastScroll = 0;

    const setSnap = (on: boolean) => {
      scroller.style.scrollSnapType = on ? "" : "none";
    };

    // Applies the pointer-derived position once per frame.
    const applyDrag = () => {
      if (!dragging) return;
      scroller.scrollLeft = targetScroll;
      // Exponential smoothing keeps one stray event from spiking the throw.
      velocity = velocity * 0.8 + (scroller.scrollLeft - lastScroll) * 0.2;
      lastScroll = scroller.scrollLeft;
    };

    const onPointerDown = (event: PointerEvent) => {
      // Ignore secondary buttons so right-click doesn't hijack the rail.
      if (event.button !== 0) return;
      gsap.killTweensOf(scroller);
      dragging = true;
      startX = event.clientX;
      startScroll = scroller.scrollLeft;
      targetScroll = startScroll;
      lastScroll = startScroll;
      velocity = 0;
      setSnap(false);
      scroller.setPointerCapture(event.pointerId);
      scroller.style.cursor = "grabbing";
      gsap.ticker.add(applyDrag);
    };

    const onPointerMove = (event: PointerEvent) => {
      if (!dragging) return;
      targetScroll = startScroll - (event.clientX - startX);
    };

    const onPointerUp = (event: PointerEvent) => {
      if (!dragging) return;
      dragging = false;
      gsap.ticker.remove(applyDrag);
      if (scroller.hasPointerCapture(event.pointerId)) {
        scroller.releasePointerCapture(event.pointerId);
      }
      scroller.style.cursor = "grab";

      const max = scroller.scrollWidth - scroller.clientWidth;
      // Project the throw ~14 frames forward, clamped to the track.
      const projected = scroller.scrollLeft + velocity * 14;
      const destination = Math.max(0, Math.min(max, projected));

      // Settles the arrow visibility from wherever the rail actually stopped.
      const settleEdges = () => {
        const limit = scroller.scrollWidth - scroller.clientWidth;
        setAtStart(scroller.scrollLeft <= 2);
        setAtEnd(scroller.scrollLeft >= limit - 2);
      };

      if (Math.abs(velocity) < 0.5) {
        setSnap(true);
        settleEdges();
        return;
      }

      // power3.out here is deliberate — a thrown object should decay, unlike
      // the arrow tween, which glides evenly between two known points.
      gsap.to(scroller, {
        scrollLeft: destination,
        duration: Math.min(1.1, 0.3 + Math.abs(velocity) * 0.03),
        ease: "power3.out",
        onComplete: () => {
          setSnap(true);
          settleEdges();
        },
      });
    };

    scroller.addEventListener("pointerdown", onPointerDown);
    scroller.addEventListener("pointermove", onPointerMove, { passive: true });
    scroller.addEventListener("pointerup", onPointerUp);
    scroller.addEventListener("pointercancel", onPointerUp);

    return () => {
      gsap.ticker.remove(applyDrag);
      gsap.killTweensOf(scroller);
      scroller.removeEventListener("pointerdown", onPointerDown);
      scroller.removeEventListener("pointermove", onPointerMove);
      scroller.removeEventListener("pointerup", onPointerUp);
      scroller.removeEventListener("pointercancel", onPointerUp);
    };
  }, []);

  // Reset the rail when the collection changes so the new set starts at frame 0.
  // The edge-tracking effect below also keys on transitionKey, and its sync()
  // recomputes both flags from the reset position — no manual reset needed.
  useEffect(() => {
    scrollerRef.current?.scrollTo({ left: 0, behavior: "auto" });
  }, [transitionKey]);

  // Track which end the rail is parked at so the arrows can disable themselves.
  useEffect(() => {
    const scroller = scrollerRef.current;
    if (!scroller) return;

    const sync = () => {
      const max = scroller.scrollWidth - scroller.clientWidth;
      // 2px of slack at each end: scroll-snap and fractional layout widths can
      // leave the rail a sub-pixel short of a true 0 / max, and a stricter
      // test would leave the arrow visible but pointing nowhere.
      setAtStart(scroller.scrollLeft <= 2);
      setAtEnd(scroller.scrollLeft >= max - 2);
    };

    sync();
    scroller.addEventListener("scroll", sync, { passive: true });

    // Card width is viewport-derived, so re-check when the stage resizes.
    const observer = new ResizeObserver(sync);
    observer.observe(scroller);

    return () => {
      scroller.removeEventListener("scroll", sync);
      observer.disconnect();
    };
  }, [transitionKey]);

  /** Scrolls one card-width per press, matching the drag's easing. */
  const page = useCallback(
    (direction: 1 | -1) => {
      const scroller = scrollerRef.current;
      if (!scroller) return;

      // Measure the real gap off the track rather than parsing `--gap`, whose
      // clamp() value doesn't resolve to a number via getPropertyValue.
      const cards = scroller.querySelectorAll("article");
      let step = scroller.clientWidth;
      if (cards.length > 1) {
        step = cards[1].getBoundingClientRect().left - cards[0].getBoundingClientRect().left;
      } else if (cards.length === 1) {
        step = cards[0].getBoundingClientRect().width;
      }

      const max = scroller.scrollWidth - scroller.clientWidth;
      const destination = Math.max(0, Math.min(max, scroller.scrollLeft + step * direction));

      gsap.killTweensOf(scroller);
      if (reduced) {
        scroller.scrollLeft = destination;
        return;
      }
      // power2.inOut, not power3.out: an "out" ease dumps most of the distance
      // into the first third and then crawls, which reads as arriving early
      // and then stalling. An inOut ease accelerates and decelerates evenly,
      // so the rail glides the whole way. Snap is suspended for the duration
      // so it can't jerk the tween off its path mid-flight.
      scroller.style.scrollSnapType = "none";
      gsap.to(scroller, {
        scrollLeft: destination,
        duration: 0.9,
        ease: "power2.inOut",
        onComplete: () => {
          scroller.style.scrollSnapType = "";
          // Settle the edge flags from the final resting position, in case the
          // last scroll event landed a fraction short of the true end.
          const limit = scroller.scrollWidth - scroller.clientWidth;
          setAtStart(scroller.scrollLeft <= 2);
          setAtEnd(scroller.scrollLeft >= limit - 2);
        },
      });
    },
    [reduced],
  );

  return (
    <div className="relative flex-1 overflow-hidden">
      {/* Oversized wordmark — sits behind the figures, drifts on scroll. */}
      <div
        ref={wordmarkRef}
        className="gpu pointer-events-none absolute inset-x-0 top-[8%] z-0 flex justify-center select-none"
        aria-hidden
      >
        {/* Keyed on the wordmark itself, not the collection: switching rail
            sections must retrigger the swap even within one collection. */}
        <AnimatePresence mode="wait">
          <motion.div
            key={wordmark}
            className="whitespace-nowrap text-center text-[clamp(6rem,26vw,22rem)] font-black italic leading-[0.78] tracking-[-0.04em] text-ink/[0.09]"
            initial={{ opacity: 0, scale: 1.06 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.97 }}
            transition={{ duration: DURATION.slow, ease: EASE }}
          >
            {wordmark}
          </motion.div>
        </AnimatePresence>
      </div>

      {/* Look rail.
          The scroller is a size container with NO horizontal padding, so
          `100cqw` in LookCard is exactly the visible track — three cards plus
          their two gaps fill it precisely and the fourth begins the scroll.
          Edge inset comes from spacer elements inside the track instead of
          padding, which would otherwise shrink the container box the cards
          are measuring against. */}
      <div
        ref={scrollerRef}
        /* snap-proximity, not mandatory: cards settle onto a look when a drag
           ends near one, but never fight a deliberate free scroll. */
        className="hide-scrollbar relative z-10 flex h-full cursor-grab snap-x snap-proximity items-end overflow-x-auto overscroll-x-contain pb-[clamp(20px,5vh,54px)] [--gap:clamp(8px,2vw,26px)] [--pad:clamp(16px,5vw,64px)] [container-type:inline-size]"
        style={{ touchAction: "pan-x" }}
      >
        <AnimatePresence mode="wait">
          <motion.div
            key={transitionKey}
            className="flex h-full items-end gap-[var(--gap)]"
            initial={{ opacity: 0, x: 60 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -60 }}
            transition={{ duration: DURATION.base, ease: EASE }}
          >
            {/* Leading inset — replaces the scroller's padding-left. It is a
                snap point itself so the rail can rest at a true scrollLeft of
                0; without it, snap pulls past the spacer to the first card and
                the "at start" test never passes. */}
            <span aria-hidden className="h-px w-[var(--pad)] shrink-0 snap-start" />

            {collection.looks.map((look, index) => (
              <LookCard
                key={look.id}
                look={look}
                index={index}
                isActive={hoveredId === look.id}
                isDimmed={hoveredId !== null && hoveredId !== look.id}
                onHover={handleHover}
              />
            ))}

            {/* Trailing inset — lets the final look clear the right edge. */}
            <span aria-hidden className="h-px w-[var(--pad)] shrink-0" />
          </motion.div>
        </AnimatePresence>
      </div>

      {/* Prev / next. Each unmounts entirely at its end of the track — not just
          dimmed — so it leaves the a11y tree and stops taking pointer events.
          Vertically centred on the figures, clear of the captions. */}
      {[
        { dir: -1 as const, label: "Previous looks", hidden: atStart, side: "left-3 sm:left-5" },
        { dir: 1 as const, label: "Next looks", hidden: atEnd, side: "right-3 sm:right-5" },
      ].map(({ dir, label, hidden, side }) => (
        <AnimatePresence key={label}>
          {!hidden && (
            <motion.button
              type="button"
              onClick={() => page(dir)}
              aria-label={label}
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.8 }}
              transition={{ duration: DURATION.fast, ease: EASE }}
              whileHover={{ scale: 1.08 }}
              whileTap={{ scale: 0.94 }}
              /* Hidden on phones: at that width they'd sit on top of the
                 figures, and swiping is the natural gesture there anyway. */
              className={`absolute top-[42%] z-20 hidden h-10 w-10 items-center justify-center rounded-full border border-ink/10 bg-background/70 text-ink backdrop-blur-sm hover:bg-background focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent sm:flex sm:h-11 sm:w-11 ${side}`}
            >
              <ArrowIcon className={`h-5 w-5 ${dir === 1 ? "" : "rotate-180"}`} />
            </motion.button>
          )}
        </AnimatePresence>
      ))}

    </div>
  );
}
