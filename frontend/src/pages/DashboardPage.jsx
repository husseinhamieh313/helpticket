import React, { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Plus, Star } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import api from "../utils/api";
import { ago, isActive, plural, useMedia, useNow } from "../lib/format";
import { Count, Empty, Loading, Sla, Status } from "../components/ui";
import Desk, { Thing } from "../components/Desk";
import Flow from "../components/Flow";

// The seeded categories, so the desk can start rising before the first answer arrives.
const BASE = ["Hardware", "Software", "Network", "Email", "Access Request", "Other"];

export default function DashboardPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const now = useNow();
  const [tickets, setTickets] = useState(null);
  const [rating, setRating] = useState({ average: null, count: 0 });
  const [error, setError] = useState(false);

  useEffect(() => {
    api.get("/tickets").then((r) => setTickets(r.data.tickets || [])).catch(() => { setError(true); setTickets([]); });
    api.get("/tickets/ratings/summary").then((r) => setRating(r.data)).catch(() => {});
  }, []);

  // One column per category. Its height is its share of the busiest category's active tickets.
  const small = useMedia("(max-width: 720px)");
  const stations = useMemo(() => {
    const act = (tickets || []).filter(isActive);
    const names = [...new Set([...BASE, ...act.map((t) => t.category || "Other")])].slice(0, 8);
    const rows = names.map((name) => {
      const mine = act.filter((t) => (t.category || "Other") === name);
      return { name, n: mine.length, late: mine.filter((t) => t.is_breached).length };
    });
    const most = Math.max(1, ...rows.map((r) => r.n));
    return rows.map((r) => ({ ...r, height: +((r.n / most) * 2.4).toFixed(2) }));
  }, [tickets]);

  const canCreate = ["Employee", "Admin"].includes(user.role);
  const hour = new Date().getHours();
  const { active, late, due } = useMemo(() => {
    const act = (tickets || []).filter(isActive);
    return {
      active: act.length,
      late: act.filter((t) => t.is_breached).length,
      due: [...act].sort((a, b) => new Date(a.sla_deadline) - new Date(b.sla_deadline)).slice(0, 6),
    };
  }, [tickets]);

  const first = user.full_name?.split(" ")[0];
  const hello = `Good ${hour < 12 ? "morning" : hour < 18 ? "afternoon" : "evening"}, ${first}`;

  return (
    <div className="page">
      <Desk className="hero" top={small ? 150 : 122} stations={stations} to={(s) => `/tickets?category=${encodeURIComponent(s.name)}`}>
        <div className="hero-text">
          <div>
            <h1>{hello}</h1>
            {tickets && (
              <p>
                {active ? <>{plural(active, "active ticket")}. </> : "Nothing is waiting. "}
                {late > 0 && <Link to="/tickets?late=1">{late} {late === 1 ? "is" : "are"} late</Link>}
              </p>
            )}
          </div>
          {canCreate && <button type="button" className="btn primary big push" onClick={() => navigate("/tickets/new")}><Plus size={20} />New ticket</button>}
        </div>
      </Desk>
      {error && <div className="note bad" role="alert">Your tickets didn't load. Check the connection and refresh the page.</div>}

      {!tickets ? <section className="panel"><Loading rows={4} label="Loading your tickets" /></section> : (
        <>
          <section className="panel pad pulse" aria-label="Tickets by status">
            <div><Flow tickets={tickets} /></div>
            <div className="rate">
              <div className="figure sm row" style={{ gap: 8 }}>
                {rating.average != null ? <><Count value={rating.average} format={(n) => n.toFixed(1)} /><Star size={34} fill="var(--star)" stroke="var(--star)" /></> : "None"}
              </div>
              <p className="muted">{rating.count ? `from ${plural(rating.count, "rating")}` : "ratings so far"}</p>
            </div>
          </section>

          <div className="two">
            <section className="panel due" style={{ overflow: "hidden" }}>
              <header><h2>Due next</h2></header>
              <ul className="lines">
                {due.map((t) => (
                  <li key={t.id}>
                    <Link className="go" to={`/tickets/${t.id}`}>
                      <Thing category={t.category} />
                      <span style={{ minWidth: 0 }}>
                        <span className="clip title" style={{ display: "block" }}>{t.title}</span>
                        <span className="small muted">{t.assigned_to_name ? `With ${t.assigned_to_name}` : "Nobody assigned yet"}</span>
                      </span>
                      <Sla ticket={t} now={now} />
                    </Link>
                  </li>
                ))}
              </ul>
              {!due.length && <Empty thing="Other" title="Nothing is waiting">Every ticket is resolved or closed.</Empty>}
            </section>

            <section className="panel recent" style={{ overflow: "hidden" }}>
              <header><h2>Newest</h2><Link className="linkish push" to="/tickets">All tickets</Link></header>
              <ul className="lines">
                {tickets.slice(0, 6).map((t) => (
                  <li key={t.id}>
                    <Link className="go" to={`/tickets/${t.id}`}>
                      <Thing category={t.category} />
                      <span style={{ minWidth: 0 }}>
                        <span className="clip title" style={{ display: "block" }}>{t.title}</span>
                        <span className="small muted">{t.created_by_name}, {ago(t.created_at)}</span>
                      </span>
                      <span className="small"><Status value={t.status} /></span>
                    </Link>
                  </li>
                ))}
              </ul>
              {!tickets.length && <Empty thing="Email" title="No tickets yet">{canCreate && <Link className="linkish" to="/tickets/new">Send your first ticket</Link>}</Empty>}
            </section>
          </div>
        </>
      )}
    </div>
  );
}
