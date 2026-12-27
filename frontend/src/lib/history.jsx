import React from "react";
import { Clock3, LockKeyhole, MessageSquare, Paperclip, PencilLine, Pin, RefreshCw, TicketPlus, UserCheck, UserMinus } from "lucide-react";

export const ACTIONS = {
  CREATED:             { label: "Created", verb: "sent this ticket", icon: TicketPlus },
  STATUS_CHANGED:      { label: "Status changed", verb: "changed the status", icon: RefreshCw },
  ASSIGNED:            { label: "Assigned", verb: "assigned it", icon: UserCheck },
  UNASSIGNED:          { label: "Unassigned", verb: "removed the agent", icon: UserMinus },
  FIELD_CHANGED:       { label: "Edited", verb: "edited a field", icon: PencilLine },
  COMMENT_ADDED:       { label: "Comment", verb: "commented", icon: MessageSquare },
  INTERNAL_NOTE_ADDED: { label: "Internal note", verb: "left an internal note", icon: LockKeyhole },
  WORK_LOGGED:         { label: "Work logged", verb: "logged work", icon: Clock3 },
  ATTACHMENT_ADDED:    { label: "File added", verb: "added a file", icon: Paperclip },
};
export const actionOf = (key) => ACTIONS[key] || { label: key, verb: key.toLowerCase().replaceAll("_", " "), icon: Pin };

/** What changed in one history event. Created events store raw JSON, which adds nothing to read. */
export function Change({ h }) {
  const raw = h.new_value?.trim().startsWith("{");
  return (
    <>
      {h.field_name ? (
        <div className="small muted">
          {h.action === "FIELD_CHANGED" && `${h.field_name.replaceAll("_", " ")}: `}
          {h.old_value && <><del>{h.old_value}</del> to </>}
          <strong style={{ color: "var(--text)", fontWeight: 600 }}>{h.new_value || "empty"}</strong>
        </div>
      ) : h.new_value && !raw && <div className="small muted clip" title={h.new_value}>{h.new_value}</div>}
      {h.note && h.note !== "Ticket created" && <div className="small muted">Note: {h.note}</div>}
    </>
  );
}

export const totalMinutes = (logs) => logs.reduce((sum, l) => sum + (Number(l.minutes) || 0), 0);
