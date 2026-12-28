import React, { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useReducedMotion } from "motion/react";
import { kindOf, stillOf } from "../lib/kinds";

/**
 * The live 3D desk. `stations` is [{ name, height, n, late }]. Each label is a real link,
 * so the desk works with a keyboard and a screen reader. If 3D can't start, pictures stand in.
 * `stage` receives the scene's controls (wave, refuse, enter).
 */
export default function Desk({ stations, to, top = 0, side = 0, stage, className = "", children }) {
  const canvas = useRef(null);
  const scene = useRef(null);
  const labels = useRef([]);
  const still = useReducedMotion();
  const [flat, setFlat] = useState(false);
  const [hover, setHover] = useState(-1);
  const names = stations.map((s) => s.name).join("|");
  const latest = useRef(stations);
  latest.current = stations; // the scene loads late, and must start from the numbers of that moment
  const toStage = () => latest.current.map((s) => ({ kind: kindOf(s.name), height: s.height, late: s.late }));

  useEffect(() => {
    let live = true;
    import("../lib/stage").then(({ createStage }) => {
      if (!live) return;
      scene.current = createStage(canvas.current, {
        stations: toStage(), still: !!still, top, side, onHover: setHover,
        onPick: to ? (i) => labels.current[i]?.click() : undefined,
        onLabels: (points) => points.forEach((p, i) => {
          const el = labels.current[i];
          if (!el) return;
          el.style.transform = `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px) translate(-50%, -100%)`;
          el.style.opacity = p.up ? 1 : 0;
        }),
      });
      if (stage) stage.current = scene.current;
    }).catch(() => live && setFlat(true));
    return () => { live = false; scene.current?.dispose(); scene.current = null; if (stage) stage.current = null; };
    // The scene is rebuilt only when the set of categories changes. Numbers go through update() below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [names, still, top, side]);

  const numbers = stations.map((s) => `${s.height}${s.late ? "!" : ""}`).join();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { scene.current?.update(toStage()); }, [numbers]);

  return (
    <div className={`desk3d${flat ? " flat" : ""} ${className}`}>
      {flat
        ? <div className="desk-flat" aria-hidden="true">{stations.map((s) => <img key={s.name} src={stillOf(s.name)} alt="" />)}</div>
        : <canvas ref={canvas} aria-hidden="true" />}
      {to && (
        <ul className="desk-labels">
          {stations.map((s, i) => (
            <li key={s.name}>
              <Link ref={(el) => { labels.current[i] = el; }} to={to(s)} className={`desk-label${hover === i ? " on" : ""}`}
                onFocus={() => scene.current?.hover(i)} onBlur={() => scene.current?.hover(-1)}
                onPointerEnter={() => scene.current?.hover(i)} onPointerLeave={() => scene.current?.hover(-1)}>
                <span>{s.name}</span><b className="num">{s.n}</b>{s.late > 0 && <em>{s.late} late</em>}
              </Link>
            </li>
          ))}
        </ul>
      )}
      {children}
    </div>
  );
}

/** The picture of a category's object. */
export const Thing = ({ category, size, className = "" }) => (
  <span className={`thing ${className}`} data-kind={kindOf(category)} style={size ? { width: size, height: size } : undefined}>
    <img src={stillOf(category)} alt="" loading="lazy" draggable={false} />
  </span>
);
