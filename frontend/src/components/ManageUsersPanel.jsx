import React, { useCallback, useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Search, Snowflake, Sun, Trash2, UserPlus, X } from "lucide-react";
import { useFeedback } from "../context/FeedbackContext";
import api from "../utils/api";
import { day, errorText } from "../lib/format";
import { quick } from "../lib/motion";
import { Avatar, Empty, Field, Loading } from "./ui";

const EMPTY = { full_name: "", email: "", password: "", role_id: "", department: "" };
const check = (f) => {
  const e = {};
  if (!f.full_name.trim()) e.full_name = "Enter a name.";
  if (!f.email.trim()) e.email = "Enter an email.";
  if (!f.role_id) e.role_id = "Pick a role.";
  if (f.password.length < 8) e.password = "Use at least 8 characters.";
  else if (!/[A-Z]/.test(f.password)) e.password = "Add an uppercase letter.";
  else if (!/[0-9]/.test(f.password)) e.password = "Add a number.";
  return e;
};

export default function ManageUsersPanel({ currentUserId }) {
  const { toast, confirm } = useFeedback();
  const [users, setUsers] = useState(null);
  const [roles, setRoles] = useState([]);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [busy, setBusy] = useState(null);
  const [adding, setAdding] = useState(false);
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    try {
      const [u, r] = await Promise.all([api.get("/users"), api.get("/users/roles")]);
      setUsers(u.data.users);
      setRoles(r.data.roles);
    } catch (e) { setError(errorText(e, "People didn't load. Refresh the page.")); setUsers([]); }
  }, []);
  useEffect(() => { load(); }, [load]);

  const freeze = async (u) => {
    setBusy(u.id);
    try {
      await api.put(`/users/${u.id}/freeze`, { is_active: !u.is_active });
      setUsers((p) => p.map((x) => (x.id === u.id ? { ...x, is_active: !u.is_active } : x)));
      toast(u.is_active ? `${u.full_name} can't sign in now` : `${u.full_name} can sign in again`);
    } catch (e) { toast(errorText(e, "The account wasn't changed."), true); }
    finally { setBusy(null); }
  };

  const remove = async (u) => {
    if (!(await confirm({ title: `Delete ${u.full_name}?`, body: "Their account will be gone for good. To block sign-in only, freeze it instead.", action: "Delete person" }))) return;
    setBusy(u.id);
    setError("");
    try {
      await api.delete(`/users/${u.id}`);
      setUsers((p) => p.filter((x) => x.id !== u.id));
      toast(`${u.full_name} deleted`);
    } catch (e) { setError(`${u.full_name} wasn't deleted. ${errorText(e, "Try again.")}`); }
    finally { setBusy(null); }
  };

  const add = async (e) => {
    e.preventDefault();
    const errs = check(form);
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setSaving(true);
    try {
      const res = await api.post("/users", form);
      setUsers((p) => [res.data.user, ...p]);
      toast(`${form.full_name} added`);
      setForm(EMPTY);
      setAdding(false);
    } catch (err) { setErrors({ all: errorText(err, "The person wasn't added. Try again.") }); }
    finally { setSaving(false); }
  };

  const set = (k) => (e) => { setForm((p) => ({ ...p, [k]: e.target.value })); setErrors((p) => ({ ...p, [k]: undefined, all: undefined })); };
  const q = search.toLowerCase();
  const shown = (users || []).filter((u) => [u.full_name, u.email, u.role].some((v) => v?.toLowerCase().includes(q)));

  return (
    <div className="stack" style={{ gap: 18 }}>
      <div className="filters">
        <div className="with-icon"><Search size={17} /><input className="input" type="search" aria-label="Search people" placeholder="Search by name, email or role" value={search} onChange={(e) => setSearch(e.target.value)} /></div>
        <button type="button" className={`btn${adding ? "" : " primary"}`} aria-expanded={adding} onClick={() => setAdding((a) => !a)}>{adding ? "Cancel" : <><UserPlus size={17} />Add person</>}</button>
      </div>

      {adding && (
        <motion.form className="panel pad stack" onSubmit={add} noValidate initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} transition={quick}>
          {errors.all && <div className="note bad" role="alert">{errors.all}</div>}
          <div className="pair">
            <Field label="Full name" error={errors.full_name}><input className="input" value={form.full_name} onChange={set("full_name")} /></Field>
            <Field label="Email" error={errors.email}><input className="input" type="email" value={form.email} onChange={set("email")} /></Field>
            <Field label="Temporary password" error={errors.password}><input className="input" autoComplete="off" value={form.password} onChange={set("password")} /></Field>
            <Field label="Role" error={errors.role_id}><select className="input" value={form.role_id} onChange={set("role_id")}><option value="">Choose one</option>{roles.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</select></Field>
            <Field label="Department (optional)"><input className="input" value={form.department} onChange={set("department")} /></Field>
          </div>
          <div><button type="submit" className="btn primary" disabled={saving}>{saving ? "Adding" : "Add person"}</button></div>
        </motion.form>
      )}

      {error && <div className="note bad" role="alert">{error}<button type="button" className="icon-btn push" aria-label="Dismiss" onClick={() => setError("")}><X size={16} /></button></div>}

      <section className="panel table-scroll">
        {!users ? <Loading /> : !shown.length ? <Empty title="Nobody matches">Try a different name, email or role.</Empty> : (
          <table className="fold">
            <thead><tr><th>Person</th><th>Role</th><th>Department</th><th>Tickets</th><th>Last sign-in</th><th><span className="sr">Actions</span></th></tr></thead>
            <tbody>
              <AnimatePresence initial={false} mode="popLayout">
                {shown.map((u) => (
                  <motion.tr key={u.id} layout="position" transition={quick} exit={{ opacity: 0 }}>
                    <td className="full">
                      <div className="row">
                        <span style={{ opacity: u.is_active ? 1 : 0.45 }}><Avatar name={u.full_name} /></span>
                        <div style={{ minWidth: 0 }}>
                          <div className="row wrap" style={{ gap: "2px 8px" }}><span className="title">{u.full_name}</span>{u.id === currentUserId && <span className="chip">You</span>}{!u.is_active && <span className="chip">Frozen</span>}</div>
                          <div className="small muted clip">{u.email}</div>
                        </div>
                      </div>
                    </td>
                    <td data-l="Role">{u.role}</td>
                    <td data-l="Department">{u.department || <span className="muted">None</span>}</td>
                    <td data-l="Tickets" className="num">{u.tickets_created} sent, {u.tickets_assigned} assigned</td>
                    <td data-l="Last sign-in">{u.last_login ? day(u.last_login) : <span className="muted">Never</span>}</td>
                    <td className="full">
                      {u.id !== currentUserId && (
                        <div className="row" style={{ gap: 4, justifyContent: "flex-end" }}>
                          <button type="button" className="btn quiet sm" disabled={busy === u.id} onClick={() => freeze(u)}>{u.is_active ? <><Snowflake size={15} />Freeze</> : <><Sun size={15} />Unfreeze</>}</button>
                          <button type="button" className="icon-btn danger" disabled={busy === u.id} aria-label={`Delete ${u.full_name}`} title="Delete" onClick={() => remove(u)}><Trash2 size={16} /></button>
                        </div>
                      )}
                    </td>
                  </motion.tr>
                ))}
              </AnimatePresence>
            </tbody>
          </table>
        )}
      </section>
    </div>
  );
}
