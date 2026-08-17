"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import gsap from "gsap";
import { EASE, DURATION, useReducedMotion } from "@/lib/motion";
import { SoundOnIcon, SoundOffIcon } from "./icons";

const TRACK_SRC = "/audio/ambient.mp3";
/** Background music should sit under the room, not fill it. */
const TARGET_VOLUME = 0.35;

/**
 * Background music with an explicit on/off control.
 *
 * Autoplay policy: every current browser blocks audible playback until the
 * user has interacted with the page, and a muted-autoplay-then-unmute trick
 * is exactly the pattern those policies exist to stop. So this starts silent
 * and waits — either for the toggle, or for the visitor's first real gesture
 * anywhere on the page (a click on a look, an arrow press).
 *
 * Volume is faded with GSAP rather than set outright, so starting and stopping
 * never lands as an abrupt cut.
 */
export function AmbientAudio() {
  const audioRef = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  // Set once the visitor has hovered, focused or pressed the control — the
  // nudge has done its job and should not keep running.
  const [acknowledged, setAcknowledged] = useState(false);
  // Distinguishes "not started yet" from "user turned it off", so the
  // first-gesture listener can't override a deliberate mute.
  const dismissedRef = useRef(false);
  const reduced = useReducedMotion();

  const nudging = playing && !acknowledged && !reduced;

  const fadeTo = useCallback(
    (volume: number, onDone?: () => void) => {
      const audio = audioRef.current;
      if (!audio) return;
      gsap.killTweensOf(audio);
      // Reduced motion is about movement, not sound — the track still plays.
      // It only means the volume ramp is skipped rather than animated.
      if (reduced) {
        audio.volume = volume;
        onDone?.();
        return;
      }
      gsap.to(audio, { volume, duration: 0.9, ease: "power2.out", onComplete: onDone });
    },
    [reduced],
  );

  const start = useCallback(() => {
    const audio = audioRef.current;
    // `!audio.paused` guards against the gesture listeners re-entering play()
    // on an element that is already running, which would restart the fade.
    if (!audio || dismissedRef.current || !audio.paused) return;
    audio.volume = 0;
    audio
      .play()
      .then(() => {
        setPlaying(true);
        fadeTo(TARGET_VOLUME);
      })
      // Rejection just means the gesture wasn't trusted yet; stay silent and
      // let the next interaction try again.
      .catch(() => setPlaying(false));
  }, [fadeTo]);

  const stop = useCallback(() => {
    const audio = audioRef.current;
    if (!audio) return;
    fadeTo(0, () => audio.pause());
    setPlaying(false);
  }, [fadeTo]);

  const toggle = useCallback(() => {
    if (playing) {
      dismissedRef.current = true;
      stop();
    } else {
      dismissedRef.current = false;
      start();
    }
  }, [playing, start, stop]);

  // Try to play the moment the component mounts. This succeeds outright when
  // the browser already trusts the origin — a returning visitor with a high
  // Media Engagement Index, or a user who has allowed sound for the site.
  //
  // When it is blocked, the listeners below take over. They cover essentially
  // any input a visitor can produce (move, scroll, touch, key, click), so the
  // track starts on the first flicker of activity rather than waiting for a
  // deliberate click. Autoplay policy makes a genuinely zero-input start
  // impossible — play() is rejected until the page has been interacted with —
  // so this is as close to automatic as the platform allows.
  useEffect(() => {
    // Already running (or deliberately muted): nothing to arm.
    if (playing || dismissedRef.current) return;

    start();

    const events = [
      "pointerdown",
      "pointermove",
      "keydown",
      "wheel",
      "touchstart",
      "scroll",
    ] as const;
    const options = { passive: true } as const;
    const onGesture = () => start();

    events.forEach((name) => window.addEventListener(name, onGesture, options));
    return () => {
      events.forEach((name) => window.removeEventListener(name, onGesture));
    };
  }, [playing, start]);

  // Retire the nudge on its own after a few cycles. If the visitor hasn't
  // looked by then they aren't going to, and a control that bounces forever
  // reads as broken rather than helpful.
  useEffect(() => {
    if (!nudging) return;
    const timer = window.setTimeout(() => setAcknowledged(true), 14000);
    return () => window.clearTimeout(timer);
  }, [nudging]);

  // Pause while the tab is hidden — music playing into a backgrounded tab is
  // the fastest way to get a site muted permanently.
  useEffect(() => {
    const onVisibility = () => {
      const audio = audioRef.current;
      if (!audio) return;
      if (document.hidden) {
        audio.pause();
      } else if (playing && !dismissedRef.current) {
        audio.play().catch(() => {});
      }
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, [playing]);

  return (
    <>
      <audio ref={audioRef} src={TRACK_SRC} loop preload="auto" />

      <motion.button
        type="button"
        onClick={toggle}
        onHoverStart={() => setAcknowledged(true)}
        onFocus={() => setAcknowledged(true)}
        aria-label={playing ? "Mute background music" : "Play background music"}
        aria-pressed={playing}
        /* Solid ink fill rather than a translucent chip: at 40px in a corner of
           a pale gallery, a faint outline is easy to miss entirely. */
        className="absolute bottom-4 left-4 z-30 flex h-11 w-11 items-center justify-center rounded-full bg-ink text-background shadow-lg shadow-ink/20 transition-colors hover:bg-accent focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent sm:bottom-5 sm:left-5"
        whileHover={{ scale: 1.08 }}
        whileTap={{ scale: 0.94 }}
        initial={{ opacity: 0, y: 0 }}
        /* The bounce runs only while music plays and the visitor hasn't yet
           acknowledged the control — it exists to make "how do I turn this
           off?" answerable at a glance, then gets out of the way. A pause
           between hops keeps it a periodic nudge rather than a jiggling
           ornament. Suppressed entirely under reduced motion. */
        animate={
          nudging
            ? { opacity: 1, y: [0, -6, 0, -3, 0] }
            : { opacity: 1, y: 0 }
        }
        transition={
          nudging
            ? {
                opacity: { duration: DURATION.base, ease: EASE },
                y: {
                  duration: 1.1,
                  ease: "easeOut",
                  repeat: Infinity,
                  repeatDelay: 2.2,
                },
              }
            : { duration: DURATION.base, ease: EASE, delay: 0.6 }
        }
      >
        {/* Crossfade the glyph so the control doesn't pop between states. */}
        <AnimatePresence mode="wait" initial={false}>
          <motion.span
            key={playing ? "on" : "off"}
            initial={{ opacity: 0, scale: 0.7 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.7 }}
            transition={{ duration: DURATION.fast, ease: EASE }}
            className="flex"
          >
            {playing ? (
              <SoundOnIcon className="h-5 w-5" />
            ) : (
              <SoundOffIcon className="h-5 w-5" />
            )}
          </motion.span>
        </AnimatePresence>
      </motion.button>
    </>
  );
}
