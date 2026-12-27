import React, { useEffect, useState } from "react";
import { Star } from "lucide-react";
import { errorText } from "../lib/format";
import { Field, Modal } from "./ui";

const WORDS = ["Pick a rating", "Very dissatisfied", "Dissatisfied", "Okay", "Satisfied", "Very satisfied"];

export default function RatingModal({ open, onClose, onSubmit, existingRating, ticketRef }) {
  const [rating, setRating] = useState(0);
  const [hover, setHover] = useState(0);
  const [comment, setComment] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return;
    setRating(existingRating?.rating || 0);
    setComment(existingRating?.comment || "");
    setError("");
  }, [open, existingRating]);

  const submit = async (e) => {
    e.preventDefault();
    if (!rating) { setError("Pick a star rating first."); return; }
    setSending(true);
    setError("");
    try {
      await onSubmit({ rating, comment });
      onClose();
    } catch (err) {
      setError(errorText(err, "The rating wasn't saved. Try again."));
    } finally {
      setSending(false);
    }
  };

  const shown = hover || rating;
  return (
    <Modal open={open} onClose={onClose} label="Rate this ticket">
      <form className="dlg" onSubmit={submit}>
        <h2>How did we do on {ticketRef || "this ticket"}?</h2>
        <div>
          <div className="stars" onMouseLeave={() => setHover(0)}>
            {[1, 2, 3, 4, 5].map((n) => (
              <button key={n} type="button" className={n <= shown ? "on" : ""} aria-label={`${n} of 5, ${WORDS[n]}`} aria-pressed={rating === n}
                style={{ transitionDelay: `${n * 18}ms` }} onMouseEnter={() => setHover(n)} onClick={() => { setRating(n); setError(""); }}>
                <Star size={34} strokeWidth={1.6} />
              </button>
            ))}
          </div>
          <p className="muted" aria-live="polite">{WORDS[shown]}</p>
        </div>
        <Field label="Anything to add? (optional)"><textarea className="input" value={comment} onChange={(e) => setComment(e.target.value)} /></Field>
        {error && <div className="note bad" role="alert">{error}</div>}
        <div className="acts">
          <button type="button" className="btn quiet" onClick={onClose}>Maybe later</button>
          <button type="submit" className="btn primary" disabled={sending}>{sending ? "Saving" : existingRating ? "Update rating" : "Send rating"}</button>
        </div>
      </form>
    </Modal>
  );
}
