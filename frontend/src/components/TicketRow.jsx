import React, { forwardRef } from "react";
import { Link, useNavigate } from "react-router-dom";
import { motion } from "motion/react";
import { Check, CornerUpLeft, Trash2 } from "lucide-react";
import { ago, isActive, slaState } from "../lib/format";
import { quick } from "../lib/motion";
import { Handoff, OwnerPicker } from "./People";
import { Priority, Status, Thing } from "./ui";

/** The time left, filled with the ticket's urgency colour. Finished tickets show a tick. */
export function TimeBlock({ ticket, now, children }) {
  const s = slaState(ticket, now);
  const done = !isActive(ticket);
  return (
    <div className="tb" data-t={s ? s.tone : done ? (ticket.status === "Closed" ? "ink" : "done") : "later"} title={s?.text}>
      {children}
      {s ? <><b className="num">{s.size}</b><span>{s.word}</span></> : done ? <><Check size={34} strokeWidth={3.6} aria-hidden="true" /><span>{ticket.status === "Closed" ? "Closed" : "Solved"}</span></> : <span>No deadline</span>}
    </div>
  );
}

const TicketRow = forwardRef(function TicketRow({ t, now, me, agents, i, selected, onSelect, onAssign, onDelete }, ref) {
  const navigate = useNavigate();
  const hold = (e) => e.stopPropagation();
  return (
    <motion.li ref={ref} layout="position" transition={quick} exit={{ opacity: 0, x: 60 }} className={`tk${selected ? " sel" : ""}`} style={{ "--i": Math.min(i, 9) }} onClick={() => navigate(`/tickets/${t.id}`)}>
      <TimeBlock ticket={t} now={now}>
        {onSelect && <label className="tick" onClick={hold}><input type="checkbox" aria-label={`Select ${t.reference_no}`} checked={selected} onChange={() => onSelect(t.id)} /></label>}
      </TimeBlock>
      <div className="tk-main">
        <Link className="title clip" to={`/tickets/${t.id}`} title={t.title} onClick={hold}>{t.title}</Link>
        <div className="tk-meta">
          <Status value={t.status} /><Priority value={t.priority} />
          <span className="tag kindly"><Thing category={t.category} />{t.category}</span>
        </div>
        <span className="small muted"><span className="ref">{t.reference_no}</span>, sent {ago(t.created_at)}</span>
      </div>
      <Handoff ticket={t} me={me} owner={onAssign && isActive(t) && <OwnerPicker agents={agents} value={t.assigned_to_id} name={t.assigned_to_name} what={t.reference_no} onPick={(a) => onAssign(t, a)} />} />
      <div className="tk-do" onClick={hold}>
        <Link className="icon-btn" to={`/tickets/${t.id}#reply`} aria-label={`Reply to ${t.reference_no}`} title="Reply"><CornerUpLeft size={19} /></Link>
        {onDelete && <button type="button" className="icon-btn danger" aria-label={`Delete ${t.reference_no}`} title="Delete" onClick={() => onDelete(t)}><Trash2 size={18} /></button>}
      </div>
    </motion.li>
  );
});
export default TicketRow;
