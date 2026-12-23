import { AnimatePresence, motion } from "framer-motion";
import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from "react";

const NoticeContext = createContext<(message: string) => void>(() => {});
export const useNotice = () => useContext(NoticeContext);

/** One short message at a time, on a ribbon that slides in from the edge. */
export function NoticeProvider({ children }: { children: ReactNode }) {
  const [notice, setNotice] = useState<{ id: number; message: string } | null>(null);
  const timer = useRef<number>(undefined);

  const notify = useCallback((message: string) => {
    window.clearTimeout(timer.current);
    setNotice({ id: Date.now(), message });
    timer.current = window.setTimeout(() => setNotice(null), 5000);
  }, []);

  return (
    <NoticeContext.Provider value={notify}>
      {children}
      <div role="status" className="pointer-events-none fixed bottom-6 left-0 z-[90] max-w-[92vw]">
        <AnimatePresence mode="wait">
          {notice && (
            <motion.p
              key={notice.id}
              initial={{ x: "-105%" }}
              animate={{ x: 0 }}
              exit={{ x: "-105%" }}
              transition={{ type: "spring", stiffness: 260, damping: 26 }}
              className="ribbon ribbon-ink"
            >
              {notice.message}
            </motion.p>
          )}
        </AnimatePresence>
      </div>
    </NoticeContext.Provider>
  );
}
