import React, { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Plus } from "lucide-react";
import api from "../utils/api";
import { useDebounced } from "../lib/format";
import { Modal, StatusGlyph } from "./ui";

export default function CommandPalette({ open, onClose, nav, canCreate }) {
  const navigate = useNavigate();
  const [q, setQ] = useState("");
  const [tickets, setTickets] = useState([]);
  const [at, setAt] = useState(0);
  const query = useDebounced(q.trim(), 160);

  useEffect(() => { if (open) { setQ(""); setAt(0); } }, [open]);
  useEffect(() => {
    if (!open || query.length < 2) { setTickets([]); return; }
    let live = true;
    api.get(`/tickets?${new URLSearchParams({ search: query })}`)
      .then((r) => live && setTickets(r.data.tickets.slice(0, 7))).catch(() => {});
    return () => { live = false; };
  }, [query, open]);

  const items = useMemo(() => {
    const has = (s) => s.toLowerCase().includes(q.trim().toLowerCase());
    return [
      ...tickets.map((t) => ({ key: t.id, to: `/tickets/${t.id}`, label: t.title, ref: t.reference_no, icon: <StatusGlyph status={t.status} /> })),
      ...(canCreate && has("New ticket") ? [{ key: "new", to: "/tickets/new", label: "New ticket", icon: <Plus size={17} /> }] : []),
      ...nav.filter((n) => has(n.label)).map(({ to, label, icon: Icon }) => ({ key: to, to, label, icon: <Icon size={17} /> })),
    ];
  }, [tickets, q, nav, canCreate]);
  const active = Math.min(at, items.length - 1);

  const go = (item) => { if (!item) return; onClose(); navigate(item.to); };
  const onKey = (e) => {
    if (e.key === "ArrowDown") { e.preventDefault(); setAt((active + 1) % items.length); }
    if (e.key === "ArrowUp") { e.preventDefault(); setAt((active - 1 + items.length) % items.length); }
    if (e.key === "Enter") { e.preventDefault(); go(items[active]); }
  };

  return (
    <Modal open={open} onClose={onClose} label="Find a ticket or page" className="palette">
      <input className="q" autoFocus value={q} onKeyDown={onKey} onChange={(e) => { setQ(e.target.value); setAt(0); }}
        placeholder="Type a ticket title, number or page" role="combobox" aria-label="Find a ticket or page"
        aria-expanded="true" aria-controls="palette-list" aria-activedescendant={items[active] ? `pal-${active}` : undefined} />
      <ul id="palette-list" role="listbox" aria-label="Results">
        {items.map((it, i) => (
          <li key={it.key} id={`pal-${i}`} role="option" aria-selected={i === active} onMouseMove={() => setAt(i)} onClick={() => go(it)}>
            {it.icon}<span className="clip">{it.label}</span>{it.ref && <span className="ref push">{it.ref}</span>}
          </li>
        ))}
        {!items.length && <li className="muted" aria-disabled="true">Nothing matches "{q}".</li>}
      </ul>
    </Modal>
  );
}
