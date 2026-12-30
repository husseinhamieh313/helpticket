import React, { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Clock3, RefreshCw, Search } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import api from "../utils/api";
import { errorText, isStaffLead, minutes, stamp } from "../lib/format";
import { totalMinutes } from "../lib/history";
import { Avatar, Count, Empty, Head, Loading } from "../components/ui";
import Bars from "../components/Bars";

export default function ActivityLogsPage() {
  const { user } = useAuth();
  const [logs, setLogs] = useState(null);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");

  const load = useCallback(() => api.get("/tickets/worklogs/all")
    .then((r) => { setLogs(r.data.logs || []); setError(""); })
    .catch((e) => { setError(errorText(e, "Work logs didn't load. Try again.")); setLogs((l) => l || []); }), []);
  useEffect(() => { load(); }, [load]);

  const q = search.toLowerCase();
  const shown = (logs || []).filter((l) => [l.description, l.user_name, l.ticket_title, l.reference_no].some((v) => v?.toLowerCase().includes(q)));
  const total = totalMinutes(shown);
  const people = Object.entries(shown.reduce((acc, l) => ({ ...acc, [l.user_name]: (acc[l.user_name] || 0) + (Number(l.minutes) || 0) }), {}))
    .map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value);

  return (
    <div className="page">
      <Head title="Work logs" actions={<button type="button" className="btn" onClick={load}><RefreshCw size={16} />Refresh</button>}>
        {isStaffLead(user.role) ? "Time logged on every ticket." : "Time you logged on your tickets."}
      </Head>
      {error && <div className="note bad" role="alert">{error}</div>}
      <section className="panel stats">
        <div><div className="figure sm"><Count value={total} format={minutes} /></div><p className="muted">Total time</p></div>
        <div><div className="figure sm"><Count value={shown.length} /></div><p className="muted">Sessions</p></div>
        <div><div className="figure sm"><Count value={shown.length ? total / shown.length : 0} format={minutes} /></div><p className="muted">Average session</p></div>
      </section>
      <div className={people.length > 1 ? "two wide-left" : "stack"}>
        <section className="panel">
          <div style={{ padding: "20px 24px" }}>
            <div className="with-icon"><Search size={17} /><input className="input" type="search" aria-label="Search work logs" placeholder="Search by work, person or ticket" value={search} onChange={(e) => setSearch(e.target.value)} /></div>
          </div>
          {!logs ? <Loading /> : !shown.length ? <Empty icon={Clock3} title={search ? "No work logs match" : "No time logged yet"}>{search ? "Try a different search." : "Open a ticket and use its Work logs tab."}</Empty> : (
            <ul className="lines">
              {shown.map((l) => (
                <li key={l.id} className="msg-item">
                  <Avatar name={l.user_name} />
                  <div style={{ minWidth: 0 }}>
                    <div className="row wrap" style={{ gap: "0 10px" }}><strong>{minutes(l.minutes)}</strong><span className="muted">{l.user_name}</span><span className="small muted push">{stamp(l.logged_at)}</span></div>
                    <p>{l.description}</p>
                    <Link to={`/tickets/${l.ticket_id}`} className="linkish small">{l.reference_no} {l.ticket_title}</Link>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
        {people.length > 1 && <section className="panel pad"><h2 style={{ marginBottom: 16 }}>Time by person</h2><Bars data={people} format={minutes} /></section>}
      </div>
    </div>
  );
}
