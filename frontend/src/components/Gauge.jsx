import React from "react";
import { motion } from "motion/react";
import { EASE } from "../lib/motion";

const TICKS = Array.from({ length: 48 }, (_, i) => i);

/**
 * The small drawn relative of the 3D dial. The arc is how much time is left, from a full turn to none.
 * `done` closes the ring and shows a tick instead of the hand.
 */
export default function Gauge({ share = 1, tone = "", title, text, done = false, size = 200 }) {
  const s = Math.max(0, Math.min(1, share));
  return (
    <svg className={`gauge ${tone}${done ? " done" : ""}`} width={size} height={size} viewBox="0 0 200 200" aria-hidden="true">
      <defs>
        <linearGradient id="gauge-steel" x1="0" y1="0" x2="0.7" y2="1">
          <stop offset="0" stopColor="#f4f7f8" /><stop offset="0.28" stopColor="#8a9599" /><stop offset="0.5" stopColor="#3b4548" /><stop offset="0.72" stopColor="#aab4b7" /><stop offset="1" stopColor="#4a5457" />
        </linearGradient>
        <radialGradient id="gauge-face" cx="0.35" cy="0.25" r="0.9"><stop offset="0" stopColor="#24494d" /><stop offset="1" stopColor="#0f2427" /></radialGradient>
      </defs>
      <circle cx="100" cy="100" r="97" fill="url(#gauge-steel)" />
      <circle cx="100" cy="100" r="88" fill="url(#gauge-face)" stroke="#0a1719" strokeWidth="1.5" />
      <g stroke="#dfe7e8">
        {TICKS.map((i) => <line key={i} x1="100" x2="100" y1="16" y2={i % 6 ? 20 : 26} strokeWidth={i % 6 ? 1 : 2.4} opacity={i % 6 ? 0.55 : 1} transform={`rotate(${i * 7.5} 100 100)`} />)}
      </g>
      <motion.circle className="arc" cx="100" cy="100" r="69" fill="none" strokeWidth="4" strokeLinecap="round" transform="rotate(-90 100 100)"
        initial={{ pathLength: 0 }} animate={{ pathLength: done ? 1 : Math.max(0.001, s) }} transition={{ duration: 0.9, ease: EASE }} />
      {!done && (
        <motion.g initial={{ rotate: 0 }} animate={{ rotate: s * 360 }} transition={{ duration: 0.9, ease: EASE }} style={{ transformOrigin: "100px 100px", transformBox: "view-box" }}>
          <line className="hand" x1="100" x2="100" y1="58" y2="26" strokeWidth="3.4" strokeLinecap="round" />
        </motion.g>
      )}
      <text x="100" y={text ? 102 : 108} textAnchor="middle" className={`gauge-n${String(title).length > 6 ? " long" : ""}`}>{title}</text>
      {text && <text x="100" y="124" textAnchor="middle" className="gauge-t">{text}</text>}
    </svg>
  );
}
