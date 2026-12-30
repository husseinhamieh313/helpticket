import React, { forwardRef, useEffect, useRef } from "react";
import { Link, useNavigate } from "react-router-dom";
import { motion } from "motion/react";
import { BellRing, Check, CheckCheck, CircleCheck, Info, MessageSquare, PencilLine, RefreshCw, TicketPlus, UserCheck, X } from "lucide-react";
import { useNotifications } from "../context/NotificationContext";
import { ago, stamp } from "../lib/format";
import { quick } from "../lib/motion";
import { Empty } from "./ui";

const ICONS = {
  ticket_assigned: UserCheck, ticket_updated: PencilLine, status_changed: RefreshCw, comment_added: MessageSquare,
  ticket_resolved: CircleCheck, ticket_created: TicketPlus, info: Info,
};

export const NotificationItem = forwardRef(function NotificationItem({ n, onOpen }, ref) {
  const navigate = useNavigate();
  const { markAsRead, deleteNotification } = useNotifications();
  const Icon = ICONS[n.type] || PencilLine;
  const open = () => {
    if (!n.is_read) markAsRead(n.id);
    if (n.ticket_id) { navigate(`/tickets/${n.ticket_id}`); onOpen?.(); }
  };
  return (
    <motion.div ref={ref} layout="position" className={`notif${n.is_read ? "" : " unread"}`} transition={quick} exit={{ opacity: 0, x: 24, transition: { duration: 0.15 } }}>
      <Icon size={18} />
      <div>
        <button type="button" className="msg" onClick={open}>{!n.is_read && <span className="sr">Unread: </span>}{n.message}</button>
        <div className="small muted" title={stamp(n.created_at)}>{ago(n.created_at)}</div>
      </div>
      <div className="row" style={{ gap: 0 }}>
        {!n.is_read && <button type="button" className="icon-btn" aria-label="Mark as read" title="Mark as read" onClick={() => markAsRead(n.id)}><Check size={16} /></button>}
        <button type="button" className="icon-btn danger" aria-label="Dismiss" title="Dismiss" onClick={() => deleteNotification(n.id)}><X size={16} /></button>
      </div>
    </motion.div>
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
    <motion.section ref={ref} className="pop pop-notes" aria-label="Notifications" transition={quick}
      initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.97, transition: { duration: 0.12 } }}>
      <header>
        <h2>Notifications</h2>
        {unreadCount > 0 && <button type="button" className="btn quiet sm push" onClick={markAllAsRead}><CheckCheck size={16} />Mark all read</button>}
      </header>
      <div className="scroll">
        {notifications.length
          ? notifications.slice(0, 20).map((n) => <NotificationItem key={n.id} n={n} onOpen={onClose} />)
          : <Empty icon={BellRing} title="You're all caught up">Updates to your tickets show up here.</Empty>}
      </div>
      {notifications.length > 0 && <footer><Link to="/notifications" className="linkish" onClick={onClose}>See all notifications</Link></footer>}
    </motion.section>
  );
}
