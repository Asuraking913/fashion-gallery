"use client";

import { useEffect, useRef } from "react";

/**
 * Cursor-following 3D tilt, adapted from React Bits' ProfileCard.
 *
 * What's kept from the original: the exponentially-smoothed rAF loop (a raw
 * per-event write reads as jittery, exactly like the drag rail did before it
 * was frame-locked) and writing everything as CSS custom properties.
 *
 * What's dropped: the holographic foil layers, device-orientation handling and
 * the trading-card visuals. This gallery only wants the depth.
 *
 * Nothing here touches React state — pointer movement writes straight to the
 * node, so hovering a card never triggers a render in the carousel above it.
 * The whole engine lives inside one effect: it owns mutable animation state
 * that must not be rebuilt on render, and nothing outside needs to call into it.
 */

/** Time constant for the follow. Lower = snappier, higher = floatier. */
const TAU = 0.12;
/** Degrees of rotation at the card's edge. */
const MAX_TILT = 7;

type TiltOptions = {
  /** Skip all of it — used for reduced motion. */
  disabled?: boolean;
  maxTilt?: number;
};

export function useTilt<T extends HTMLElement>({
  disabled = false,
  maxTilt = MAX_TILT,
}: TiltOptions = {}) {
  const ref = useRef<T>(null);

  useEffect(() => {
    const node = ref.current;
    if (!node || disabled) return;

    // Pointer position as a 0..1 fraction of the card, plus where it eases to.
    let currentX = 0.5;
    let currentY = 0.5;
    let targetX = 0.5;
    let targetY = 0.5;
    // 0 when the pointer is away, 1 while it is over the card — fades the
    // effect in and out instead of snapping it on.
    let strength = 0;
    let targetStrength = 0;

    let frame: number | null = null;
    let running = false;
    let lastTs = 0;

    const write = () => {
      node.style.setProperty("--tilt-x", `${((0.5 - currentY) * maxTilt * strength).toFixed(2)}deg`);
      node.style.setProperty("--tilt-y", `${((currentX - 0.5) * maxTilt * strength).toFixed(2)}deg`);
      node.style.setProperty("--glow-x", `${(currentX * 100).toFixed(1)}%`);
      node.style.setProperty("--glow-y", `${(currentY * 100).toFixed(1)}%`);
      node.style.setProperty("--glow-opacity", strength.toFixed(3));
    };

    const step = (ts: number) => {
      if (!running) return;
      if (lastTs === 0) lastTs = ts;
      // Clamp dt so a backgrounded tab doesn't resume with one huge jump.
      const dt = Math.min((ts - lastTs) / 1000, 0.05);
      lastTs = ts;

      // Frame-rate independent exponential approach, so the feel is identical
      // at 60Hz and 144Hz.
      const k = 1 - Math.exp(-dt / TAU);
      currentX += (targetX - currentX) * k;
      currentY += (targetY - currentY) * k;
      strength += (targetStrength - strength) * k;

      write();

      const settled =
        Math.abs(targetX - currentX) < 0.001 &&
        Math.abs(targetY - currentY) < 0.001 &&
        Math.abs(targetStrength - strength) < 0.001;

      if (settled) {
        running = false;
        lastTs = 0;
        frame = null;
        return;
      }
      frame = requestAnimationFrame(step);
    };

    const start = () => {
      if (running) return;
      running = true;
      lastTs = 0;
      frame = requestAnimationFrame(step);
    };

    const onMove = (event: PointerEvent) => {
      // Touch gets no tilt: there is no hover state to track, and the transform
      // would fight the carousel's own drag gesture.
      if (event.pointerType === "touch") return;
      const rect = node.getBoundingClientRect();
      targetX = (event.clientX - rect.left) / rect.width;
      targetY = (event.clientY - rect.top) / rect.height;
      targetStrength = 1;
      start();
    };

    const onLeave = () => {
      targetX = 0.5;
      targetY = 0.5;
      targetStrength = 0;
      start();
    };

    node.addEventListener("pointermove", onMove, { passive: true });
    node.addEventListener("pointerleave", onLeave, { passive: true });

    return () => {
      node.removeEventListener("pointermove", onMove);
      node.removeEventListener("pointerleave", onLeave);
      if (frame) cancelAnimationFrame(frame);
      running = false;
    };
  }, [disabled, maxTilt]);

  return ref;
}
