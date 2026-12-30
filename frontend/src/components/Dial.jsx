import React, { useEffect, useRef, useState } from "react";
import { useReducedMotion } from "motion/react";
import Gauge from "./Gauge";

/**
 * The live 3D dial. `markers` is [{ id, hours, title, text }], `faces` the three small dials.
 * It is a picture of facts the page also gives as text and links, so it is hidden from screen readers.
 * If 3D can't start, a drawn dial stands in. `dial` receives the controls (wind, refuse, enter).
 */
export default function Dial({ view, side = 0, faces, markers = [], active = null, onActive, onPick, dial, className = "" }) {
  const canvas = useRef(null);
  const live = useRef(null);
  const still = useReducedMotion();
  const [flat, setFlat] = useState(false);
  const [tip, setTip] = useState(null);
  const latest = useRef({});
  latest.current = { faces, markers, onActive, onPick }; // the scene loads late, and must start from the numbers of that moment

  useEffect(() => {
    let on = true;
    import("../lib/dial").then(({ createDial }) => {
      if (!on) return;
      live.current = createDial(canvas.current, {
        view, side, still: !!still, faces: latest.current.faces, markers: latest.current.markers,
        onHover: (id, at) => { setTip(id == null ? null : { id, ...at }); latest.current.onActive?.(id); },
        onPick: latest.current.onPick && ((id) => latest.current.onPick(id)),
      });
      if (dial) dial.current = live.current;
    }).catch(() => on && setFlat(true));
    return () => { on = false; live.current?.dispose(); live.current = null; if (dial) dial.current = null; };
    // Numbers go through the effects below, so the scene is built once.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view, side, still]);

  const faceKey = JSON.stringify(faces);
  const markerKey = markers.map((m) => `${m.id}:${m.hours.toFixed(1)}`).join();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { live.current?.faces(faces); }, [faceKey]);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { live.current?.markers(markers); }, [markerKey]);
  useEffect(() => { live.current?.hover(active); }, [active]);

  const named = tip && markers.find((m) => m.id === tip.id);
  return (
    <div className={`dial3d ${className}`} aria-hidden="true">
      {flat ? <Gauge share={0.25} size={320} title={String(faces[0].value)} text={faces[0].label} /> : <canvas ref={canvas} />}
      {named && <div className="dial-tip" style={{ left: tip.x, top: tip.y }}><strong>{named.title}</strong><span>{named.text}</span></div>}
    </div>
  );
}
