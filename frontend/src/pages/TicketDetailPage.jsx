import React, { useCallback, useEffect, useRef, useState } from "react";
import { useLocation, useParams, useNavigate, Link } from "react-router-dom";
import { AnimatePresence, motion } from "motion/react";
import { ArrowLeft, CircleAlert, CircleCheck, LockKeyhole, Pencil, Star, Trash2 } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useFeedback } from "../context/FeedbackContext";
import api from "../utils/api";
import { ago, day, dueDay, errorText, isActive, isStaffLead, minutes, plural, slaState, stamp, useNow } from "../lib/format";
import { actionOf, Change, totalMinutes } from "../lib/history";
import { EASE, quick } from "../lib/motion";
import { Avatar, Empty, Field, Loading, Priority, Status, Tabs } from "../components/ui";
import { OwnerPicker, Person } from "../components/People";
import RatingModal from "../components/RatingModal";
import Shout from "../components/Shout";
import { Hero } from "../components/Wash";

const formOf = (t) => ({
  title: t.title, description: t.description, category_id: String(t.category_id), priority_id: String(t.priority_id),
  status_id: String(t.status_id), assigned_to: t.assigned_to_id || "", due_date: dueDay(t.due_date), note: "",
});

export default function TicketDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { hash } = useLocation();
  const replyBox = useRef(null);
  const now = useNow();
  const { user } = useAuth();
  const { toast, confirm } = useFeedback();

  const [data, setData] = useState(null);
  const [meta, setMeta] = useState({ categories: [], priorities: [], statuses: [], agents: [] });
  const [failed, setFailed] = useState("");
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState({});
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [tab, setTab] = useState("comments");
  const [comment, setComment] = useState("");
  const [internal, setInternal] = useState(false);
  const [log, setLog] = useState({ minutes: "", description: "" });
  const [posting, setPosting] = useState(false);
  const [rating, setRating] = useState(false);

  const load = useCallback(async () => {
    const res = await api.get(`/tickets/${id}`);
    const { ticket, comments = [], assignments = [], workLogs = [], ticketHistory = [], myRating = null } = res.data;
    const next = { ticket, comments, assignments, workLogs, ticketHistory, myRating };
    setData(next);
    return next;
  }, [id]);

  useEffect(() => {
    setData(null); setFailed(""); setEditing(false); setTab("comments");
    load().catch((e) => setFailed(errorText(e, "This ticket didn't load. Check the connection and try again.")));
    api.get("/tickets/meta/all").then((r) => setMeta(r.data)).catch(() => {});
  }, [load]);

  // "Reply" on the dashboard lands in the reply box.
  const ready = !!data;
  useEffect(() => { if (ready && hash === "#reply") { replyBox.current?.scrollIntoView({ block: "center" }); replyBox.current?.focus({ preventScroll: true }); } }, [ready, hash]);

  if (failed) return <div className="page mid"><section className="panel"><Empty icon={CircleAlert} title={failed}><Link className="linkish" to="/tickets">Back to tickets</Link></Empty></section></div>;
  if (!data) return <div className="page"><Loading rows={8} label="Loading ticket" /></div>;

  const { ticket, comments, assignments, workLogs, ticketHistory, myRating } = data;
  const role = user.role;
  const employee = role === "Employee";
  const agent = ["IT Support Agent", "Admin"].includes(role);
  const lead = isStaffLead(role);
  const assigned = !!ticket.assigned_to_id;
  const ownOpen = employee && !assigned && ticket.status === "Open" && ticket.created_by_id === user.id;
  const canEdit = !employee || ownOpen;
  const canDelete = role === "Admin" || ownOpen;
  // The server keeps the title and description fixed once a ticket is assigned.
  const editText = editing && !assigned && (agent || ownOpen);
  const logged = totalMinutes(workLogs);
  const set = (key) => (e) => setForm((p) => ({ ...p, [key]: e.target.value }));

  const apply = async (changes, message) => {
    setSaving(true);
    setError("");
    try {
      const wasResolved = ticket.status === "Resolved";
      await api.put(`/tickets/${id}`, changes);
      const next = await load();
      setEditing(false);
      toast(message);
      if (!wasResolved && next.ticket.status === "Resolved") setTimeout(() => setRating(true), 1300);
    } catch (err) {
      setError(errorText(err, "The changes weren't saved. Try again."));
    } finally {
      setSaving(false);
    }
  };

  const save = (e) => {
    e.preventDefault();
    // Send only what changed. Sending the agent every time would log a new assignment on each save.
    const before = formOf(ticket);
    const changes = Object.fromEntries(Object.entries(form).filter(([k, v]) => k !== "note" && String(v) !== String(before[k])));
    if (form.note && "assigned_to" in changes) changes.note = form.note;
    if (!Object.keys(changes).length) { setEditing(false); return; }
    apply(changes, "Changes saved");
  };

  const resolved = meta.statuses.find((s) => s.name === "Resolved");

  const remove = async () => {
    if (!(await confirm({ title: `Delete ${ticket.reference_no}?`, body: "The ticket and its comments will be gone for good.", action: "Delete ticket" }))) return;
    try {
      await api.delete(`/tickets/${id}`);
      toast("Ticket deleted");
      navigate("/tickets");
    } catch (err) { toast(errorText(err, "The ticket wasn't deleted."), true); }
  };

  const post = async (path, body, reset, fallback) => {
    setPosting(true);
    try {
      await api.post(`/tickets/${id}/${path}`, body);
      reset();
      await load();
    } catch (err) { toast(errorText(err, fallback), true); }
    finally { setPosting(false); }
  };

  const sendRating = async (body) => {
    const res = await api.post(`/tickets/${id}/rating`, body);
    setData((p) => ({ ...p, myRating: res.data.myRating }));
    toast("Thanks for the rating");
  };

  const sla = slaState(ticket, now);
  const tabs = [
    { key: "comments", label: "Conversation", count: comments.length },
    ...(!employee ? [{ key: "work", label: "Work logs", count: workLogs.length }] : []),
    { key: "assigned", label: "Assignments", count: assignments.length },
    ...(lead ? [{ key: "history", label: "History", count: ticketHistory.length }] : []),
  ];

  return (
    <div className="page">
      <Hero className="ticket-head" tone={sla ? sla.tone : isActive(ticket) ? "later" : "done"}>
        <div className="row wrap over">
          <Link to="/tickets" className="crumb"><ArrowLeft size={17} />All tickets</Link>
          <div className="row push">
            {editing ? (
              <>
                <button type="button" className="btn sm" onClick={() => { setEditing(false); setError(""); }}>Cancel</button>
                <button key="save" type="submit" form="edit-ticket" className="btn primary sm" disabled={saving}>{saving ? "Saving" : "Save changes"}</button>
              </>
            ) : (
              <>
                {canDelete && <button type="button" className="btn quiet sm" onClick={remove}><Trash2 size={16} />Delete</button>}
                {canEdit && <button key="edit" type="button" className="btn sm" onClick={() => { setForm(formOf(ticket)); setEditing(true); }}><Pencil size={16} />Edit</button>}
              </>
            )}
          </div>
        </div>
        <div>
          <p className="eyebrow">{ticket.reference_no}, {ticket.category}</p>
          <Shout className="mid" tone={sla?.tone} id={`${id} ${sla?.word || ticket.status}`} lines={[sla ? sla.brief : ticket.status === "Resolved" ? "Solved" : ticket.status]} />
          <h1>{ticket.title}</h1>
        </div>
      </Hero>

      {error && <div className="note bad" role="alert"><CircleAlert size={17} />{error}</div>}

      <div className="detail">
        <section className="panel pad">
          <div className="story">
            {editText ? (
              <div className="stack">
                <Field label="Title"><input className="input" form="edit-ticket" value={form.title} onChange={set("title")} required /></Field>
                <Field label="Description"><textarea className="input" form="edit-ticket" rows={6} value={form.description} onChange={set("description")} required /></Field>
              </div>
            ) : (
              <>
                <h2 style={{ marginBottom: 8 }}>What happened</h2>
                <p className="pre" style={{ maxWidth: "64ch", fontSize: 17 }}>{ticket.description}</p>
                {editing && <p className="small muted" style={{ marginTop: 12 }}>The title and description are fixed once a ticket is assigned.</p>}
              </>
            )}
          </div>

          <div>
            <Tabs label="Ticket activity" tabs={tabs} value={tab} onChange={setTab} />
            <motion.div key={tab} role="tabpanel" style={{ paddingTop: 22 }} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={quick}>
              {tab === "comments" && (
                <div className="stack" style={{ gap: 22 }}>
                  {!comments.length && <p className="muted">No replies yet. Add the first one below.</p>}
                  {comments.length > 0 && (
                    <ul className="msgs">
                      <AnimatePresence initial={false}>
                        {comments.map((c) => (
                          <motion.li key={c.id} className={`msg-item${c.is_internal ? " internal" : ""}`} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35, ease: EASE }}>
                            <Avatar name={c.author_name} />
                            <div className="bubble">
                              <div className="row wrap small" style={{ gap: "2px 10px", marginBottom: 3 }}>
                                <strong>{c.author_name}</strong>
                                {!!c.is_internal && <span className="row muted" style={{ gap: 5 }}><LockKeyhole size={13} />Internal note</span>}
                                <span className="muted push" title={stamp(c.created_at)}>{ago(c.created_at)}</span>
                              </div>
                              <p className="pre">{c.body}</p>
                            </div>
                          </motion.li>
                        ))}
                      </AnimatePresence>
                    </ul>
                  )}
                  <form className="stack" style={{ gap: 10 }} onSubmit={(e) => {
                    e.preventDefault();
                    if (comment.trim()) post("comments", { body: comment, is_internal: internal }, () => setComment(""), "The reply wasn't sent.");
                  }}>
                    <div className="reply">
                      <textarea ref={replyBox} aria-label="Reply" rows={1} placeholder={internal ? "Only the IT team sees this" : "Write a reply"} value={comment} onChange={(e) => setComment(e.target.value)} />
                      <button type="submit" className="btn primary" disabled={!comment.trim() || posting}>{posting ? "Sending" : internal ? "Add note" : "Send reply"}</button>
                    </div>
                    {agent && <label className="check"><input type="checkbox" checked={internal} onChange={(e) => setInternal(e.target.checked)} />Internal note, only for the IT team</label>}
                  </form>
                </div>
              )}

              {tab === "work" && (
                <div className="stack" style={{ gap: 20 }}>
                  {workLogs.length ? <p><strong>{minutes(logged)}</strong> <span className="muted">in {plural(workLogs.length, "session")}</span></p> : <p className="muted">No time logged yet.</p>}
                  {workLogs.length > 0 && (
                    <ul className="msgs">
                      {workLogs.map((w) => (
                        <li key={w.id} className="msg-item">
                          <Avatar name={w.user_name} />
                          <div>
                            <div className="row small"><strong>{minutes(w.minutes)}</strong><span className="muted">{w.user_name}</span><span className="muted push">{stamp(w.logged_at)}</span></div>
                            <p className="pre">{w.description}</p>
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                  <form className="row wrap" style={{ alignItems: "end" }} onSubmit={(e) => {
                    e.preventDefault();
                    post("worklogs", { minutes: Number(log.minutes), description: log.description }, () => setLog({ minutes: "", description: "" }), "The time wasn't logged.");
                  }}>
                    <div style={{ width: 104 }}><Field label="Minutes"><input className="input" type="number" min="1" max="1440" required value={log.minutes} onChange={(e) => setLog((p) => ({ ...p, minutes: e.target.value }))} /></Field></div>
                    <div style={{ flex: "1 1 220px" }}><Field label="What did you do?"><input className="input" required value={log.description} onChange={(e) => setLog((p) => ({ ...p, description: e.target.value }))} /></Field></div>
                    <button type="submit" className="btn primary" style={{ minHeight: 42 }} disabled={!log.minutes || !log.description.trim() || posting}>Log time</button>
                  </form>
                </div>
              )}

              {tab === "assigned" && (assignments.length ? (
                <ol className="trail">
                  {assignments.map((a) => (
                    <li key={a.id}>
                      <Avatar name={a.assigned_to_name} />
                      <div>
                        <div><strong>{a.assigned_to_name}</strong> <span className="muted">assigned by {a.assigned_by_name}</span></div>
                        <div className="small muted">{stamp(a.assigned_at)}</div>
                        {a.note && <div className="small muted">Note: {a.note}</div>}
                      </div>
                    </li>
                  ))}
                </ol>
              ) : <p className="muted">Nobody has been assigned yet.</p>)}

              {tab === "history" && (ticketHistory.length ? (
                <ol className="trail">
                  {ticketHistory.map((h) => {
                    const { icon: Icon, verb } = actionOf(h.action);
                    return (
                      <li key={h.id}>
                        <span className="dot"><Icon size={14} /></span>
                        <div style={{ minWidth: 0 }}>
                          <div><strong>{h.actor_name}</strong> {verb} <span className="small muted">{stamp(h.created_at)}</span></div>
                          <Change h={h} />
                        </div>
                      </li>
                    );
                  })}
                </ol>
              ) : <p className="muted">Nothing has happened yet.</p>)}
            </motion.div>
          </div>
        </section>

        <aside className="panel">
          {!(editing && !employee) && (
            <section className="panel pad chain" aria-label="Who it belongs to">
              <Person label={`Sent by, ${ago(ticket.created_at)}`} name={ticket.created_by_name} you={ticket.created_by_id === user.id} />
              {lead && isActive(ticket) ? <OwnerPicker agents={meta.agents} value={ticket.assigned_to_id} name={ticket.assigned_to_name} label={assigned ? "Working on it" : "Needs someone"} none="Choose someone" canClear busy={saving}
                onPick={(a) => apply({ assigned_to: a?.id || "" }, a ? `${a.full_name} has ${ticket.reference_no} now` : `${ticket.reference_no} is with nobody`)} />
                : <Person label={isActive(ticket) ? "Working on it" : "Solved by"} name={ticket.assigned_to_name} you={assigned && ticket.assigned_to_id === user.id} />}
            </section>
          )}
          <form id="edit-ticket" className="panel pad" onSubmit={save}>
            {editing && !employee ? (
              <div className="stack">
                <Field label="Status"><select className="input" value={form.status_id} onChange={set("status_id")}>{meta.statuses.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></Field>
                {agent && <Field label="Priority"><select className="input" value={form.priority_id} onChange={set("priority_id")}>{meta.priorities.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></Field>}
                {agent && <Field label="Category"><select className="input" value={form.category_id} onChange={set("category_id")}>{meta.categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></Field>}
                <Field label="Assigned to">
                  <select className="input" value={form.assigned_to} onChange={set("assigned_to")}>
                    <option value="">Nobody</option>
                    {meta.agents.map((a) => <option key={a.id} value={a.id}>{a.full_name} ({a.active_tickets} active)</option>)}
                  </select>
                </Field>
                {form.assigned_to && String(form.assigned_to) !== String(ticket.assigned_to_id || "") && <Field label="Why this person? (optional)"><input className="input" value={form.note} onChange={set("note")} /></Field>}
                <Field label="Due date"><input className="input" type="date" required={!!ticket.due_date} value={form.due_date} onChange={set("due_date")} /></Field>
              </div>
            ) : (
              <dl className="facts">
                <div><dt>Status</dt><dd><Status value={ticket.status} /></dd></div>
                <div><dt>Priority</dt><dd><Priority value={ticket.priority} /></dd></div>
                {isActive(ticket) && ticket.sla_deadline && <div><dt>Deadline</dt><dd>{stamp(ticket.sla_deadline)}</dd></div>}
                {ticket.due_date && <div><dt>Due date</dt><dd>{day(`${dueDay(ticket.due_date)}T00:00:00`)}</dd></div>}
                {ticket.resolved_at && <div><dt>Resolved</dt><dd>{stamp(ticket.resolved_at)}</dd></div>}
                {logged > 0 && !employee && <div><dt>Time spent</dt><dd>{minutes(logged)}</dd></div>}
              </dl>
            )}
            {!editing && !employee && isActive(ticket) && resolved && (
              <button type="button" className="btn primary block tall" disabled={saving} onClick={() => apply({ status_id: String(resolved.id) }, `${ticket.reference_no} resolved`)}><CircleCheck size={18} />{saving ? "Saving" : "Mark as resolved"}</button>
            )}
          </form>
          {ticket.status === "Resolved" && (
            <button type="button" className="btn block" onClick={() => setRating(true)}>
              {myRating ? <>{[1, 2, 3, 4, 5].map((n) => <Star key={n} size={16} stroke="var(--star)" fill={n <= myRating.rating ? "var(--star)" : "none"} style={{ marginRight: -4 }} />)}<span style={{ marginLeft: 4 }}>Change rating</span></> : <><Star size={16} />Rate this ticket</>}
            </button>
          )}
          {employee && assigned && isActive(ticket) && <p className="small muted" style={{ padding: "0 4px" }}>{ticket.assigned_to_name} is working on this, so the details are locked. You can still reply.</p>}
        </aside>
      </div>

      <RatingModal open={rating} onClose={() => setRating(false)} onSubmit={sendRating} existingRating={myRating} ticketRef={ticket.reference_no} />
    </div>
  );
}
