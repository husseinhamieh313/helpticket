import React, { useState } from "react";
import { AnimatePresence } from "motion/react";
import { BellRing, CheckCheck } from "lucide-react";
import { useNotifications } from "../context/NotificationContext";
import { NotificationItem } from "../components/NotificationCenter";
import { Empty, Head, Tabs } from "../components/ui";

export default function NotificationsPage() {
  const { notifications, unreadCount, markAllAsRead } = useNotifications();
  const [filter, setFilter] = useState("all");
  const shown = notifications.filter((n) => filter === "all" || (filter === "unread") === !n.is_read);

  return (
    <div className="page mid">
      <Head title="Notifications" actions={unreadCount > 0 && <button type="button" className="btn" onClick={markAllAsRead}><CheckCheck size={17} />Mark all read</button>} />
      <section className="panel" style={{ overflow: "hidden" }}>
        <div style={{ padding: "4px 10px 0" }}>
          <Tabs label="Show" value={filter} onChange={setFilter} tabs={[
            { key: "all", label: "All", count: notifications.length },
            { key: "unread", label: "Unread", count: unreadCount },
            { key: "read", label: "Read", count: notifications.length - unreadCount },
          ]} />
        </div>
        <AnimatePresence initial={false} mode="popLayout">
          {shown.map((n) => <NotificationItem key={n.id} n={n} />)}
        </AnimatePresence>
        {!shown.length && <Empty icon={BellRing} title={filter === "unread" ? "You're all caught up" : "Nothing here yet"}>Updates to your tickets show up here.</Empty>}
      </section>
    </div>
  );
}
