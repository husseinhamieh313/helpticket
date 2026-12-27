import React from "react";

/** Horizontal bars with the value at the tip, so no axis or legend is needed. */
export default function Bars({ data, format = (n) => n }) {
  const max = Math.max(1, ...data.map((d) => d.value));
  return (
    <ul className="bars">
      {data.map((d) => (
        <li key={d.name}>
          <span className="clip" title={d.name}>{d.name}</span>
          <span className="bar"><i style={{ width: `calc((100% - 64px) * ${d.value / max})`, background: d.color }} /><b>{format(d.value)}</b></span>
        </li>
      ))}
    </ul>
  );
}
