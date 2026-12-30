import React from "react";
import { Link } from "react-router-dom";
import { useMedia, useNow } from "../lib/format";
import Dial from "./Dial";
import { Logo } from "./Shell";

const two = (n) => String(n).padStart(2, "0");

/** Signed-out pages: the dial simply tells the time. Ticket numbers stay private until someone signs in. */
export default function Door({ dial, state = "", children }) {
  const small = useMedia("(max-width: 900px)");
  const d = new Date(useNow(1000));
  const faces = [
    { value: d.toLocaleDateString(undefined, { weekday: "short" }), label: d.toLocaleDateString(undefined, { day: "numeric", month: "short" }) },
    { value: `${two(d.getHours())}:${two(d.getMinutes())}`, label: "time" },
    { value: two(d.getSeconds()), label: "seconds" },
  ];
  return (
    <div className={`door ${state}`}>
      <Dial view="low" side={small ? 0 : 520} faces={faces} dial={dial} />
      <section className="door-card">
        <Link to="/login" className="brand"><Logo size={26} />HelpDesk</Link>
        {children}
      </section>
    </div>
  );
}
