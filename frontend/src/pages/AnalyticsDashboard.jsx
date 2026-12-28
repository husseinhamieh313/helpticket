import React, { useCallback, useEffect, useMemo, useState } from "react";
import { RefreshCw } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import api from "../utils/api";
import { errorText, isStaffLead, minutes, PRIORITIES } from "../lib/format";
import { Count, Head, Loading } from "../components/ui";
import Bars from "../components/Bars";
import Flow from "../components/Flow";
import { KIND_COLOR, kindOf } from "../lib/kinds";
import LineChart from "../components/LineChart";

const DAYS = 14;
const sameDay = (value, d) => value && new Date(value).toDateString() === d.toDateString();
const SERIES = [{ key: "New", color: "var(--s-open)" }, { key: "Resolved", color: "var(--s-resolved)" }];

export default function AnalyticsDashboard() {
  const { user } = useAuth();
  const lead = isStaffLead(user.role);
  const [tickets, setTickets] = useState(null);
  const [agents, setAgents] = useState([]);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    try {
      const [t, w] = await Promise.all([api.get("/tickets"), lead ? api.get("/tickets/workload/agents") : { data: { workload: [] } }]);
      setTickets(t.data.tickets || []);
      setAgents(w.data.workload || []);
      setError("");
    } catch (e) { setError(errorText(e, "Reports didn't load. Try again.")); }
  }, [lead]);
  useEffect(() => { load(); }, [load]);

  const r = useMemo(() => {
    if (!tickets) return null;
    const count = (f) => tickets.filter(f).length;
    const done = count((t) => ["Resolved", "Closed"].includes(t.status));
    const days = Array.from({ length: DAYS }, (_, i) => {
      const d = new Date();
      d.setDate(d.getDate() - (DAYS - 1 - i));
      return { label: d.toLocaleDateString(undefined, { day: "numeric", month: "short" }), New: count((t) => sameDay(t.created_at, d)), Resolved: count((t) => sameDay(t.resolved_at, d)) };
    });
    const byCategory = Object.entries(tickets.reduce((acc, t) => ({ ...acc, [t.category]: (acc[t.category] || 0) + 1 }), {}))
      .map(([name, value]) => ({ name, value, color: KIND_COLOR[kindOf(name)] })).sort((a, b) => b.value - a.value);
    const fixTime = PRIORITIES.map((name) => {
      const times = tickets.filter((t) => t.priority === name && t.resolved_at).map((t) => (new Date(t.resolved_at) - new Date(t.created_at)) / 60000);
      return { name, value: times.length ? times.reduce((a, b) => a + b, 0) / times.length : null };
    }).filter((d) => d.value != null);
    return {
      done: tickets.length ? Math.round((done / tickets.length) * 100) : 0,
      unassigned: count((t) => !t.assigned_to_id), late: count((t) => t.is_breached), days, byCategory, fixTime,
      byPriority: PRIORITIES.map((name) => ({ name, value: count((t) => t.priority === name) })),
    };
  }, [tickets]);

  return (
    <div className="page">
      <Head title="Analytics" actions={<button type="button" className="btn" onClick={load}><RefreshCw size={16} />Refresh</button>}>How tickets come in, and how fast they get fixed.</Head>
      {error && <div className="note bad" role="alert">{error}</div>}
      {!r && !error && <section className="panel"><Loading rows={7} /></section>}
      {r && (
        <>
          <section className="panel stats">
            <div><div className="figure"><Count value={r.done} format={(n) => `${Math.round(n)}%`} /></div><p className="muted">of tickets fixed</p></div>
            <div><div className="figure sm"><Count value={tickets.length} /></div><p className="muted">tickets in total</p></div>
            <div><div className="figure sm"><Count value={r.late} /></div><p className="muted">past the deadline</p></div>
            {user.role !== "IT Support Agent" && <div><div className="figure sm"><Count value={r.unassigned} /></div><p className="muted">without an agent</p></div>}
          </section>
          <section className="panel pad"><h2 style={{ marginBottom: 16 }}>Where tickets are now</h2><Flow tickets={tickets} /></section>
          <section className="panel pad"><h2 style={{ marginBottom: 12 }}>New and resolved, last {DAYS} days</h2><LineChart data={r.days} series={SERIES} label={`New and resolved tickets per day over the last ${DAYS} days`} /></section>
          <div className="two">
            <section className="panel pad"><h2 style={{ marginBottom: 16 }}>By category</h2>{r.byCategory.length ? <Bars data={r.byCategory} /> : <p className="muted">No tickets yet.</p>}</section>
            <section className="panel pad"><h2 style={{ marginBottom: 16 }}>By priority</h2><Bars data={r.byPriority} /></section>
            {r.fixTime.length > 0 && <section className="panel pad"><h2 style={{ marginBottom: 16 }}>Average time to fix</h2><Bars data={r.fixTime} format={minutes} /></section>}
            {lead && agents.length > 0 && <section className="panel pad"><h2 style={{ marginBottom: 16 }}>Active tickets per agent</h2><Bars data={agents.map((a) => ({ name: a.full_name, value: Number(a.active_count) || 0 })).sort((a, b) => b.value - a.value)} /></section>}
          </div>
        </>
      )}
    </div>
  );
}
