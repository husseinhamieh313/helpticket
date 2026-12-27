import React, { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { History, RefreshCw, Search } from "lucide-react";
import api from "../utils/api";
import { errorText, plural, stamp } from "../lib/format";
import { actionOf, Change } from "../lib/history";
import { Count, Empty, Head, Loading } from "../components/ui";

export default function TicketHistoryPage() {
  const [history, setHistory] = useState(null);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [action, setAction] = useState("");

  const load = useCallback(() => api.get("/tickets/history/all?limit=200")
    .then((r) => { setHistory(r.data.history || []); setError(""); })
    .catch((e) => { setError(errorText(e, "History didn't load. Try again.")); setHistory((h) => h || []); }), []);
  useEffect(() => { load(); }, [load]);

  const all = history || [];
  const q = search.toLowerCase();
  const shown = all.filter((h) => (!action || h.action === action) &&
    (!q || [h.reference_no, h.ticket_title, h.actor_name, h.old_value, h.new_value, actionOf(h.action).label].some((v) => v?.toLowerCase().includes(q))));
  const today = new Date().toDateString();
  const stats = [
    ["Events", all.length],
    ["Today", all.filter((h) => new Date(h.created_at).toDateString() === today).length],
    ["Assignments", all.filter((h) => h.action === "ASSIGNED").length],
    ["Resolved", all.filter((h) => h.action === "STATUS_CHANGED" && h.new_value === "Resolved").length],
  ];

  return (
    <div className="page">
      <Head title="History" actions={<button type="button" className="btn" onClick={load}><RefreshCw size={16} />Refresh</button>}>The last 200 changes across every ticket.</Head>
      {error && <div className="note bad" role="alert">{error}</div>}
      <section className="panel stats">{stats.map(([label, n]) => <div key={label}><div className="figure sm"><Count value={n} /></div><p className="muted">{label}</p></div>)}</section>
      <div className="filters">
        <div className="with-icon"><Search size={17} /><input className="input" type="search" aria-label="Search history" placeholder="Search by ticket, person or value" value={search} onChange={(e) => setSearch(e.target.value)} /></div>
        <select className="input" aria-label="Kind of change" value={action} onChange={(e) => setAction(e.target.value)}>
          <option value="">Any change</option>
          {[...new Set(all.map((h) => h.action))].map((a) => <option key={a} value={a}>{actionOf(a).label}</option>)}
        </select>
        <span className="muted small">{plural(shown.length, "event")}</span>
      </div>
      <section className="panel pad">
        {!history ? <Loading /> : !shown.length ? <Empty icon={History} title="No changes match">Try a different search.</Empty> : (
          <ol className="trail">
            {shown.map((h) => {
              const { icon: Icon, verb } = actionOf(h.action);
              return (
                <li key={h.id}>
                  <span className="dot"><Icon size={14} /></span>
                  <div style={{ minWidth: 0 }}>
                    <div className="row wrap" style={{ gap: "0 10px" }}>
                      <span><strong>{h.actor_name}</strong> {verb}</span>
                      <span className="small muted push">{stamp(h.created_at)}</span>
                    </div>
                    <Link to={`/tickets/${h.ticket_id}`} className="linkish small">{h.reference_no} {h.ticket_title}</Link>
                    <Change h={h} />
                  </div>
                </li>
              );
            })}
          </ol>
        )}
      </section>
    </div>
  );
}
