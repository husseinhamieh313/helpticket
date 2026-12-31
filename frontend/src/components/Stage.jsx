import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import gsap from "gsap";
import { Observer } from "gsap/Observer";
import { ArrowLeft, ArrowRight, CircleCheck, Layers, Rows3 } from "lucide-react";
import { plural, slaState, useMedia } from "../lib/format";
import { still } from "../lib/motion";
import { Avatar, Thing } from "./ui";
import { Letters } from "./Shout";
import { setWash } from "./Wash";

gsap.registerPlugin(Observer);

const BEHIND = 5;   // cards drawn behind the top one
const SEGMENTS = 14; // more tickets than this get a counter instead of one step each
const STEP = 15.5;  // degrees between two cards on the wall
const TOSSED = { x: 820, y: -260, z: 60, rotation: 24, rotationX: 0, rotationY: 42, scale: 1, autoAlpha: 0, filter: "brightness(1)" };

/** What the stage says about a ticket. */
function faceOf(ticket, now, first, staff) {
  const s = slaState(ticket, now);
  if (!s) return { tone: "later", over: staff ? "No deadline" : "Your ticket", big: ["No", "rush"] };
  const over = {
    late: first ? (staff ? "Fix this first" : "Waiting the longest") : "Also late",
    soon: "Due within hours", today: "Due within a day", later: "There is time for this one",
  }[s.tone];
  return { tone: s.tone, over, big: [s.size, s.word] };
}

/**
 * The dashboard's opening screen: the most urgent ticket, its time in giant type, and the rest as a stack of cards.
 * `tickets` come sorted by urgency. `onResolve` saves and answers true, `onGone` runs once the card has left.
 */
