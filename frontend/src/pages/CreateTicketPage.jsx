import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { CircleAlert } from "lucide-react";
import api from "../utils/api";
import { errorText } from "../lib/format";
import { Field, Head, Priority, Thing } from "../components/ui";
import Shout from "../components/Shout";

const EMPTY = { title: "", description: "", category_id: "", priority_id: "", due_date: "" };

/** How soon a priority has to be fixed, in the same colours as the dashboard. */
const dueOf = (hours) => (hours ? { size: hours < 48 ? `${hours}h` : `${Math.round(hours / 24)}d`, tone: hours <= 4 ? "late" : hours <= 8 ? "soon" : hours <= 24 ? "today" : "later" } : null);

function Choices({ label, error, options, value, onChange, render, pictures }) {
  return (
    <div className="field">
      <span className="label">{label}</span>
      <div className={pictures ? "kinds" : "choices"} role="radiogroup" aria-label={label}>
        {options.map((o) => (
          <button key={o.id} type="button" className={pictures ? "kind" : "choice"} role="radio" aria-checked={value === String(o.id)} onClick={() => onChange(String(o.id))}>{render(o)}</button>
        ))}
      </div>
      {error && <span className="err">{error}</span>}
    </div>
  );
}

export default function CreateTicketPage() {
  const navigate = useNavigate();
  const [form, setForm] = useState(EMPTY);
  const [meta, setMeta] = useState({ categories: [], priorities: [] });
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState({});
  const [sent, setSent] = useState(null);

  useEffect(() => {
    api.get("/tickets/meta/all").then((r) => setMeta(r.data))
      .catch(() => setErrors({ global: "Categories and priorities didn't load. Refresh the page." }));
  }, []);

  const change = (field, value) => {
    setForm((p) => ({ ...p, [field]: value }));
    setErrors((p) => ({ ...p, [field]: undefined, global: undefined }));
  };

  const submit = async (e) => {
    e.preventDefault();
    const errs = {};
    if (!form.title.trim()) errs.title = "Say what the problem is in a few words.";
    if (!form.description.trim()) errs.description = "Describe what happens, so an agent can start.";
    if (!form.category_id) errs.category_id = "Pick what it is about.";
    if (!form.priority_id) errs.priority_id = "Pick a priority.";
    if (Object.keys(errs).length) { setErrors(errs); return; }
    setLoading(true);
    try {
      const res = await api.post("/tickets", form);
      setSent(res.data.ticket);
      window.scrollTo(0, 0);
    } catch (err) {
      setErrors({ global: errorText(err, "The ticket wasn't sent. Try again.") });
    } finally {
      setLoading(false);
    }
  };

  const priority = meta.priorities.find((p) => String(p.id) === form.priority_id);
  const due = dueOf(sent?.sla_hours ?? priority?.sla_hours);

  if (sent) {
    return (
      <div className="page mid">
        <Head tone="done" title="Ticket sent"><span role="status">You'll get a notification when someone picks it up.</span></Head>
        <div className="panel pad done">
          {due && <div className="due-card" data-t={due.tone}><Shout id="sent" delay={0.4} lines={[due.size]} /><p>to fix it, at most</p></div>}
          <div>
            <p className="ref">{sent.reference_no}</p>
            <h2 style={{ marginTop: 6 }}>{sent.title}</h2>
            <p className="muted" style={{ marginTop: 6 }}>{sent.category}, {sent.priority} priority</p>
          </div>
          <div className="row wrap" style={{ justifyContent: "center" }}>
            <button type="button" className="btn" onClick={() => { setSent(null); setForm(EMPTY); }}>Send another</button>
            <button type="button" className="btn primary" onClick={() => navigate(`/tickets/${sent.id}`)}>Open ticket</button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="page">
      <Head tone={due?.tone} title="New ticket">Tell us what's wrong and we'll get it to the right person.</Head>
      <div className="compose">
        <form onSubmit={submit} className="panel pad stack" style={{ gap: 26 }} noValidate>
          {errors.global && <div className="note bad" role="alert"><CircleAlert size={17} />{errors.global}</div>}
          <Choices pictures label="What is it about?" error={errors.category_id} options={meta.categories} value={form.category_id} onChange={(v) => change("category_id", v)}
            render={(c) => <><Thing category={c.name} className="bare" />{c.name}</>} />
          <Field label="What's the problem?" error={errors.title}>
            <input className="input" placeholder="Outlook stopped syncing my mail" value={form.title} onChange={(e) => change("title", e.target.value)} />
          </Field>
          <Field label="What happens, and since when?" error={errors.description} hint="Name the device or app, and copy any error message word for word.">
            <textarea className="input" rows={6} value={form.description} onChange={(e) => change("description", e.target.value)} />
          </Field>
          <Choices label="Priority" error={errors.priority_id} options={meta.priorities} value={form.priority_id} onChange={(v) => change("priority_id", v)}
            render={(p) => <Priority value={p.name} />} />
          <Field label="Needed by (optional)">
            <input type="date" className="input" style={{ maxWidth: 220 }} value={form.due_date} onChange={(e) => change("due_date", e.target.value)} />
          </Field>
          <div><button type="submit" className="btn primary big" disabled={loading}>{loading ? "Sending" : "Send ticket"}</button></div>
        </form>

        <aside aria-live="polite">
          <div className="due-card" data-t={due?.tone || "ink"}>
            {due ? <><Shout id={priority.id} delay={0} label={`${priority.sla_hours} hours`} lines={[due.size]} /><p>is the most a {priority.name} ticket should wait.{priority.name === "Critical" && " Use it when people can't work at all."}</p></> : <p>Pick a priority to see how fast it should be fixed.</p>}
          </div>
        </aside>
      </div>
    </div>
  );
}
