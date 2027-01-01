import React, { useEffect, useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { Eye, EyeOff, CircleAlert, Headset, LineChart, ShieldCheck, UserRound } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import api from "../utils/api";
import { errorText } from "../lib/format";
import { Field } from "../components/ui";
import Door from "../components/Door";

// On your PC the buttons fill in this password. Online the build leaves it out, and the
// server signs the demo accounts in itself when the demo is turned on.
const DEMO_PASSWORD = import.meta.env.DEV ? "Hussein123" : "";
const ROLES = [
  { key: "admin", email: "admin@helpdesk.com", label: "Admin", icon: ShieldCheck },
  { key: "agent", email: "agent@helpdesk.com", label: "IT Support Agent", icon: Headset },
  { key: "employee", email: "employee@helpdesk.com", label: "Employee", icon: UserRound },
  { key: "manager", email: "manager@helpdesk.com", label: "Manager", icon: LineChart },
];

export default function LoginPage() {
  const { login, loginDemo } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ email: "", password: "" });
  const [show, setShow] = useState(false);
  const [loading, setLoading] = useState(false);
  const [state, setState] = useState("");
  const [error, setError] = useState("");
  const [slow, setSlow] = useState(false);

  const [demo, setDemo] = useState(false); // the server's one-click demo

  useEffect(() => {
    api.get("/auth/demo").then((res) => setDemo(res.data.enabled)).catch(() => {});
  }, []);

  // A sleeping free server or database can take a minute to answer.
  useEffect(() => {
    if (!loading) { setSlow(false); return; }
    const t = setTimeout(() => setSlow(true), 5000);
    return () => clearTimeout(t);
  }, [loading]);

  const role = ROLES.find((r) => r.email === form.email.toLowerCase().trim());

  const change = (e) => { setForm((p) => ({ ...p, [e.target.name]: e.target.value })); setError(""); };
  const useDemo = (r) => {
    if (demo) return enter((onAccepted) => loginDemo(r.key, onAccepted), "The demo didn't open. Try again.");
    setForm({ email: r.email, password: DEMO_PASSWORD });
    setError("");
  };

  const submit = (e) => {
    e.preventDefault();
    if (!form.email || !form.password) { setError("Enter your email and password."); return; }
    enter((onAccepted) => login(form.email, form.password, onAccepted), "That email and password don't match.");
  };

  const enter = async (signIn, failed) => {
    setLoading(true);
    setError("");
    try {
      await signIn(() => {
        // Accepted: the colour fills the window, then the app opens.
        setState("entering");
        return new Promise((done) => setTimeout(done, 520));
      });
      navigate("/dashboard");
    } catch (err) {
      setError(errorText(err, failed));
      setLoading(false);
      setState("refused");
      setTimeout(() => setState(""), 450);
    }
  };

  return (
    <Door state={state}>
      <h1>Sign in</h1>
      {error && <div className="note bad" role="alert"><CircleAlert size={17} />{error}</div>}
      <form onSubmit={submit} noValidate>
        <Field label="Email address">
          <input className="input" type="email" name="email" value={form.email} onChange={change} placeholder="you@company.com" autoComplete="email" />
        </Field>
        <div className="field">
          <label htmlFor="password">Password</label>
          <div className="with-icon">
            <input id="password" className="input" style={{ paddingLeft: 12, paddingRight: 44 }} type={show ? "text" : "password"} name="password" value={form.password} onChange={change} autoComplete="current-password" />
            <button type="button" className="icon-btn" aria-label={show ? "Hide password" : "Show password"} onClick={() => setShow((s) => !s)}>
              {show ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          </div>
        </div>
        <button type="submit" className="btn primary block big" disabled={loading}>{loading ? "Signing in" : role ? `Sign in as ${role.label}` : "Sign in"}</button>
        {slow && <p className="muted" role="status">The help desk is waking up. This can take a minute.</p>}
      </form>
      <p className="muted">New here? <Link to="/register" className="linkish">Create an account</Link></p>
      {(demo || import.meta.env.DEV) && <div className="field">
        <span className="label">Just looking? Sign in as</span>
        <div className="roles" role={demo ? "group" : "radiogroup"} aria-label="Demo account">
          {ROLES.map((r) => (
            <button key={r.key} type="button" className="choice" disabled={loading} {...(demo ? {} : { role: "radio", "aria-checked": role?.key === r.key })} onClick={() => useDemo(r)}>
              <r.icon size={18} />{r.label}
            </button>
          ))}
        </div>
        {demo && <p className="muted small">This is a public demo. Anyone can read what you write here, so keep private details out.</p>}
      </div>}
    </Door>
  );
}
