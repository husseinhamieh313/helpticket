import React, { forwardRef, useEffect, useRef } from "react";
import { Link, useNavigate } from "react-router-dom";
import { motion } from "motion/react";
import { BellRing, Check, CheckCheck, X } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useNotifications } from "../context/NotificationContext";
import { ago, day, stamp } from "../lib/format";
import { quick } from "../lib/motion";
import { readNote } from "../lib/notes";
import { Avatar, Empty } from "./ui";

const dueText = (value) => { const d = new Date(/^\d{4}-\d\d-\d\d$/.test(value) ? `${value}T00:00:00` : value); return Number.isNaN(d.getTime()) ? value : day(d); };

export const NotificationItem = forwardRef(function NotificationItem({ n, onOpen, i = 0 }, ref) {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { markAsRead, deleteNotification } = useNotifications();
  const note = readNote(n);
  const Icon = note.icon;
  const toMe = note.owner && note.owner === user?.full_name;

  const open = (to = "") => {
    if (!n.is_read) markAsRead(n.id);
    if (n.ticket_id) { navigate(`/tickets/${n.ticket_id}${to}`); onOpen?.(); }
  };

  return (
    <motion.article ref={ref} layout="position" className={`notif${n.is_read ? "" : " unread"}`} style={{ "--i": Math.min(i, 8) }} transition={quick} exit={{ opacity: 0, x: 60, transition: { duration: 0.18 } }}>
      {note.who ? <Avatar name={note.who} /> : <span className="avatar"><Icon size={17} aria-hidden="true" /></span>}
      <div className="says">
        <p className="line">{!n.is_read && <span className="sr">Unread: </span>}{note.who && <b>{note.who}</b>} {toMe ? "gave this to you" : note.says}{note.from && <> from {note.from} to <b>{note.to}</b></>}{note.due && <> to <b>{dueText(note.due)}</b></>}{note.owner && !toMe && <> to <b>{note.owner}</b></>}</p>
        {(note.title || note.ref) && <button type="button" className="about-it" onClick={() => open()}>{note.title || note.ref}</button>}
        {note.quote && <p className="said">{note.quote}</p>}
        <div className="do small muted">
          <time dateTime={new Date(n.created_at).toISOString()} title={stamp(n.created_at)}>{ago(n.created_at)}</time>
          {n.ticket_id && note.kind === "reply" && <button type="button" className="linkish" onClick={() => open("#reply")}>Reply</button>}
        </div>
      </div>
      <div className="tidy">
        {!n.is_read && <button type="button" className="icon-btn" aria-label="Mark as read" title="Mark as read" onClick={() => markAsRead(n.id)}><Check size={17} /></button>}
        <button type="button" className="icon-btn danger" aria-label="Dismiss" title="Dismiss" onClick={() => deleteNotification(n.id)}><X size={17} /></button>
      </div>
    </motion.article>
  );
});

export default function NotificationCenter({ onClose }) {
  const { notifications, unreadCount, markAllAsRead } = useNotifications();
  const ref = useRef(null);

  useEffect(() => {
    const away = (e) => { if (!ref.current?.contains(e.target) && !e.target.closest("[data-bell]")) onClose(); };
    document.addEventListener("mousedown", away);
    return () => document.removeEventListener("mousedown", away);
  }, [onClose]);

  return (
    <motion.section ref={ref} className="pop pop-notes" aria-label="Notifications" transition={{ type: "spring", stiffness: 380, damping: 30 }}
      initial={{ opacity: 0, scale: 0.86, y: -14 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.95, transition: { duration: 0.12 } }}>
      <header>
        <h2>{unreadCount ? `${unreadCount} new` : "Notifications"}</h2>
        {unreadCount > 0 && <button type="button" className="btn quiet sm push" onClick={markAllAsRead}><CheckCheck size={16} />Mark all read</button>}
      </header>
      <div className="scroll">
        {notifications.length
          ? notifications.slice(0, 20).map((n, i) => <NotificationItem key={n.id} n={n} i={i} onOpen={onClose} />)
          : <Empty icon={BellRing} title="Nothing yet">Updates to your tickets show up here.</Empty>}
      </div>
      {notifications.length > 0 && <footer><Link to="/notifications" className="linkish" onClick={onClose}>See all notifications</Link></footer>}
    </motion.section>
  );
}
