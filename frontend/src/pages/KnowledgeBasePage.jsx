import React, { useEffect, useState } from "react";
import { motion } from "motion/react";
import { ArrowLeft, BookOpen, Check, Pencil, Plus, Search, Trash2 } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useFeedback } from "../context/FeedbackContext";
import api from "../utils/api";
import { day, errorText, plural, useDebounced } from "../lib/format";
import { quick } from "../lib/motion";
import { Empty, Field, Head, Loading, Thing } from "../components/ui";

const EMPTY = { title: "", body: "", category_id: "", is_published: true };
const stateOf = (a) => (!a.is_published ? "Draft" : !a.is_approved ? "Waiting for approval" : null);
const metaOf = (a) => [a.author_name && `By ${a.author_name}`, `updated ${day(a.updated_at)}`, plural(a.view_count || 0, "view")].filter(Boolean).join(", ");

export default function KnowledgeBasePage() {
  const { user } = useAuth();
  const { toast, confirm } = useFeedback();
  const admin = user.role === "Admin";
  const staff = admin || user.role === "IT Support Agent";
  const canManage = staff && !user.demo; // the server refuses article changes from the public demo accounts

  const [articles, setArticles] = useState(null);
  const [categories, setCategories] = useState([]);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");
  const [error, setError] = useState("");
  const [openId, setOpenId] = useState(null);
  const [editing, setEditing] = useState(null); // an article id, or "new"
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const query = useDebounced(search.trim());

  useEffect(() => {
    let live = true;
    api.get(`/kb?${new URLSearchParams(Object.entries({ search: query, category }).filter(([, v]) => v))}`)
      .then((r) => { if (live) { setArticles(r.data.articles); setError(""); } })
      .catch((e) => { if (live) { setError(errorText(e, "Articles didn't load. Refresh the page.")); setArticles((a) => a || []); } });
    return () => { live = false; };
  }, [query, category]);
  useEffect(() => { api.get("/tickets/meta/all").then((r) => setCategories(r.data.categories || [])).catch(() => {}); }, []);

  const swap = (next) => setArticles((p) => p.map((a) => (a.id === next.id ? next : a)));
  const edit = (a) => {
    setForm(a ? { title: a.title, body: a.body, category_id: a.category_id || "", is_published: !!a.is_published } : EMPTY);
    setErrors({});
    setEditing(a ? a.id : "new");
  };
  // Braces matter: newer browsers return a promise from scrollTo, and React would take it for a cleanup function.
  useEffect(() => { window.scrollTo(0, 0); }, [openId, editing]);

  const save = async (e) => {
    e.preventDefault();
    const errs = {};
    if (!form.title.trim()) errs.title = "Give the article a title.";
    if (!form.body.trim()) errs.body = "Write the steps or answer.";
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setSaving(true);
    try {
      const body = { ...form, category_id: form.category_id || null };
      if (editing === "new") {
        const res = await api.post("/kb", body);
        setArticles((p) => [res.data.article, ...p]);
        toast(!form.is_published ? "Draft saved" : admin ? "Article published" : "Article sent for approval");
      } else {
        const res = await api.put(`/kb/${editing}`, body);
        swap(res.data.article);
        toast("Article saved");
      }
      setEditing(null);
    } catch (err) { setErrors({ all: errorText(err, "The article wasn't saved. Try again.") }); }
    finally { setSaving(false); }
  };

  const remove = async (a) => {
    if (!(await confirm({ title: "Delete this article?", body: `"${a.title}" will be gone for good.`, action: "Delete article" }))) return;
    try {
      await api.delete(`/kb/${a.id}`);
      setArticles((p) => p.filter((x) => x.id !== a.id));
      setOpenId(null);
      toast("Article deleted");
    } catch (e) { toast(errorText(e, "The article wasn't deleted."), true); }
  };

  const approve = async (a) => {
    try {
      const res = await api.put(`/kb/${a.id}`, { is_approved: !a.is_approved });
      swap(res.data.article);
      toast(a.is_approved ? "Approval removed" : "Article approved");
    } catch (e) { toast(errorText(e, "The approval wasn't changed."), true); }
  };

  const set = (k) => (e) => { setForm((p) => ({ ...p, [k]: e.target.value })); setErrors((p) => ({ ...p, [k]: undefined })); };
  const open = articles?.find((a) => a.id === openId);

  if (editing) return (
    <div className="page mid">
      <Head title={editing === "new" ? "New article" : "Edit article"} />
      <form className="panel pad stack" style={{ gap: 20 }} onSubmit={save} noValidate>
        {errors.all && <div className="note bad" role="alert">{errors.all}</div>}
        <Field label="Title" error={errors.title}><input className="input" value={form.title} onChange={set("title")} /></Field>
        <Field label="Category (optional)"><select className="input" value={form.category_id} onChange={set("category_id")}><option value="">None</option>{categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></Field>
        <Field label="Article" error={errors.body}><textarea className="input" rows={14} value={form.body} onChange={set("body")} /></Field>
        <div className="row wrap">
          <label className="check"><input type="checkbox" checked={form.is_published} onChange={(e) => setForm((p) => ({ ...p, is_published: e.target.checked }))} />Publish</label>
          {!admin && <span className="small muted">An admin approves articles before everyone sees them.</span>}
          <div className="row push">
            <button type="button" className="btn" onClick={() => setEditing(null)}>Cancel</button>
            <button type="submit" className="btn primary" disabled={saving}>{saving ? "Saving" : "Save article"}</button>
          </div>
        </div>
      </form>
    </div>
  );

  if (open) return (
    <motion.article key={open.id} className="page mid" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={quick}>
      <div className="row wrap over">
        <button type="button" className="crumb" onClick={() => setOpenId(null)}><ArrowLeft size={17} />All articles</button>
        {canManage && (
          <div className="row wrap push" style={{ gap: 6 }}>
            {admin && <button type="button" className="btn sm" onClick={() => approve(open)}>{open.is_approved ? "Remove approval" : <><Check size={16} />Approve</>}</button>}
            <button type="button" className="btn sm" onClick={() => edit(open)}><Pencil size={15} />Edit</button>
            <button type="button" className="btn danger sm" onClick={() => remove(open)}><Trash2 size={15} />Delete</button>
          </div>
        )}
      </div>
      <Head title={open.title}>{metaOf(open)}</Head>
      <section className="panel pad stack" style={{ gap: 18 }}>
        {(open.category_name || stateOf(open)) && <div className="row">{open.category_name && <span className="chip">{open.category_name}</span>}{staff && stateOf(open) && <span className="chip">{stateOf(open)}</span>}</div>}
        <p className="reading pre">{open.body}</p>
      </section>
    </motion.article>
  );

  return (
    <div className="page">
      <Head title="Knowledge base" actions={canManage && <button type="button" className="btn primary" onClick={() => edit(null)}><Plus size={18} />New article</button>}>Fix common problems yourself, without waiting for a ticket.</Head>
      {error && <div className="note bad" role="alert">{error}</div>}
      <div className="filters">
        <div className="with-icon"><Search size={17} /><input className="input" type="search" aria-label="Search articles" placeholder="Search articles" value={search} onChange={(e) => setSearch(e.target.value)} /></div>
        <select className="input" aria-label="Category" value={category} onChange={(e) => setCategory(e.target.value)}><option value="">Any category</option>{categories.map((c) => <option key={c.id}>{c.name}</option>)}</select>
      </div>
      {!articles ? <section className="panel"><Loading /></section> : !articles.length ? (
        <section className="panel"><Empty icon={BookOpen} title={search || category ? "No articles match" : "No articles yet"}>
          {search || category ? "Try fewer words or another category." : canManage && <button type="button" className="linkish" onClick={() => edit(null)}>Write the first one</button>}
        </Empty></section>
      ) : (
        <ul className="articles">
          {articles.map((a) => (
            <li key={a.id}>
              <button type="button" className="panel article" onClick={() => setOpenId(a.id)}>
                <Thing category={a.category_name} />
                <h3>{a.title}</h3>
                <p>{a.body}</p>
                <span className="row wrap small muted" style={{ marginTop: "auto", paddingTop: 6 }}>{a.category_name && <span className="chip">{a.category_name}</span>}{staff && stateOf(a) && <span className="chip">{stateOf(a)}</span>}<span className="push">{plural(a.view_count || 0, "view")}</span></span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
