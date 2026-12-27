import React from "react";
import { Link } from "react-router-dom";
import { STATUSES, STATUS_COLOR } from "../lib/format";
import { StatusGlyph } from "./ui";

/** All tickets as one bar, split by status. The legend carries every count. */
export default function Flow({ tickets }) {
  const parts = STATUSES.map((name) => ({ name, n: tickets.filter((t) => t.status === name).length }));
  return (
    <>
      <div className="flow" aria-hidden="true">
        {parts.filter((p) => p.n).map((p) => (
          <i key={p.name} title={`${p.name}: ${p.n}`} style={{ flex: `${p.n} 1 0`, background: STATUS_COLOR[p.name] }} />
        ))}
        {!tickets.length && <i style={{ flex: 1, background: "var(--line)" }} />}
      </div>
      <div className="legend">
        {parts.map((p) => (
          <Link key={p.name} to={`/tickets?status=${encodeURIComponent(p.name)}`}>
            <StatusGlyph status={p.name} />{p.name} <b>{p.n}</b>
          </Link>
        ))}
      </div>
    </>
  );
}
