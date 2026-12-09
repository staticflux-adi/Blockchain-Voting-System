"use client";

import type { ReactNode } from "react";
import { motion, type Variants } from "framer-motion";

/** Shared easing: quick start, soft landing. */
const EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

export const fadeUp: Variants = {
  hidden: { opacity: 0, y: 14 },
  show: { opacity: 1, y: 0, transition: { duration: 0.45, ease: EASE } },
};

const container = (stagger: number, delay: number): Variants => ({
  hidden: { opacity: 1 },
  show: { opacity: 1, transition: { staggerChildren: stagger, delayChildren: delay } },
});

/**
 * Parent for a staggered entrance. Every <StaggerItem> inside animates in one after another.
 * StaggerItem only works inside a Stagger/PageEnter (it inherits the "hidden"/"show" states from it).
 */
export function Stagger({ children, className, stagger = 0.07, delay = 0 }: { children: ReactNode; className?: string; stagger?: number; delay?: number }) {
  return (
    <motion.div className={className} variants={container(stagger, delay)} initial="hidden" animate="show">
      {children}
    </motion.div>
  );
}

export function StaggerItem({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <motion.div className={className} variants={fadeUp}>
      {children}
    </motion.div>
  );
}

/** Wrap a whole page: its direct <StaggerItem> children rise in sequence. */
export function PageEnter({ children, className }: { children: ReactNode; className?: string }) {
  return <Stagger className={className}>{children}</Stagger>;
}

/** One-off fade/slide for something that is not part of a stagger group. */
export function FadeIn({ children, className, delay = 0 }: { children: ReactNode; className?: string; delay?: number }) {
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay, ease: EASE }}
    >
      {children}
    </motion.div>
  );
}
