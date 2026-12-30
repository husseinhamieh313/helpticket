import React, { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Star } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import api from "../utils/api";
import { ago, isActive, plural, slaState, useNow } from "../lib/format";
import { Count, Empty, Loading, Status, Thing } from "../components/ui";
import Dial from "../components/Dial";
import Flow from "../components/Flow";

const HOUR = 3600000;
const SOON = 6; // hours, the same stretch the dial's orange arc covers

export default function DashboardPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const now = useNow();
  const [tickets, setTickets] = useState(null);
  const [rating, setRating] = useState({ average: null, count: 0 });
  const [error, setError] = useState(false);
  const [active, setActive] = useState(null); // the ticket under the pointer, on the dial or in the list

  useEffect(() => {
    api.get("/tickets").then((r) => setTickets(r.data.tickets || [])).catch(() => { setError(true); setTickets([]); });
    api.get("/tickets/ratings/summary").then((r) => setRating(r.data)).catch(() => {});
  }, []);

  const { open, late, today, later } = useMemo(() => {
    const act = (tickets || []).filter(isActive)
      .map((t) => ({ ...t, hours: t.sla_deadline ? (new Date(t.sla_deadline) - now) / HOUR : Infinity }))
      .sort((a, b) => a.hours - b.hours);
    return {
      open: act, late: act.filter((t) => t.hours <= 0),
      today: act.filter((t) => t.hours > 0 && t.hours <= 24), later: act.filter((t) => t.hours > 24),
    };
  }, [tickets, now]);

  const agent = user.role === "IT Support Agent"; // every ticket an agent sees already has an agent: them
  const third = agent ? { value: today.filter((t) => t.hours <= SOON).length, label: "due soon" }
    : { value: open.filter((t) => !t.assigned_to_id).length, label: "no agent" };
  const faces = [
    { value: tickets ? open.length : "", label: "active" },
    { value: tickets ? late.length : "", label: "late", hot: late.length > 0 },
    { ...third, value: tickets ? third.value : "" },
  ];
  const markers = today.slice(0, 40).map((t) => ({ id: t.id, hours: t.hours, title: t.title, text: slaState(t, now)?.text }));

  const canCreate = ["Employee", "Admin"].includes(user.role);
  const hour = new Date(now).getHours();
  const hello = `Good ${hour < 12 ? "morning" : hour < 18 ? "afternoon" : "evening"}, ${user.full_name?.split(" ")[0]}`;

  const group = (title, list, max, more) => list.length > 0 && (
    <section>
      <header className="row"><h2>{title}</h2>{list.length > max && <Link className="linkish push small" to={more}>All {list.length}</Link>}</header>
      <ul className="due">
        {list.slice(0, max).map((t) => (
          <li key={t.id}>
            <Link to={`/tickets/${t.id}`} className={active === t.id ? "on" : ""}
              onPointerEnter={() => setActive(t.id)} onPointerLeave={() => setActive(null)} onFocus={() => setActive(t.id)} onBlur={() => setActive(null)}>
              <span className="clip">{t.title}</span>
              <span className={`num ${t.hours <= 0 ? "late" : t.hours <= SOON ? "soon" : ""}`}>{slaState(t, now)?.text || "No deadline"}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );

  return (
    <div className="page dash">
      <div className="watch">
        <Dial view="front" faces={faces} markers={markers} active={active} onActive={setActive} onPick={(id) => navigate(`/tickets/${id}`)} />
        <div className="agenda">
          <div>
            <h1>{hello}</h1>
            {tickets && (
              <p className="sum">
                {open.length ? <><Link to="/tickets">{plural(open.length, "active ticket")}</Link>{late.length > 0 && <>, <Link className="late" to="/tickets?late=1">{late.length} late</Link></>}{third.value > 0 && `, ${third.value} ${agent ? "due soon" : "without an agent"}`}.</> : "Nothing is waiting."}
              </p>
            )}
          </div>
          {error && <div className="note bad" role="alert">Your tickets didn't load. Check the connection and refresh the page.</div>}
          {!tickets ? <Loading rows={6} label="Loading your tickets" /> : (
            <>
              {group("Late", late, 3, "/tickets?late=1")}
              {group("Next 24 hours", today, 6, "/tickets")}
              {group("Later", later, late.length + today.length > 6 ? 1 : 3, "/tickets")}
              {today.length > 0 && <p className="small muted dial-key">Each marker on the dial is a ticket, set at the hour it is due. Orange is due within {SOON} hours.</p>}
              {!open.length && !error && <Empty icon={undefined} title="All clear">{canCreate ? <Link className="linkish" to="/tickets/new">Send a ticket</Link> : "New tickets show up here once they are assigned."}</Empty>}
            </>
          )}
        </div>
      </div>

      {tickets?.length > 0 && (
        <>
          <section className="pulse" aria-label="Tickets by status">
            <div><h2>Where tickets are now</h2><Flow tickets={tickets} /></div>
            <div className="rate">
              <div className="figure row" style={{ gap: 8 }}>
                {rating.average != null ? <><Count value={rating.average} format={(n) => n.toFixed(1)} /><Star size={26} fill="var(--star)" stroke="var(--star)" /></> : "None"}
              </div>
              <p className="muted">{rating.count ? `from ${plural(rating.count, "rating")}` : "ratings so far"}</p>
            </div>
          </section>

          <section className="recent">
            <header className="row"><h2>Newest</h2><Link className="linkish push" to="/tickets">All tickets</Link></header>
            <ul className="lines">
              {tickets.slice(0, 5).map((t) => (
                <li key={t.id}>
                  <Link className="go" to={`/tickets/${t.id}`}>
                    <Thing category={t.category} />
                    <span style={{ minWidth: 0 }}>
                      <span className="clip title" style={{ display: "block" }}>{t.title}</span>
                      <span className="small muted">{t.created_by_name}, {ago(t.created_at)}</span>
                    </span>
                    <span className="small"><Status value={t.status} /></span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        </>
      )}
    </div>
  );
}
