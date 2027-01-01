import { AlarmClock, CalendarDays, CircleCheck, Gauge, LockKeyhole, MessageSquare, Pin, RefreshCw, UserCheck, UserMinus } from "lucide-react";

// The server stores each notification as one sentence, such as
//   [TKT-2026-0042] Status changed from Open to Pending by Omar Farouk
// These read the sentence back into its parts, so the screen can show who did what.
const SHAPES = [
  [/^(.+?): "([\s\S]*)"$/, (m) => ({ kind: "reply", icon: MessageSquare, tone: "later", who: m[1], says: "replied", quote: m[2].length >= 100 ? `${m[2].trimEnd()}…` : m[2] })],
  [/^(.+) added an internal note$/, (m) => ({ kind: "note", icon: LockKeyhole, tone: "ink", who: m[1], says: "left a note for the IT team" })],
  [/^Status changed from (.+?) to (.+?) by (.+)$/, (m) => (m[2] === "Resolved"
    ? { kind: "solved", icon: CircleCheck, tone: "done", who: m[3], says: "solved it" }
    : { kind: "status", icon: RefreshCw, tone: "today", who: m[3], says: "changed the status", from: m[1], to: m[2] })],
  [/^Priority changed from (.+?) to (.+?) by (.+)$/, (m) => ({ kind: "priority", icon: Gauge, tone: m[2] === "Critical" ? "late" : "soon", who: m[3], says: "changed the priority", from: m[1], to: m[2] })],
  [/^Due date updated to (.+?) by (.+)$/, (m) => ({ kind: "due", icon: CalendarDays, tone: "soon", who: m[2], says: "moved the due date", due: m[1] })],
  [/^Assigned to (.+) by (.+)$/, (m) => ({ kind: "assigned", icon: UserCheck, tone: "today", who: m[2], says: "handed it over", owner: m[1] })],
  [/^Unassigned by (.+)$/, (m) => ({ kind: "unassigned", icon: UserMinus, tone: "soon", who: m[1], says: "took the agent off" })],
];

export function readNote(n) {
  const [, ref, text] = (n.message || "").match(/^(?:\[([^\]]+)\]\s*)?([\s\S]*)$/);
  const base = { ref: n.reference_no || ref, title: n.ticket_title || "", category: n.category };
  for (const [shape, build] of SHAPES) {
    const m = text.match(shape);
    if (m) return { ...base, ...build(m) };
  }
  // Older or unknown wording is shown as it was written.
  return { ...base, kind: "other", icon: /late|overdue|breach/i.test(text) ? AlarmClock : Pin, tone: "ink", who: "", says: text };
}

/** Today, Yesterday, or Earlier: [{ label, items }], newest first. */
export function byDay(list) {
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  const today = start.getTime();
  const yesterday = new Date(start).setDate(start.getDate() - 1);
  const label = (n) => { const t = new Date(n.created_at).getTime(); return t >= today ? "Today" : t >= yesterday ? "Yesterday" : "Earlier"; };
  const groups = [];
  for (const n of list) {
    const name = label(n);
    const last = groups[groups.length - 1];
    if (last?.label === name) last.items.push(n); else groups.push({ label: name, items: [n] });
  }
  return groups;
}
