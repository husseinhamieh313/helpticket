import React, { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { motion } from "motion/react";
import { PartyPopper, Star } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import api from "../utils/api";
import { ago, isActive, isStaffLead, plural, useNow } from "../lib/format";
import { EASE } from "../lib/motion";
import { Avatar, Count, Empty, Loading, Sla, Status, Thing } from "../components/ui";
import { Hero } from "../components/Sky";
import Solved from "../components/Solved";

const HOUR = 3600000;
const SOON = 6; // hours
const ROWS = 8;

export default function DashboardPage() {
  const { user } = useAuth();
  const now = useNow();
  const lead = isStaffLead(user.role);
  const [tickets, setTickets] = useState(null);
  const [agents, setAgents] = useState([]);
  const [rating, setRating] = useState({ average: null, count: 0 });
  const [error, setError] = useState(false);

  useEffect(() => {
    api.get("/tickets").then((r) => setTickets(r.data.tickets || [])).catch(() => { setError(true); setTickets([]); });
    api.get("/tickets/ratings/summary").then((r) => setRating(r.data)).catch(() => {});
    if (lead) api.get("/tickets/workload/agents").then((r) => setAgents(r.data.workload || [])).catch(() => {});
  }, [lead]);

  const { open, late, soon } = useMemo(() => {
    const act = (tickets || []).filter(isActive)
      .map((t) => ({ ...t, hours: t.sla_deadline ? (new Date(t.sla_deadline) - now) / HOUR : Infinity }))
      .sort((a, b) => a.hours - b.hours);
    return { open: act, late: act.filter((t) => t.hours <= 0).length, soon: act.filter((t) => t.hours > 0 && t.hours <= SOON).length };
  }, [tickets, now]);

  const agent = user.role === "IT Support Agent"; // every ticket an agent sees already has an agent: them
  const third = agent ? soon : open.filter((t) => !t.assigned_to_id).length;
  const canCreate = ["Employee", "Admin"].includes(user.role);
  const hour = new Date(now).getHours();
  const team = agents.map((a) => ({ ...a, n: Number(a.active_count) || 0 })).sort((a, b) => b.n - a.n).slice(0, 5);

  return (
    <div className="page">
      <Hero big>
        <div>
          <h1>Good {hour < 12 ? "morning" : hour < 18 ? "afternoon" : "evening"}, {user.full_name?.split(" ")[0]}</h1>
          <p className="sum">
            {!tickets ? "\u00a0" : error ? "Your tickets didn't load." : open.length ? (
              <><Link to="/tickets">{plural(open.length, "active ticket")}</Link>{late > 0 && <>, <Link to="/tickets?late=1">{late} late</Link></>}{third > 0 && `, ${third} ${agent ? "due soon" : "without an agent"}`}</>
            ) : "Nothing is waiting"}
          </p>
        </div>
      </Hero>
      {error && <div className="note bad" role="alert">Your tickets didn't load. Check the connection and refresh the page.</div>}

      <div className="dash">
        {tickets ? <Solved tickets={tickets} /> : <section className="panel solved"><Loading rows={7} label="Loading your tickets" /></section>}
        <section className="panel pad due">
          <header className="row"><h2>Due next</h2><Link className="linkish push" to="/tickets">See all tickets</Link></header>
          {!tickets ? <Loading rows={8} /> : open.length ? (
            <ul>
              {open.slice(0, ROWS).map((t, i) => (
                <motion.li key={t.id} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, ease: EASE, delay: 0.3 + i * 0.06 }}>
                  <Link to={`/tickets/${t.id}`}><Thing category={t.category} /><span className="clip">{t.title}</span><Sla ticket={t} now={now} /></Link>
                </motion.li>
              ))}
            </ul>
          ) : !error && <Empty icon={PartyPopper} title="All clear">{canCreate ? <Link className="linkish" to="/tickets/new">Send a ticket</Link> : "New tickets show up here once they are assigned."}</Empty>}
        </section>
      </div>

      {(team.length > 0 || rating.count > 0) && (
        <ul className="team">
          {team.map((a) => <li key={a.id} className="row"><Avatar name={a.full_name} /><div><strong>{a.full_name}</strong><p className="muted">{a.n ? plural(a.n, "active ticket") : "Free now"}</p></div></li>)}
          {rating.count > 0 && <li className="row"><span className="avatar star"><Star size={20} fill="currentColor" /></span><div><strong><Count value={rating.average} format={(n) => n.toFixed(1)} /> out of 5</strong><p className="muted">from {plural(rating.count, "rating")}</p></div></li>}
        </ul>
      )}

      {tickets?.length > 0 && (
        <section className="panel">
          <header><h2>Newest</h2></header>
          <ul className="lines">
            {tickets.slice(0, 5).map((t) => (
              <li key={t.id}>
                <Link className="go newest" to={`/tickets/${t.id}`}>
                  <Thing category={t.category} />
                  <span style={{ minWidth: 0 }}>
                    <span className="clip title" style={{ display: "block" }}>{t.title}</span>
                    <span className="small muted">{t.created_by_name}, {ago(t.created_at)}</span>
                  </span>
                  <Status value={t.status} />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
