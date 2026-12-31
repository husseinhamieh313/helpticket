import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Star } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useFeedback } from "../context/FeedbackContext";
import api from "../utils/api";
import { ago, errorText, isActive, isStaffLead, plural, useNow } from "../lib/format";
import { Avatar, Count, Status, Thing } from "../components/ui";
import Solved from "../components/Solved";
import Stage from "../components/Stage";

const due = (t) => (t.sla_deadline ? new Date(t.sla_deadline).getTime() : Infinity);

export default function DashboardPage() {
  const { user } = useAuth();
  const { toast } = useFeedback();
  const now = useNow();
  const lead = isStaffLead(user.role);
  const [tickets, setTickets] = useState(null);
  const [statuses, setStatuses] = useState([]);
  const [agents, setAgents] = useState([]);
  const [rating, setRating] = useState({ average: null, count: 0 });
  const [error, setError] = useState(false);

  useEffect(() => {
    api.get("/tickets").then((r) => setTickets(r.data.tickets || [])).catch(() => { setError(true); setTickets([]); });
    api.get("/tickets/meta/all").then((r) => setStatuses(r.data.statuses || [])).catch(() => {});
    api.get("/tickets/ratings/summary").then((r) => setRating(r.data)).catch(() => {});
    if (lead) api.get("/tickets/workload/agents").then((r) => setAgents(r.data.workload || [])).catch(() => {});
  }, [lead]);

  const open = useMemo(() => (tickets || []).filter(isActive).sort((a, b) => (due(a) === due(b) ? 0 : due(a) - due(b))), [tickets]);
  const canCreate = ["Employee", "Admin"].includes(user.role);
  const team = agents.map((a) => ({ ...a, n: Number(a.active_count) || 0 })).sort((a, b) => b.n - a.n).slice(0, 5);

  const resolve = useCallback(async (t) => {
    const done = statuses.find((s) => s.name === "Resolved");
    if (!done) { toast("The ticket wasn't resolved. Refresh the page and try again.", true); return false; }
    try {
      await api.put(`/tickets/${t.id}`, { status_id: String(done.id) });
      toast(`${t.reference_no} resolved`);
      return true;
    } catch (e) { toast(errorText(e, "The ticket wasn't resolved."), true); return false; }
  }, [statuses, toast]);
  const gone = (id) => setTickets((p) => p.map((t) => (t.id === id ? { ...t, status: "Resolved", resolved_at: new Date().toISOString() } : t)));

  return (
    <div className="page">
      {tickets && !error ? <Stage tickets={open} now={now} staff={user.role !== "Employee"} canCreate={canCreate} onResolve={resolve} onGone={gone} /> : (
        <section className="stage" role={error ? "alert" : "status"}>{error ? <div className="words"><h1 className="shout wide">Your tickets didn't load</h1><p className="about">Check the connection and refresh the page.</p></div> : <span className="sr">Loading your tickets</span>}</section>
      )}

      {tickets?.length > 0 && (
        <div className="dash">
        <Solved tickets={tickets} />
        <section className="panel">
          <header><h2>Newest</h2><Link className="linkish push" to="/tickets">All tickets</Link></header>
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
        </div>
      )}

      {(team.length > 0 || rating.count > 0) && (
        <ul className="team">
          {team.map((a) => <li key={a.id} className="row"><Avatar name={a.full_name} /><div><strong>{a.full_name}</strong><p className="muted">{a.n ? plural(a.n, "active ticket") : "Free now"}</p></div></li>)}
          {rating.count > 0 && <li className="row"><span className="avatar star"><Star size={20} fill="currentColor" /></span><div><strong><Count value={rating.average} format={(n) => n.toFixed(1)} /> out of 5</strong><p className="muted">from {plural(rating.count, "rating")}</p></div></li>}
        </ul>
      )}
    </div>
  );
}
