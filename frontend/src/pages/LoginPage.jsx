import React, { useRef, useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { Eye, EyeOff, CircleAlert, Headset, LineChart, ShieldCheck, UserRound } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { errorText } from "../lib/format";
import { Field } from "../components/ui";
import Door from "../components/Door";

const DEMO_PASSWORD = "Hussein123";
const ROLES = [
  { key: "admin", email: "admin@helpdesk.com", label: "Admin", icon: ShieldCheck },
  { key: "agent", email: "agent@helpdesk.com", label: "IT Support Agent", icon: Headset },
  { key: "employee", email: "employee@helpdesk.com", label: "Employee", icon: UserRound },
  { key: "manager", email: "manager@helpdesk.com", label: "Manager", icon: LineChart },
];

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const stage = useRef(null);
  const [form, setForm] = useState({ email: "", password: "" });
  const [show, setShow] = useState(false);
  const [loading, setLoading] = useState(false);
  const [state, setState] = useState("");
  const [error, setError] = useState("");

  const role = ROLES.find((r) => r.email === form.email.toLowerCase().trim());

  const change = (e) => { setForm((p) => ({ ...p, [e.target.name]: e.target.value })); setError(""); };
  const useDemo = (r) => { setForm({ email: r.email, password: DEMO_PASSWORD }); setError(""); stage.current?.wave(ROLES.indexOf(r)); };

  const submit = async (e) => {
    e.preventDefault();
    if (!form.email || !form.password) { setError("Enter your email and password."); return; }
    setLoading(true);
    setError("");
    try {
      await login(form.email, form.password, () => {
        // Accepted: fly into the laptop on the desk, then let them in.
        setState("entering");
        return stage.current?.enter();
      });
      navigate("/dashboard");
    } catch (err) {
      setError(errorText(err, "That email and password don't match."));
      setLoading(false);
      setState("refused");
      stage.current?.refuse();
      setTimeout(() => setState(""), 450);
    }
  };

  return (
    <Door title="What broke today?" stage={stage} state={state}>
      <h2>Sign in</h2>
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
      </form>
      <p className="muted">New here? <Link to="/register" className="linkish">Create an account</Link></p>
      <div className="field">
        <span className="label">Just looking? Sign in as</span>
        <div className="roles" role="radiogroup" aria-label="Demo account">
          {ROLES.map((r) => (
            <button key={r.key} type="button" className="choice" role="radio" aria-checked={role?.key === r.key} onClick={() => useDemo(r)}>
              <r.icon size={18} />{r.label}
            </button>
          ))}
        </div>
      </div>
    </Door>
  );
}
