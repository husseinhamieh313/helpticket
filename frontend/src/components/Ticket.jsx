import React from "react";
import { motion } from "motion/react";
import { kindOf } from "../lib/kinds";
import { Thing } from "./Desk";

/** A ticket as a pass, in the colour of its problem. Wide passes unfold and drop their object in. */
export default function Ticket({ dir = "v", category, stub, children }) {
  const wide = dir === "h";
  return (
    <div className={`ticket ${dir}`} data-kind={kindOf(category)}>
      <div className="body">{children}</div>
      <motion.div className="stub" style={{ transformOrigin: "0 50%" }} initial={wide ? { rotateY: -88 } : false} animate={{ rotateY: 0 }}
        transition={{ type: "spring", stiffness: 190, damping: 17, delay: 0.08 }}>
        {stub}
      </motion.div>
      {wide && (
        <motion.div className="thing" initial={{ y: -90, opacity: 0, rotate: -14 }} animate={{ y: 0, opacity: 1, rotate: 0 }}
          transition={{ type: "spring", stiffness: 260, damping: 15, delay: 0.28 }}>
          <Thing category={category} className="bare" />
        </motion.div>
      )}
    </div>
  );
}
