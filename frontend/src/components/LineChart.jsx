import React, { useState } from "react";
import { motion } from "motion/react";
import { EASE } from "../lib/motion";

const W = 1100, H = 250, L = 30, R = 10, T = 12, B = 28;

/** Daily counts as lines. Hover, or focus and use the arrow keys, to read a day. */
export default function LineChart({ data, series, label }) {
  const [at, setAt] = useState(null);
  const peak = Math.max(...data.flatMap((d) => series.map((s) => d[s.key])), 1);
  const step = Math.max(1, Math.ceil(peak / 4));
  const top = step * Math.ceil(peak / step);
  const x = (i) => L + (i * (W - L - R)) / (data.length - 1);
  const y = (v) => T + (1 - v / top) * (H - T - B);
  const ticks = Array.from({ length: top / step + 1 }, (_, i) => i * step);
  const find = (e) => {
    const box = e.currentTarget.getBoundingClientRect();
    const px = ((e.clientX - box.left) / box.width) * W;
    setAt(Math.max(0, Math.min(data.length - 1, Math.round(((px - L) / (W - L - R)) * (data.length - 1)))));
  };
  const key = (e) => {
    const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (d) { e.preventDefault(); setAt((a) => Math.max(0, Math.min(data.length - 1, (a ?? data.length - 1) + (a == null ? 0 : d)))); }
  };

  return (
    <div>
      <div className="row small muted" style={{ gap: 18, marginBottom: 10 }}>
        {series.map((s) => <span key={s.key}><span className="key" style={{ background: s.color }} />{s.key}</span>)}
      </div>
      <div className="chart">
        <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label} tabIndex={0} onPointerMove={find} onPointerLeave={() => setAt(null)} onKeyDown={key} onBlur={() => setAt(null)}>
          {ticks.map((t) => (
            <g key={t}><line x1={L} x2={W - R} y1={y(t)} y2={y(t)} stroke="var(--line)" /><text x={L - 10} y={y(t) + 4} textAnchor="end">{t}</text></g>
          ))}
          {data.map((d, i) => (data.length - 1 - i) % 3 === 0 && <text key={d.label} x={x(i)} y={H - 6} textAnchor={i === data.length - 1 ? "end" : "middle"}>{d.label}</text>)}
          {at != null && <line x1={x(at)} x2={x(at)} y1={T} y2={H - B} stroke="var(--faint)" />}
          {series.map((s, n) => (
            <motion.path key={s.key} d={data.map((d, i) => `${i ? "L" : "M"}${x(i)} ${y(d[s.key])}`).join("")} fill="none" stroke={s.color} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round"
              initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.9, ease: EASE, delay: n * 0.12 }} />
          ))}
          {at != null && series.map((s) => <circle key={s.key} cx={x(at)} cy={y(data[at][s.key])} r="4.5" fill={s.color} stroke="var(--surface)" strokeWidth="2" />)}
        </svg>
        {at != null && (
          <div className="tip" aria-live="polite" style={{ left: `${(x(at) / W) * 100}%`, transform: `translateX(${at > data.length / 2 ? "calc(-100% - 12px)" : "12px"})` }}>
            <strong>{data[at].label}</strong>
            {series.map((s) => <div key={s.key}><span className="key" style={{ background: s.color }} />{s.key} <b className="num">{data[at][s.key]}</b></div>)}
          </div>
        )}
      </div>
      <details style={{ marginTop: 12 }}>
        <summary>Show as a table</summary>
        <table style={{ marginTop: 8 }}>
          <thead><tr><th>Day</th>{series.map((s) => <th key={s.key}>{s.key}</th>)}</tr></thead>
          <tbody>{data.map((d) => <tr key={d.label}><td>{d.label}</td>{series.map((s) => <td key={s.key} className="num">{d[s.key]}</td>)}</tr>)}</tbody>
        </table>
      </details>
    </div>
  );
}
