import React, { useMemo } from "react";
import { motion } from "motion/react";
import { tear } from "../lib/motion";

/** Bars derived from the text, so the same ticket always prints the same code. */
function Barcode({ text }) {
  const bars = useMemo(() => {
    let seed = 7, x = 0;
    const out = [];
    for (let i = 0; x < 200; i++) {
      seed = (seed * 31 + text.charCodeAt(i % text.length) + i) % 9973;
      const w = 1.5 + (seed % 4) * 1.4;
      if (i % 2 === 0) out.push([x, Math.min(w, 200 - x)]);
      x += w;
    }
    return out;
  }, [text]);
  return (
    <svg className="barcode" viewBox="0 0 200 34" preserveAspectRatio="none" fill="currentColor" aria-hidden="true">
      {bars.map(([x, w]) => <rect key={x} x={x} width={w} height="34" />)}
    </svg>
  );
}

/** The paper ticket. `torn` takes the stub off along the perforation. */
export default function Ticket({ dir = "v", code, stub, torn = false, children }) {
  return (
    <div className={`ticket ${dir}`}>
      <div className="body">{children}</div>
      <motion.div className="stub" variants={tear} initial={false} animate={torn ? "torn" : "whole"}>
        <div className="stack">
          {stub}
          <Barcode text={code || "HELPDESK"} />
        </div>
      </motion.div>
    </div>
  );
}
