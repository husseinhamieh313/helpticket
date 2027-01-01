import React, { useLayoutEffect, useRef } from "react";
import gsap from "gsap";
import { still } from "../lib/motion";

/** Every character on its own, behind a mask, so giant words can roll in and out. Screen readers get the plain words. */
export function Letters({ lines, label }) {
  return (
    <>
      <span className="sr">{label || lines.join(" ")}</span>
      {lines.map((line, i) => (
        <span key={i} className="ln" aria-hidden="true">
          {line.split(" ").map((word, w) => (
            <React.Fragment key={w}>{w > 0 && " "}<span className="wd">{[...word].map((c, k) => <span key={k} className="ch"><i>{c}</i></span>)}</span></React.Fragment>
          ))}
        </span>
      ))}
    </>
  );
}

/** Giant words that roll in, and roll again whenever `id` changes. */
export default function Shout({ as: Tag = "p", lines, label, id, className = "", tone, delay = 0.1 }) {
  const ref = useRef(null);
  useLayoutEffect(() => {
    if (still()) return undefined;
    const run = gsap.fromTo(ref.current.querySelectorAll(".ch > i"), { yPercent: 112 }, { yPercent: 0, duration: 0.95, ease: "expo.out", stagger: { amount: 0.28 }, delay });
    return () => { run.progress(1).kill(); };
  }, [id]); // eslint-disable-line react-hooks/exhaustive-deps
  return <Tag ref={ref} data-t={tone} className={`shout ${className}`}><Letters lines={lines} label={label} /></Tag>;
}
