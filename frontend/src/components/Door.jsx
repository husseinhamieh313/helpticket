import React, { useLayoutEffect } from "react";
import { Link } from "react-router-dom";
import { useMedia } from "../lib/format";
import Sky, { setEdge } from "./Sky";

/** Signed-out pages: the colour band fills the window, with the form on a card. */
export default function Door({ state = "", children }) {
  const small = useMedia("(max-width: 900px)");
  useLayoutEffect(() => {
    const fit = () => {
      const h = window.innerHeight;
      // Accepted: the colour fills the window before the app opens.
      if (state === "entering") setEdge(h + 200, h + 200);
      else if (small) setEdge(430, 350);
      else setEdge(h, Math.round(h * 0.46));
    };
    fit();
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, [state, small]);
  return (
    <div className={`door ${state}`}>
      <Sky />
      <Link to="/login" className="brand">HelpDesk</Link>
      <div className="door-in">
        <div className="pitch">
          <p className="shout">IT help, without the wait</p>
          <p>Send a ticket, follow it, and get back to work.</p>
        </div>
        <section className="door-card">{children}</section>
      </div>
    </div>
  );
}
