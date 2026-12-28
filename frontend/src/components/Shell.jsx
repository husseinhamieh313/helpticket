import React, { Suspense, useEffect, useRef, useState } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import { AnimatePresence, motion } from "motion/react";
import {
  BarChart3, Bell, BookOpen, Clock3, History, LayoutDashboard, LogOut, Menu, Moon, Search, Sun, Ticket, Users,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useNotifications } from "../context/NotificationContext";
import { isStaffLead } from "../lib/format";
import { quick, spring } from "../lib/motion";
import { Avatar, Loading } from "./ui";
import AIChatWidget from "./AIChatWidget";
import CommandPalette from "./CommandPalette";
import NotificationCenter from "./NotificationCenter";

/** A pass with its two bites. */
export const Logo = ({ size = 32 }) => (
  <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
    <g transform="rotate(-10 16 16)">
      <path d="M5 6h13a3 3 0 0 0 6 0h3a3 3 0 0 1 3 3v14a3 3 0 0 1-3 3h-3a3 3 0 0 0-6 0H5a3 3 0 0 1-3-3V9a3 3 0 0 1 3-3z" fill="var(--k-printer)" />
      <path d="M6.8 16.2l3.6 3.6 6.4-7" stroke="var(--ink)" strokeWidth="2.8" fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </g>
  </svg>
);

export function navFor(role) {
  const lead = isStaffLead(role);
  return [
    { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
    { to: "/tickets", label: "Tickets", icon: Ticket },
    { to: "/kb", label: "Knowledge base", icon: BookOpen },
    { to: "/analytics", label: "Analytics", icon: BarChart3 },
    ...(role !== "Employee" ? [{ to: "/activity", label: "Work logs", icon: Clock3 }] : []),
    ...(lead ? [{ to: "/history", label: "History", icon: History }, { to: "/manager", label: "Team", icon: Users }] : []),
  ];
}

function useTheme() {
  const [theme, setTheme] = useState(document.documentElement.dataset.theme || "light");
  const toggle = () => {
    const next = theme === "dark" ? "light" : "dark";
    const apply = () => {
      document.documentElement.dataset.theme = next;
      try { localStorage.setItem("theme", next); } catch {}
    };
    // Cross-fade the whole page where the browser can; otherwise just switch.
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (document.startViewTransition && !still) document.startViewTransition(apply); else apply();
    setTheme(next);
  };
  return [theme, toggle];
}

export default function Shell() {
  const { user, logout } = useAuth();
  const { unreadCount } = useNotifications();
  const { pathname } = useLocation();
  const [theme, toggleTheme] = useTheme();
  const [menu, setMenu] = useState(false);
  const [bell, setBell] = useState(false);
  const [palette, setPalette] = useState(false);
  const [ring, setRing] = useState(0);
  const lastUnread = useRef(unreadCount);

  useEffect(() => { setMenu(false); setBell(false); window.scrollTo(0, 0); }, [pathname]);

  // The bell swings only when something new arrives.
  useEffect(() => {
    if (unreadCount > lastUnread.current) setRing((n) => n + 1);
    lastUnread.current = unreadCount;
  }, [unreadCount]);

  useEffect(() => {
    const onKey = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); setPalette((p) => !p); }
      if (e.key === "Escape") { setMenu(false); setBell(false); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const canCreate = ["Employee", "Admin"].includes(user.role);
  const nav = navFor(user.role);
  const bellIcon = <Bell key={ring} size={19} className={ring ? "bell-ring" : undefined} />;

  return (
    <div className="shell">
      <div className="mobile-bar">
        <button type="button" className="icon-btn" aria-label="Open menu" aria-expanded={menu} onClick={() => setMenu(true)}><Menu size={21} /></button>
        <Link to="/dashboard" className="brand"><Logo size={28} />HelpDesk</Link>
        <button type="button" className="icon-btn push" aria-label="Search" onClick={() => setPalette(true)}><Search size={19} /></button>
        <button type="button" className="icon-btn" data-bell aria-expanded={bell} aria-label={`Notifications, ${unreadCount} unread`} onClick={() => setBell((b) => !b)}>
          {bellIcon}{unreadCount > 0 && <span className="count" style={{ position: "absolute", top: 1, right: 0, height: 17, minWidth: 17, fontSize: 11, padding: "0 4px" }}>{unreadCount}</span>}
        </button>
      </div>

      {menu && <div className="scrim" onClick={() => setMenu(false)} />}
      <aside className={`side${menu ? " open" : ""}`}>
        <Link to="/dashboard" className="brand"><Logo />HelpDesk</Link>
        <button type="button" className="jump" onClick={() => { setMenu(false); setPalette(true); }}>
          <Search size={16} />Find a ticket<kbd className="push">Ctrl K</kbd>
        </button>
        <nav className="nav" aria-label="Main">
          {nav.map(({ to, label, icon: Icon }) => (
            <NavLink key={to} to={to}>
              {({ isActive }) => (
                <>
                  {isActive && <motion.span layoutId="nav-pill" className="pill" transition={spring} />}
                  <Icon size={18} /><span>{label}</span>
                </>
              )}
            </NavLink>
          ))}
          <button type="button" data-bell aria-expanded={bell} onClick={() => { setMenu(false); setBell((b) => !b); }}>
            {bellIcon}<span>Notifications</span>
            {unreadCount > 0 && <span className="count push">{unreadCount > 99 ? "99+" : unreadCount}</span>}
          </button>
        </nav>
        <div className="foot">
          <button type="button" className="btn quiet sm" style={{ justifyContent: "flex-start" }} onClick={toggleTheme}>
            {theme === "dark" ? <Sun size={17} /> : <Moon size={17} />}{theme === "dark" ? "Light theme" : "Dark theme"}
          </button>
          <div className="who">
            <Avatar name={user.full_name} />
            <div>
              <div className="clip" style={{ fontWeight: 640 }}>{user.full_name}</div>
              <div className="clip small muted">{user.role}</div>
            </div>
            <button type="button" className="icon-btn push" aria-label="Sign out" title="Sign out" onClick={logout}><LogOut size={18} /></button>
          </div>
        </div>
      </aside>

      <AnimatePresence>{bell && <NotificationCenter key="bell" onClose={() => setBell(false)} />}</AnimatePresence>

      <main className="main">
        <Suspense fallback={<Loading />}>
          <motion.div key={pathname} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={quick}>
            <Outlet />
          </motion.div>
        </Suspense>
      </main>

      <CommandPalette open={palette} onClose={() => setPalette(false)} nav={nav} canCreate={canCreate} />
      <AIChatWidget />
    </div>
  );
}
