import { useEffect, useState } from "react";

export const ACTIVE = ["Open", "In Progress", "Pending"];
export const STATUSES = ["Open", "In Progress", "Pending", "Resolved", "Closed"];
export const PRIORITIES = ["Critical", "High", "Medium", "Low"];
export const STATUS_COLOR = {
  Open: "var(--s-open)", "In Progress": "var(--s-progress)", Pending: "var(--s-pending)",
  Resolved: "var(--s-resolved)", Closed: "var(--s-closed)",
};

export const isStaffLead = (role) => ["Admin", "Manager"].includes(role);
export const isActive = (ticket) => ACTIVE.includes(ticket?.status);
export const plural = (n, word) => `${n} ${word}${Number(n) === 1 ? "" : "s"}`;
export const errorText = (e, fallback) => e?.response?.data?.message || fallback;

export function minutes(m) {
  const mins = Math.max(0, Math.round(Number(m) || 0));
  if (mins < 60) return `${mins}m`;
  const h = Math.floor(mins / 60);
  if (h < 48) return mins % 60 ? `${h}h ${mins % 60}m` : `${h}h`;
  return h % 24 ? `${Math.floor(h / 24)}d ${h % 24}h` : `${h / 24}d`;
}

export function ago(value) {
  const mins = Math.floor((Date.now() - new Date(value).getTime()) / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  if (mins < 1440) return `${Math.floor(mins / 60)}h ago`;
  if (mins < 10080) return `${Math.floor(mins / 1440)}d ago`;
  return day(value);
}

export const day = (v) => new Date(v).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
export const stamp = (v) => new Date(v).toLocaleString(undefined, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

/**
 * A due date's calendar day as YYYY-MM-DD, for date inputs.
 * New ones are stored as midnight UTC; ones from the old database as midnight local time.
 */
export function dueDay(value) {
  if (!value) return "";
  const d = new Date(value);
  if (d.toISOString().endsWith("T00:00:00.000Z")) return d.toISOString().slice(0, 10);
  const two = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
}

/** Re-renders on a timer, so countdowns stay true while the page is open. */
export function useNow(every = 30000) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), every);
    return () => clearInterval(t);
  }, [every]);
  return now;
}

export function useMedia(query) {
  const [on, setOn] = useState(() => window.matchMedia(query).matches);
  useEffect(() => {
    const m = window.matchMedia(query);
    const read = () => setOn(m.matches);
    read();
    m.addEventListener("change", read);
    return () => m.removeEventListener("change", read);
  }, [query]);
  return on;
}

export function useDebounced(value, wait = 220) {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), wait);
    return () => clearTimeout(t);
  }, [value, wait]);
  return v;
}

/** The same length of time in one rounded unit, for small labels. */
const brief = (m) => (m < 60 ? `${Math.max(0, Math.round(m))}m` : m < 2880 ? `${Math.round(m / 60)}h` : `${Math.round(m / 1440)}d`);

/** How much of a ticket's SLA window is left, from 1 (just opened) to 0 (due). */
export function slaState(ticket, now) {
  if (!ticket?.sla_deadline || !isActive(ticket)) return null;
  const end = new Date(ticket.sla_deadline).getTime();
  const start = new Date(ticket.created_at).getTime();
  const left = end - now;
  const share = Math.max(0, Math.min(1, left / Math.max(1, end - start)));
  if (left <= 0) return { tone: "over", share: 0, text: `${minutes(-left / 60000)} late`, brief: `${brief(-left / 60000)} late` };
  return { tone: share < 0.3 ? "soon" : "", share, text: `${minutes(left / 60000)} left`, brief: `${brief(left / 60000)} left` };
}
