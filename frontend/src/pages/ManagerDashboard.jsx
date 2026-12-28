import React, { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { AnimatePresence, motion } from "motion/react";
import { Users } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useFeedback } from "../context/FeedbackContext";
import api from "../utils/api";
import { ago, errorText, plural } from "../lib/format";
import { quick } from "../lib/motion";
import { Avatar, Empty, Head, Loading, Priority, Segmented } from "../components/ui";
import { Thing } from "../components/Desk";
import ManageUsersPanel from "../components/ManageUsersPanel";

const loadOf = (n) => (n === 0 ? ["Free", ""] : n <= 3 ? ["Has room", ""] : n <= 6 ? ["Busy", "busy"] : ["Overloaded", "full"]);

export default function ManagerDashboard() {
  const { user } = useAuth();
  const { toast } = useFeedback();
  const [tab, setTab] = useState("workload");
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [picks, setPicks] = useState({});
  const [busy, setBusy] = useState(null);

  const load = useCallback(async () => {
    try {
      const res = await api.get("/tickets/workload/agents");
      setData(res.data);
      setError("");
    } catch (e) { setError(errorText(e, "Team data didn't load. Refresh the page.")); }
  }, []);
  useEffect(() => { if (tab === "workload") load(); }, [tab, load]);

  const pick = (id, patch) => setPicks((p) => ({ ...p, [id]: { ...p[id], ...patch } }));
  const assign = async (ticket) => {
    const { agent, note } = picks[ticket.id] || {};
    setBusy(ticket.id);
    try {
      await api.put(`/tickets/${ticket.id}`, { assigned_to: agent, note: note || "" });
      toast(`${ticket.reference_no} assigned`);
      await load();
    } catch (e) { toast(errorText(e, "The ticket wasn't assigned."), true); }
    finally { setBusy(null); }
  };

  const agents = data?.workload || [];
  const waiting = data?.unassigned || [];
  const most = Math.max(1, ...agents.map((a) => Number(a.active_count) || 0));

  return (
    <div className="page">
      <Head title={tab === "users" ? "People" : "Team"} actions={user.role === "Admin" && (
        <Segmented label="Section" value={tab} onChange={setTab} options={[{ key: "workload", label: "Workload" }, { key: "users", label: "People" }]} />
      )}>{tab === "users" ? "Add people, freeze accounts, or remove them." : "See who has room, and hand out new tickets."}</Head>

      {tab === "users" && user.role === "Admin" ? <ManageUsersPanel currentUserId={user.id} /> : (
        <>
          {error && <div className="note bad" role="alert">{error}</div>}
          {!data && !error && <section className="panel"><Loading /></section>}
          {data && (
            <div className="two">
              <section className="panel">
                <header><h2>Waiting for an agent</h2><span className="muted push">{plural(waiting.length, "ticket")}</span></header>
                <div className="lines">
                  <AnimatePresence initial={false} mode="popLayout">
                    {waiting.map((t) => {
                      const p = picks[t.id] || {};
                      return (
                        <motion.div key={t.id} layout="position" transition={quick} exit={{ opacity: 0, x: -40, transition: { duration: 0.18 } }} className="stack" style={{ gap: 10 }}>
                          <div className="row" style={{ alignItems: "start" }}>
                            <Thing category={t.category} />
                            <div style={{ minWidth: 0 }}>
                              <Link to={`/tickets/${t.id}`} className="title">{t.title}</Link>
                              <div className="small muted">{t.category}, from {t.created_by_name}, {ago(t.created_at)}</div>
                            </div>
                            <span className="push"><Priority value={t.priority} /></span>
                          </div>
                          <div className="row wrap">
                            <select className="input" style={{ flex: "1 1 170px", width: "auto" }} aria-label={`Agent for ${t.reference_no}`} value={p.agent || ""} onChange={(e) => pick(t.id, { agent: e.target.value })}>
                              <option value="">Choose an agent</option>
                              {agents.map((a) => <option key={a.id} value={a.id}>{a.full_name} ({Number(a.active_count) || 0} active)</option>)}
                            </select>
                            {p.agent && <input className="input" style={{ flex: "1 1 170px", width: "auto" }} aria-label="Note" placeholder="Note (optional)" value={p.note || ""} onChange={(e) => pick(t.id, { note: e.target.value })} />}
                            <button type="button" className="btn primary" disabled={!p.agent || busy === t.id} onClick={() => assign(t)}>{busy === t.id ? "Assigning" : "Assign"}</button>
                          </div>
                        </motion.div>
                      );
                    })}
                  </AnimatePresence>
                </div>
                {!waiting.length && <Empty thing="Other" title="Every ticket has an agent">New tickets show up here first.</Empty>}
              </section>

              <section className="panel">
                <header><h2>Agents</h2></header>
                <ul className="lines">
                  {agents.map((a) => {
                    const n = Number(a.active_count) || 0;
                    const [word, tone] = loadOf(n);
                    return (
                      <li key={a.id} className="stack" style={{ gap: 9 }}>
                        <div className="row">
                          <Avatar name={a.full_name} />
                          <div style={{ minWidth: 0 }}><div className="title clip">{a.full_name}</div><div className="small muted">{Number(a.resolved_count) || 0} resolved</div></div>
                          <div className="push" style={{ textAlign: "right" }}><strong className="num">{n} active</strong><div className="small muted">{word}</div></div>
                        </div>
                        <div className="load"><i className={tone} style={{ transform: `scaleX(${n / most})` }} /></div>
                      </li>
                    );
                  })}
                </ul>
                {!agents.length && <Empty icon={Users} title="No agents yet">Add someone with the IT Support Agent role.</Empty>}
              </section>
            </div>
          )}
        </>
      )}
    </div>
  );
}
