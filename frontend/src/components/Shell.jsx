import React, { Suspense, useEffect, useRef, useState } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import { AnimatePresence, motion } from "motion/react";
import {
  BarChart3, Bell, BookOpen, Clock3, History, LayoutDashboard, LogOut, Menu, Moon, Plus, Search, Sun, Ticket, Users,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useNotifications } from "../context/NotificationContext";
import { isStaffLead } from "../lib/format";
import { quick, spring } from "../lib/motion";
import { Avatar, Loading } from "./ui";
import AIChatWidget from "./AIChatWidget";
import CommandPalette from "./CommandPalette";
import NotificationCenter from "./NotificationCenter";

/** The dial, with its hand on the next ticket. */
export const Logo = ({ size = 28 }) => (
  <svg width={size} height={size} viewBox="0 0 32 32" fill="none" aria-hidden="true">
    <circle cx="16" cy="16" r="13" stroke="currentColor" strokeWidth="2.6" />
    <path d="M16 16V7.5" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" />
    <path d="M16 16l6.2 3.6" stroke="var(--signal)" strokeWidth="2.6" strokeLinecap="round" />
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
  const [theme, setTheme] = useState(document.documentElement.dataset.theme || "dark");
  const toggle = () => {
    const next = theme === "dark" ? "light" : "dark";
    const apply = () => {
      document.documentElement.dataset.theme = next;
      try { localStorage.setItem("look", next); } catch {}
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

  const themeLabel = theme === "dark" ? "Light theme" : "Dark theme";
  const ThemeIcon = theme === "dark" ? Sun : Moon;

  return (
    <div className="shell">
      <header className="top">
        <button type="button" className="icon-btn burger" aria-label="Open menu" aria-expanded={menu} onClick={() => setMenu(true)}><Menu size={21} /></button>
        <Link to="/dashboard" className="brand"><Logo />HelpDesk</Link>
        <nav className="nav" aria-label="Main">
          {nav.map(({ to, label }) => (
            <NavLink key={to} to={to}>
              {({ isActive }) => <>{label}{isActive && <motion.span layoutId="nav-ink" className="ink" transition={spring} />}</>}
            </NavLink>
          ))}
        </nav>
        <div className="tools">
          <button type="button" className="icon-btn" aria-label="Find a ticket" title="Find a ticket (Ctrl K)" onClick={() => setPalette(true)}><Search size={19} /></button>
          <button type="button" className="icon-btn" data-bell aria-expanded={bell} aria-label={`Notifications, ${unreadCount} unread`} title="Notifications" onClick={() => setBell((b) => !b)}>
            <Bell key={ring} size={19} className={ring ? "bell-ring" : undefined} />
            {unreadCount > 0 && <span className="count">{unreadCount > 99 ? "99+" : unreadCount}</span>}
          </button>
          <button type="button" className="icon-btn wide" aria-label={themeLabel} title={themeLabel} onClick={toggleTheme}><ThemeIcon size={19} /></button>
          <span className="who wide" title={`${user.full_name}, ${user.role}`}><Avatar name={user.full_name} /></span>
          <button type="button" className="icon-btn wide" aria-label="Sign out" title="Sign out" onClick={logout}><LogOut size={18} /></button>
          {canCreate && <Link className="btn primary new" to="/tickets/new" aria-label="New ticket"><Plus size={18} /><span>New ticket</span></Link>}
        </div>
      </header>

      {/* The same links as a drawer, where the bar has no room for them */}
      {menu && <div className="scrim" onClick={() => setMenu(false)} />}
      <aside className={`side${menu ? " open" : ""}`}>
        <Link to="/dashboard" className="brand"><Logo />HelpDesk</Link>
        <nav aria-label="Menu">
          {nav.map(({ to, label, icon: Icon }) => <NavLink key={to} to={to}><Icon size={18} />{label}</NavLink>)}
        </nav>
        <div className="foot">
          <button type="button" className="btn quiet sm" onClick={toggleTheme}><ThemeIcon size={17} />{themeLabel}</button>
          <div className="who">
            <Avatar name={user.full_name} />
            <div>
              <div className="clip" style={{ fontWeight: 600 }}>{user.full_name}</div>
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
