import React, { useId, useMemo, useState } from "react";
import { motion } from "motion/react";
import { STATUS_COLOR, ACTIVE, plural } from "../lib/format";
import { EASE } from "../lib/motion";
import { Link } from "react-router-dom";
import { Count, StatusGlyph } from "./ui";

const DAY = 86400000;
const POINTS = 12;
const W = 560, H = 200;

/** Solved tickets as a running total, over the shortest period that has any. */
function summary(tickets) {
  const now = Date.now();
  const times = tickets.filter((t) => t.resolved_at).map((t) => new Date(t.resolved_at).getTime());
  const since = (from, to = now) => times.filter((x) => x > from && x <= to).length;
  const days = [30, 90, 365].find((d) => since(now - d * DAY)) || 30;
  const start = now - days * DAY;
  return {
    days, total: since(start), before: since(start - days * DAY, start),
    points: Array.from({ length: POINTS }, (_, i) => {
      const at = start + (i * days * DAY) / (POINTS - 1);
      return { n: since(start, at), label: new Date(at).toLocaleDateString(undefined, { day: "numeric", month: "short" }) };
    }),
  };
}

export default function Solved({ tickets }) {
  const id = useId().replace(/:/g, "");
  const [at, setAt] = useState(null);
  const { days, total, before, points } = useMemo(() => summary(tickets), [tickets]);
  const x = (i) => (i * W) / (POINTS - 1);
  const y = (n) => H - 12 - (n / Math.max(1, total)) * (H - 34);
  const line = points.map((p, i) => (i ? `C${x(i - 0.5)} ${y(points[i - 1].n)} ${x(i - 0.5)} ${y(p.n)} ${x(i)} ${y(p.n)}` : `M0 ${y(p.n)}`)).join("");
  const more = before > 0 ? Math.round(((total - before) / before) * 100) : 0;
  const active = ACTIVE.map((name) => ({ name, n: tickets.filter((t) => t.status === name).length }));

  const find = (e) => {
    const box = e.currentTarget.getBoundingClientRect();
    setAt(Math.max(0, Math.min(POINTS - 1, Math.round(((e.clientX - box.left) / box.width) * (POINTS - 1)))));
  };
  const key = (e) => {
    const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (d) { e.preventDefault(); setAt((a) => Math.max(0, Math.min(POINTS - 1, a == null ? POINTS - 1 : a + d))); }
  };

  return (
    <section className="panel pad solved">
      <header className="row">
        <div>
          <h2>Tickets solved</h2>
          <div className="figure"><Count value={total} /></div>
          <p className="muted">in the last {days === 365 ? "year" : `${days} days`}{before > 0 && `, ${total >= before ? "up" : "down"} from ${before}`}</p>
        </div>
        {more > 0 && <span className="pill good push">{more}% more</span>}
      </header>
      {total > 0 ? (
        <div className="area" role="img" tabIndex={0} aria-label={`${plural(total, "ticket")} solved in the last ${days} days`}
          onPointerMove={find} onPointerLeave={() => setAt(null)} onKeyDown={key} onBlur={() => setAt(null)}>
          <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" aria-hidden="true">
            <defs>
              <linearGradient id={`${id}s`} gradientUnits="userSpaceOnUse" x2={W}><stop stopColor="#f4622f" /><stop offset=".5" stopColor="#ee3a78" /><stop offset="1" stopColor="#5a6bff" /></linearGradient>
              <linearGradient id={`${id}f`} x2="0" y2="1"><stop stopColor="#ee3a78" stopOpacity=".22" /><stop offset="1" stopColor="#5a6bff" stopOpacity="0" /></linearGradient>
            </defs>
            <motion.path d={`${line}L${W} ${H}L0 ${H}Z`} fill={`url(#${id}f)`} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.9, delay: 1 }} />
            <path className="draw" pathLength="1" d={line} fill="none" stroke={`url(#${id}s)`} strokeWidth="4" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
          </svg>
          {at != null && (
            <>
              <i className="mark" style={{ left: `${(x(at) / W) * 100}%`, top: `${(y(points[at].n) / H) * 100}%` }} />
              <div className="tip" aria-live="polite" style={{ left: `${(x(at) / W) * 100}%`, top: `${(y(points[at].n) / H) * 100}%`, "--x": at > POINTS / 2 ? "calc(-100% - 14px)" : "14px" }}><strong className="num">{points[at].n}</strong> solved by {points[at].label}</div>
            </>
          )}
        </div>
      ) : <p className="muted area none">The line starts with the first ticket you solve.</p>}
      <div className="flow" aria-hidden="true">
        {active.filter((s) => s.n).map((s) => <i key={s.name} style={{ flex: `${s.n} 1 0`, background: STATUS_COLOR[s.name] }} />)}
        {!active.some((s) => s.n) && <i style={{ flex: 1, background: "var(--line)" }} />}
      </div>
      <div className="legend">
        {active.map((s) => <Link key={s.name} to={`/tickets?status=${encodeURIComponent(s.name)}`}><StatusGlyph status={s.name} />{s.name} <b>{s.n}</b></Link>)}
      </div>
    </section>
  );
}
