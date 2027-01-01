import React, { forwardRef } from "react";
import { Link, useNavigate } from "react-router-dom";
import { motion } from "motion/react";
import { Check } from "lucide-react";
import { ago, isActive, slaState } from "../lib/format";
import { quick } from "../lib/motion";
import { OwnerPicker, Person } from "./People";
import { Priority, Status } from "./ui";

/** The time left, in the ticket's urgency colour. Finished tickets show a tick. */
export function TimeBlock({ ticket, now }) {
  const s = slaState(ticket, now);
  const done = !isActive(ticket);
  return (
    <div className="tb" data-t={s ? s.tone : done ? (ticket.status === "Closed" ? "ink" : "done") : "later"} title={s?.text}>
      {s ? <><b className="num">{s.size}</b><span>{s.word}</span></> : done ? <><Check size={17} strokeWidth={2.6} aria-hidden="true" /><span>{ticket.status === "Closed" ? "Closed" : "Solved"}</span></> : <span>No deadline</span>}
    </div>
  );
}

const TicketRow = forwardRef(function TicketRow({ t, now, me, agents, i, selected, onSelect, onAssign }, ref) {
  const navigate = useNavigate();
  const hold = (e) => e.stopPropagation();
  return (
    <motion.li ref={ref} layout="position" transition={quick} exit={{ opacity: 0, x: 60 }} className={`tk${selected ? " sel" : ""}`} style={{ "--i": Math.min(i, 9) }} onClick={() => navigate(`/tickets/${t.id}`)}>
      {onSelect && <label className="tick" onClick={hold}><input type="checkbox" aria-label={`Select ${t.reference_no}`} checked={selected} onChange={() => onSelect(t.id)} /></label>}
      <div className="tk-main">
        <Link className="title clip" to={`/tickets/${t.id}`} title={t.title} onClick={hold}>{t.title}</Link>
        <span className="small muted clip">{t.reference_no}, from {t.created_by_id === me ? "you" : t.created_by_name}, {ago(t.created_at)}</span>
      </div>
      <TimeBlock ticket={t} now={now} />
      <Status value={t.status} />
      <Priority value={t.priority} />
      {onAssign && isActive(t) ? <OwnerPicker agents={agents} value={t.assigned_to_id} name={t.assigned_to_name} what={t.reference_no} onPick={(a) => onAssign(t, a)} />
        : <Person label="With" name={t.assigned_to_name} you={t.assigned_to_id === me} />}
    </motion.li>
  );
});
export default TicketRow;
