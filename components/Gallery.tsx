"use client";

import { useMemo, useState } from "react";
import { MotionConfig, motion } from "framer-motion";
import { collections } from "@/lib/looks";
import { EASE, DURATION } from "@/lib/motion";
import { SideRail } from "./SideRail";
import { TopBar } from "./TopBar";
import { LookStage } from "./LookStage";
import { AmbientAudio } from "./AmbientAudio";

/**
 * Root client component. Holds the single piece of page-level state — which
 * collection is showing. The rail and the top bar are two views onto that same
 * value, so selecting a rail section and selecting a collection are the same
 * action rather than two axes that can disagree.
 *
 * Scroll position, drag offset and parallax deliberately live outside React
 * (see LookStage) so a drag never triggers a render pass through this tree.
 */
export function Gallery() {
  const [activeCollection, setActiveCollection] = useState(collections[0].id);

  const collection = useMemo(
    () => collections.find((entry) => entry.id === activeCollection) ?? collections[0],
    [activeCollection],
  );

  return (
    /* reducedMotion="user" makes Framer drop transform/opacity animations when
       the OS asks for reduced motion, while still applying the *final* values.
       Without it, `initial={{ opacity: 0 }}` is an inline style that the CSS
       reduced-motion override cannot clear, and the page renders blank. */
    <MotionConfig reducedMotion="user">
      <motion.main
        /* Mobile stacks the rail beneath the stage; sm+ puts it back on the left.
           The rail stays first in the DOM (so it leads tab order as a nav should)
           while flex-col-reverse paints it at the bottom on small screens. */
        className="relative flex h-dvh w-full flex-col-reverse overflow-hidden bg-background sm:flex-row"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: DURATION.slow, ease: EASE }}
      >
        <SideRail activeId={activeCollection} onSelect={setActiveCollection} />

        <div className="flex min-w-0 flex-1 flex-col">
          <TopBar
            activeCollection={activeCollection}
            onSelectCollection={setActiveCollection}
          />
          <LookStage
            collection={collection}
            transitionKey={collection.id}
            wordmark={collection.label.toUpperCase()}
          />
        </div>

        <AmbientAudio />
      </motion.main>
    </MotionConfig>
  );
}
