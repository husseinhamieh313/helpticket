import React, { useEffect, useLayoutEffect, useRef } from "react";
import gsap from "gsap";
import { still } from "../lib/motion";

// The colour behind the top of every page. It means something: red is late, amber is due soon,
// teal is due within a day, blue has time, green is solved. Pages without a ticket stay ink.
// Kept outside React, so the colour carries on from one page (or the sign-in screen) to the next.
let now = { tone: "ink", height: 420, x: 0.74, y: 0.45 };
const listeners = new Set();
export function setWash(patch) {
  const before = now;
  now = { ...now, ...patch };
  if (now.tone !== before.tone || now.height !== before.height) listeners.forEach((f) => f(before));
}

/** `x` and `y` (shares of the window) are where a new colour spreads from. */
export default function Wash() {
  const root = useRef(null);
  const base = useRef(null);
  const over = useRef(null);
  const glow = useRef(null);

  useLayoutEffect(() => {
    const paint = (tone) => { base.current.dataset.t = tone; document.documentElement.dataset.tone = tone; };
    let run;
    paint(now.tone);
    root.current.style.height = `${now.height}px`;
    const change = (before) => {
      root.current.style.height = `${now.height}px`;
      if (before.tone === now.tone) return;
      run?.kill();
      if (still()) { paint(now.tone); return; }
      base.current.dataset.t = before.tone;
      over.current.dataset.t = now.tone;
      const at = `${now.x * 100}% ${Math.round(now.y * window.innerHeight)}px`;
      run = gsap.timeline({ onComplete: () => { paint(now.tone); gsap.set(over.current, { clipPath: "circle(0px at 0 0)" }); } })
        .fromTo(over.current, { clipPath: `circle(0px at ${at})` }, { clipPath: `circle(${Math.hypot(window.innerWidth, Math.max(now.height, before.height))}px at ${at})`, duration: 1.2, ease: "power2.inOut" })
        .call(() => { document.documentElement.dataset.tone = now.tone; }, null, 0.42);
    };
    listeners.add(change);
    return () => { listeners.delete(change); run?.kill(); };
  }, []);

  // The light follows the pointer.
  useEffect(() => {
    if (still() || !window.matchMedia("(hover: hover)").matches) return undefined;
    const x = gsap.quickTo(glow.current, "x", { duration: 1.4, ease: "power3" });
    const y = gsap.quickTo(glow.current, "y", { duration: 1.4, ease: "power3" });
    const move = (e) => { x((e.clientX / window.innerWidth - 0.74) * 460); y((e.clientY / window.innerHeight - 0.45) * 320); };
    window.addEventListener("pointermove", move, { passive: true });
    return () => window.removeEventListener("pointermove", move);
  }, []);

  return (
    <div ref={root} className="wash" aria-hidden="true">
      <div ref={base} className="coat" />
      <div ref={over} className="coat" style={{ clipPath: "circle(0px at 0 0)" }} />
      <div ref={glow} className="glow" />
    </div>
  );
}

/** Page heading on the colour. The colour sizes itself to it, so a long title never runs off. */
export function Hero({ tone = "ink", under = 96, className = "", children }) {
  const ref = useRef(null);
  useLayoutEffect(() => { setWash({ tone }); }, [tone]);
  useLayoutEffect(() => {
    const el = ref.current;
    const fit = () => {
      let bottom = el.offsetHeight;
      for (let p = el; p; p = p.offsetParent) bottom += p.offsetTop;
      setWash({ height: Math.round(bottom + under) });
    };
    const size = new ResizeObserver(fit);
    size.observe(el);
    window.addEventListener("resize", fit);
    fit();
    return () => { size.disconnect(); window.removeEventListener("resize", fit); };
  }, [under]);
  return <header ref={ref} className={`head ${className}`}>{children}</header>;
}
