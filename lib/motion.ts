/**
 * Shared motion constants + hooks.
 *
 * Two libraries, split by job:
 *   - Framer Motion  -> declarative state/presence transitions (slide changes,
 *                       mount/unmount, hover springs).
 *   - GSAP           -> imperative timelines that must stay frame-locked to a
 *                       continuous value (drag/scroll position, parallax).
 *
 * Mixing them is fine as long as they never animate the same property on the
 * same node. Framer owns the card wrapper; GSAP owns the rail + wordmark.
 */

import { useSyncExternalStore } from "react";

/** Easing shared across both libraries so the two feel like one system. */
export const EASE = [0.22, 1, 0.36, 1] as const;
export const EASE_CSS = "cubic-bezier(0.22, 1, 0.36, 1)";

export const DURATION = {
  fast: 0.28,
  base: 0.55,
  slow: 0.85,
} as const;

/** Spring used for anything the pointer drives — snappy, no overshoot wobble. */
export const SPRING = {
  type: "spring" as const,
  stiffness: 260,
  damping: 32,
  mass: 0.9,
};

const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";

function subscribeToReducedMotion(onChange: () => void) {
  const query = window.matchMedia(REDUCED_MOTION_QUERY);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

/**
 * Tracks the OS reduced-motion setting live.
 *
 * useSyncExternalStore rather than useState+useEffect: a media query is an
 * external store, and this reads the true value on the first client render
 * instead of painting once at `false` and correcting on the next frame.
 * The server snapshot is `false` so SSR markup matches the common case.
 */
export function useReducedMotion(): boolean {
  return useSyncExternalStore(
    subscribeToReducedMotion,
    () => window.matchMedia(REDUCED_MOTION_QUERY).matches,
    () => false,
  );
}
