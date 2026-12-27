import React, { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { CircleCheckBig, Plus, Star, Ticket as TicketIcon } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import api from "../utils/api";
import { ago, isActive, plural, useNow } from "../lib/format";
import { Count, Empty, Head, Loading, Sla, Status } from "../components/ui";
import Flow from "../components/Flow";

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

  return (
    <div className="page">
      <Head title={`Good ${hour < 12 ? "morning" : hour < 18 ? "afternoon" : "evening"}, ${user.full_name?.split(" ")[0]}`}
        actions={canCreate && <button type="button" className="btn primary" onClick={() => navigate("/tickets/new")}><Plus size={18} />New ticket</button>}>
        {new Date().toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" })}
      </Head>
      {error && <div className="note bad" role="alert">Your tickets didn't load. Check the connection and refresh the page.</div>}

      {!tickets ? <section className="panel"><Loading rows={4} label="Loading your tickets" /></section> : (
        <>
          <section className="panel flow-top" aria-label="Ticket summary">
            <div>
              <div className="row" style={{ alignItems: "baseline", marginBottom: 18 }}>
                <span className="figure"><Count value={active} /></span>
                <span className="muted">active out of {plural(tickets.length, "ticket")}</span>
              </div>
              <Flow tickets={tickets} />
            </div>
            <div>
              <div className="figure sm" style={late ? { color: "var(--danger)" } : undefined}><Count value={late} /></div>
              <p className="muted" style={{ margin: "8px 0 12px" }}>past the deadline</p>
              {late > 0 && <Link className="linkish small" to="/tickets?late=1">See late tickets</Link>}
            </div>
            <div>
              <div className="figure sm row" style={{ gap: 7 }}>
                {rating.average != null ? <><Count value={rating.average} format={(n) => n.toFixed(1)} /><Star size={22} fill="var(--paper)" stroke="var(--paper)" /></> : "None"}
              </div>
              <p className="muted" style={{ marginTop: 8 }}>{rating.count ? `average of ${plural(rating.count, "rating")}` : "ratings so far"}</p>
            </div>
          </section>

          <div className="two">
            <section className="panel due" style={{ overflow: "hidden" }}>
              <header><h2>Due next</h2></header>
              <ul className="lines">
                {due.map((t) => (
                  <li key={t.id}>
                    <Link className="go" to={`/tickets/${t.id}`}>
                      <span style={{ minWidth: 0 }}>
                        <span className="clip title" style={{ display: "block" }}>{t.title}</span>
                        <span className="small muted">{t.assigned_to_name ? `With ${t.assigned_to_name}` : "Nobody assigned yet"}</span>
                      </span>
                      <Sla ticket={t} now={now} />
                    </Link>
                  </li>
                ))}
              </ul>
              {!due.length && <Empty icon={CircleCheckBig} title="Nothing is waiting">Every ticket is resolved or closed.</Empty>}
            </section>

            <section className="panel recent" style={{ overflow: "hidden" }}>
              <header><h2>Newest</h2><Link className="linkish push" to="/tickets">All tickets</Link></header>
              <ul className="lines">
                {tickets.slice(0, 6).map((t) => (
                  <li key={t.id}>
                    <Link className="go" to={`/tickets/${t.id}`}>
                      <span style={{ minWidth: 0 }}>
                        <span className="clip title" style={{ display: "block" }}>{t.title}</span>
                        <span className="small muted">{t.created_by_name}, {ago(t.created_at)}</span>
                      </span>
                      <span className="small"><Status value={t.status} /></span>
                    </Link>
                  </li>
                ))}
              </ul>
              {!tickets.length && <Empty icon={TicketIcon} title="No tickets yet">{canCreate && <Link className="linkish" to="/tickets/new">Send your first ticket</Link>}</Empty>}
            </section>
          </div>
        </>
      )}
    </div>
  );
}
