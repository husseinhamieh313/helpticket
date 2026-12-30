import React, { useEffect, useId, useRef } from "react";
import { animate, motion, useReducedMotion } from "motion/react";
import { slaState } from "../lib/format";
import { iconOf } from "../lib/kinds";
import { EASE, spring } from "../lib/motion";

/** Status is shape plus colour: the ring fills as the ticket moves along. */
export function StatusGlyph({ status, size = 15 }) {
  const c = {
    Open: "var(--s-open)", "In Progress": "var(--s-progress)", Pending: "var(--s-pending)",
    Resolved: "var(--s-resolved)", Closed: "var(--s-closed)",
  }[status] || "var(--faint)";
  const solid = status === "Resolved" || status === "Closed";
  return (
    <svg key={status} className="glyph-pop" width={size} height={size} viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <circle cx="8" cy="8" r="6.4" stroke={c} strokeWidth="2.2" fill={solid ? c : "none"} />
      {status === "In Progress" && <path d="M8 4.4a3.6 3.6 0 0 1 0 7.2z" fill={c} />}
      {status === "Pending" && <path d="M6.4 5.8v4.4M9.6 5.8v4.4" stroke={c} strokeWidth="1.8" />}
      {status === "Resolved" && <path d="M5 8.2l2.1 2.1L11 6.2" stroke="var(--surface)" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />}
      {status === "Closed" && <path d="M5.3 8h5.4" stroke="var(--surface)" strokeWidth="1.9" strokeLinecap="round" />}
    </svg>
  );
}
export const Status = ({ value }) => <span className="tag"><StatusGlyph status={value} />{value}</span>;

const LEVEL = { Low: 1, Medium: 2, High: 3, Critical: 4 };
export function Priority({ value }) {
  const n = LEVEL[value] || 0;
  return (
    <span className={`tag${n === 4 ? " critical" : ""}`}>
      <svg width="15" height="14" viewBox="0 0 15 14" fill="currentColor" aria-hidden="true">
        {[1, 2, 3, 4].map((i) => (
          <rect key={i} x={(i - 1) * 4} y={14 - (2 + i * 3)} width="2.8" height={2 + i * 3} rx="0.8" opacity={i <= n ? 1 : 0.25} />
        ))}
      </svg>
      {value}
    </span>
  );
}

export function Sla({ ticket, now }) {
  const s = slaState(ticket, now);
  if (!s) return null;
  return (
    <span className={`sla ${s.tone}`}>
      <span className="num">{s.text}</span>
      <span className="track"><span className="fill" style={{ transform: `scaleX(${s.share})` }} /></span>
    </span>
  );
}

export const Avatar = ({ name = "" }) => (
  <span className="avatar" aria-hidden="true">
    {name.split(" ").filter(Boolean).map((n) => n[0]).join("").toUpperCase().slice(0, 2) || "?"}
  </span>
);

/** Counts up to its value, and from the old value to the new one after a refresh. */
export function Count({ value, format = (n) => Math.round(n) }) {
  const ref = useRef(null);
  const last = useRef(0);
  const still = useReducedMotion();
  useEffect(() => {
    if (still) { last.current = value; ref.current.textContent = format(value); return; }
    const run = animate(last.current, value, {
      duration: 0.7, ease: EASE,
      onUpdate: (n) => { last.current = n; if (ref.current) ref.current.textContent = format(n); },
    });
    return () => run.stop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, still]);
  return <span ref={ref} aria-label={String(format(value))}>{format(last.current)}</span>;
}

export function Head({ title, children, actions }) {
  return (
    <header className="head">
      <div>
        <h1>{title}</h1>
        {children && <p>{children}</p>}
      </div>
      {actions && <div className="acts">{actions}</div>}
    </header>
  );
}

/** The icon of a ticket's category. */
export function Thing({ category, className = "" }) {
  const Icon = iconOf(category);
  return <span className={`thing ${className}`} title={category || undefined}><Icon size={19} strokeWidth={1.7} aria-hidden="true" /></span>;
}

export const Empty = ({ icon: Icon, title, children }) => (
  <div className="empty">
    {Icon && <Icon size={30} strokeWidth={1.6} />}
    <h3>{title}</h3>
    {children && <div>{children}</div>}
  </div>
);

export function Loading({ rows = 5, label = "Loading" }) {
  return (
    <div className="stack" style={{ padding: 20 }} role="status">
      <span className="sr">{label}</span>
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="skel" style={{ height: 18, width: `${92 - ((i * 17) % 40)}%` }} />
      ))}
    </div>
  );
}

/** Connects a label, its control and its error message. */
export function Field({ label, error, hint, children }) {
  const id = useId();
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      {React.cloneElement(children, { id, "aria-invalid": error ? true : undefined, "aria-describedby": error || hint ? `${id}-m` : undefined })}
      {(error || hint) && <span id={`${id}-m`} className={error ? "err" : "small muted"}>{error || hint}</span>}
    </div>
  );
}

export function Tabs({ tabs, value, onChange, label }) {
  const group = useId();
  const move = (e) => {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (!step) return;
    const i = tabs.findIndex((t) => t.key === value);
    const next = (i + step + tabs.length) % tabs.length;
    onChange(tabs[next].key);
    e.currentTarget.children[next].focus();
  };
  return (
    <div className="tabs" role="tablist" aria-label={label} onKeyDown={move}>
      {tabs.map((t) => (
        <button key={t.key} type="button" role="tab" aria-selected={t.key === value} tabIndex={t.key === value ? 0 : -1} onClick={() => onChange(t.key)}>
          {t.label}{t.count != null && <span className="muted num"> {t.count}</span>}
          {t.key === value && <motion.span layoutId={`ink${group}`} className="ink" transition={spring} />}
        </button>
      ))}
    </div>
  );
}

export function Segmented({ options, value, onChange, label }) {
  const group = useId();
  return (
    <div className="seg" role="group" aria-label={label}>
      {options.map(({ key, label: text, icon: Icon }) => (
        <button key={key} type="button" aria-pressed={key === value} onClick={() => onChange(key)}>
          {key === value && <motion.span layoutId={`seg${group}`} className="pill" transition={spring} />}
          {Icon && <Icon size={16} />}<span>{text}</span>
        </button>
      ))}
    </div>
  );
}

/** Native dialog: the browser handles focus, Escape and the backdrop. */
export function Modal({ open, onClose, label, className, children }) {
  const ref = useRef(null);
  useEffect(() => {
    const d = ref.current;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog ref={ref} className={className} aria-label={label} onClose={onClose}
      onMouseDown={(e) => { if (e.target === ref.current) onClose(); }}>
      {children}
    </dialog>
  );
}
