import React, { useId } from "react";
import { motion } from "motion/react";
import { EASE } from "../lib/motion";

/** Time left as a ring, from a full turn to none. `done` closes the ring in green. */
export default function Gauge({ share = 1, tone = "", title, text, done = false, size = 230 }) {
  const id = useId().replace(/:/g, "");
  const s = done || tone === "over" ? 1 : Math.max(0, Math.min(1, share));
  return (
    <svg className={`gauge ${tone}${done ? " done" : ""}`} width={size} height={size} viewBox="0 0 200 200" aria-hidden="true">
      <defs><linearGradient id={id}><stop stopColor="#f4622f" /><stop offset=".5" stopColor="#ee3a78" /><stop offset="1" stopColor="#5a6bff" /></linearGradient></defs>
      <circle cx="100" cy="100" r="84" fill="none" stroke="var(--line)" strokeWidth="13" />
      {s > 0 && (
        <motion.circle className="arc" cx="100" cy="100" r="84" fill="none" strokeWidth="13" strokeLinecap="round" stroke={`url(#${id})`} transform="rotate(-90 100 100)"
          initial={{ pathLength: 0 }} animate={{ pathLength: Math.max(0.004, s) }} transition={{ duration: 1.1, ease: EASE, delay: 0.15 }} />
      )}
      <text x="100" y={text ? 106 : 111} textAnchor="middle" className={`gauge-n${String(title).length > 6 ? " long" : ""}`}>{title}</text>
      {text && <text x="100" y="130" textAnchor="middle" className="gauge-t">{text}</text>}
    </svg>
  );
}
