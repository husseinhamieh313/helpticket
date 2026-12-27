import React, { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { MessageCircleQuestion, SendHorizontal, X } from "lucide-react";
import api from "../utils/api";
import { errorText } from "../lib/format";
import { quick } from "../lib/motion";

const GREETING = { role: "assistant", content: "Hi! Ask me about your tickets or any IT problem. I can also help you write a new ticket." };

export default function AIChatWidget() {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState([GREETING]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [mock, setMock] = useState(false);
  const log = useRef(null);
  const box = useRef(null);

  useEffect(() => { log.current?.scrollTo({ top: log.current.scrollHeight, behavior: "smooth" }); }, [messages, loading, open]);
  useEffect(() => { if (open) box.current?.focus(); }, [open, loading]);

  const send = async (e) => {
    e.preventDefault();
    const text = input.trim();
    if (!text || loading) return;
    // The greeting and failed replies are ours, so the model never sees them.
    const history = messages.slice(1).filter((m) => !m.failed).map(({ role, content }) => ({ role, content }));
    setMessages((p) => [...p, { role: "user", content: text }]);
    setInput("");
    setLoading(true);
    try {
      const { data } = await api.post("/ai/chat", { message: text, history });
      setMock(!!data.mock);
      setMessages((p) => [...p, { role: "assistant", content: data.reply }]);
    } catch (err) {
      setMessages((p) => [...p, { role: "assistant", failed: true, content: errorText(err, "The assistant can't be reached. Try again in a moment.") }]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <button type="button" className="launch" onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-label={open ? "Close assistant" : "Open assistant"}>
        <motion.span key={open ? "x" : "q"} style={{ display: "grid" }} initial={{ rotate: -50, opacity: 0 }} animate={{ rotate: 0, opacity: 1 }} transition={quick}>
          {open ? <X size={22} /> : <MessageCircleQuestion size={24} />}
        </motion.span>
      </button>
      <AnimatePresence>
        {open && (
          <motion.section className="pop chat" aria-label="Assistant" transition={quick}
            initial={{ opacity: 0, scale: 0.85 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.9, transition: { duration: 0.13 } }}
            onKeyDown={(e) => e.key === "Escape" && setOpen(false)}>
            <header><h2>IT assistant</h2></header>
            {mock && <p className="small muted" style={{ padding: "10px 16px 0" }}>Live AI is off, so these are basic replies built from your tickets.</p>}
            <div className="log" ref={log} aria-live="polite">
              {messages.map((m, i) => (
                <motion.div key={i} className={`say${m.role === "user" ? " me" : ""}`} initial={i ? { opacity: 0, y: 10 } : false} animate={{ opacity: 1, y: 0 }} transition={quick}>{m.content}</motion.div>
              ))}
              {loading && <div className="say"><span className="sr">Writing a reply</span><span className="typing" aria-hidden="true"><i /><i /><i /></span></div>}
            </div>
            <form onSubmit={send}>
              <input ref={box} className="input" aria-label="Message" placeholder="Describe the problem" value={input} onChange={(e) => setInput(e.target.value)} disabled={loading} />
              <button type="submit" className="btn primary" aria-label="Send" disabled={!input.trim() || loading}><SendHorizontal size={18} /></button>
            </form>
          </motion.section>
        )}
      </AnimatePresence>
    </>
  );
}
