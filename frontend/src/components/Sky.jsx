import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useReducedMotion } from "motion/react";
import { startFlow } from "../lib/flow";

// Where the slanted edge meets the left and right of the window, in pixels.
// Kept outside React, so the band carries on from one page (or the sign-in screen) to the next.
let edge = { left: 330, right: 205 };
const listeners = new Set();
export function setEdge(left, right) {
  if (left === edge.left && right === edge.right) return;
  edge = { left, right };
  listeners.forEach((f) => f(edge));
}

/** The flowing colour band behind the top of every page. */
export default function Sky() {
  const [{ left, right }, set] = useState(edge);
  const canvas = useRef(null);
  const flow = useRef(null);
  const still = useReducedMotion();

  useEffect(() => { listeners.add(set); set(edge); return () => { listeners.delete(set); }; }, []);
  useEffect(() => {
    flow.current = startFlow(canvas.current, { height: () => edge.left, still });
    return () => { flow.current?.stop(); };
  }, [still]);
  useEffect(() => { flow.current?.refresh(); }, [left, right]);

  return (
    <div className="sky" aria-hidden="true" style={{ "--l": `${left}px`, "--r": `${right}px` }}>
      <canvas key={String(still)} ref={canvas} />
    </div>
  );
}

/** White page heading on the band. The band sizes itself to it, so a long title never runs off the colour. */
export function Hero({ big = false, className = "", children }) {
  const ref = useRef(null);
  useLayoutEffect(() => {
    const el = ref.current;
    const fit = () => {
      let bottom = el.offsetHeight;
      for (let p = el; p; p = p.offsetParent) bottom += p.offsetTop;
      const phone = window.innerWidth < 720;
      setEdge(Math.round(bottom + (phone ? 190 : big ? 330 : 176)), Math.round(bottom + (phone ? 120 : big ? 98 : 44)));
    };
    const size = new ResizeObserver(fit);
    size.observe(el);
    window.addEventListener("resize", fit);
    fit();
    return () => { size.disconnect(); window.removeEventListener("resize", fit); };
  }, [big]);
  return <header ref={ref} className={`head ${big ? "big" : ""} ${className}`}>{children}</header>;
}
