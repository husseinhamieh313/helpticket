import React, { useCallback, useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { AnimatePresence, motion } from "motion/react";
import { AlarmClock, Columns3, CircleCheck, Inbox, List, Search, SearchX, UserCheck, X } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useFeedback } from "../context/FeedbackContext";
import api from "../utils/api";
import { errorText, isStaffLead, plural, useDebounced, useNow } from "../lib/format";
import { quick } from "../lib/motion";
import { Empty, Head, Loading, Segmented } from "../components/ui";
import { OwnerPicker } from "../components/People";
import TicketRow from "../components/TicketRow";
import TicketBoard from "../components/TicketBoard";

const NO_META = { categories: [], priorities: [], statuses: [], agents: [] };

export default function TicketListPage() {
  const { user } = useAuth();
  const { toast, confirm } = useFeedback();
  const now = useNow();
  const [params, setParams] = useSearchParams();

  const [tickets, setTickets] = useState([]);
  const [first, setFirst] = useState(true);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState(params.get("search") || "");
  const [meta, setMeta] = useState(NO_META);
  const [selected, setSelected] = useState(new Set());
  const [agent, setAgent] = useState("");
  const [running, setRunning] = useState(false);
  const [result, setResult] = useState(null);
  const request = useRef(0);

  // Filters live in the address, so a filtered list can be shared or reopened.
  const [status, priority, category] = ["status", "priority", "category"].map((k) => params.get(k) || "");
  const lateOnly = params.get("late") === "1";
  const board = params.get("view") === "board";
  const setParam = useCallback((key, value) => {
    setParams((prev) => {
      const next = new URLSearchParams(prev);
      if (value) next.set(key, value); else next.delete(key);
      return next;
    }, { replace: true });
  }, [setParams]);

  const role = user.role;
  const canCreate = ["Employee", "Admin"].includes(role);
  const staff = role !== "Employee";
  const lead = isStaffLead(role);
  const canDelete = (t) => role === "Admin" || (role === "Employee" && t.created_by_id === user.id && t.status === "Open" && !t.assigned_to_id);

  const query = useDebounced(search.trim());
  const load = useCallback(async () => {
    const id = ++request.current;
    setLoading(true);
    try {
      const q = new URLSearchParams(Object.entries({ search: query, status, priority, category }).filter(([, v]) => v));
      const res = await api.get(`/tickets?${q}`);
      if (id !== request.current) return; // a newer search has started
      setTickets(res.data.tickets);
      setError("");
    } catch (e) {
      if (id === request.current) setError(errorText(e, "Tickets didn't load. Check the connection and try again."));
    } finally {
      if (id === request.current) { setLoading(false); setFirst(false); }
    }
  }, [query, status, priority, category]);

  useEffect(() => { load(); setSelected(new Set()); }, [load]);
  const loadMeta = useCallback(() => { api.get("/tickets/meta/all").then((r) => setMeta(r.data)).catch(() => {}); }, []);
  useEffect(loadMeta, [loadMeta]);

  const remove = async (t) => {
    if (!(await confirm({ title: `Delete ${t.reference_no}?`, body: `"${t.title}" and its comments will be gone for good.`, action: "Delete ticket" }))) return;
    try {
      await api.delete(`/tickets/${t.id}`);
      setTickets((p) => p.filter((x) => x.id !== t.id));
      setSelected((p) => { const n = new Set(p); n.delete(t.id); return n; });
      toast("Ticket deleted");
    } catch (e) { toast(errorText(e, "The ticket wasn't deleted."), true); }
  };

  const move = async (ticket, next) => {
    const before = ticket.status;
    const set = (name) => setTickets((p) => p.map((t) => (t.id === ticket.id ? { ...t, status: name } : t)));
    set(next.name);
    try {
      await api.put(`/tickets/${ticket.id}`, { status_id: next.id });
      toast(`${ticket.reference_no} moved to ${next.name}`);
      load();
    } catch (e) {
      set(before);
      toast(errorText(e, "The ticket wasn't moved."), true);
    }
  };

  const assign = async (ticket, person) => {
    const set = (who) => setTickets((p) => p.map((t) => (t.id === ticket.id ? { ...t, ...who } : t)));
    set({ assigned_to_id: person.id, assigned_to_name: person.full_name });
    try {
      await api.put(`/tickets/${ticket.id}`, { assigned_to: person.id });
      toast(`${person.full_name} has ${ticket.reference_no} now`);
      load();
      loadMeta();
    } catch (e) {
      set({ assigned_to_id: ticket.assigned_to_id, assigned_to_name: ticket.assigned_to_name });
      toast(errorText(e, "The ticket wasn't handed over."), true);
    }
  };

  const bulk = async (action) => {
    setRunning(true);
    try {
      const { data } = await api.post("/tickets/bulk", { ticket_ids: [...selected], action, assigned_to: action === "assign" ? agent : undefined });
      if (data.failed > 0) setResult({ ...data, refs: Object.fromEntries(tickets.map((t) => [t.id, t.reference_no])) });
      if (data.succeeded > 0) toast(`${plural(data.succeeded, "ticket")} ${action === "assign" ? "assigned" : "resolved"}`);
      setSelected(new Set());
      setAgent("");
      await load();
      loadMeta();
    } catch (e) {
      toast(errorText(e, "Nothing was changed."), true);
    } finally {
      setRunning(false);
    }
  };

  const toggle = (id) => setSelected((p) => { const n = new Set(p); if (!n.delete(id)) n.add(id); return n; });
  const late = tickets.filter((t) => t.is_breached).length;
  const shown = lateOnly ? tickets.filter((t) => t.is_breached) : tickets;
  const all = shown.length > 0 && shown.every((t) => selected.has(t.id));
  const filtered = search || status || priority || category || lateOnly;
  const clear = () => { setSearch(""); setParams(board ? { view: "board" } : {}, { replace: true }); };

  return (
    <div className="page">
      <Head tone={lateOnly ? "late" : "ink"} title={role === "Employee" ? "My tickets" : role === "IT Support Agent" ? "Assigned to me" : "All tickets"}
        actions={<>
          <Segmented label="View" value={board ? "board" : "list"} onChange={(v) => setParam("view", v === "board" ? "board" : "")}
            options={[{ key: "list", label: "List", icon: List }, { key: "board", label: "Board", icon: Columns3 }]} />
        </>}>
        {first ? "Loading" : plural(shown.length, "ticket")}
      </Head>

      {error && <div className="note bad" role="alert">{error}<button type="button" className="btn sm push" onClick={load}>Try again</button></div>}
      {result && (
        <div className="note bad" role="alert">
          <div>
            <strong>{plural(result.failed, "ticket")} couldn't be changed.</strong>
            {result.results.filter((r) => !r.success).map((r) => <div key={r.ticket_id}>{result.refs[r.ticket_id] || r.ticket_id}: {r.message}</div>)}
          </div>
          <button type="button" className="icon-btn push" aria-label="Dismiss" onClick={() => setResult(null)}><X size={16} /></button>
        </div>
      )}

      <div className="stack">
      <div className="filters">
        {staff && !board && shown.length > 0 && <label className="tick" title="Select all"><input type="checkbox" aria-label="Select all tickets" checked={all} onChange={() => setSelected(all ? new Set() : new Set(shown.map((t) => t.id)))} /></label>}
        <div className="with-icon">
          <Search size={17} />
          <input className="input" type="search" aria-label="Search tickets" placeholder="Search by title or number" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        {[["status", "Any status", status, meta.statuses], ["priority", "Any priority", priority, meta.priorities], ["category", "Any category", category, meta.categories]].map(([key, any, value, options]) => (
          <select key={key} className="input" aria-label={key} value={value} onChange={(e) => setParam(key, e.target.value)}>
            <option value="">{any}</option>
            {options.map((o) => <option key={o.id}>{o.name}</option>)}
          </select>
        ))}
        {(late > 0 || lateOnly) && (
          <button type="button" className={`btn danger${lateOnly ? " solid" : ""}`} aria-pressed={lateOnly} onClick={() => setParam("late", lateOnly ? "" : "1")}>
            <AlarmClock size={17} />{late} late
          </button>
        )}
        {filtered && <button type="button" className="btn quiet" onClick={clear}>Clear</button>}
      </div>
      <div className={loading && !first ? "dim" : undefined}>
        {first ? <section className="panel"><Loading rows={7} label="Loading tickets" /></section>
          : !shown.length && !error ? (
            <section className="panel">
              <Empty icon={filtered ? SearchX : Inbox} title={filtered ? "No tickets match" : "No tickets yet"}>
                {filtered ? <button type="button" className="linkish" onClick={clear}>Clear the filters</button>
                  : canCreate ? <Link to="/tickets/new" className="linkish">Send your first ticket</Link>
                  : "Tickets show up here once they are assigned to you."}
              </Empty>
            </section>
          ) : board ? <TicketBoard tickets={shown} me={user.id} statuses={meta.statuses} now={now} canMove={staff} onMove={move} />
          : shown.length > 0 && (
            <ul className="tks">
              <AnimatePresence initial={false} mode="popLayout">
                {shown.map((t, i) => (
                  <TicketRow key={t.id} t={t} i={i} now={now} me={user.id} agents={meta.agents} selected={selected.has(t.id)}
                    onSelect={staff ? toggle : undefined} onAssign={lead ? assign : undefined} onDelete={canDelete(t) ? remove : undefined} />
                ))}
              </AnimatePresence>
            </ul>
          )}
      </div>
      </div>

      <AnimatePresence>
        {selected.size > 0 && !board && (
          <motion.div className="bulk" role="region" aria-label="Actions for selected tickets" transition={quick}
            initial={{ x: "-50%", y: 90, opacity: 0 }} animate={{ x: "-50%", y: 0, opacity: 1 }} exit={{ x: "-50%", y: 90, opacity: 0 }}>
            <strong>{selected.size} selected</strong>
            <OwnerPicker agents={meta.agents} value={agent} name={meta.agents.find((a) => String(a.id) === String(agent))?.full_name} label="Hand to" none="Choose an agent" onPick={(a) => setAgent(a.id)} />
            <button type="button" className="btn primary" disabled={!agent || running} onClick={() => bulk("assign")}><UserCheck size={17} />Assign</button>
            <button type="button" className="btn solve" disabled={running} onClick={() => bulk("close")}><CircleCheck size={17} />Mark resolved</button>
            <button type="button" className="icon-btn" aria-label="Clear selection" onClick={() => setSelected(new Set())}><X size={18} /></button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
