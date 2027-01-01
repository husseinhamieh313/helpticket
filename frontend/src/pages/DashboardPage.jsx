import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Star } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useFeedback } from "../context/FeedbackContext";
import api from "../utils/api";
import { errorText, isActive, plural, useNow } from "../lib/format";
import { TimeBlock } from "../components/TicketRow";
import { Count } from "../components/ui";
import Solved from "../components/Solved";
import Stage from "../components/Stage";

const due = (t) => (t.sla_deadline ? new Date(t.sla_deadline).getTime() : Infinity);

export default function DashboardPage() {
  const { user } = useAuth();
  const { toast } = useFeedback();
  const now = useNow();
  const [tickets, setTickets] = useState(null);
  const [statuses, setStatuses] = useState([]);
  const [rating, setRating] = useState({ average: null, count: 0 });
  const [error, setError] = useState(false);

  useEffect(() => {
    api.get("/tickets").then((r) => setTickets(r.data.tickets || [])).catch(() => { setError(true); setTickets([]); });
    api.get("/tickets/meta/all").then((r) => setStatuses(r.data.statuses || [])).catch(() => {});
    api.get("/tickets/ratings/summary").then((r) => setRating(r.data)).catch(() => {});
  }, []);

  const open = useMemo(() => (tickets || []).filter(isActive).sort((a, b) => (due(a) === due(b) ? 0 : due(a) - due(b))), [tickets]);
  const canCreate = ["Employee", "Admin"].includes(user.role);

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
          <header><h2>Newest</h2><Link className="btn sm push" to="/tickets">All tickets<ArrowRight size={16} className="go-on" /></Link></header>
          <ul className="lines">
            {tickets.slice(0, 5).map((t) => (
              <li key={t.id}>
                <Link className="go newest" to={`/tickets/${t.id}`}>
                  <span style={{ minWidth: 0 }}>
                    <span className="clip title" style={{ display: "block" }}>{t.title}</span>
                    <span className="small muted">{t.created_by_name}, {t.assigned_to_name ? `with ${t.assigned_to_name}` : "with nobody yet"}</span>
                  </span>
                  <TimeBlock ticket={t} now={now} />
                </Link>
              </li>
            ))}
          </ul>
        </section>
        </div>
      )}

      {rating.count > 0 && <p className="muted rated"><Star size={18} fill="currentColor" /><span>People rate the help <b><Count value={rating.average} format={(n) => n.toFixed(1)} /> out of 5</b>, from {plural(rating.count, "rating")}</span></p>}
    </div>
  );
}
