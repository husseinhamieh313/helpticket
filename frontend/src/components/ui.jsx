import React, { useEffect, useId, useRef } from "react";
import { animate, motion, useReducedMotion } from "motion/react";
import { slaState, STATUS_COLOR } from "../lib/format";
import { iconOf } from "../lib/kinds";
import { EASE, spring } from "../lib/motion";
import { Hero } from "./Wash";
import Shout from "./Shout";

/** A coloured dot. The status name always stands beside it. */
export const StatusGlyph = ({ status }) => <i key={status} className="dot-s" aria-hidden="true" style={{ background: STATUS_COLOR[status] || "var(--faint)" }} />;
export const Status = ({ value }) => <span className="tag st" style={{ "--st": STATUS_COLOR[value] || "var(--faint)" }}><StatusGlyph status={value} />{value}</span>;
const LEVEL = { Low: 1, Medium: 2, High: 3, Critical: 4 };
/** Four bars, like signal strength. The word always stands beside them. */
export const Priority = ({ value }) => (
  <span className={`tag pr${value === "Critical" ? " critical" : ""}`}>
    <span className="level" aria-hidden="true">{[1, 2, 3, 4].map((n) => <i key={n} className={n <= (LEVEL[value] || 0) ? "on" : ""} />)}</span>{value}
  </span>
);

export function Sla({ ticket, now }) {
  const s = slaState(ticket, now);
  if (!s) return null;
  return <span className={`pill num ${s.tone}`} title={s.text}>{s.brief}</span>;
}

// Everyone keeps one colour, worked out from their name.
const SHADES = ["#454b5c", "#2f62d0", "#0a7565", "#a8470f", "#7a3fd1", "#b3263f", "#0b6f8f", "#805300"];
const shadeOf = (name) => SHADES[[...name].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 7) % SHADES.length];
export const Avatar = ({ name = "" }) => (
  <span className="avatar" aria-hidden="true" style={{ "--who": shadeOf(name) }}>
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
      duration: 1.1, ease: EASE,
      onUpdate: (n) => { last.current = n; if (ref.current) ref.current.textContent = format(n); },
    });
    return () => run.stop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, still]);
  return <span ref={ref} aria-label={String(format(value))}>{format(last.current)}</span>;
}

export function Head({ title, children, actions, tone }) {
  return (
    <Hero tone={tone}>
      <div>
        <Shout as="h1" lines={[title]} id={title} />
        {children && <p>{children}</p>}
      </div>
      {actions && <div className="acts">{actions}</div>}
    </Hero>
  );
}

/** The icon of a ticket's category. */
export function Thing({ category, className = "" }) {
  const Icon = iconOf(category);
  return <span className={`thing ${className}`} title={category || undefined}><Icon size={20} strokeWidth={1.8} aria-hidden="true" /></span>;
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
          {key === value && <motion.span layoutId={`seg${group}`} className="puck" transition={spring} />}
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
