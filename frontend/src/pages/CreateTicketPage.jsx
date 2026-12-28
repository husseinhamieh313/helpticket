import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "motion/react";
import { CircleAlert } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import api from "../utils/api";
import { errorText } from "../lib/format";
import { print } from "../lib/motion";
import { Field, Head, Priority } from "../components/ui";
import { Thing } from "../components/Desk";
import { kindOf, stillOf } from "../lib/kinds";
import Ticket from "../components/Ticket";

const EMPTY = { title: "", description: "", category_id: "", priority_id: "", due_date: "" };

function Choices({ label, error, options, value, onChange, render, pictures }) {
  return (
    <div className="field">
      <span className="label">{label}</span>
      <div className={pictures ? "kinds" : "choices"} role="radiogroup" aria-label={label}>
        {options.map((o) => (
          <button key={o.id} type="button" className={pictures ? "kind" : "choice"} data-kind={pictures && kindOf(o.name)} role="radio" aria-checked={value === String(o.id)} onClick={() => onChange(String(o.id))}>{render(o)}</button>
        ))}
      </div>
      {error && <span className="err">{error}</span>}
    </div>
  );
}

export default function CreateTicketPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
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
  const category = meta.categories.find((c) => String(c.id) === form.category_id);

  if (sent) {
    return (
      <div className="page mid">
        <div className="done">
          <div role="status">
            <h1>Ticket sent</h1>
            <p className="muted" style={{ marginTop: 8 }}>You'll get a notification when someone picks it up.</p>
          </div>
          <div className="printer" style={{ maxWidth: 360 }}>
            <div className="slot" />
            <div className="feed">
              <motion.div {...print}>
                <Ticket category={sent.category} stub={<div className="row"><span className="ref">{sent.reference_no}</span><span className="push"><Priority value={sent.priority} /></span></div>}>
                  <div className="stack" style={{ paddingTop: 6 }}>
                    <Thing category={sent.category} />
                    <div className="big">{sent.title}</div>
                    <div className="soft">{sent.category}, from {user.full_name}</div>
                  </div>
                </Ticket>
              </motion.div>
            </div>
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
    <div className="page" style={{ maxWidth: 1180 }}>
      <Head title="New ticket">Tell us what's wrong and we'll get it to the right person.</Head>
      <div className="compose">
        <form onSubmit={submit} className="panel pad stack" style={{ gap: 26 }} noValidate>
          {errors.global && <div className="note bad" role="alert"><CircleAlert size={17} />{errors.global}</div>}
          <Choices pictures label="What is it about?" error={errors.category_id} options={meta.categories} value={form.category_id} onChange={(v) => change("category_id", v)}
            render={(c) => <><img src={stillOf(c.name)} alt="" />{c.name}</>} />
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

        <aside>
          <div className="preview" aria-hidden="true">
            <Ticket category={category?.name || "Other"} stub={<div className="row">{priority ? <Priority value={priority.name} /> : <span className="soft">Priority</span>}</div>}>
              <div className="stack">
                <Thing key={category?.name} category={category?.name || "Other"} className="glyph-pop" />
                <div className={`big${form.title ? "" : " soft"}`}>{form.title || "Your problem, in a few words"}</div>
                <div className="soft">{category ? `${category.name}, from` : "From"} {user.full_name}</div>
              </div>
            </Ticket>
          </div>
          {priority && <p className="muted" aria-live="polite">{priority.name} tickets are due within <strong style={{ color: "var(--text)" }}>{priority.sla_hours} hours</strong>.{priority.name === "Critical" && " Use it when people can't work at all."}</p>}
        </aside>
      </div>
    </div>
  );
}
