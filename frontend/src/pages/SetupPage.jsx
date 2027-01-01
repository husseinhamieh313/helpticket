import React, { useEffect, useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { CircleAlert, Eye, EyeOff } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import api from "../utils/api";
import { errorText } from "../lib/format";
import { Field } from "../components/ui";
import Door from "../components/Door";

// No email is ever sent, so these can be made-up addresses. They are only for signing in.
const ACCOUNTS = [
  { role: "Admin", email: "my-admin@helpticket.example" },
  { role: "IT Support Agent", email: "my-agent@helpticket.example" },
  { role: "Employee", email: "my-employee@helpticket.example" },
  { role: "Manager", email: "my-manager@helpticket.example" },
];
const weak = (p) => p.length < 8 || !/[A-Z]/.test(p) || !/[0-9]/.test(p);

/** The owner's private one-time page: one real account for each role. */
export default function SetupPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [code] = useState(() => window.location.hash.slice(1)); // after the #, so it never reaches server logs
  const [state, setState] = useState("checking"); // checking, closed, form, done
  const [accounts, setAccounts] = useState(ACCOUNTS.map((a) => ({ ...a, password: "" })));
  const [separate, setSeparate] = useState(false);
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    api.post("/auth/owner/check", { code })
      .then(() => setState("form"))
      .catch((err) => { setError(errorText(err, "The page didn't load. Check your connection and reload.")); setState("closed"); });
  }, [code]);

  const edit = (i, key, value) => { setAccounts((all) => all.map((a, n) => (n === i ? { ...a, [key]: value } : a))); setError(""); };
  const ready = accounts.map((a) => ({ ...a, email: a.email.trim(), password: separate ? a.password : password }));

  const submit = async (e) => {
    e.preventDefault();
    if (ready.some((a) => weak(a.password))) return setError("Use at least 8 characters, with an uppercase letter and a number.");
    setBusy(true);
    try {
      await api.post("/auth/owner", { code, accounts: ready });
      setState("done");
    } catch (err) {
      setError(errorText(err, "The accounts weren't made. Try again."));
    }
    setBusy(false);
  };

  const open = async () => {
    setBusy(true);
    try {
      await login(ready[0].email, ready[0].password);
      navigate("/dashboard");
    } catch (err) {
      setError(errorText(err, "Sign-in didn't work. Try again."));
      setBusy(false);
    }
  };

  const note = error && <div className="note bad" role="alert"><CircleAlert size={17} />{error}</div>;
  const secret = (id, value, onChange) => (
    <div className="with-icon">
      <input id={id} className="input" style={{ paddingLeft: 12, paddingRight: 44 }} type={show ? "text" : "password"} value={value} onChange={onChange} autoComplete="new-password" />
      <button type="button" className="icon-btn" aria-label={show ? "Hide password" : "Show password"} onClick={() => setShow((s) => !s)}>{show ? <EyeOff size={18} /> : <Eye size={18} />}</button>
    </div>
  );

  return (
    <Door>
      {state === "checking" && <p className="muted" role="status">Opening your private page</p>}
      {state === "closed" && <><h1>This page is closed</h1>{note}<p><Link to="/login" className="linkish">Go to sign in</Link></p></>}
      {state === "form" && (
        <>
          <h1>Your accounts</h1>
          <p className="muted">One for each role. Keep these emails or change them. They are only for signing in.</p>
          {note}
          <form onSubmit={submit} noValidate>
            {accounts.map((a, i) => (
              <React.Fragment key={a.role}>
                <Field label={a.role}><input className="input" type="email" value={a.email} onChange={(e) => edit(i, "email", e.target.value)} autoComplete="off" /></Field>
                {separate && <div className="field"><label htmlFor={`pw-${i}`}>{a.role} password</label>{secret(`pw-${i}`, a.password, (e) => edit(i, "password", e.target.value))}</div>}
              </React.Fragment>
            ))}
            {!separate && <div className="field"><label htmlFor="pw-all">Password for all four</label>{secret("pw-all", password, (e) => { setPassword(e.target.value); setError(""); })}</div>}
            <p className="small muted">At least 8 characters, with one uppercase letter and one number. Save it, because there is no password reset.</p>
            <label className="small" style={{ display: "flex", gap: 8, alignItems: "center" }}>
              <input type="checkbox" checked={separate} onChange={(e) => setSeparate(e.target.checked)} />Use a different password for each
            </label>
            <button type="submit" className="btn primary block big" disabled={busy}>{busy ? "Making your accounts" : "Make my accounts"}</button>
          </form>
        </>
      )}
      {state === "done" && (
        <div role="status">
          <h1>Your accounts are ready</h1>
          {note}
          <p className="muted">Sign in with these emails and your password:</p>
          <ul style={{ listStyle: "none", padding: 0, overflowWrap: "anywhere" }}>{ready.map((a) => <li key={a.role} style={{ margin: "10px 0" }}><strong>{a.role}</strong><br />{a.email}</li>)}</ul>
          <button type="button" className="btn primary block big" disabled={busy} onClick={open}>Open as Admin</button>
        </div>
      )}
    </Door>
  );
}
