import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { motion } from "motion/react";
import { STATUSES } from "../lib/format";
import { spring } from "../lib/motion";
import { TimeBlock } from "./TicketRow";
import { StatusGlyph } from "./ui";

/** Tickets in status columns. Staff drag a card to change its status; on touch
    and keyboard, the same change is made from the ticket's own page. */
export default function TicketBoard({ tickets, showClosed, statuses, now, canMove, onMove }) {
  const navigate = useNavigate();
  const [drag, setDrag] = useState(null);
  const [over, setOver] = useState(null);
  const drop = (name) => {
    const ticket = tickets.find((t) => t.id === drag);
    const next = statuses.find((s) => s.name === name);
    setDrag(null);
    setOver(null);
    if (ticket && next && ticket.status !== name) onMove(ticket, next);
  };

  return (
    <div className="board">
      {STATUSES.filter((name) => showClosed || name !== "Closed").map((name) => {
        const mine = tickets.filter((t) => t.status === name);
        return (
          <section key={name} className={`col${drag && over === name ? " over" : ""}`} aria-label={name}
            onDragOver={(e) => { if (drag) { e.preventDefault(); setOver(name); } }}
            onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setOver(null); }}
            onDrop={(e) => { e.preventDefault(); drop(name); }}>
            <header><StatusGlyph status={name} /><h3>{name}</h3><span className="tally num push">{mine.length}</span></header>
            <ul>
              {mine.map((t) => (
                <motion.li key={t.id} layout layoutId={`card-${t.id}`} transition={spring}>
                  <div className={`card${drag === t.id ? " dragging" : ""}`} draggable={canMove}
                    onDragStart={(e) => { e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", t.reference_no); setDrag(t.id); }}
                    onDragEnd={() => { setDrag(null); setOver(null); }} onClick={() => navigate(`/tickets/${t.id}`)}>
                    <TimeBlock ticket={t} now={now} />
                    <Link to={`/tickets/${t.id}`} draggable={false} onClick={(e) => e.stopPropagation()}>{t.title}</Link>
                    <span className="small muted">{t.priority}, {t.assigned_to_name ? `with ${t.assigned_to_name}` : "with nobody yet"}</span>
                  </div>
                </motion.li>
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
