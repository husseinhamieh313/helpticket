// Shared motion values. Keep new animation on these, so the app moves as one thing.
export const EASE = [0.16, 1, 0.3, 1];
export const quick = { duration: 0.26, ease: EASE };
export const spring = { type: "spring", stiffness: 520, damping: 40 };

/** "Print": a ticket feeds out of the slot in small steps, like a receipt printer. */
const STEPS = 16;
const printEase = (t) => {
  const s = t * STEPS;
  const line = Math.floor(s);
  return Math.min(1, (line + Math.min(1, (s - line) * 2.2)) / STEPS);
};
export const print = {
  initial: { y: "-102%" },
  animate: { y: "0%", transition: { duration: 0.85, ease: printEase } },
  exit: { y: "14%", opacity: 0, rotate: 2, transition: { duration: 0.16, ease: "easeIn" } },
};

/** "Tear": the stub comes off along the perforation. */
export const TEAR_MS = 620;
export const tear = {
  whole: { rotate: 0, x: 0, y: 0, opacity: 1 },
  torn: {
    rotate: [0, 5, 9], x: [0, 4, 16], y: [0, 5, 90], opacity: [1, 1, 0],
    transition: { duration: TEAR_MS / 1000, times: [0, 0.4, 1], ease: ["easeOut", "easeIn"] },
  },
};
