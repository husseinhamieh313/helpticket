import React, { useLayoutEffect, useRef } from "react";
import { Link } from "react-router-dom";
import gsap from "gsap";
import { still } from "../lib/motion";
import Shout from "./Shout";
import Wash, { setWash } from "./Wash";

/** Signed-out pages: colour over the whole window, with the form as the top card of a stack. */
export default function Door({ state = "", children }) {
  const pile = useRef(null);
  const root = useRef(null);

  useLayoutEffect(() => {
    const fit = () => setWash({ tone: "late", height: root.current.offsetHeight });
    const size = new ResizeObserver(fit);
    size.observe(root.current);
    fit();
    return () => size.disconnect();
  }, []);

  useLayoutEffect(() => {
    if (still()) return undefined;
    const run = gsap.from([...pile.current.children], { x: 700, y: 240, z: 200, rotationY: -60, rotation: 12, duration: 1.3, ease: "expo.out", stagger: 0.08, delay: 0.1, clearProps: "transform" });
    return () => { run.progress(1).kill(); };
  }, []);

  // The stack leans a little towards the pointer.
  const lean = (e) => {
    if (still() || e.pointerType !== "mouse" || state === "entering") return;
    gsap.to(pile.current, { rotationY: (e.clientX / window.innerWidth - 0.5) * 7, rotationX: (0.5 - e.clientY / window.innerHeight) * 5, duration: 1, ease: "power3", overwrite: "auto" });
  };

  // Accepted: the whole stack is thrown off and the app opens.
  useLayoutEffect(() => {
    if (state !== "entering" || still()) return undefined;
    const run = gsap.timeline().to(pile.current, { rotationX: 0, rotationY: 0, z: 90, duration: 0.18, ease: "power2.out" }).to(pile.current, { x: 900, y: -280, rotation: 24, rotationY: 40, duration: 0.42, ease: "power2.in" });
    return () => run.kill();
  }, [state]);

  return (
    <div ref={root} className={`door ${state}`} onPointerMove={lean}>
      <Wash />
      <Link to="/login" className="brand">HelpDesk</Link>
      <div className="door-in">
        <div className="pitch">
          <Shout lines={["IT help,", "without", "the wait"]} />
          <p className="lead-in">Send a ticket, follow it, and get back to work.</p>
        </div>
        <div className="pile-room">
          <div ref={pile} className="pile">
            <i className="under u3" /><i className="under u2" /><i className="under u1" />
            <section className="door-card">{children}</section>
          </div>
        </div>
      </div>
    </div>
  );
}
