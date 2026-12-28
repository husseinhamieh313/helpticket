import React from "react";
import { Link } from "react-router-dom";
import { useMedia } from "../lib/format";
import Desk from "./Desk";
import { Logo } from "./Shell";

const DESK = [["Software", 1.5], ["Hardware", 0.7], ["Network", 1.1], ["Email", 0.9], ["Access", 0.3], ["Other", 0.6]]
  .map(([name, height]) => ({ name, height, n: 0, late: 0 }));

/** Signed-out pages: the desk fills the window and the form floats on it. */
export default function Door({ title, stage, state = "", children }) {
  const small = useMedia("(max-width: 900px)");
  return (
    <div className={`door ${state}`}>
      <Desk stations={DESK} stage={stage} side={small ? 0 : 480} top={small ? 130 : 290} />
      <div className="door-text">
        <Link to="/login" className="brand"><Logo size={34} />HelpDesk</Link>
        <h1>{title}</h1>
      </div>
      <section className="door-card">{children}</section>
    </div>
  );
}
