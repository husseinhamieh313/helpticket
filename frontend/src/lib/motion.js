// Shared motion values. Keep new animation on these, so the app moves as one thing:
// weighty and exact, like a watch. Nothing bounces.
export const EASE = [0.22, 1, 0.36, 1];
export const quick = { duration: 0.26, ease: EASE };
export const spring = { type: "spring", stiffness: 420, damping: 42 };
