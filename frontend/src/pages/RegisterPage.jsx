import React, { useEffect, useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { motion } from "motion/react";
import { CircleAlert, Eye, EyeOff } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { errorText } from "../lib/format";
import { print } from "../lib/motion";
import { Field } from "../components/ui";
import { Logo } from "../components/Shell";
import Ticket from "../components/Ticket";

const DEPARTMENTS = ["IT", "Finance", "HR", "Operations", "Marketing", "Sales", "Engineering", "Other"];
const LEVELS = [
  { label: "", color: "" }, { label: "Weak", color: "var(--danger)" }, { label: "Fair", color: "var(--paper)" },
  { label: "Good", color: "var(--s-open)" }, { label: "Strong", color: "var(--good)" },
];
const strengthOf = (p) => (p ? [p.length >= 8, /[A-Z]/.test(p), /[0-9]/.test(p), /[^A-Za-z0-9]/.test(p)].filter(Boolean).length : 0);

export default function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ full_name: "", email: "", password: "", confirm_password: "", department: "" });
  const [show, setShow] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);

  const change = (e) => { setForm((p) => ({ ...p, [e.target.name]: e.target.value })); setError(""); };
  const score = strengthOf(form.password);
  const mismatch = form.confirm_password && form.confirm_password !== form.password;

  useEffect(() => {
    if (!done) return;
    const t = setTimeout(() => navigate("/login"), 2800);
    return () => clearTimeout(t);
  }, [done, navigate]);

  const submit = async (e) => {
    e.preventDefault();
    const { full_name, email, password, department } = form;
    if (!full_name || !email || !password) return setError("Fill in your name, email and password.");
    if (password !== form.confirm_password) return setError("The two passwords don't match.");
    if (password.length < 8) return setError("Use at least 8 characters in your password.");
    if (!/[A-Z]/.test(password)) return setError("Add an uppercase letter to your password.");
    if (!/[0-9]/.test(password)) return setError("Add a number to your password.");
    setLoading(true);
    try {
      await register({ full_name, email, password, department });
      setDone(true);
    } catch (err) {
      setError(errorText(err, "The account wasn't created. Try again."));
      setLoading(false);
    }
  };

  return (
    <div className="door" style={{ gridTemplateColumns: "minmax(0, 1fr)" }}>
      <section className="desk">
        <Link to="/login" className="brand"><Logo />HelpDesk</Link>
        {done ? (
          <div className="done" role="status">
            <div>
              <h1>You're in.</h1>
              <p className="muted" style={{ marginTop: 12 }}>Your account is ready. Taking you to sign in.</p>
            </div>
            <div className="printer" style={{ maxWidth: 340, minHeight: 0 }}>
              <div className="slot" />
              <div className="feed">
                <motion.div {...print}>
                  <Ticket code={form.email} stub={<strong>{form.department || "Staff"}</strong>}>
                    <div className="big" style={{ paddingTop: 12 }}>{form.full_name}</div>
                    <p className="soft" style={{ marginTop: 10, overflowWrap: "anywhere" }}>{form.email}</p>
                  </Ticket>
                </motion.div>
              </div>
            </div>
          </div>
        ) : (
          <div className="stack" style={{ maxWidth: 520, width: "100%", margin: "0 auto", alignContent: "center", gap: 24 }}>
            <h1 style={{ fontSize: 36 }}>Create your account</h1>
            {error && <div className="note bad" role="alert"><CircleAlert size={17} />{error}</div>}
            <form onSubmit={submit} noValidate>
              <div className="pair">
                <Field label="Full name"><input className="input" name="full_name" value={form.full_name} onChange={change} autoComplete="name" /></Field>
                <Field label="Department (optional)">
                  <select className="input" name="department" value={form.department} onChange={change}>
                    <option value="">Choose one</option>
                    {DEPARTMENTS.map((d) => <option key={d}>{d}</option>)}
                  </select>
                </Field>
              </div>
              <Field label="Email address"><input className="input" type="email" name="email" value={form.email} onChange={change} placeholder="you@company.com" autoComplete="email" /></Field>
              <div className="field">
                <label htmlFor="new-password">Password</label>
                <div className="with-icon">
                  <input id="new-password" className="input" style={{ paddingLeft: 12, paddingRight: 44 }} type={show ? "text" : "password"} name="password" value={form.password} onChange={change} autoComplete="new-password" aria-describedby="pw-help" />
                  <button type="button" className="icon-btn" aria-label={show ? "Hide password" : "Show password"} onClick={() => setShow((s) => !s)}>{show ? <EyeOff size={18} /> : <Eye size={18} />}</button>
                </div>
                <div className="strength" aria-hidden="true">{[1, 2, 3, 4].map((i) => <i key={i} style={i <= score ? { background: LEVELS[score].color } : undefined} />)}</div>
                <span id="pw-help" className="small muted">{score ? `${LEVELS[score].label}. ` : ""}At least 8 characters, with one uppercase letter and one number.</span>
              </div>
              <Field label="Repeat password" error={mismatch ? "The two passwords don't match." : ""}>
                <input className="input" type="password" name="confirm_password" value={form.confirm_password} onChange={change} autoComplete="new-password" />
              </Field>
              <button type="submit" className="btn primary block" disabled={loading}>{loading ? "Creating account" : "Create account"}</button>
            </form>
            <p className="muted">Already have an account? <Link to="/login" className="linkish">Sign in</Link></p>
          </div>
        )}
      </section>
    </div>
  );
}
