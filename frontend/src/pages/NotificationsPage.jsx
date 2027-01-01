import React, { useState } from "react";
import { AnimatePresence } from "motion/react";
import { BellRing, CheckCheck } from "lucide-react";
import { useNotifications } from "../context/NotificationContext";
import { NotificationItem } from "../components/NotificationCenter";
import { Empty, Head, Segmented } from "../components/ui";
import { plural } from "../lib/format";
import { byDay } from "../lib/notes";

export default function NotificationsPage() {
  const { notifications, unreadCount, markAllAsRead } = useNotifications();
  const [filter, setFilter] = useState("all");
  const shown = notifications.filter((n) => filter === "all" || (filter === "unread") === !n.is_read);
  let i = 0;

  return (
    <div className="page mid inbox">
      <Head title="Notifications" actions={<>
        <Segmented label="Show" value={filter} onChange={setFilter} options={[{ key: "all", label: "All" }, { key: "unread", label: "Unread" }, { key: "read", label: "Read" }]} />
        {unreadCount > 0 && <button type="button" className="btn" onClick={markAllAsRead}><CheckCheck size={17} />Mark all read</button>}
      </>}>{unreadCount ? `${plural(unreadCount, "new message")} of ${notifications.length}` : "You have read everything"}</Head>

      {byDay(shown).map((g) => (
        <section key={g.label} className="notes" aria-label={g.label}>
          <h2>{g.label}</h2>
          <div className="panel">
          <AnimatePresence initial={false} mode="popLayout">
            {g.items.map((n) => <NotificationItem key={n.id} n={n} i={i++} />)}
          </AnimatePresence>
          </div>
        </section>
      ))}
      {!shown.length && <section className="panel"><Empty icon={BellRing} title={filter === "unread" ? "You're all caught up" : "Nothing here yet"}>Updates to your tickets show up here.</Empty></section>}
    </div>
  );
}
