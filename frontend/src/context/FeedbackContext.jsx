import React, { createContext, useCallback, useContext, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Check, CircleAlert } from "lucide-react";
import { Modal } from "../components/ui";
import { quick } from "../lib/motion";

const FeedbackContext = createContext(null);

/** Short messages (`toast`) and yes/no questions (`confirm`), in the app's own style. */
export function FeedbackProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const [ask, setAsk] = useState({});
  const [open, setOpen] = useState(false);
  const answer = useRef(null);
  const nextId = useRef(0);

  const toast = useCallback((text, bad = false) => {
    const id = nextId.current++;
    setToasts((p) => [...p.slice(-2), { id, text, bad }]);
    setTimeout(() => setToasts((p) => p.filter((t) => t.id !== id)), bad ? 6000 : 3200);
  }, []);

  const confirm = useCallback((question) => new Promise((resolve) => {
    answer.current?.(false);
    answer.current = resolve;
    setAsk(question);
    setOpen(true);
  }), []);

  const close = (yes) => {
    answer.current?.(yes);
    answer.current = null;
    setOpen(false);
  };

  return (
    <FeedbackContext.Provider value={{ toast, confirm }}>
      {children}
      <Modal open={open} onClose={() => close(false)} label={ask.title}>
        <div className="dlg">
          <h2>{ask.title}</h2>
          <p className="muted">{ask.body}</p>
          <div className="acts">
            <button type="button" className="btn" onClick={() => close(false)}>Cancel</button>
            <button type="button" className="btn danger solid" onClick={() => close(true)}>{ask.action || "Delete"}</button>
          </div>
        </div>
      </Modal>
      <div className="toasts" role="status" aria-live="polite">
        <AnimatePresence>
          {toasts.map((t) => (
            <motion.div key={t.id} layout className="toast" transition={quick}
              initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 8, transition: { duration: 0.14 } }}>
              {t.bad ? <CircleAlert size={18} /> : <Check size={18} />}{t.text}
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </FeedbackContext.Provider>
  );
}

export const useFeedback = () => useContext(FeedbackContext);
