import React, { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Check, Eye, EyeOff, CircleAlert, Headset, LineChart, ShieldCheck, UserRound } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { errorText } from "../lib/format";
import { print, TEAR_MS } from "../lib/motion";
import { Field } from "../components/ui";
import { Logo } from "../components/Shell";
import Ticket from "../components/Ticket";

const DEMO_PASSWORD = "Hussein123";
const ROLES = [
  { key: "admin", email: "admin@helpdesk.com", label: "Admin", icon: ShieldCheck,
    can: ["Manage people and roles", "See and edit every ticket", "Approve help articles", "Read all reports"] },
  { key: "agent", email: "agent@helpdesk.com", label: "IT Support Agent", icon: Headset,
    can: ["Work on assigned tickets", "Update status and priority", "Leave internal notes", "Log time spent"] },
  { key: "employee", email: "employee@helpdesk.com", label: "Employee", icon: UserRound,
    can: ["Send new tickets", "Follow their progress", "Reply to the IT team", "Look up help articles"] },
  { key: "manager", email: "manager@helpdesk.com", label: "Manager", icon: LineChart,
    can: ["See every team ticket", "Assign work to agents", "Watch team workload", "Read reports and history"] },
];
const GUEST = { key: "guest", label: "Your desk pass", can: ["Report a problem", "See who is on it", "Know when it's due", "Rate the fix"] };

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const still = useReducedMotion();
  const [form, setForm] = useState({ email: "", password: "" });
  const [show, setShow] = useState(false);
  const [loading, setLoading] = useState(false);
  const [torn, setTorn] = useState(false);
  const [error, setError] = useState("");

  const role = ROLES.find((r) => r.email === form.email.toLowerCase().trim());
  const pass = role || GUEST;

  const change = (e) => { setForm((p) => ({ ...p, [e.target.name]: e.target.value })); setError(""); };
  const useDemo = (r) => { setForm({ email: r.email, password: DEMO_PASSWORD }); setError(""); };

  const submit = async (e) => {
    e.preventDefault();
    if (!form.email || !form.password) { setError("Enter your email and password."); return; }
    setLoading(true);
    setError("");
    try {
      await login(form.email, form.password, () => {
        // Accepted: tear the stub off, then let them in. The ticket is hidden on small screens.
        if (still || window.innerWidth <= 1180) return undefined;
        setTorn(true);
        return new Promise((r) => setTimeout(r, TEAR_MS));
      });
      navigate("/dashboard");
    } catch (err) {
      setError(errorText(err, "That email and password don't match."));
      setLoading(false);
    }
  };

  return (
    <div className="door">
      <section className="desk">
        <div className="brand"><Logo />HelpDesk</div>
        <div className="desk-in">
          <div>
            <h1>Every IT problem gets a ticket.</h1>
            <p>Sign in to send one, fix one, or see how the team is doing. To look around first, take a demo pass.</p>
            <div className="roles" role="radiogroup" aria-label="Demo pass">
              {ROLES.map((r) => (
                <button key={r.key} type="button" className="choice" role="radio" aria-checked={role?.key === r.key} onClick={() => useDemo(r)}>
                  <r.icon size={18} />{r.label}
                </button>
              ))}
            </div>
          </div>
          <div className="printer">
            <div className="slot" />
            <div className="feed">
              <AnimatePresence mode="wait">
                <motion.div key={pass.key} {...print}>
                  <Ticket torn={torn} code={pass.label} stub={<strong>{role ? "Demo pass" : "Admit one"}</strong>}>
                    <div className="stack" style={{ gap: 18, paddingTop: 12 }}>
                      <div className="big">{pass.label}</div>
                      <ul>{pass.can.map((c) => <li key={c}><Check size={16} strokeWidth={2.6} />{c}</li>)}</ul>
                    </div>
                  </Ticket>
                </motion.div>
              </AnimatePresence>
            </div>
          </div>
        </div>
      </section>

      <section className="form-side">
        <div className="form-in">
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
            <button type="submit" className="btn primary block" disabled={loading}>{loading ? "Signing in" : role ? `Sign in as ${role.label}` : "Sign in"}</button>
          </form>
          <p className="muted">New here? <Link to="/register" className="linkish">Create an account</Link></p>
        </div>
      </section>
    </div>
  );
}
