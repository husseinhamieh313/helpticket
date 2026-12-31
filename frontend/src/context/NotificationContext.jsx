import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from "react";
import api from "../utils/api";
import { useAuth } from "./AuthContext";

const NotificationContext = createContext(null);

export function NotificationProvider({ children }) {
  const { user } = useAuth();
  const [notifications, setNotifications] = useState([]);
  const [unreadCount,   setUnreadCount]   = useState(0);
  const pollRef = useRef(null);

  const fetchNotifications = useCallback(async () => {
    try {
      const res = await api.get("/notifications");
      const notifs = res.data.notifications || [];
      setNotifications(notifs);
      setUnreadCount(notifs.filter(n => !n.is_read).length);
    } catch (e) {
      // Silently fail for polling
    }
  }, []);

  // Poll every 15 seconds while someone is signed in and looking at the page.
  // A forgotten background tab would keep the online database awake and use up its free hours.
  useEffect(() => {
    if (!user) { setNotifications([]); setUnreadCount(0); return; }

    fetchNotifications();
    pollRef.current = setInterval(() => { if (!document.hidden) fetchNotifications(); }, 15000);
    const onReturn = () => { if (!document.hidden) fetchNotifications(); };
    document.addEventListener("visibilitychange", onReturn);
    return () => { clearInterval(pollRef.current); document.removeEventListener("visibilitychange", onReturn); };
  }, [fetchNotifications, user]);

  const markAsRead = useCallback(async (id) => {
    try {
      await api.patch(`/notifications/${id}/read`);
      setNotifications(prev =>
        prev.map(n => n.id === id ? { ...n, is_read: true } : n)
      );
      setUnreadCount(prev => Math.max(0, prev - 1));
    } catch (e) {}
  }, []);

  const markAllAsRead = useCallback(async () => {
    try {
      await api.patch("/notifications/read-all");
      setNotifications(prev => prev.map(n => ({ ...n, is_read: true })));
      setUnreadCount(0);
    } catch (e) {}
  }, []);

  const deleteNotification = useCallback(async (id) => {
    try {
      await api.delete(`/notifications/${id}`);
      setNotifications(prev => {
        const updated = prev.filter(n => n.id !== id);
        setUnreadCount(updated.filter(n => !n.is_read).length);
        return updated;
      });
    } catch (e) {}
  }, []);

  return (
    <NotificationContext.Provider value={{
      notifications,
      unreadCount,
      fetchNotifications,
      markAsRead,
      markAllAsRead,
      deleteNotification,
    }}>
      {children}
    </NotificationContext.Provider>
  );
}

export const useNotifications = () => useContext(NotificationContext);