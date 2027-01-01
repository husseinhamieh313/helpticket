import React, { forwardRef, useEffect, useRef } from "react";
import { Link, useNavigate } from "react-router-dom";
import { motion } from "motion/react";
import { ArrowRight, BellRing, Check, CheckCheck, CornerUpLeft, X } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useNotifications } from "../context/NotificationContext";
import { ago, day, stamp } from "../lib/format";
import { iconOf } from "../lib/kinds";
import { quick } from "../lib/motion";
import { readNote } from "../lib/notes";
import { Avatar, Empty, Priority, Status } from "./ui";

const dueText = (value) => { const d = new Date(/^\d{4}-\d\d-\d\d$/.test(value) ? `${value}T00:00:00` : value); return Number.isNaN(d.getTime()) ? value : day(d); };

export const NotificationItem = forwardRef(function NotificationItem({ n, onOpen, i = 0 }, ref) {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { markAsRead, deleteNotification } = useNotifications();
  const note = readNote(n);
  const Icon = note.icon;
  const Kind = iconOf(note.category);
  const toMe = note.owner && note.owner === user?.full_name;

  const open = (to = "") => {
    if (!n.is_read) markAsRead(n.id);
    if (n.ticket_id) { navigate(`/tickets/${n.ticket_id}${to}`); onOpen?.(); }
  };

  return (
    <motion.article ref={ref} layout="position" className={`notif${n.is_read ? "" : " unread"}`} data-t={note.tone} style={{ "--i": Math.min(i, 8) }} transition={quick} exit={{ opacity: 0, x: 60, transition: { duration: 0.18 } }}>
      <span className="face">
        {note.who ? <><Avatar name={note.who} /><span className="badge"><Icon size={13} strokeWidth={2.4} aria-hidden="true" /></span></> : <span className="avatar sign"><Icon size={20} aria-hidden="true" /></span>}
      </span>
      <div className="says">
        <p className="line">
          {!n.is_read && <span className="sr">Unread: </span>}
          {note.who && <b>{note.who}</b>} {toMe ? "gave this to you" : note.says}
          <time className="muted" dateTime={new Date(n.created_at).toISOString()} title={stamp(n.created_at)}>{ago(n.created_at)}</time>
        </p>
        {(note.title || note.ref) && (
          <button type="button" className="about-it" onClick={() => open()}>
            {note.category && <Kind size={18} strokeWidth={1.9} aria-hidden="true" />}<span>{note.title || note.ref}</span>
          </button>
        )}
        {note.quote && <p className="said">{note.quote}</p>}
        {note.from && <div className="shift">{note.kind === "status" ? <><Status value={note.from} /><ArrowRight size={16} aria-label="to" /><Status value={note.to} /></> : <><Priority value={note.from} /><ArrowRight size={16} aria-label="to" /><Priority value={note.to} /></>}</div>}
        {note.due && <div className="shift"><b>Due {dueText(note.due)}</b></div>}
        {note.owner && !toMe && <div className="shift"><Avatar name={note.owner} /><span>Now with <b>{note.owner}</b></span></div>}
        <div className="do">
          {n.ticket_id && (note.kind === "reply" || note.kind === "note"
            ? <button type="button" className="btn primary sm" onClick={() => open("#reply")}><CornerUpLeft size={16} />Reply</button>
            : <button type="button" className={`btn sm${toMe ? " primary" : ""}`} onClick={() => open()}>{toMe ? "Start on it" : "Open ticket"}<ArrowRight size={16} className="go-on" /></button>)}
          {!n.is_read && <button type="button" className="btn quiet sm" onClick={() => markAsRead(n.id)}><Check size={16} />Mark read</button>}
          <button type="button" className="icon-btn danger push" aria-label="Dismiss" title="Dismiss" onClick={() => deleteNotification(n.id)}><X size={17} /></button>
        </div>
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
      <header data-t={unreadCount ? "later" : "done"}>
        <h2><span key={unreadCount} className="figure num">{unreadCount || <Check size={52} strokeWidth={3.4} aria-hidden="true" />}</span><span>{unreadCount ? "new for you" : "All read"}</span></h2>
        {unreadCount > 0 && <button type="button" className="btn sm push" onClick={markAllAsRead}><CheckCheck size={16} />Mark all read</button>}
      </header>
      <div className="scroll">
        {notifications.length
          ? notifications.slice(0, 20).map((n, i) => <NotificationItem key={n.id} n={n} i={i} onOpen={onClose} />)
          : <Empty icon={BellRing} title="Nothing yet">Updates to your tickets show up here.</Empty>}
      </div>
      {notifications.length > 0 && <footer><Link to="/notifications" className="btn block" onClick={onClose}>See all notifications<ArrowRight size={17} className="go-on" /></Link></footer>}
    </motion.section>
  );
}