export default function Stage({ tickets, now, staff, canCreate, onResolve, onGone }) {
  const phone = useMedia("(max-width: 900px)");
  const navigate = useNavigate();
  const [current, setCurrent] = useState(tickets[0]?.id ?? null);
  const [shown, setShown] = useState(null); // the ticket the giant words are about; follows `current` once the old words have left
  const [wall, setWall] = useState(false);
  const [middle, setMiddle] = useState(0);
  const [leaving, setLeaving] = useState(null);
  const [saving, setSaving] = useState(false);
  const root = useRef(null);
  const room = useRef(null);
  const deck = useRef(null);
  const words = useRef(null);
  const cards = useRef(new Map());
  const placed = useRef(new Map());
  const drag = useRef(0);
  const met = useRef(false); // the opening has played

  const list = useMemo(() => tickets.filter((t) => t.id !== leaving), [tickets, leaving]);
  const n = list.length;
  const at = Math.max(0, list.findIndex((t) => t.id === current));
  const top = list[at] || null;
  const topId = top?.id ?? null;
  const face = top ? faceOf(top, now, tickets[0]?.id === topId, staff) : { tone: "done" };
  const side = phone ? 1 : 3; // cards on each side of the wall's middle
  const lo = Math.min((n - 1) / 2, side - 0.5), hi = Math.max((n - 1) / 2, n - 0.5 - side);
  const mid = Math.max(lo, Math.min(hi, middle));

  // ── The colour ──
  useLayoutEffect(() => {
    const size = new ResizeObserver(() => setWash({ height: Math.round(root.current.getBoundingClientRect().bottom + window.scrollY) }));
    size.observe(root.current);
    return () => size.disconnect();
  }, []);
  useEffect(() => {
    const t = setTimeout(() => setWash({ tone: wall ? "ink" : face.tone, x: phone ? 0.5 : 0.74, y: phone ? 0.6 : 0.48 }), still() || shown === null ? 0 : 300);
    return () => clearTimeout(t);
  }, [face.tone, wall, phone]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── The words ──
  const key = wall ? "wall" : topId ?? "clear";
  useLayoutEffect(() => {
    if (shown === key) return undefined;
    if (shown === null || still()) { setShown(key); return undefined; }
    const run = gsap.timeline({ onComplete: () => setShown(key) })
      .to(words.current.querySelectorAll(".ch > i"), { yPercent: -112, duration: 0.42, ease: "power3.in", stagger: { amount: 0.1 } }, 0)
      .to(words.current.querySelectorAll(".a"), { y: -26, autoAlpha: 0, duration: 0.32, ease: "power2.in", stagger: 0.03 }, 0);
    return () => run.kill();
  }, [key, shown]);
  useLayoutEffect(() => {
    if (!shown || still()) return undefined;
    const run = gsap.timeline({ delay: met.current ? 0 : 0.4 })
      .fromTo(words.current.querySelectorAll(".ch > i"), { yPercent: 112 }, { yPercent: 0, duration: 0.95, ease: "expo.out", stagger: { amount: 0.2 } }, 0)
      .fromTo(words.current.querySelectorAll(".a"), { y: 34, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 0.8, ease: "expo.out", stagger: 0.08 }, 0.15);
    met.current = true;
    return () => run.kill();
  }, [shown]);
  const about = shown === "wall" || shown === "clear" ? null : list.find((t) => t.id === shown) || tickets.find((t) => t.id === shown);
  const say = about ? faceOf(about, now, tickets[0]?.id === about.id, staff) : null;

  // ── The cards ──
  const pose = useCallback((k) => {
    if (wall) {
      const a = ((k + at - mid) * STEP * Math.PI) / 180;
      const R = phone ? 1080 : 1230;
      const box = room.current.getBoundingClientRect(), out = root.current.getBoundingClientRect();
      const shift = out.left + out.width / 2 - (box.left + box.width / 2);
      const far = Math.abs(k + at - mid) > side + 0.1;
      return { x: shift + Math.sin(a) * R, y: phone ? 0 : 60, z: (phone ? -330 : -560) + (1 - Math.cos(a)) * R * 0.8, rotationX: 0, rotationY: (-a * 180) / Math.PI, rotation: 0, scale: phone ? 0.86 : 0.77, autoAlpha: far ? 0 : 1, filter: "brightness(1)" };
    }
    if (k < 0) return TOSSED;
    const m = phone ? 0.3 : 1;
    return { x: k * 74 * m - (phone ? 0 : 14), y: -k * (phone ? 16 : 30), z: -k * 150, rotationX: phone ? 0 : 3, rotationY: phone ? -6 : -20, rotation: k * 1.5, scale: 1, autoAlpha: k >= BEHIND ? 0 : 1, filter: `brightness(${1 - Math.min(k, BEHIND) * 0.07})` };
  }, [wall, at, mid, phone, side]);

  const from = wall ? Math.max(0, Math.floor(mid - side - 1)) : Math.max(0, at - 1);
  const to = wall ? Math.ceil(mid + side + 1) : at + BEHIND;
  const drawn = [...list.slice(from, to + 1)];
  const goner = leaving ? tickets.find((t) => t.id === leaving) : null;
  if (goner) drawn.unshift(goner);

  useLayoutEffect(() => {
    const quiet = still();
    const opening = !placed.current.size;
    const perspective = () => {
      if (!wall) return "50% 50%";
      const box = room.current.getBoundingClientRect(), out = root.current.getBoundingClientRect();
      return `${out.left + out.width / 2 - box.left}px 50%`;
    };
    if (quiet || opening) gsap.set(room.current, { perspectiveOrigin: perspective() });
    else gsap.to(room.current, { perspectiveOrigin: perspective(), duration: 1.1, ease: "power3.inOut", overwrite: true });
    if (!quiet) gsap.to(deck.current, { rotationX: 0, rotationY: 0, duration: 0.8, overwrite: "auto" });

    for (const [id, el] of cards.current) {
      const k = id === leaving ? -1 : list.findIndex((t) => t.id === id) - at;
      const next = id === leaving ? TOSSED : pose(k);
      const was = placed.current.get(id);
      const sign = `${JSON.stringify(next)}`;
      if (was?.sign === sign && !drag.current) continue;
      placed.current.set(id, { sign, k, hidden: !next.autoAlpha });
      gsap.killTweensOf(el);
      el.style.zIndex = id === leaving ? 70 : wall ? 40 - Math.round(Math.abs(k + at - mid)) : k < 0 ? 70 : 50 - k;
      if (quiet) { gsap.set(el, next); continue; }
      if (opening) {
        gsap.fromTo(el, { x: 900, y: 300, z: 300, rotationY: -70, rotationX: 20, rotation: 14, autoAlpha: 1 }, { ...next, duration: 1.35, ease: "expo.out", delay: 0.1 + (BEHIND - Math.min(k, BEHIND)) * 0.08 });
      } else if (!was) {
        gsap.set(el, wall ? { ...next, z: next.z - 300, autoAlpha: 0 } : { ...pose(k < 0 ? k : k + 1), autoAlpha: 0 });
        gsap.to(el, { ...next, duration: 0.95, ease: "expo.out", delay: wall && shown !== "wall" ? 0.4 : 0 }); // after the old words have left
      } else if (!wall && k < 0) {
        if (was.hidden) gsap.set(el, next);
        else {
          // Lifted off the stack, then thrown.
          gsap.timeline().to(el, { rotationX: 0, rotationY: 0, z: 120, filter: "brightness(1)", duration: 0.26, ease: "power2.out" })
            .to(el, { ...TOSSED, autoAlpha: 1, duration: 0.6, ease: "power2.in" }).set(el, { autoAlpha: 0 });
        }
      } else {
        gsap.to(el, { ...next, duration: wall ? 1.1 : 0.95, ease: wall ? "power3.inOut" : "back.out(1.25)", delay: wall || was.k <= 0 ? 0 : 0.26 + Math.max(0, k) * 0.05 });
      }
    }
    drag.current = 0;
    for (const id of placed.current.keys()) if (!cards.current.has(id)) placed.current.delete(id);
  });
  useEffect(() => () => { gsap.killTweensOf([...cards.current.values(), room.current, deck.current]); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // ── Moving through them ──
  const go = useCallback((step) => {
    if (wall) { setMiddle(Math.max(lo, Math.min(hi, mid + step))); return; }
    const next = list[at + step];
    if (next) setCurrent(next.id);
  }, [wall, list, at, mid, lo, hi]);
  const open = (id) => { setCurrent(id); setWall(false); };
  const flip = () => { setMiddle(at); setWall((w) => !w); if (phone) window.scrollTo({ top: 0, behavior: still() ? "auto" : "smooth" }); };

  useEffect(() => {
    const onKey = (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey || window.scrollY > window.innerHeight / 2 || e.target.closest?.("input, textarea, select, dialog, [role=img], .pop")) return;
      if (e.key === "ArrowRight") go(1);
      if (e.key === "ArrowLeft") go(-1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [go]);

  // Drag or swipe: throws the top card, or turns the wall.
  const act = useRef({});
  act.current = { go, wall, el: cards.current.get(topId), last: at >= n - 1, first: at === 0 };
  useEffect(() => {
    let moved = 0;
    const watch = Observer.create({
      target: room.current, type: "touch,pointer", dragMinimum: 8, lockAxis: true,
      onDragStart: () => { moved = 0; },
      onDrag: (self) => {
        if (self.axis === "y") return;
        moved += self.deltaX;
        const { wall: w, el } = act.current;
        if (!w && el && !still()) { gsap.killTweensOf(el); gsap.set(el, { x: `+=${self.deltaX}`, rotation: `+=${self.deltaX / 60}` }); }
      },
      onDragEnd: () => {
        const { wall: w, go: move, last, first } = act.current;
        const far = Math.abs(moved) > 90;
        drag.current = moved;
        if (Math.abs(moved) > 8) setTimeout(() => { moved = 0; }, 0);
        if (w) { if (far) move(moved < 0 ? 1 : -1); return; }
        if (far && moved > 0 && !last) move(1);
        else if (far && moved < 0 && !first) move(-1);
        if (!far || (moved > 0 ? last : first)) settle.current();
      },
    });
    const el = room.current;
    const stop = (e) => { if (Math.abs(moved) > 8) { e.preventDefault(); e.stopPropagation(); } };
    el.addEventListener("click", stop, true);
    return () => { watch.kill(); el.removeEventListener("click", stop, true); };
  }, []);
  const settle = useRef(() => {});
  settle.current = () => { const el = cards.current.get(topId); drag.current = 0; if (el) gsap.to(el, { ...pose(0), duration: still() ? 0 : 0.6, ease: "expo.out" }); };

  // The stack leans a little towards the pointer.
  const lean = (e) => {
    if (e.pointerType !== "mouse" || wall || still()) return;
    gsap.to(deck.current, { rotationY: (e.clientX / window.innerWidth - 0.6) * 16, rotationX: (0.5 - e.clientY / window.innerHeight) * 10, duration: 1.1, ease: "power3.out", overwrite: "auto" });
  };

  const resolve = async () => {
    if (saving || !top) return;
    setSaving(true);
    const id = top.id;
    const next = list[at + 1] || list[at - 1];
    const ok = await onResolve(top);
    setSaving(false);
    if (!ok) return;
    setLeaving(id);
    setCurrent(next?.id ?? null);
    setTimeout(() => { onGone(id); setLeaving(null); }, still() ? 0 : 1000);
  };

  return (
    <section ref={root} className={`stage${wall ? " on-wall" : ""}`} onPointerMove={lean} aria-label="Active tickets">
      <div ref={words} className={`words${shown === "wall" ? " wide" : ""}`} aria-live="polite">
        {about && say && (
          <>
            <p className="a eyebrow">{say.over}</p>
            <h1 className="shout time" style={{ "--n": Math.max(...say.big.map((w) => w.length)) }}><Letters lines={say.big} /></h1>
            <p className="a about"><Link to={`/tickets/${about.id}`}>{about.title}</Link></p>
          </>
        )}
        {shown === "wall" && <h1 className="shout wide"><Letters lines={[`${plural(n, "ticket")} left`]} /></h1>}
        {shown === "clear" && (
          <>
            <p className="a eyebrow">Nothing is waiting</p>
            <h1 className="shout time" style={{ "--n": 5 }}><Letters lines={["All", "clear"]} /></h1>
            <p className="a about">{canCreate ? <Link to="/tickets/new">Send a ticket</Link> : "New tickets show up here once they are assigned."}</p>
          </>
        )}
      </div>

      <div ref={room} className="deck-room">
        <div ref={deck} className="deck">
          {drawn.map((t) => {
            const live = !wall && t.id === topId && t.id !== leaving;
            return (
              <article key={t.id} ref={(el) => { if (el) cards.current.set(t.id, el); else cards.current.delete(t.id); }} className={`cd${live ? " live" : ""}`} data-t={slaState(t, now)?.tone || "later"} aria-hidden={live || wall ? undefined : true}>
                <div className="cd-in">
                  <div className="cd-top"><span className="kind-of"><Thing category={t.category} />{t.category}</span><span>{t.priority}</span></div>
                  <h2>{live ? <Link to={`/tickets/${t.id}`} draggable="false">{t.title}</Link> : t.title}</h2>
                  <div className="quote"><div className="row"><Avatar name={t.created_by_name} /><b className="clip">{t.created_by_name}</b></div><p>{t.description}</p></div>
                  <div className="row acts">
                    {staff && <button type="button" className="btn primary" disabled={!live || saving} onClick={resolve}><CircleCheck size={18} />{live && saving ? "Saving" : "Mark as resolved"}</button>}
                    <button type="button" className={`btn${staff ? "" : " primary"}`} disabled={!live} onClick={() => navigate(`/tickets/${t.id}#reply`)}>Reply</button>
                  </div>
                  {!live && t.id !== leaving && <button type="button" className="cover" tabIndex={wall ? 0 : -1} onClick={() => open(t.id)}><span className="sr">Show {t.title}</span></button>}
                </div>
              </article>
            );
          })}
        </div>
      </div>

      {n > 0 && (
        <div className="track">
          <button type="button" className="step" aria-label="Previous ticket" disabled={wall ? mid <= lo : at === 0} onClick={() => go(-1)}><ArrowLeft size={20} /></button>
          <button type="button" className="step" aria-label="Next ticket" disabled={wall ? mid >= hi : at >= n - 1} onClick={() => go(1)}><ArrowRight size={20} /></button>
          {!wall && (n <= SEGMENTS && !phone ? (
            <ol className="segs">{list.map((t, i) => <li key={t.id}><button type="button" aria-label={`Ticket ${i + 1} of ${n}: ${t.title}`} aria-current={i === at ? "step" : undefined} className={i <= at ? "on" : ""} onClick={() => setCurrent(t.id)}><i /></button></li>)}</ol>
          ) : <span className="num where">{at + 1} of {n}</span>)}
          {n > 1 && <button type="button" className="all" onClick={flip}>{wall ? <><Layers size={18} />One at a time</> : <><Rows3 size={18} />See all</>}</button>}
        </div>
      )}
    </section>
  );
}
