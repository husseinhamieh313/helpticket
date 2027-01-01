import React, { useEffect, useId, useRef, useState } from "react";
import { ArrowRight, Check, ChevronDown, UserPlus, UserMinus } from "lucide-react";
import { plural } from "../lib/format";
import { Avatar } from "./ui";

const loadOf = (a) => Number(a.active_tickets ?? a.active_count) || 0;

/** A person with a small label above the name. Without a name it shows an empty place. */
export function Person({ label, name, you, none = "Nobody yet" }) {
  return (
    <span className={`person${name ? "" : " vacant"}`} title={name || none}>
      {name ? <Avatar key={name} name={name} /> : <span className="avatar hole" aria-hidden="true"><UserPlus size={17} /></span>}
      <span className="who-is"><span className="by">{label}</span><b className="clip">{name ? (you ? "You" : name) : none}</b></span>
    </span>
  );
}

/** Who a ticket came from and who has it now. Pass `owner` to put a button in the second place. */
export function Handoff({ ticket, me, owner }) {
  return (
    <div className="handoff">
      <Person label="From" name={ticket.created_by_name} you={me && ticket.created_by_id === me} />
      <ArrowRight className="to" size={17} aria-hidden="true" />
      {owner || <Person label="With" name={ticket.assigned_to_name} you={me && ticket.assigned_to_id === me} />}
    </div>
  );
}

/**
 * The button that shows who has a ticket and hands it to someone else.
 * The menu is a native popover: the browser closes it on Escape or a click elsewhere.
 */
export function OwnerPicker({ agents, value, name, label = "With", none = "Nobody yet", what, onPick, canClear, busy }) {
  const id = useId();
  const button = useRef(null);
  const menu = useRef(null);
  const [open, setOpen] = useState(false);
  const most = Math.max(1, ...agents.map(loadOf));

  useEffect(() => {
    const el = menu.current;
    const place = (e) => {
      if (e.newState !== "open") { setOpen(false); return; }
      const r = button.current.getBoundingClientRect();
      const width = Math.min(330, window.innerWidth - 20);
      const below = window.innerHeight - r.bottom;
      const up = below < 340 && r.top > below;
      Object.assign(el.style, {
        width: `${width}px`, left: `${Math.max(10, Math.min(r.left, window.innerWidth - width - 10))}px`,
        top: up ? "auto" : `${r.bottom + 8}px`, bottom: up ? `${window.innerHeight - r.top + 8}px` : "auto",
        maxHeight: `${(up ? r.top : below) - 20}px`, transformOrigin: up ? "20% 100%" : "20% 0",
      });
      setOpen(true);
    };
    el.addEventListener("beforetoggle", place);
    return () => el.removeEventListener("beforetoggle", place);
  }, []);

  // It stands still on the screen, so it closes when the page moves under it.
  useEffect(() => {
    if (!open) return;
    (menu.current.querySelector("[aria-pressed=true]") || menu.current.querySelector("button"))?.focus({ preventScroll: true });
    const close = (e) => { if (!menu.current?.contains(e.target)) menu.current?.hidePopover(); };
    window.addEventListener("scroll", close, true);
    return () => window.removeEventListener("scroll", close, true);
  }, [open]);

  const pick = (agent) => { menu.current.hidePopover(); if (String(agent?.id ?? "") !== String(value ?? "")) onPick(agent); };
  const move = (e) => {
    const step = { ArrowDown: 1, ArrowUp: -1 }[e.key];
    if (!step) return;
    e.preventDefault();
    const all = [...menu.current.querySelectorAll("button")];
    all[(all.indexOf(document.activeElement) + step + all.length) % all.length]?.focus();
  };

  return (
    <span className="owner" onClick={(e) => e.stopPropagation()}>
      <button ref={button} type="button" className={`owner-btn${name ? "" : " vacant"}`} popovertarget={id} aria-expanded={open} disabled={busy}
        aria-label={`${what ? `${what}: ` : ""}${name ? `with ${name}. Change` : `${none}. Choose someone`}`}>
        <Person label={label} name={name} none={none} />
        <ChevronDown className="chev" size={17} aria-hidden="true" />
      </button>
      <div ref={menu} id={id} popover="auto" className="picker" role="group" aria-label="Agents" onKeyDown={move}>
        {open && (
          <>
            <p className="by">Hand it to</p>
            {agents.map((a, i) => {
              const n = loadOf(a);
              const on = String(a.id) === String(value ?? "");
              return (
                <button key={a.id} type="button" aria-pressed={on} style={{ "--i": i }} onClick={() => pick(a)}>
                  <Avatar name={a.full_name} />
                  <span className="who-is">
                    <b className="clip">{a.full_name}</b>
                    <span className="by">{n ? plural(n, "active ticket") : "Free now"}</span>
                    <span className="load"><i className={n ? "" : "full"} style={{ transform: `scaleX(${n / most})` }} /></span>
                  </span>
                  {on && <Check size={19} />}
                </button>
              );
            })}
            {!agents.length && <p className="muted small" style={{ padding: 10 }}>There are no agents yet. Add one on the Team page.</p>}
            {canClear && value && <button type="button" className="clear" style={{ "--i": agents.length }} onClick={() => pick(null)}><span className="avatar hole"><UserMinus size={17} /></span><b>Leave it with nobody</b></button>}
          </>
        )}
      </div>
    </span>
  );
}
